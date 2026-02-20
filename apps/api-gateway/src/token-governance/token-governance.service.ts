import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { CacheService } from '../cache/cache.service.js';
import { CACHE_KEYS, CACHE_TTL } from '../cache/cache.constants.js';
import { AuditService } from '../audit/audit.service.js';
import { AuditAction, AuditResource } from '../audit/dto/audit.dto.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { MetricsService } from '../metrics/metrics.service.js';
import type {
  CreateTokenTierDto,
  UpdateTokenTierDto,
  AssignTierDto,
  UpdateTenantTokenConfigDto,
  TokenTierResponse,
  TenantTokenConfigResponse,
  TokenLimitCheckResult,
  TenantTokenUsageResponse,
  UsageTrendResponse,
  TokenGovernanceOverviewResponse,
  TierDistributionResponse,
  TokenUsageQueryDto,
} from './dto/token-governance.dto.js';

/** Prisma TokenTier with count */
interface TokenTierWithCount {
  id: string;
  name: string;
  description: string | null;
  monthlyTokenLimit: number;
  perInteractionCap: number;
  allowedModels: unknown;
  enforcementMode: string;
  alertThresholds: unknown;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count?: { tenantConfigs: number };
}

/** Prisma TenantTokenConfig with tier relation */
interface TenantTokenConfigWithTier {
  id: string;
  tenantId: string;
  tokenTierId: string;
  monthlyTokenOverride: number | null;
  perInteractionOverride: number | null;
  allowedModelsOverride: unknown;
  aiPaused: boolean;
  pausedAt: Date | null;
  pausedBy?: string | null;
  pauseReason?: string | null;
  pausedReason?: string | null;
  lastAlertedAt?: Date | null;
  lastAlertThreshold?: number | null;
  bonusTokens?: number;
  createdAt: Date;
  updatedAt: Date;
  tokenTier: {
    name: string;
    monthlyTokenLimit: number;
    perInteractionCap: number;
    allowedModels: unknown;
  };
}

@Injectable()
export class TokenGovernanceService {
  private readonly logger = new Logger(TokenGovernanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
    private readonly auditService: AuditService,
    private readonly realtimeService: RealtimeService,
    private readonly metricsService: MetricsService,
  ) {}

  // ===========================================================================
  // Tier CRUD
  // ===========================================================================

  async createTier(dto: CreateTokenTierDto, adminUserId: string): Promise<TokenTierResponse> {
    const tier = await this.prisma.tokenTier.create({
      data: {
        name: dto.name,
        description: dto.description,
        monthlyTokenLimit: dto.monthlyTokenLimit,
        perInteractionCap: dto.perInteractionCap,
        allowedModels: dto.allowedModels,
        enforcementMode: dto.enforcementMode,
        alertThresholds: dto.alertThresholds,
        active: dto.active ?? true,
      },
      include: { _count: { select: { tenantConfigs: true } } },
    });

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.CREATE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      resourceId: tier.id,
      requestPath: '/api/admin/token-governance/tiers',
      requestMethod: 'POST',
      metadata: { tierName: tier.name },
    });

    return this.mapTierResponse(tier);
  }

  async updateTier(tierId: string, dto: UpdateTokenTierDto, adminUserId: string): Promise<TokenTierResponse> {
    const existing = await this.prisma.tokenTier.findUnique({ where: { id: tierId } });
    if (!existing) throw new NotFoundException('Token tier not found');

    const tier = await this.prisma.tokenTier.update({
      where: { id: tierId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.monthlyTokenLimit !== undefined && { monthlyTokenLimit: dto.monthlyTokenLimit }),
        ...(dto.perInteractionCap !== undefined && { perInteractionCap: dto.perInteractionCap }),
        ...(dto.allowedModels !== undefined && { allowedModels: dto.allowedModels }),
        ...(dto.enforcementMode !== undefined && { enforcementMode: dto.enforcementMode }),
        ...(dto.alertThresholds !== undefined && { alertThresholds: dto.alertThresholds }),
        ...(dto.active !== undefined && { active: dto.active }),
      },
      include: { _count: { select: { tenantConfigs: true } } },
    });

    // Invalidate cached configs for all tenants on this tier
    const configs = await this.prisma.tenantTokenConfig.findMany({
      where: { tokenTierId: tierId },
      select: { tenantId: true },
    });
    await Promise.all(configs.map((c) => this.cacheService.del(CACHE_KEYS.TOKEN_CONFIG(c.tenantId))));

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.UPDATE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      resourceId: tier.id,
      requestPath: `/api/admin/token-governance/tiers/${tierId}`,
      requestMethod: 'PUT',
      metadata: { tierName: tier.name, changes: dto },
    });

    return this.mapTierResponse(tier);
  }

  async deleteTier(tierId: string, adminUserId: string): Promise<void> {
    const tier = await this.prisma.tokenTier.findUnique({
      where: { id: tierId },
      include: { _count: { select: { tenantConfigs: true } } },
    });
    if (!tier) throw new NotFoundException('Token tier not found');
    if (tier._count.tenantConfigs > 0) {
      throw new BadRequestException(`Cannot delete tier with ${tier._count.tenantConfigs} assigned tenant(s). Reassign them first.`);
    }

    await this.prisma.tokenTier.delete({ where: { id: tierId } });

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.DELETE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      resourceId: tierId,
      requestPath: `/api/admin/token-governance/tiers/${tierId}`,
      requestMethod: 'DELETE',
      metadata: { tierName: tier.name },
    });
  }

  async listTiers(): Promise<TokenTierResponse[]> {
    const tiers = await this.prisma.tokenTier.findMany({
      include: { _count: { select: { tenantConfigs: true } } },
      orderBy: { name: 'asc' },
    });
    return tiers.map((t) => this.mapTierResponse(t));
  }

  async getTier(tierId: string): Promise<TokenTierResponse> {
    const tier = await this.prisma.tokenTier.findUnique({
      where: { id: tierId },
      include: { _count: { select: { tenantConfigs: true } } },
    });
    if (!tier) throw new NotFoundException('Token tier not found');
    return this.mapTierResponse(tier);
  }

  // ===========================================================================
  // Tenant Config
  // ===========================================================================

  async assignTierToTenant(tenantId: string, dto: AssignTierDto, adminUserId: string): Promise<TenantTokenConfigResponse> {
    const tier = await this.prisma.tokenTier.findUnique({ where: { id: dto.tokenTierId } });
    if (!tier) throw new NotFoundException('Token tier not found');

    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const config = await this.prisma.tenantTokenConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        tokenTierId: dto.tokenTierId,
        monthlyTokenOverride: dto.monthlyTokenOverride,
        perInteractionOverride: dto.perInteractionOverride,
        allowedModelsOverride: dto.allowedModelsOverride,
      },
      update: {
        tokenTierId: dto.tokenTierId,
        monthlyTokenOverride: dto.monthlyTokenOverride,
        perInteractionOverride: dto.perInteractionOverride,
        allowedModelsOverride: dto.allowedModelsOverride,
      },
      include: { tokenTier: true },
    });

    await this.cacheService.del(CACHE_KEYS.TOKEN_CONFIG(tenantId));

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.UPDATE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      resourceId: config.id,
      requestPath: `/api/admin/token-governance/tenants/${tenantId}/assign`,
      requestMethod: 'POST',
      metadata: { tenantId, tierName: tier.name },
    });

    return this.mapConfigResponse(config);
  }

  async updateTenantConfig(tenantId: string, dto: UpdateTenantTokenConfigDto, adminUserId: string): Promise<TenantTokenConfigResponse> {
    const existing = await this.prisma.tenantTokenConfig.findUnique({ where: { tenantId } });
    if (!existing) throw new NotFoundException('Tenant token config not found. Assign a tier first.');

    const data: Record<string, unknown> = {};
    if (dto.tokenTierId !== undefined) data.tokenTierId = dto.tokenTierId;
    if (dto.monthlyTokenOverride !== undefined) data.monthlyTokenOverride = dto.monthlyTokenOverride;
    if (dto.perInteractionOverride !== undefined) data.perInteractionOverride = dto.perInteractionOverride;
    if (dto.allowedModelsOverride !== undefined) data.allowedModelsOverride = dto.allowedModelsOverride;

    const config = await this.prisma.tenantTokenConfig.update({
      where: { tenantId },
      data,
      include: { tokenTier: true },
    });

    await this.cacheService.del(CACHE_KEYS.TOKEN_CONFIG(tenantId));

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.UPDATE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      resourceId: config.id,
      requestPath: `/api/admin/token-governance/tenants/${tenantId}`,
      requestMethod: 'PUT',
      metadata: { tenantId, changes: dto },
    });

    return this.mapConfigResponse(config);
  }

  async getTenantConfig(tenantId: string): Promise<TenantTokenConfigResponse | null> {
    const config = await this.prisma.tenantTokenConfig.findUnique({
      where: { tenantId },
      include: { tokenTier: true },
    });
    if (!config) return null;
    return this.mapConfigResponse(config);
  }

  async pauseAiForTenant(tenantId: string, reason: string, adminUserId: string): Promise<void> {
    const config = await this.prisma.tenantTokenConfig.findUnique({ where: { tenantId } });
    if (!config) throw new NotFoundException('Tenant token config not found. Assign a tier first.');

    await this.prisma.tenantTokenConfig.update({
      where: { tenantId },
      data: {
        aiPaused: true,
        pausedAt: new Date(),
        pausedBy: adminUserId,
        pauseReason: reason,
      },
    });

    await this.cacheService.set(CACHE_KEYS.TOKEN_PAUSED(tenantId), 'true', CACHE_TTL.TOKEN_PAUSED);
    await this.cacheService.del(CACHE_KEYS.TOKEN_CONFIG(tenantId));

    this.realtimeService.broadcast('token_governance.ai_paused', {
      tenantId,
      reason,
      pausedBy: adminUserId,
    });

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.UPDATE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      requestPath: `/api/admin/token-governance/tenants/${tenantId}/pause`,
      requestMethod: 'POST',
      metadata: { tenantId, reason, action: 'pause_ai' },
    });
  }

  async resumeAiForTenant(tenantId: string, adminUserId: string): Promise<void> {
    const config = await this.prisma.tenantTokenConfig.findUnique({ where: { tenantId } });
    if (!config) throw new NotFoundException('Tenant token config not found. Assign a tier first.');

    await this.prisma.tenantTokenConfig.update({
      where: { tenantId },
      data: {
        aiPaused: false,
        pausedAt: null,
        pausedBy: null,
        pauseReason: null,
      },
    });

    await this.cacheService.del(CACHE_KEYS.TOKEN_PAUSED(tenantId));
    await this.cacheService.del(CACHE_KEYS.TOKEN_CONFIG(tenantId));

    this.realtimeService.broadcast('token_governance.ai_resumed', {
      tenantId,
      resumedBy: adminUserId,
    });

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.UPDATE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      requestPath: `/api/admin/token-governance/tenants/${tenantId}/resume`,
      requestMethod: 'POST',
      metadata: { tenantId, action: 'resume_ai' },
    });
  }

  async addBonusTokens(tenantId: string, amount: number, adminUserId: string): Promise<void> {
    const config = await this.prisma.tenantTokenConfig.findUnique({ where: { tenantId } });
    if (!config) throw new NotFoundException('Tenant token config not found. Assign a tier first.');

    await this.prisma.tenantTokenConfig.update({
      where: { tenantId },
      data: { bonusTokens: { increment: amount } },
    });

    await this.cacheService.del(CACHE_KEYS.TOKEN_CONFIG(tenantId));

    await this.auditService.create({
      userId: adminUserId,
      action: AuditAction.UPDATE,
      resource: AuditResource.TOKEN_GOVERNANCE,
      requestPath: `/api/admin/token-governance/tenants/${tenantId}/bonus`,
      requestMethod: 'POST',
      metadata: { tenantId, amount, action: 'add_bonus_tokens', newTotal: config.bonusTokens + amount },
    });
  }

  // ===========================================================================
  // Usage Tracking (called by AI services)
  // ===========================================================================

  async recordTokenUsage(
    tenantId: string,
    operationType: string,
    tokensUsed: number,
    model?: string,
    durationMs?: number,
  ): Promise<void> {
    const yearMonth = this.getCurrentYearMonth();

    // Record in DB
    await this.prisma.tokenUsageRecord.create({
      data: { tenantId, operationType, tokensUsed, model, durationMs },
    });

    // Atomic increment in cache
    const usageKey = CACHE_KEYS.TOKEN_USAGE(tenantId, yearMonth);
    const exists = await this.cacheService.exists(usageKey);
    if (!exists) {
      await this.cacheService.set(usageKey, String(tokensUsed), CACHE_TTL.TOKEN_USAGE);
    } else {
      // Increment by tokensUsed (using loop of incr since we don't have incrBy)
      for (let i = 0; i < tokensUsed; i++) {
        await this.cacheService.incr(usageKey);
      }
    }

    // Update monthly summary
    await this.updateMonthlySummary(tenantId, yearMonth, tokensUsed, operationType, model);

    // Prometheus metrics
    this.metricsService.tokenUsageTotal.inc(
      { tenant_id: tenantId, operation_type: operationType, model: model || 'unknown' },
      tokensUsed,
    );

    // Check thresholds
    await this.checkAndFireAlerts(tenantId, yearMonth);
  }

  async checkLimits(tenantId: string, estimatedTokens: number): Promise<TokenLimitCheckResult> {
    const config = await this.getEffectiveConfig(tenantId);

    // No config = no enforcement
    if (!config) {
      return {
        allowed: true,
        currentUsage: 0,
        effectiveLimit: -1,
        remainingTokens: -1,
        percentUsed: 0,
        enforcementMode: 'soft',
        aiPaused: false,
      };
    }

    // Check pause status
    if (config.aiPaused) {
      this.metricsService.tokenLimitChecksTotal.inc({ result: 'paused' });
      return {
        allowed: false,
        currentUsage: 0,
        effectiveLimit: config.effectiveMonthlyLimit,
        remainingTokens: 0,
        percentUsed: 0,
        enforcementMode: config.enforcementMode as 'hard' | 'soft',
        aiPaused: true,
      };
    }

    // Check per-interaction cap
    if (estimatedTokens > config.effectivePerInteractionCap) {
      this.metricsService.tokenLimitChecksTotal.inc({ result: 'hard_blocked' });
      return {
        allowed: false,
        currentUsage: 0,
        effectiveLimit: config.effectivePerInteractionCap,
        remainingTokens: 0,
        percentUsed: 0,
        enforcementMode: config.enforcementMode as 'hard' | 'soft',
        warningMessage: `Estimated tokens (${estimatedTokens}) exceeds per-interaction cap (${config.effectivePerInteractionCap})`,
        aiPaused: false,
      };
    }

    // Unlimited monthly tokens
    if (config.effectiveMonthlyLimit === -1) {
      this.metricsService.tokenLimitChecksTotal.inc({ result: 'allowed' });
      return {
        allowed: true,
        currentUsage: 0,
        effectiveLimit: -1,
        remainingTokens: -1,
        percentUsed: 0,
        enforcementMode: config.enforcementMode as 'hard' | 'soft',
        aiPaused: false,
      };
    }

    // Check monthly limit
    const currentUsage = await this.getCurrentUsage(tenantId);
    const effectiveLimit = config.effectiveMonthlyLimit + config.bonusTokens;
    const remainingTokens = effectiveLimit - currentUsage;
    const percentUsed = effectiveLimit > 0 ? (currentUsage / effectiveLimit) * 100 : 0;

    if (currentUsage + estimatedTokens > effectiveLimit) {
      if (config.enforcementMode === 'hard') {
        this.metricsService.tokenLimitChecksTotal.inc({ result: 'hard_blocked' });
        return {
          allowed: false,
          currentUsage,
          effectiveLimit,
          remainingTokens: Math.max(0, remainingTokens),
          percentUsed,
          enforcementMode: 'hard',
          warningMessage: 'Monthly token limit exceeded',
          aiPaused: false,
        };
      } else {
        this.metricsService.tokenLimitChecksTotal.inc({ result: 'soft_exceeded' });
        return {
          allowed: true,
          currentUsage,
          effectiveLimit,
          remainingTokens: Math.max(0, remainingTokens),
          percentUsed,
          enforcementMode: 'soft',
          warningMessage: `Monthly token limit exceeded (soft enforcement). Usage: ${currentUsage}/${effectiveLimit}`,
          aiPaused: false,
        };
      }
    }

    this.metricsService.tokenLimitChecksTotal.inc({ result: 'allowed' });
    return {
      allowed: true,
      currentUsage,
      effectiveLimit,
      remainingTokens: Math.max(0, remainingTokens),
      percentUsed,
      enforcementMode: config.enforcementMode as 'hard' | 'soft',
      aiPaused: false,
    };
  }

  async isAiPaused(tenantId: string): Promise<boolean> {
    // Check cache first
    const cached = await this.cacheService.get(CACHE_KEYS.TOKEN_PAUSED(tenantId));
    if (cached === 'true') return true;
    if (cached === 'false') return false;

    // Check DB
    const config = await this.prisma.tenantTokenConfig.findUnique({
      where: { tenantId },
      select: { aiPaused: true },
    });

    const paused = config?.aiPaused ?? false;
    await this.cacheService.set(
      CACHE_KEYS.TOKEN_PAUSED(tenantId),
      String(paused),
      CACHE_TTL.TOKEN_PAUSED,
    );
    return paused;
  }

  async isModelAllowed(tenantId: string, model: string): Promise<boolean> {
    const config = await this.getEffectiveConfig(tenantId);
    if (!config) return true; // No config = all models allowed

    const allowedModels = config.effectiveAllowedModels as string[];
    if (!allowedModels || allowedModels.length === 0) return true;
    return allowedModels.includes(model);
  }

  // ===========================================================================
  // Analytics (admin dashboard)
  // ===========================================================================

  async getTenantUsage(tenantId: string, periodStart?: string, periodEnd?: string): Promise<TenantTokenUsageResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const config = await this.prisma.tenantTokenConfig.findUnique({
      where: { tenantId },
      include: { tokenTier: true },
    });

    const now = new Date();
    const start = periodStart ? new Date(periodStart) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = periodEnd ? new Date(periodEnd) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const summary = await this.prisma.tokenUsageSummary.findFirst({
      where: {
        tenantId,
        periodStart: { gte: start },
        periodEnd: { lte: end },
      },
      orderBy: { periodStart: 'desc' },
    });

    const effectiveLimit = config
      ? (config.monthlyTokenOverride ?? config.tokenTier.monthlyTokenLimit) + config.bonusTokens
      : -1;

    const currentUsage = summary?.totalTokensUsed ?? await this.getCurrentUsageFromDb(tenantId, start, end);

    return {
      tenantId,
      tenantName: tenant.name,
      tierName: config?.tokenTier.name ?? 'No tier assigned',
      currentUsage,
      effectiveLimit,
      bonusTokens: config?.bonusTokens ?? 0,
      percentUsed: effectiveLimit > 0 ? (currentUsage / effectiveLimit) * 100 : 0,
      aiPaused: config?.aiPaused ?? false,
      usageByOperation: (summary?.usageByOperation as Record<string, number>) ?? {},
      usageByModel: (summary?.usageByModel as Record<string, number>) ?? {},
    };
  }

  async getAllTenantsUsage(query: TokenUsageQueryDto): Promise<{
    data: TenantTokenUsageResponse[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        select: { id: true, name: true, tokenConfig: { include: { tokenTier: true } } },
        skip: offset,
        take: limit,
        orderBy: { name: 'asc' },
      }),
      this.prisma.tenant.count({ where }),
    ]);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const data: TenantTokenUsageResponse[] = await Promise.all(
      tenants.map(async (tenant) => {
        const config = tenant.tokenConfig;
        const currentUsage = await this.getCurrentUsageFromDb(tenant.id, monthStart, monthEnd);
        const effectiveLimit = config
          ? ((config.monthlyTokenOverride ?? config.tokenTier.monthlyTokenLimit) + config.bonusTokens)
          : -1;

        return {
          tenantId: tenant.id,
          tenantName: tenant.name,
          tierName: config?.tokenTier.name ?? 'No tier assigned',
          currentUsage,
          effectiveLimit,
          bonusTokens: config?.bonusTokens ?? 0,
          percentUsed: effectiveLimit > 0 ? (currentUsage / effectiveLimit) * 100 : 0,
          aiPaused: config?.aiPaused ?? false,
          usageByOperation: {},
          usageByModel: {},
        };
      }),
    );

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getUsageTrends(tenantId: string, days: number = 30): Promise<UsageTrendResponse[]> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await this.prisma.$queryRawUnsafe<
      Array<{ date: string; tokens_used: bigint; operation_type: string }>
    >(
      `SELECT DATE(created_at) as date, SUM(tokens_used)::bigint as tokens_used, operation_type
       FROM token_usage_records
       WHERE tenant_id = $1::uuid AND created_at >= $2 AND created_at <= $3
       GROUP BY DATE(created_at), operation_type
       ORDER BY date ASC`,
      tenantId,
      startDate,
      endDate,
    );

    // Group by date
    const dateMap = new Map<string, { tokensUsed: number; operationBreakdown: Record<string, number> }>();
    for (const record of records) {
      const dateStr = String(record.date);
      if (!dateMap.has(dateStr)) {
        dateMap.set(dateStr, { tokensUsed: 0, operationBreakdown: {} });
      }
      const entry = dateMap.get(dateStr)!;
      const tokens = Number(record.tokens_used);
      entry.tokensUsed += tokens;
      entry.operationBreakdown[record.operation_type] = (entry.operationBreakdown[record.operation_type] ?? 0) + tokens;
    }

    return Array.from(dateMap.entries()).map(([date, data]) => ({
      date,
      tokensUsed: data.tokensUsed,
      operationBreakdown: data.operationBreakdown,
    }));
  }

  async getTierDistribution(): Promise<TierDistributionResponse[]> {
    const tiers = await this.prisma.tokenTier.findMany({
      include: { _count: { select: { tenantConfigs: true } } },
      orderBy: { name: 'asc' },
    });

    return tiers.map((tier) => ({
      tierName: tier.name,
      count: tier._count.tenantConfigs,
    }));
  }

  async getOverview(): Promise<TokenGovernanceOverviewResponse> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalTenants, tenantsWithConfig, pausedTenants] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.tenantTokenConfig.count(),
      this.prisma.tenantTokenConfig.count({ where: { aiPaused: true } }),
    ]);

    // Get total tokens used this month
    const usageResult = await this.prisma.$queryRawUnsafe<[{ total: bigint }]>(
      `SELECT COALESCE(SUM(tokens_used), 0)::bigint as total FROM token_usage_records WHERE created_at >= $1`,
      monthStart,
    );
    const totalTokensUsedThisMonth = Number(usageResult[0]?.total ?? 0);

    // Top consumers
    const topConsumersRaw = await this.prisma.$queryRawUnsafe<
      Array<{ tenant_id: string; tokens_used: bigint }>
    >(
      `SELECT tenant_id, SUM(tokens_used)::bigint as tokens_used
       FROM token_usage_records
       WHERE created_at >= $1
       GROUP BY tenant_id
       ORDER BY tokens_used DESC
       LIMIT 10`,
      monthStart,
    );

    const topConsumerTenantIds = topConsumersRaw.map((r) => r.tenant_id);
    const topConsumerTenants = topConsumerTenantIds.length > 0
      ? await this.prisma.tenant.findMany({
          where: { id: { in: topConsumerTenantIds } },
          select: { id: true, name: true, tokenConfig: { include: { tokenTier: true } } },
        })
      : [];

    // Build a Map for O(1) lookup instead of O(n^2) .find() in loop
    const tenantMap = new Map(topConsumerTenants.map((t) => [t.id, t]));

    const topConsumers = topConsumersRaw.map((raw) => {
      const tenant = tenantMap.get(raw.tenant_id);
      const config = tenant?.tokenConfig;
      const effectiveLimit = config
        ? (config.monthlyTokenOverride ?? config.tokenTier.monthlyTokenLimit) + config.bonusTokens
        : -1;
      const tokensUsed = Number(raw.tokens_used);

      return {
        tenantId: raw.tenant_id,
        tenantName: tenant?.name ?? 'Unknown',
        tokensUsed,
        percentUsed: effectiveLimit > 0 ? (tokensUsed / effectiveLimit) * 100 : 0,
      };
    });

    // Tenants near limit (>80% usage)
    const tenantsNearLimit = topConsumers.filter((t) => t.percentUsed > 80).length;

    // Average usage percent
    const configuredConsumers = topConsumers.filter((t) => t.percentUsed > 0);
    const averageUsagePercent = configuredConsumers.length > 0
      ? configuredConsumers.reduce((sum, t) => sum + t.percentUsed, 0) / configuredConsumers.length
      : 0;

    return {
      totalTenants,
      tenantsWithConfig,
      totalTokensUsedThisMonth,
      averageUsagePercent,
      pausedTenants,
      tenantsNearLimit,
      topConsumers,
      recentAlerts: [], // Would be populated from a dedicated alerts table in production
    };
  }

  // ===========================================================================
  // Internal Helpers
  // ===========================================================================

  private async getEffectiveConfig(tenantId: string): Promise<{
    effectiveMonthlyLimit: number;
    effectivePerInteractionCap: number;
    effectiveAllowedModels: unknown;
    enforcementMode: string;
    alertThresholds: unknown;
    bonusTokens: number;
    aiPaused: boolean;
  } | null> {
    // Check cache
    const cached = await this.cacheService.get(CACHE_KEYS.TOKEN_CONFIG(tenantId));
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // Invalid cache, fall through to DB
      }
    }

    const config = await this.prisma.tenantTokenConfig.findUnique({
      where: { tenantId },
      include: { tokenTier: true },
    });

    if (!config) return null;

    const effective = {
      effectiveMonthlyLimit: config.monthlyTokenOverride ?? config.tokenTier.monthlyTokenLimit,
      effectivePerInteractionCap: config.perInteractionOverride ?? config.tokenTier.perInteractionCap,
      effectiveAllowedModels: config.allowedModelsOverride ?? config.tokenTier.allowedModels,
      enforcementMode: config.tokenTier.enforcementMode,
      alertThresholds: config.tokenTier.alertThresholds,
      bonusTokens: config.bonusTokens,
      aiPaused: config.aiPaused,
    };

    await this.cacheService.set(
      CACHE_KEYS.TOKEN_CONFIG(tenantId),
      JSON.stringify(effective),
      CACHE_TTL.TOKEN_CONFIG,
    );

    return effective;
  }

  private async getCurrentUsage(tenantId: string): Promise<number> {
    const yearMonth = this.getCurrentYearMonth();
    const usageKey = CACHE_KEYS.TOKEN_USAGE(tenantId, yearMonth);

    const cached = await this.cacheService.get(usageKey);
    if (cached) return parseInt(cached, 10);

    // Fall back to DB
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const usage = await this.getCurrentUsageFromDb(tenantId, monthStart, monthEnd);

    // Populate cache
    await this.cacheService.set(usageKey, String(usage), CACHE_TTL.TOKEN_USAGE);

    return usage;
  }

  private async getCurrentUsageFromDb(tenantId: string, start: Date, end: Date): Promise<number> {
    const result = await this.prisma.$queryRawUnsafe<[{ total: bigint }]>(
      `SELECT COALESCE(SUM(tokens_used), 0)::bigint as total
       FROM token_usage_records
       WHERE tenant_id = $1::uuid AND created_at >= $2 AND created_at <= $3`,
      tenantId,
      start,
      end,
    );
    return Number(result[0]?.total ?? 0);
  }

  private async updateMonthlySummary(
    tenantId: string,
    yearMonth: string,
    tokensUsed: number,
    operationType: string,
    model?: string,
  ): Promise<void> {
    try {
      const [year, month] = yearMonth.split('-').map(Number);
      const periodStart = new Date(year, month - 1, 1);
      const periodEnd = new Date(year, month, 0);

      const existing = await this.prisma.tokenUsageSummary.findUnique({
        where: { tenantId_periodStart: { tenantId, periodStart } },
      });

      if (existing) {
        const usageByOp = (existing.usageByOperation as Record<string, number>) || {};
        usageByOp[operationType] = (usageByOp[operationType] ?? 0) + tokensUsed;

        const usageByModel = (existing.usageByModel as Record<string, number>) || {};
        const modelKey = model || 'unknown';
        usageByModel[modelKey] = (usageByModel[modelKey] ?? 0) + tokensUsed;

        await this.prisma.tokenUsageSummary.update({
          where: { id: existing.id },
          data: {
            totalTokensUsed: { increment: tokensUsed },
            usageByOperation: usageByOp,
            usageByModel: usageByModel,
          },
        });
      } else {
        await this.prisma.tokenUsageSummary.create({
          data: {
            tenantId,
            periodStart,
            periodEnd,
            totalTokensUsed: tokensUsed,
            usageByOperation: { [operationType]: tokensUsed },
            usageByModel: { [model || 'unknown']: tokensUsed },
          },
        });
      }
    } catch (error) {
      this.logger.warn(`Failed to update monthly summary: ${error}`);
    }
  }

  private async checkAndFireAlerts(tenantId: string, yearMonth: string): Promise<void> {
    try {
      const config = await this.getEffectiveConfig(tenantId);
      if (!config || config.effectiveMonthlyLimit === -1) return;

      const currentUsage = await this.getCurrentUsage(tenantId);
      const effectiveLimit = config.effectiveMonthlyLimit + config.bonusTokens;
      const percentUsed = (currentUsage / effectiveLimit) * 100;

      const thresholds = (config.alertThresholds as number[]) || [80, 90, 95];
      const alertsKey = CACHE_KEYS.TOKEN_ALERTS(tenantId, yearMonth);
      const firedThresholds = await this.cacheService.smembers(alertsKey);

      for (const threshold of thresholds) {
        if (percentUsed >= threshold && !firedThresholds.includes(String(threshold))) {
          await this.cacheService.sadd(alertsKey, String(threshold));
          await this.cacheService.expireSet(alertsKey, CACHE_TTL.TOKEN_ALERTS);

          // Broadcast WebSocket event
          this.realtimeService.broadcast('token_governance.threshold_reached', {
            tenantId,
            threshold,
            percentUsed,
            currentUsage,
            effectiveLimit,
          });

          // Update last alert threshold in summary
          await this.prisma.tokenUsageSummary.updateMany({
            where: {
              tenantId,
              periodStart: { gte: new Date(yearMonth + '-01') },
            },
            data: { lastAlertThreshold: threshold },
          });

          // Audit log
          await this.auditService.create({
            action: AuditAction.UPDATE,
            resource: AuditResource.TOKEN_GOVERNANCE,
            requestPath: '/internal/token-governance/alert',
            requestMethod: 'SYSTEM',
            metadata: {
              tenantId,
              threshold,
              percentUsed,
              currentUsage,
              effectiveLimit,
              event: 'threshold_reached',
            },
          });

          this.logger.warn(
            `Token governance alert: tenant ${tenantId} reached ${threshold}% usage (${currentUsage}/${effectiveLimit})`,
          );

          if (percentUsed >= 100) {
            this.realtimeService.broadcast('token_governance.limit_exceeded', {
              tenantId,
              percentUsed,
              enforcementMode: config.enforcementMode,
            });
          }
        }
      }
    } catch (error) {
      this.logger.warn(`Failed to check alerts: ${error}`);
    }
  }

  private getCurrentYearMonth(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private mapTierResponse(tier: TokenTierWithCount): TokenTierResponse {
    return {
      id: tier.id,
      name: tier.name,
      description: tier.description,
      monthlyTokenLimit: tier.monthlyTokenLimit,
      perInteractionCap: tier.perInteractionCap,
      allowedModels: tier.allowedModels as string[],
      enforcementMode: tier.enforcementMode as 'hard' | 'soft',
      alertThresholds: tier.alertThresholds as number[],
      active: tier.active,
      tenantCount: tier._count?.tenantConfigs,
      createdAt: tier.createdAt,
      updatedAt: tier.updatedAt,
    };
  }

  private mapConfigResponse(config: TenantTokenConfigWithTier): TenantTokenConfigResponse {
    const tier = config.tokenTier;
    return {
      id: config.id,
      tenantId: config.tenantId,
      tokenTierId: config.tokenTierId,
      tierName: tier.name,
      monthlyTokenOverride: config.monthlyTokenOverride,
      perInteractionOverride: config.perInteractionOverride,
      allowedModelsOverride: config.allowedModelsOverride as string[] | null,
      aiPaused: config.aiPaused,
      pausedAt: config.pausedAt,
      pausedBy: config.pausedBy ?? null,
      pauseReason: config.pauseReason ?? null,
      bonusTokens: config.bonusTokens ?? 0,
      effectiveMonthlyLimit: config.monthlyTokenOverride ?? tier.monthlyTokenLimit,
      effectivePerInteractionCap: config.perInteractionOverride ?? tier.perInteractionCap,
      effectiveAllowedModels: (config.allowedModelsOverride ?? tier.allowedModels) as string[],
      createdAt: config.createdAt,
      updatedAt: config.updatedAt,
    };
  }

  // ===========================================================================
  // Token Estimation Helper (used by AI services)
  // ===========================================================================

  /**
   * Language-specific character-to-token ratios
   */
  private readonly charRatios: Record<string, number> = {
    en: 4.0, // English baseline
    de: 3.5, // German: compound words = more tokens per char
    es: 4.5, // Spanish: more vowels = fewer tokens per char
    it: 4.0, // Italian: similar to English
  };

  /**
   * Operation type multipliers for token estimation
   */
  private readonly operationMultipliers: Record<string, number> = {
    classify_intent: 0.2,
    analyze_sentiment: 0.3,
    extract_entities: 0.5,
    generate_response: 2.0,
    full_analysis: 3.0,
    multi_agent_analysis: 5.0,
  };

  /**
   * Estimate tokens for a given text, operation type, and optional language
   * @param text - The text to estimate tokens for
   * @param operationType - The type of AI operation
   * @param language - Optional language code for more accurate estimation
   */
  estimateTokens(text: string, operationType: string, language?: string): number {
    const ratio = this.charRatios[language || 'en'] ?? 4.0;
    const baseTokens = Math.ceil(text.length / ratio);
    const multiplier = this.operationMultipliers[operationType] ?? 1.0;
    return Math.ceil(baseTokens * multiplier);
  }
}
