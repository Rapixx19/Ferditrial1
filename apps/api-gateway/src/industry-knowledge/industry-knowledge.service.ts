import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateIndustryKnowledgeDto,
  UpdateIndustryKnowledgeDto,
  IndustryKnowledgeResponse,
  IndustryKnowledgeListResponse,
} from './dto/industry-knowledge.dto.js';

@Injectable()
export class IndustryKnowledgeService {
  private readonly logger = new Logger(IndustryKnowledgeService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(
    industryId: string,
    dto: CreateIndustryKnowledgeDto,
  ): Promise<IndustryKnowledgeResponse> {
    // Verify industry exists
    const industry = await this.prisma.industry.findUnique({
      where: { id: industryId },
    });

    if (!industry) {
      throw new NotFoundException('Industry not found');
    }

    const knowledge = await this.prisma.industryKnowledge.create({
      data: {
        industryId,
        category: dto.category,
        question: dto.question || null,
        answer: dto.answer,
        keywords: dto.keywords || [],
        priority: dto.priority ?? 0,
        metadata: (dto.metadata || {}) as Prisma.InputJsonValue,
        active: dto.active ?? true,
      },
    });

    this.logger.log(`IndustryKnowledge created: ${knowledge.id} for industry ${industryId}`);
    return this.mapToResponse(knowledge);
  }

  async findAll(
    industryId: string,
    page = 1,
    limit = 20,
    category?: string,
    activeOnly = true,
  ): Promise<IndustryKnowledgeListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.IndustryKnowledgeWhereInput = {
      industryId,
      ...(category && { category }),
      ...(activeOnly && { active: true }),
    };

    const [entries, total] = await Promise.all([
      this.prisma.industryKnowledge.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.industryKnowledge.count({ where }),
    ]);

    return {
      data: entries.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, industryId: string): Promise<IndustryKnowledgeResponse> {
    const knowledge = await this.prisma.industryKnowledge.findFirst({
      where: { id, industryId },
    });

    if (!knowledge) {
      throw new NotFoundException('Industry knowledge entry not found');
    }

    return this.mapToResponse(knowledge);
  }

  async search(
    industryId: string,
    query: string,
    category?: string,
    limit = 20,
  ): Promise<IndustryKnowledgeResponse[]> {
    const searchTerms = query
      .toLowerCase()
      .split(' ')
      .filter((t) => t.length > 0);

    const where: Prisma.IndustryKnowledgeWhereInput = {
      industryId,
      active: true,
      ...(category && { category }),
      OR: [
        // Search in keywords array
        { keywords: { hasSome: searchTerms } },
        // Search in question
        ...searchTerms.map((term) => ({
          question: { contains: term, mode: 'insensitive' as const },
        })),
        // Search in answer
        ...searchTerms.map((term) => ({
          answer: { contains: term, mode: 'insensitive' as const },
        })),
      ],
    };

    const entries = await this.prisma.industryKnowledge.findMany({
      where,
      take: limit,
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });

    return entries.map(this.mapToResponse);
  }

  async findByCategory(industryId: string, category: string): Promise<IndustryKnowledgeResponse[]> {
    const entries = await this.prisma.industryKnowledge.findMany({
      where: {
        industryId,
        category,
        active: true,
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });

    return entries.map(this.mapToResponse);
  }

  async update(
    id: string,
    industryId: string,
    dto: UpdateIndustryKnowledgeDto,
  ): Promise<IndustryKnowledgeResponse> {
    const existing = await this.prisma.industryKnowledge.findFirst({
      where: { id, industryId },
    });

    if (!existing) {
      throw new NotFoundException('Industry knowledge entry not found');
    }

    const updateData: Prisma.IndustryKnowledgeUpdateInput = {};

    if (dto.category !== undefined) updateData.category = dto.category;
    if (dto.question !== undefined) updateData.question = dto.question;
    if (dto.answer !== undefined) updateData.answer = dto.answer;
    if (dto.keywords !== undefined) updateData.keywords = dto.keywords;
    if (dto.priority !== undefined) updateData.priority = dto.priority;
    if (dto.metadata !== undefined) updateData.metadata = dto.metadata as Prisma.InputJsonValue;
    if (dto.active !== undefined) updateData.active = dto.active;

    const knowledge = await this.prisma.industryKnowledge.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`IndustryKnowledge updated: ${id}`);
    return this.mapToResponse(knowledge);
  }

  async remove(id: string, industryId: string): Promise<void> {
    const existing = await this.prisma.industryKnowledge.findFirst({
      where: { id, industryId },
    });

    if (!existing) {
      throw new NotFoundException('Industry knowledge entry not found');
    }

    await this.prisma.industryKnowledge.delete({
      where: { id },
    });

    this.logger.log(`IndustryKnowledge deleted: ${id}`);
  }

  private mapToResponse(knowledge: {
    id: string;
    industryId: string;
    category: string;
    question: string | null;
    answer: string;
    keywords: string[];
    priority: number;
    metadata: unknown;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): IndustryKnowledgeResponse {
    return {
      id: knowledge.id,
      industryId: knowledge.industryId,
      category: knowledge.category,
      question: knowledge.question,
      answer: knowledge.answer,
      keywords: knowledge.keywords,
      priority: knowledge.priority,
      metadata: knowledge.metadata as Record<string, unknown>,
      active: knowledge.active,
      createdAt: knowledge.createdAt,
      updatedAt: knowledge.updatedAt,
    };
  }
}
