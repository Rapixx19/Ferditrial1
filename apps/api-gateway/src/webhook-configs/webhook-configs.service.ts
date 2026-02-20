import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateWebhookConfigDto,
  UpdateWebhookConfigDto,
  WebhookConfigResponse,
  WebhookConfigListResponse,
  WEBHOOK_EVENTS,
} from './dto/webhook-config.dto.js';
import * as crypto from 'crypto';

@Injectable()
export class WebhookConfigsService {
  private readonly logger = new Logger(WebhookConfigsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateWebhookConfigDto): Promise<WebhookConfigResponse> {
    // Validate events
    const invalidEvents = dto.events.filter((e) => !(WEBHOOK_EVENTS as readonly string[]).includes(e));
    if (invalidEvents.length > 0) {
      throw new BadRequestException(`Invalid webhook events: ${invalidEvents.join(', ')}`);
    }

    const config = await this.prisma.webhookConfig.create({
      data: {
        tenantId,
        url: dto.url,
        events: dto.events,
        secret: dto.secret || null,
        active: dto.active ?? true,
        retryCount: dto.retryCount ?? 3,
      },
    });

    this.logger.log(`Webhook config created: ${config.id} for tenant ${tenantId}`);
    return this.mapToResponse(config);
  }

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    activeOnly = false,
  ): Promise<WebhookConfigListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.WebhookConfigWhereInput = {
      tenantId,
      ...(activeOnly && { active: true }),
    };

    const [configs, total] = await Promise.all([
      this.prisma.webhookConfig.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.webhookConfig.count({ where }),
    ]);

    return {
      data: configs.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<WebhookConfigResponse> {
    const config = await this.prisma.webhookConfig.findFirst({
      where: { id, tenantId },
    });

    if (!config) {
      throw new NotFoundException('Webhook config not found');
    }

    return this.mapToResponse(config);
  }

  async findByEvent(tenantId: string, event: string): Promise<WebhookConfigResponse[]> {
    const configs = await this.prisma.webhookConfig.findMany({
      where: {
        tenantId,
        active: true,
        events: { has: event },
      },
    });

    return configs.map(this.mapToResponse);
  }

  async update(
    id: string,
    tenantId: string,
    dto: UpdateWebhookConfigDto,
  ): Promise<WebhookConfigResponse> {
    const existing = await this.prisma.webhookConfig.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Webhook config not found');
    }

    // Validate events if provided
    if (dto.events) {
      const invalidEvents = dto.events.filter((e) => !(WEBHOOK_EVENTS as readonly string[]).includes(e));
      if (invalidEvents.length > 0) {
        throw new BadRequestException(`Invalid webhook events: ${invalidEvents.join(', ')}`);
      }
    }

    const updateData: Prisma.WebhookConfigUpdateInput = {};

    if (dto.url !== undefined) updateData.url = dto.url;
    if (dto.events !== undefined) updateData.events = dto.events;
    if (dto.secret !== undefined) updateData.secret = dto.secret;
    if (dto.active !== undefined) updateData.active = dto.active;
    if (dto.retryCount !== undefined) updateData.retryCount = dto.retryCount;

    const config = await this.prisma.webhookConfig.update({
      where: { id },
      data: updateData,
    });

    this.logger.log(`Webhook config updated: ${id}`);
    return this.mapToResponse(config);
  }

  async regenerateSecret(id: string, tenantId: string): Promise<{ secret: string }> {
    const existing = await this.prisma.webhookConfig.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Webhook config not found');
    }

    const newSecret = crypto.randomBytes(32).toString('hex');

    await this.prisma.webhookConfig.update({
      where: { id },
      data: { secret: newSecret },
    });

    this.logger.log(`Webhook secret regenerated: ${id}`);
    return { secret: newSecret };
  }

  async testWebhook(
    id: string,
    tenantId: string,
  ): Promise<{ success: boolean; statusCode?: number; error?: string }> {
    const config = await this.prisma.webhookConfig.findFirst({
      where: { id, tenantId },
    });

    if (!config) {
      throw new NotFoundException('Webhook config not found');
    }

    try {
      const testPayload = {
        event: 'test',
        timestamp: new Date().toISOString(),
        data: { message: 'Test webhook from VECTERAI' },
      };

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Webhook-Event': 'test',
      };

      if (config.secret) {
        const signature = this.generateSignature(JSON.stringify(testPayload), config.secret);
        headers['X-Webhook-Signature'] = signature;
      }

      const response = await fetch(config.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(testPayload),
      });

      return {
        success: response.ok,
        statusCode: response.status,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  async remove(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.webhookConfig.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Webhook config not found');
    }

    await this.prisma.webhookConfig.delete({
      where: { id },
    });

    this.logger.log(`Webhook config deleted: ${id}`);
  }

  async getAvailableEvents(): Promise<string[]> {
    return [...WEBHOOK_EVENTS];
  }

  private generateSignature(payload: string, secret: string): string {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(payload);
    return `sha256=${hmac.digest('hex')}`;
  }

  private mapToResponse(config: {
    id: string;
    tenantId: string;
    url: string;
    events: string[];
    secret: string | null;
    active: boolean;
    retryCount: number;
    createdAt: Date;
    updatedAt: Date;
  }): WebhookConfigResponse {
    return {
      id: config.id,
      tenantId: config.tenantId,
      url: config.url,
      events: config.events,
      hasSecret: !!config.secret,
      active: config.active,
      retryCount: config.retryCount,
      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
    };
  }
}
