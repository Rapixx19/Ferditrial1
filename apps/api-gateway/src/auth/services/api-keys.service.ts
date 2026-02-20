import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../database/prisma.service.js';
import {
  CreateApiKeyDto,
  UpdateApiKeyDto,
  ApiKeyResponse,
  ApiKeyCreatedResponse,
  ApiKeyListResponse,
} from '../dto/api-keys.dto.js';

/**
 * Service for managing API keys.
 * API keys are stored with SHA-256 hashing for security.
 */
@Injectable()
export class ApiKeysService {
  private readonly logger = new Logger(ApiKeysService.name);
  private readonly KEY_PREFIX = 'vct'; // VecterAI prefix

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Generate a new API key
   * Format: vct_<random32chars>
   */
  private generateKey(): { fullKey: string; prefix: string; hash: string } {
    const randomBytes = crypto.randomBytes(24).toString('base64url'); // 32 chars
    const fullKey = `${this.KEY_PREFIX}_${randomBytes}`;
    const prefix = fullKey.substring(0, 8); // "vct_xxxx"
    const hash = this.hashKey(fullKey);

    return { fullKey, prefix, hash };
  }

  /**
   * Hash an API key using SHA-256
   */
  private hashKey(key: string): string {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  /**
   * Create a new API key
   * Returns the full key only once - it cannot be retrieved later
   */
  async create(
    tenantId: string,
    userId: string,
    dto: CreateApiKeyDto,
  ): Promise<ApiKeyCreatedResponse> {
    // Check if name already exists for this tenant
    const existing = await this.prisma.apiKey.findFirst({
      where: { tenantId, name: dto.name },
    });

    if (existing) {
      throw new ConflictException(`API key with name "${dto.name}" already exists`);
    }

    // Generate the key
    const { fullKey, prefix, hash } = this.generateKey();

    // Create the API key record
    const apiKey = await this.prisma.apiKey.create({
      data: {
        tenantId,
        userId,
        name: dto.name,
        keyPrefix: prefix,
        keyHash: hash,
        permissions: dto.permissions || [],
        scopes: dto.scopes || [],
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        rateLimit: dto.rateLimit || null,
      },
    });

    this.logger.log(`API key created: ${apiKey.name} (${prefix}...) for tenant ${tenantId}`);

    // Return response with the full key (only time it's returned)
    return {
      ...this.mapToResponse(apiKey),
      key: fullKey,
    };
  }

  /**
   * Get all API keys for a tenant
   */
  async findAll(tenantId: string): Promise<ApiKeyListResponse> {
    const apiKeys = await this.prisma.apiKey.findMany({
      where: { tenantId, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: apiKeys.map(this.mapToResponse),
      total: apiKeys.length,
    };
  }

  /**
   * Get a specific API key by ID
   */
  async findOne(id: string, tenantId: string): Promise<ApiKeyResponse> {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: { id, tenantId },
    });

    if (!apiKey) {
      throw new NotFoundException('API key not found');
    }

    return this.mapToResponse(apiKey);
  }

  /**
   * Update an API key
   */
  async update(
    id: string,
    tenantId: string,
    dto: UpdateApiKeyDto,
  ): Promise<ApiKeyResponse> {
    const existing = await this.prisma.apiKey.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('API key not found');
    }

    if (existing.revokedAt) {
      throw new ConflictException('Cannot update a revoked API key');
    }

    // Check for name conflict if changing name
    if (dto.name && dto.name !== existing.name) {
      const nameConflict = await this.prisma.apiKey.findFirst({
        where: { tenantId, name: dto.name, id: { not: id } },
      });
      if (nameConflict) {
        throw new ConflictException(`API key with name "${dto.name}" already exists`);
      }
    }

    const apiKey = await this.prisma.apiKey.update({
      where: { id },
      data: {
        name: dto.name,
        permissions: dto.permissions,
        scopes: dto.scopes,
        rateLimit: dto.rateLimit,
      },
    });

    this.logger.log(`API key updated: ${apiKey.name} (${apiKey.keyPrefix}...)`);

    return this.mapToResponse(apiKey);
  }

  /**
   * Revoke an API key
   */
  async revoke(id: string, tenantId: string, revokedBy: string): Promise<void> {
    const existing = await this.prisma.apiKey.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('API key not found');
    }

    if (existing.revokedAt) {
      throw new ConflictException('API key is already revoked');
    }

    await this.prisma.apiKey.update({
      where: { id },
      data: {
        active: false,
        revokedAt: new Date(),
        revokedBy,
      },
    });

    this.logger.log(`API key revoked: ${existing.name} (${existing.keyPrefix}...)`);
  }

  /**
   * Delete an API key permanently
   */
  async delete(id: string, tenantId: string): Promise<void> {
    const existing = await this.prisma.apiKey.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('API key not found');
    }

    await this.prisma.apiKey.delete({
      where: { id },
    });

    this.logger.log(`API key deleted: ${existing.name} (${existing.keyPrefix}...)`);
  }

  /**
   * Validate an API key and return the associated data
   * Used for authenticating API requests
   */
  async validateKey(key: string): Promise<{
    tenantId: string;
    userId: string;
    permissions: string[];
    scopes: string[];
    rateLimit: number | null;
  }> {
    const hash = this.hashKey(key);

    const apiKey = await this.prisma.apiKey.findFirst({
      where: { keyHash: hash },
    });

    if (!apiKey) {
      throw new UnauthorizedException('Invalid API key');
    }

    if (!apiKey.active || apiKey.revokedAt) {
      throw new UnauthorizedException('API key has been revoked');
    }

    if (apiKey.expiresAt && new Date() > apiKey.expiresAt) {
      throw new UnauthorizedException('API key has expired');
    }

    // Update usage stats (fire and forget)
    this.prisma.apiKey
      .update({
        where: { id: apiKey.id },
        data: {
          lastUsedAt: new Date(),
          usageCount: { increment: 1 },
        },
      })
      .catch((err) => {
        this.logger.warn(`Failed to update API key usage stats: ${err}`);
      });

    return {
      tenantId: apiKey.tenantId,
      userId: apiKey.userId,
      permissions: apiKey.permissions,
      scopes: apiKey.scopes,
      rateLimit: apiKey.rateLimit,
    };
  }

  /**
   * Map database record to response DTO
   */
  private mapToResponse(apiKey: {
    id: string;
    tenantId: string;
    userId: string;
    name: string;
    keyPrefix: string;
    permissions: string[];
    scopes: string[];
    expiresAt: Date | null;
    lastUsedAt: Date | null;
    usageCount: number;
    rateLimit: number | null;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): ApiKeyResponse {
    return {
      id: apiKey.id,
      tenantId: apiKey.tenantId,
      userId: apiKey.userId,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      permissions: apiKey.permissions,
      scopes: apiKey.scopes,
      expiresAt: apiKey.expiresAt,
      lastUsedAt: apiKey.lastUsedAt,
      usageCount: apiKey.usageCount,
      rateLimit: apiKey.rateLimit,
      active: apiKey.active,
      createdAt: apiKey.createdAt,
      updatedAt: apiKey.updatedAt,
    };
  }
}
