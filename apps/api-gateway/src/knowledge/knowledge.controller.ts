import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { KnowledgeService, KnowledgeSearchResult, IndustryContext } from './knowledge.service.js';

export interface SearchKnowledgeDto {
  query: string;
  limit?: number;
}

export interface AddKnowledgeEntryDto {
  category: string;
  question?: string;
  answer: string;
  keywords?: string[];
  priority?: number;
}

export interface BulkImportKnowledgeDto {
  entries: AddKnowledgeEntryDto[];
}

export interface BuildPromptDto {
  basePrompt: string;
}

export interface KnowledgeSearchResponse {
  results: KnowledgeSearchResult[];
  query: string;
  total: number;
}

export interface BuildPromptResponse {
  prompt: string;
}

@ApiTags('Knowledge')
@Controller('industries/:industryId/knowledge-ai')
@UseGuards(JwtAuthGuard)
export class KnowledgeController {
  constructor(private readonly knowledgeService: KnowledgeService) {}

  /**
   * Search knowledge base for relevant information
   */
  @Get('search')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async searchKnowledge(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Query('query') query: string,
    @Query('limit') limit?: string,
  ): Promise<KnowledgeSearchResponse> {
    const parsedLimit = limit ? parseInt(limit, 10) : 5;
    const results = await this.knowledgeService.searchKnowledge(industryId, query, parsedLimit);
    return {
      results,
      query,
      total: results.length,
    };
  }

  /**
   * Get full industry context for AI prompts
   */
  @Get('context')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getIndustryContext(
    @Param('industryId', ParseUUIDPipe) industryId: string,
  ): Promise<IndustryContext | null> {
    return this.knowledgeService.getIndustryContext(industryId);
  }

  /**
   * Get relevant knowledge for a customer query
   */
  @Get('relevant')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getRelevantKnowledge(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Query('query') query: string,
  ): Promise<{ knowledge: string | null }> {
    const knowledge = await this.knowledgeService.getRelevantKnowledge(industryId, query);
    return { knowledge };
  }

  /**
   * Build an enhanced system prompt with industry knowledge
   */
  @Post('build-prompt')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async buildIndustryPrompt(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Body() dto: BuildPromptDto,
  ): Promise<BuildPromptResponse> {
    const prompt = await this.knowledgeService.buildIndustryPrompt(industryId, dto.basePrompt);
    return { prompt };
  }

  /**
   * Add a new knowledge entry
   */
  @Post()
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async addKnowledgeEntry(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Body() dto: AddKnowledgeEntryDto,
  ) {
    return this.knowledgeService.addKnowledgeEntry({
      industryId,
      category: dto.category,
      question: dto.question,
      answer: dto.answer,
      keywords: dto.keywords,
      priority: dto.priority,
    });
  }

  /**
   * Bulk import knowledge entries
   */
  @Post('bulk-import')
  @Roles(UserRoles.PLATFORM_ADMIN, UserRoles.BUSINESS_OWNER)
  async bulkImportKnowledge(
    @Param('industryId', ParseUUIDPipe) industryId: string,
    @Body() dto: BulkImportKnowledgeDto,
  ) {
    return this.knowledgeService.bulkImportKnowledge(industryId, dto.entries);
  }
}
