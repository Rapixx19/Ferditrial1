import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { TokenGovernanceService } from './token-governance.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { CacheService } from '../cache/cache.service.js';
import { AuditService } from '../audit/audit.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { MetricsService } from '../metrics/metrics.service.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const ADMIN_USER_ID = 'admin-user-123';
const TENANT_ID = 'tenant-123';
const TIER_ID = 'tier-123';

const mockTokenTier = {
  id: TIER_ID,
  name: 'Professional',
  description: 'Professional tier',
  monthlyTokenLimit: 2_000_000,
  perInteractionCap: 8_000,
  allowedModels: ['gpt-4o-mini', 'gpt-4o'],
  enforcementMode: 'hard',
  alertThresholds: [80, 90, 95],
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  _count: { tenantConfigs: 2 },
};

const mockTenantTokenConfig = {
  id: 'config-123',
  tenantId: TENANT_ID,
  tokenTierId: TIER_ID,
  monthlyTokenOverride: null,
  perInteractionOverride: null,
  allowedModelsOverride: null,
  aiPaused: false,
  pausedAt: null,
  pausedBy: null,
  pauseReason: null,
  bonusTokens: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
  tokenTier: mockTokenTier,
};

const mockTenant = {
  id: TENANT_ID,
  name: 'Test Business',
  tokenConfig: mockTenantTokenConfig,
};

// ============================================================================
// TEST SUITE
// ============================================================================

describe('TokenGovernanceService', () => {
  let service: TokenGovernanceService;
  let prisma: any;
  let cacheService: any;
  let auditService: any;
  let realtimeService: any;
  let metricsService: any;

  beforeEach(async () => {
    const mockPrisma = {
      tokenTier: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      tenantTokenConfig: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      tenant: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      tokenUsageRecord: {
        create: jest.fn(),
      },
      tokenUsageSummary: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $queryRawUnsafe: jest.fn(),
    };

    const mockCacheService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(true),
      setWithExpiry: jest.fn().mockResolvedValue(true),
      del: jest.fn().mockResolvedValue(1),
      exists: jest.fn().mockResolvedValue(false),
      expire: jest.fn().mockResolvedValue(true),
      ttl: jest.fn().mockResolvedValue(-1),
      keys: jest.fn().mockResolvedValue([]),
      incr: jest.fn().mockResolvedValue(1),
      sadd: jest.fn().mockResolvedValue(1),
      smembers: jest.fn().mockResolvedValue([]),
      srem: jest.fn().mockResolvedValue(1),
      expireSet: jest.fn().mockResolvedValue(true),
      delSet: jest.fn().mockResolvedValue(1),
      setNX: jest.fn().mockResolvedValue(true),
      isConnected: jest.fn().mockReturnValue(true),
      ping: jest.fn().mockResolvedValue(true),
    };

    const mockAuditService = {
      create: jest.fn().mockResolvedValue(undefined),
    };

    const mockRealtimeService = {
      broadcast: jest.fn(),
    };

    const mockMetricsService = {
      tokenUsageTotal: { inc: jest.fn() },
      tokenLimitChecksTotal: { inc: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TokenGovernanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CacheService, useValue: mockCacheService },
        { provide: AuditService, useValue: mockAuditService },
        { provide: RealtimeService, useValue: mockRealtimeService },
        { provide: MetricsService, useValue: mockMetricsService },
      ],
    }).compile();

    service = module.get<TokenGovernanceService>(TokenGovernanceService);
    prisma = module.get(PrismaService);
    cacheService = module.get(CacheService);
    auditService = module.get(AuditService);
    realtimeService = module.get(RealtimeService);
    metricsService = module.get(MetricsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================================================
  // TIER CRUD
  // ==========================================================================

  describe('createTier', () => {
    it('should create a new token tier', async () => {
      prisma.tokenTier.create.mockResolvedValue(mockTokenTier);

      const result = await service.createTier(
        {
          name: 'Professional',
          description: 'Professional tier',
          monthlyTokenLimit: 2_000_000,
          perInteractionCap: 8_000,
          allowedModels: ['gpt-4o-mini', 'gpt-4o'],
          enforcementMode: 'hard',
          alertThresholds: [80, 90, 95],
        },
        ADMIN_USER_ID,
      );

      expect(result.id).toBe(TIER_ID);
      expect(result.name).toBe('Professional');
      expect(result.monthlyTokenLimit).toBe(2_000_000);
      expect(result.enforcementMode).toBe('hard');
      expect(auditService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: ADMIN_USER_ID,
          resource: 'token_governance',
        }),
      );
    });
  });

  describe('updateTier', () => {
    it('should update an existing tier', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(mockTokenTier);
      prisma.tokenTier.update.mockResolvedValue({
        ...mockTokenTier,
        name: 'Pro Plus',
      });
      prisma.tenantTokenConfig.findMany.mockResolvedValue([
        { tenantId: TENANT_ID },
      ]);

      const result = await service.updateTier(
        TIER_ID,
        { name: 'Pro Plus' },
        ADMIN_USER_ID,
      );

      expect(result.name).toBe('Pro Plus');
      expect(cacheService.del).toHaveBeenCalled();
      expect(auditService.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent tier', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(null);

      await expect(
        service.updateTier('non-existent', { name: 'New Name' }, ADMIN_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteTier', () => {
    it('should delete a tier with no assigned tenants', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue({
        ...mockTokenTier,
        _count: { tenantConfigs: 0 },
      });
      prisma.tokenTier.delete.mockResolvedValue(undefined);

      await expect(
        service.deleteTier(TIER_ID, ADMIN_USER_ID),
      ).resolves.not.toThrow();
      expect(prisma.tokenTier.delete).toHaveBeenCalledWith({
        where: { id: TIER_ID },
      });
    });

    it('should throw BadRequestException when tier has assigned tenants', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(mockTokenTier);

      await expect(
        service.deleteTier(TIER_ID, ADMIN_USER_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException for non-existent tier', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteTier('non-existent', ADMIN_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('listTiers', () => {
    it('should return all tiers', async () => {
      prisma.tokenTier.findMany.mockResolvedValue([mockTokenTier]);

      const result = await service.listTiers();

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Professional');
      expect(result[0].tenantCount).toBe(2);
    });
  });

  describe('getTier', () => {
    it('should return a tier by ID', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(mockTokenTier);

      const result = await service.getTier(TIER_ID);

      expect(result.id).toBe(TIER_ID);
      expect(result.name).toBe('Professional');
    });

    it('should throw NotFoundException for non-existent tier', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(null);

      await expect(service.getTier('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ==========================================================================
  // TENANT CONFIG
  // ==========================================================================

  describe('assignTierToTenant', () => {
    it('should assign a tier to a tenant', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(mockTokenTier);
      prisma.tenant.findUnique.mockResolvedValue(mockTenant);
      prisma.tenantTokenConfig.upsert.mockResolvedValue(mockTenantTokenConfig);

      const result = await service.assignTierToTenant(
        TENANT_ID,
        { tokenTierId: TIER_ID },
        ADMIN_USER_ID,
      );

      expect(result.tenantId).toBe(TENANT_ID);
      expect(result.tokenTierId).toBe(TIER_ID);
      expect(result.tierName).toBe('Professional');
      expect(cacheService.del).toHaveBeenCalled();
      expect(auditService.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent tier', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(null);

      await expect(
        service.assignTierToTenant(
          TENANT_ID,
          { tokenTierId: 'non-existent' },
          ADMIN_USER_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException for non-existent tenant', async () => {
      prisma.tokenTier.findUnique.mockResolvedValue(mockTokenTier);
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.assignTierToTenant(
          'non-existent',
          { tokenTierId: TIER_ID },
          ADMIN_USER_ID,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('pauseAiForTenant', () => {
    it('should pause AI for a tenant', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(mockTenantTokenConfig);
      prisma.tenantTokenConfig.update.mockResolvedValue({
        ...mockTenantTokenConfig,
        aiPaused: true,
      });

      await service.pauseAiForTenant(TENANT_ID, 'Testing pause', ADMIN_USER_ID);

      expect(prisma.tenantTokenConfig.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: TENANT_ID },
          data: expect.objectContaining({
            aiPaused: true,
            pauseReason: 'Testing pause',
          }),
        }),
      );
      expect(cacheService.set).toHaveBeenCalled();
      expect(realtimeService.broadcast).toHaveBeenCalledWith(
        'token_governance.ai_paused',
        expect.objectContaining({ tenantId: TENANT_ID }),
      );
      expect(auditService.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      await expect(
        service.pauseAiForTenant(TENANT_ID, 'Testing', ADMIN_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('resumeAiForTenant', () => {
    it('should resume AI for a tenant', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue({
        ...mockTenantTokenConfig,
        aiPaused: true,
      });
      prisma.tenantTokenConfig.update.mockResolvedValue(mockTenantTokenConfig);

      await service.resumeAiForTenant(TENANT_ID, ADMIN_USER_ID);

      expect(prisma.tenantTokenConfig.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: TENANT_ID },
          data: expect.objectContaining({
            aiPaused: false,
            pausedAt: null,
            pausedBy: null,
            pauseReason: null,
          }),
        }),
      );
      expect(realtimeService.broadcast).toHaveBeenCalledWith(
        'token_governance.ai_resumed',
        expect.objectContaining({ tenantId: TENANT_ID }),
      );
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      await expect(
        service.resumeAiForTenant(TENANT_ID, ADMIN_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('addBonusTokens', () => {
    it('should add bonus tokens to a tenant', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(mockTenantTokenConfig);
      prisma.tenantTokenConfig.update.mockResolvedValue({
        ...mockTenantTokenConfig,
        bonusTokens: 50_000,
      });

      await service.addBonusTokens(TENANT_ID, 50_000, ADMIN_USER_ID);

      expect(prisma.tenantTokenConfig.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenantId: TENANT_ID },
          data: { bonusTokens: { increment: 50_000 } },
        }),
      );
      expect(cacheService.del).toHaveBeenCalled();
      expect(auditService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({
            amount: 50_000,
            action: 'add_bonus_tokens',
          }),
        }),
      );
    });

    it('should throw NotFoundException when config not found', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      await expect(
        service.addBonusTokens(TENANT_ID, 50_000, ADMIN_USER_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getTenantConfig', () => {
    it('should return config when it exists', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(mockTenantTokenConfig);

      const result = await service.getTenantConfig(TENANT_ID);

      expect(result).not.toBeNull();
      expect(result!.tenantId).toBe(TENANT_ID);
      expect(result!.tierName).toBe('Professional');
    });

    it('should return null when no config exists', async () => {
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      const result = await service.getTenantConfig(TENANT_ID);

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // USAGE TRACKING
  // ==========================================================================

  describe('checkLimits', () => {
    it('should allow when no config exists (no enforcement)', async () => {
      // getEffectiveConfig returns null → no enforcement
      cacheService.get.mockResolvedValue(null);
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      const result = await service.checkLimits(TENANT_ID, 1000);

      expect(result.allowed).toBe(true);
      expect(result.effectiveLimit).toBe(-1);
      expect(result.aiPaused).toBe(false);
    });

    it('should block when AI is paused', async () => {
      const pausedConfig = JSON.stringify({
        effectiveMonthlyLimit: 2_000_000,
        effectivePerInteractionCap: 8_000,
        effectiveAllowedModels: ['gpt-4o-mini'],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        bonusTokens: 0,
        aiPaused: true,
      });
      cacheService.get.mockResolvedValue(pausedConfig);

      const result = await service.checkLimits(TENANT_ID, 1000);

      expect(result.allowed).toBe(false);
      expect(result.aiPaused).toBe(true);
      expect(metricsService.tokenLimitChecksTotal.inc).toHaveBeenCalledWith({
        result: 'paused',
      });
    });

    it('should block when per-interaction cap is exceeded', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: 2_000_000,
        effectivePerInteractionCap: 8_000,
        effectiveAllowedModels: ['gpt-4o-mini'],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get.mockResolvedValue(config);

      const result = await service.checkLimits(TENANT_ID, 10_000);

      expect(result.allowed).toBe(false);
      expect(result.warningMessage).toContain('per-interaction cap');
      expect(metricsService.tokenLimitChecksTotal.inc).toHaveBeenCalledWith({
        result: 'hard_blocked',
      });
    });

    it('should allow unlimited tiers without checking usage', async () => {
      const unlimitedConfig = JSON.stringify({
        effectiveMonthlyLimit: -1,
        effectivePerInteractionCap: 32_000,
        effectiveAllowedModels: [],
        enforcementMode: 'soft',
        alertThresholds: [],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get.mockResolvedValue(unlimitedConfig);

      const result = await service.checkLimits(TENANT_ID, 5000);

      expect(result.allowed).toBe(true);
      expect(result.effectiveLimit).toBe(-1);
      expect(metricsService.tokenLimitChecksTotal.inc).toHaveBeenCalledWith({
        result: 'allowed',
      });
    });

    it('should hard-block when monthly limit exceeded in hard mode', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: 100000,
        effectivePerInteractionCap: 8000,
        effectiveAllowedModels: [],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get
        .mockResolvedValueOnce(config) // getEffectiveConfig
        .mockResolvedValueOnce('99500'); // getCurrentUsage

      const result = await service.checkLimits(TENANT_ID, 1000);

      expect(result.allowed).toBe(false);
      expect(result.enforcementMode).toBe('hard');
      expect(result.warningMessage).toBe('Monthly token limit exceeded');
    });

    it('should soft-allow when monthly limit exceeded in soft mode', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: 100000,
        effectivePerInteractionCap: 8000,
        effectiveAllowedModels: [],
        enforcementMode: 'soft',
        alertThresholds: [80, 90, 95],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get
        .mockResolvedValueOnce(config) // getEffectiveConfig
        .mockResolvedValueOnce('99500'); // getCurrentUsage

      const result = await service.checkLimits(TENANT_ID, 1000);

      expect(result.allowed).toBe(true);
      expect(result.enforcementMode).toBe('soft');
      expect(result.warningMessage).toContain('soft enforcement');
      expect(metricsService.tokenLimitChecksTotal.inc).toHaveBeenCalledWith({
        result: 'soft_exceeded',
      });
    });

    it('should allow when under the limit', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: 2_000_000,
        effectivePerInteractionCap: 8_000,
        effectiveAllowedModels: [],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get
        .mockResolvedValueOnce(config) // getEffectiveConfig
        .mockResolvedValueOnce('500000'); // getCurrentUsage

      const result = await service.checkLimits(TENANT_ID, 1000);

      expect(result.allowed).toBe(true);
      expect(result.currentUsage).toBe(500_000);
      expect(result.effectiveLimit).toBe(2_000_000);
      expect(result.percentUsed).toBeCloseTo(25, 0);
      expect(metricsService.tokenLimitChecksTotal.inc).toHaveBeenCalledWith({
        result: 'allowed',
      });
    });

    it('should account for bonus tokens in the effective limit', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: 100_000,
        effectivePerInteractionCap: 8_000,
        effectiveAllowedModels: [],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        bonusTokens: 50_000,
        aiPaused: false,
      });
      cacheService.get
        .mockResolvedValueOnce(config) // getEffectiveConfig
        .mockResolvedValueOnce('120000'); // getCurrentUsage

      const result = await service.checkLimits(TENANT_ID, 1000);

      // effectiveLimit = 100_000 + 50_000 = 150_000
      // currentUsage (120_000) + estimated (1_000) = 121_000 < 150_000 → allowed
      expect(result.allowed).toBe(true);
      expect(result.effectiveLimit).toBe(150_000);
    });
  });

  describe('isAiPaused', () => {
    it('should return true from cache', async () => {
      cacheService.get.mockResolvedValue('true');

      const result = await service.isAiPaused(TENANT_ID);

      expect(result).toBe(true);
      expect(prisma.tenantTokenConfig.findUnique).not.toHaveBeenCalled();
    });

    it('should return false from cache', async () => {
      cacheService.get.mockResolvedValue('false');

      const result = await service.isAiPaused(TENANT_ID);

      expect(result).toBe(false);
    });

    it('should fall back to DB on cache miss', async () => {
      cacheService.get.mockResolvedValue(null);
      prisma.tenantTokenConfig.findUnique.mockResolvedValue({
        aiPaused: true,
      });

      const result = await service.isAiPaused(TENANT_ID);

      expect(result).toBe(true);
      expect(cacheService.set).toHaveBeenCalled();
    });

    it('should return false when no config exists', async () => {
      cacheService.get.mockResolvedValue(null);
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      const result = await service.isAiPaused(TENANT_ID);

      expect(result).toBe(false);
    });
  });

  describe('isModelAllowed', () => {
    it('should return true when no config exists', async () => {
      cacheService.get.mockResolvedValue(null);
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      const result = await service.isModelAllowed(TENANT_ID, 'gpt-4o');

      expect(result).toBe(true);
    });

    it('should return true when model is in allowed list', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: 2_000_000,
        effectivePerInteractionCap: 8_000,
        effectiveAllowedModels: ['gpt-4o-mini', 'gpt-4o'],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get.mockResolvedValue(config);

      const result = await service.isModelAllowed(TENANT_ID, 'gpt-4o');

      expect(result).toBe(true);
    });

    it('should return false when model is not in allowed list', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: 2_000_000,
        effectivePerInteractionCap: 8_000,
        effectiveAllowedModels: ['gpt-4o-mini'],
        enforcementMode: 'hard',
        alertThresholds: [80, 90, 95],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get.mockResolvedValue(config);

      const result = await service.isModelAllowed(TENANT_ID, 'claude-3-opus');

      expect(result).toBe(false);
    });

    it('should return true when allowed models list is empty (all allowed)', async () => {
      const config = JSON.stringify({
        effectiveMonthlyLimit: -1,
        effectivePerInteractionCap: 32_000,
        effectiveAllowedModels: [],
        enforcementMode: 'soft',
        alertThresholds: [],
        bonusTokens: 0,
        aiPaused: false,
      });
      cacheService.get.mockResolvedValue(config);

      const result = await service.isModelAllowed(TENANT_ID, 'any-model');

      expect(result).toBe(true);
    });
  });

  describe('recordTokenUsage', () => {
    it('should record usage in DB and cache', async () => {
      prisma.tokenUsageRecord.create.mockResolvedValue({});
      prisma.tokenUsageSummary.findUnique.mockResolvedValue(null);
      prisma.tokenUsageSummary.create.mockResolvedValue({});
      // No config → no alerts
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      await service.recordTokenUsage(TENANT_ID, 'classify_intent', 500, 'gpt-4o-mini', 150);

      expect(prisma.tokenUsageRecord.create).toHaveBeenCalledWith({
        data: {
          tenantId: TENANT_ID,
          operationType: 'classify_intent',
          tokensUsed: 500,
          model: 'gpt-4o-mini',
          durationMs: 150,
        },
      });
      expect(cacheService.set).toHaveBeenCalled();
      expect(metricsService.tokenUsageTotal.inc).toHaveBeenCalledWith(
        { tenant_id: TENANT_ID, operation_type: 'classify_intent', model: 'gpt-4o-mini' },
        500,
      );
    });

    it('should increment existing cache counter', async () => {
      cacheService.exists.mockResolvedValue(true);
      prisma.tokenUsageRecord.create.mockResolvedValue({});
      prisma.tokenUsageSummary.findUnique.mockResolvedValue(null);
      prisma.tokenUsageSummary.create.mockResolvedValue({});
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(null);

      await service.recordTokenUsage(TENANT_ID, 'generate_response', 100, 'gpt-4o');

      expect(cacheService.incr).toHaveBeenCalled();
      expect(cacheService.set).not.toHaveBeenCalledWith(
        expect.stringContaining('tokens:usage'),
        expect.any(String),
        expect.any(Number),
      );
    });
  });

  // ==========================================================================
  // TOKEN ESTIMATION
  // ==========================================================================

  describe('estimateTokens', () => {
    it('should estimate tokens for classify_intent (low multiplier)', () => {
      const text = 'Hello, I want to book an appointment'; // 36 chars
      const result = service.estimateTokens(text, 'classify_intent');

      // ceil(36/4) * 0.2 = 9 * 0.2 = 1.8 → ceil = 2
      expect(result).toBe(2);
    });

    it('should estimate tokens for generate_response (high multiplier)', () => {
      const text = 'Hello, I want to book an appointment'; // 36 chars
      const result = service.estimateTokens(text, 'generate_response');

      // ceil(36/4) * 2.0 = 9 * 2.0 = 18
      expect(result).toBe(18);
    });

    it('should estimate tokens for multi_agent_analysis (highest multiplier)', () => {
      const text = 'A'.repeat(400); // 400 chars
      const result = service.estimateTokens(text, 'multi_agent_analysis');

      // ceil(400/4) * 5.0 = 100 * 5.0 = 500
      expect(result).toBe(500);
    });

    it('should use 1.0 multiplier for unknown operation types', () => {
      const text = 'A'.repeat(100); // 100 chars
      const result = service.estimateTokens(text, 'unknown_operation');

      // ceil(100/4) * 1.0 = 25
      expect(result).toBe(25);
    });
  });

  // ==========================================================================
  // ANALYTICS
  // ==========================================================================

  describe('getTenantUsage', () => {
    it('should return tenant usage data', async () => {
      prisma.tenant.findUnique.mockResolvedValue({ name: 'Test Business' });
      prisma.tenantTokenConfig.findUnique.mockResolvedValue(mockTenantTokenConfig);
      prisma.tokenUsageSummary.findFirst.mockResolvedValue({
        totalTokensUsed: 500_000,
        usageByOperation: { classify_intent: 200_000, generate_response: 300_000 },
        usageByModel: { 'gpt-4o': 500_000 },
      });

      const result = await service.getTenantUsage(TENANT_ID);

      expect(result.tenantId).toBe(TENANT_ID);
      expect(result.tenantName).toBe('Test Business');
      expect(result.tierName).toBe('Professional');
      expect(result.currentUsage).toBe(500_000);
      expect(result.effectiveLimit).toBe(2_000_000);
      expect(result.percentUsed).toBeCloseTo(25, 0);
    });

    it('should throw NotFoundException for non-existent tenant', async () => {
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.getTenantUsage('non-existent'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getOverview', () => {
    it('should return governance overview', async () => {
      prisma.tenant.count.mockResolvedValue(10);
      prisma.tenantTokenConfig.count
        .mockResolvedValueOnce(8) // tenantsWithConfig
        .mockResolvedValueOnce(1); // pausedTenants
      prisma.$queryRawUnsafe
        .mockResolvedValueOnce([{ total: BigInt(5_000_000) }]) // total tokens
        .mockResolvedValueOnce([]); // top consumers
      prisma.tenant.findMany.mockResolvedValue([]);

      const result = await service.getOverview();

      expect(result.totalTenants).toBe(10);
      expect(result.tenantsWithConfig).toBe(8);
      expect(result.totalTokensUsedThisMonth).toBe(5_000_000);
      expect(result.pausedTenants).toBe(1);
    });
  });

  describe('getTierDistribution', () => {
    it('should return tier distribution counts', async () => {
      prisma.tokenTier.findMany.mockResolvedValue([
        { name: 'Starter', _count: { tenantConfigs: 5 } },
        { name: 'Professional', _count: { tenantConfigs: 3 } },
        { name: 'Enterprise', _count: { tenantConfigs: 2 } },
      ]);

      const result = await service.getTierDistribution();

      expect(result).toHaveLength(3);
      expect(result[0]).toEqual({ tierName: 'Starter', count: 5 });
      expect(result[1]).toEqual({ tierName: 'Professional', count: 3 });
      expect(result[2]).toEqual({ tierName: 'Enterprise', count: 2 });
    });
  });
});
