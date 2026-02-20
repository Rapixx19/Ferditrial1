import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CrmIntegrationsService } from './crm-integrations.service';
import { PrismaService } from '../database/prisma.service';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';

const mockIntegration = {
  id: 'integration-123',
  tenantId: mockTenantId,
  provider: 'hubspot',
  credentialsEncrypted: null,
  fieldMappings: { email: 'email', name: 'name' },
  syncEnabled: true,
  lastSyncAt: null,
  syncStatus: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockCreateDto = {
  provider: 'hubspot',
  credentials: JSON.stringify({ apiKey: 'test-key-123' }),
  syncEnabled: true,
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  crmIntegration: {
    findFirst: jest.Mock;
    findMany: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
};

describe('CrmIntegrationsService', () => {
  let service: CrmIntegrationsService;
  let prisma: MockPrismaService;

  // Store original env
  const originalEnv = process.env;

  beforeEach(async () => {
    // Set encryption key for tests
    process.env = {
      ...originalEnv,
      CRM_ENCRYPTION_KEY: 'test-encryption-key-that-is-32-chars',
      NODE_ENV: 'test',
    };

    const mockPrisma = {
      crmIntegration: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'CRM_ENCRYPTION_KEY') return 'test-encryption-key-that-is-32-chars';
        if (key === 'NODE_ENV') return 'test';
        return undefined;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CrmIntegrationsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<CrmIntegrationsService>(CrmIntegrationsService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  // ==========================================================================
  // CREATE
  // ==========================================================================

  describe('create', () => {
    it('should create a new CRM integration', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);
      prisma.crmIntegration.create.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: 'encrypted-creds',
      });

      const result = await service.create(mockTenantId, mockCreateDto);

      expect(result.provider).toBe('hubspot');
      expect(result.hasCredentials).toBe(true);
      expect(prisma.crmIntegration.create).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid provider', async () => {
      await expect(
        service.create(mockTenantId, { provider: 'invalid-crm' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw ConflictException if provider already exists for tenant', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration);

      await expect(
        service.create(mockTenantId, mockCreateDto),
      ).rejects.toThrow(ConflictException);
    });

    it('should create integration without credentials', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);
      prisma.crmIntegration.create.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: null,
      });

      const result = await service.create(mockTenantId, { provider: 'salesforce' });

      expect(result.hasCredentials).toBe(false);
    });
  });

  // ==========================================================================
  // FIND ALL
  // ==========================================================================

  describe('findAll', () => {
    it('should return all integrations for a tenant', async () => {
      prisma.crmIntegration.findMany.mockResolvedValue([mockIntegration]);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.crmIntegration.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty array when no integrations exist', async () => {
      prisma.crmIntegration.findMany.mockResolvedValue([]);

      const result = await service.findAll(mockTenantId);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================================================
  // FIND ONE
  // ==========================================================================

  describe('findOne', () => {
    it('should return an integration by ID', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration);

      const result = await service.findOne('integration-123', mockTenantId);

      expect(result.id).toBe('integration-123');
      expect(result.provider).toBe('hubspot');
    });

    it('should throw NotFoundException if not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('nonexistent', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // FIND BY PROVIDER
  // ==========================================================================

  describe('findByProvider', () => {
    it('should return integration by provider', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration);

      const result = await service.findByProvider(mockTenantId, 'hubspot');

      expect(result?.provider).toBe('hubspot');
    });

    it('should return null if provider not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      const result = await service.findByProvider(mockTenantId, 'salesforce');

      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // UPDATE
  // ==========================================================================

  describe('update', () => {
    it('should update an existing integration', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration);
      prisma.crmIntegration.update.mockResolvedValue({
        ...mockIntegration,
        syncEnabled: false,
      });

      const result = await service.update('integration-123', mockTenantId, {
        syncEnabled: false,
      });

      expect(result.syncEnabled).toBe(false);
    });

    it('should throw NotFoundException if integration not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.update('nonexistent', mockTenantId, { syncEnabled: false }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update credentials when provided', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration);
      prisma.crmIntegration.update.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: 'new-encrypted',
      });

      await service.update('integration-123', mockTenantId, {
        credentials: JSON.stringify({ apiKey: 'new-key' }),
      });

      expect(prisma.crmIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            credentialsEncrypted: expect.any(String),
          }),
        }),
      );
    });

    it('should clear credentials when set to null', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: 'some-creds',
      });
      prisma.crmIntegration.update.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: null,
      });

      await service.update('integration-123', mockTenantId, {
        credentials: null as any,
      });

      expect(prisma.crmIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            credentialsEncrypted: null,
          }),
        }),
      );
    });
  });

  // ==========================================================================
  // TRIGGER SYNC
  // ==========================================================================

  describe('triggerSync', () => {
    it('should trigger sync for valid integration', async () => {
      const integrationWithCreds = {
        ...mockIntegration,
        credentialsEncrypted: 'encrypted-creds',
      };
      prisma.crmIntegration.findFirst.mockResolvedValue(integrationWithCreds);
      prisma.crmIntegration.update.mockResolvedValue({
        ...integrationWithCreds,
        syncStatus: 'in_progress',
      });

      const result = await service.triggerSync('integration-123', mockTenantId);

      expect(result.status).toBe('started');
      expect(prisma.crmIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            syncStatus: 'in_progress',
          }),
        }),
      );
    });

    it('should throw NotFoundException if integration not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.triggerSync('nonexistent', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if sync is disabled', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        syncEnabled: false,
      });

      await expect(
        service.triggerSync('integration-123', mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if no credentials configured', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: null,
      });

      await expect(
        service.triggerSync('integration-123', mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // TEST CONNECTION
  // ==========================================================================

  describe('testConnection', () => {
    it('should return success for valid credentials', async () => {
      // Create valid encrypted credentials
      const validCredentials = JSON.stringify({ apiKey: 'test' });
      const crypto = require('crypto');
      const iv = crypto.randomBytes(16);
      const key = crypto.scryptSync('test-encryption-key-that-is-32-chars', 'salt', 32);
      const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
      let encrypted = cipher.update(validCredentials, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      const encryptedCreds = iv.toString('hex') + ':' + encrypted;

      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: encryptedCreds,
      });

      const result = await service.testConnection('integration-123', mockTenantId);

      expect(result.success).toBe(true);
      expect(result.message).toContain('hubspot');
    });

    it('should throw NotFoundException if integration not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.testConnection('nonexistent', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return failure if no credentials configured', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: null,
      });

      const result = await service.testConnection('integration-123', mockTenantId);

      expect(result.success).toBe(false);
      expect(result.message).toBe('No credentials configured');
    });

    it('should return failure for invalid credentials format', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: 'invalid:encrypted:format',
      });

      const result = await service.testConnection('integration-123', mockTenantId);

      expect(result.success).toBe(false);
      expect(result.message).toBe('Invalid credentials format');
    });
  });

  // ==========================================================================
  // REMOVE
  // ==========================================================================

  describe('remove', () => {
    it('should delete an integration', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration);
      prisma.crmIntegration.delete.mockResolvedValue(mockIntegration);

      await service.remove('integration-123', mockTenantId);

      expect(prisma.crmIntegration.delete).toHaveBeenCalledWith({
        where: { id: 'integration-123' },
      });
    });

    it('should throw NotFoundException if integration not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.remove('nonexistent', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==========================================================================
  // SUPPORTED PROVIDERS
  // ==========================================================================

  describe('getSupportedProviders', () => {
    it('should return list of supported CRM providers', async () => {
      const providers = await service.getSupportedProviders();

      expect(providers).toContain('hubspot');
      expect(providers).toContain('salesforce');
      expect(providers).toContain('zoho');
      expect(providers).toContain('pipedrive');
    });
  });

  // ==========================================================================
  // DEFAULT FIELD MAPPINGS
  // ==========================================================================

  describe('getDefaultFieldMappings', () => {
    it('should return default mappings for valid provider', async () => {
      const mappings = await service.getDefaultFieldMappings('hubspot');

      expect(mappings).toBeDefined();
      expect(typeof mappings).toBe('object');
    });

    it('should throw BadRequestException for invalid provider', async () => {
      await expect(
        service.getDefaultFieldMappings('invalid-provider'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
