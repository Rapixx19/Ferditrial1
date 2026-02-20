import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CrmSyncService } from './crm-sync.service';
import { PrismaService } from '../database/prisma.service';
import { HubSpotAdapter } from './adapters/hubspot.adapter';
import { SalesforceAdapter } from './adapters/salesforce.adapter';
import { ZohoAdapter } from './adapters/zoho.adapter';
import { PipedriveAdapter } from './adapters/pipedrive.adapter';
import * as crypto from 'crypto';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockTenantId = 'tenant-123';
const mockIntegrationId = 'integration-123';

// Helper to create encrypted credentials
function encryptCredentials(credentials: object): string {
  const key = crypto.scryptSync('test-encryption-key-that-is-32-chars', 'salt', 32);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(JSON.stringify(credentials), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

const mockEncryptedCreds = encryptCredentials({ apiKey: 'test-api-key-123' });

const mockIntegration = {
  id: mockIntegrationId,
  tenantId: mockTenantId,
  provider: 'hubspot',
  credentialsEncrypted: mockEncryptedCreds,
  fieldMappings: { email: 'email', name: 'name' },
  syncEnabled: true,
  lastSyncAt: null,
  syncStatus: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockCustomer = {
  id: 'customer-123',
  tenantId: mockTenantId,
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  preferences: {},
};

const mockCrmContact = {
  externalId: 'crm-contact-123',
  name: 'John Doe',
  email: 'john@example.com',
  phone: '+1234567890',
};

// ============================================================================
// TEST SUITE
// ============================================================================

type MockPrismaService = {
  crmIntegration: {
    findFirst: jest.Mock;
    update: jest.Mock;
  };
  customer: {
    findFirst: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
};

type MockCrmAdapter = {
  testConnection: jest.Mock;
  fetchContacts: jest.Mock;
  pushContact: jest.Mock;
  updateContact: jest.Mock;
  sync: jest.Mock;
};

describe('CrmSyncService', () => {
  let service: CrmSyncService;
  let prisma: MockPrismaService;
  let hubSpotAdapter: MockCrmAdapter;
  let salesforceAdapter: MockCrmAdapter;
  let zohoAdapter: MockCrmAdapter;
  let pipedriveAdapter: MockCrmAdapter;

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
        update: jest.fn(),
      },
      customer: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const mockHubSpotAdapter = {
      testConnection: jest.fn(),
      fetchContacts: jest.fn(),
      pushContact: jest.fn(),
      updateContact: jest.fn(),
      sync: jest.fn(),
    };

    const mockSalesforceAdapter = {
      testConnection: jest.fn(),
      fetchContacts: jest.fn(),
      pushContact: jest.fn(),
      updateContact: jest.fn(),
      sync: jest.fn(),
    };

    const mockZohoAdapter = {
      testConnection: jest.fn(),
      fetchContacts: jest.fn(),
      pushContact: jest.fn(),
      updateContact: jest.fn(),
      sync: jest.fn(),
    };

    const mockPipedriveAdapter = {
      testConnection: jest.fn(),
      fetchContacts: jest.fn(),
      pushContact: jest.fn(),
      updateContact: jest.fn(),
      sync: jest.fn(),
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
        CrmSyncService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: HubSpotAdapter, useValue: mockHubSpotAdapter },
        { provide: SalesforceAdapter, useValue: mockSalesforceAdapter },
        { provide: ZohoAdapter, useValue: mockZohoAdapter },
        { provide: PipedriveAdapter, useValue: mockPipedriveAdapter },
      ],
    }).compile();

    service = module.get<CrmSyncService>(CrmSyncService);
    prisma = module.get<PrismaService>(PrismaService) as unknown as MockPrismaService;
    hubSpotAdapter = module.get<HubSpotAdapter>(HubSpotAdapter) as unknown as MockCrmAdapter;
    salesforceAdapter = module.get<SalesforceAdapter>(SalesforceAdapter) as unknown as MockCrmAdapter;
    zohoAdapter = module.get<ZohoAdapter>(ZohoAdapter) as unknown as MockCrmAdapter;
    pipedriveAdapter = module.get<PipedriveAdapter>(PipedriveAdapter) as unknown as MockCrmAdapter;
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.clearAllMocks();
  });

  // ==========================================================================
  // GET AVAILABLE ADAPTERS
  // ==========================================================================

  describe('getAvailableAdapters', () => {
    it('should return list of available adapters', () => {
      const adapters = service.getAvailableAdapters();

      expect(adapters).toContain('hubspot');
      expect(adapters).toContain('salesforce');
      expect(adapters).toContain('zoho');
      expect(adapters).toContain('pipedrive');
      expect(adapters).toHaveLength(4);
    });
  });

  // ==========================================================================
  // GET ADAPTER
  // ==========================================================================

  describe('getAdapter', () => {
    it('should return HubSpot adapter', () => {
      const adapter = service.getAdapter('hubspot');
      expect(adapter).toBeDefined();
    });

    it('should return Salesforce adapter', () => {
      const adapter = service.getAdapter('salesforce');
      expect(adapter).toBeDefined();
    });

    it('should throw BadRequestException for invalid provider', () => {
      expect(() => service.getAdapter('invalid-crm')).toThrow(BadRequestException);
    });

    it('should be case-insensitive', () => {
      const adapter = service.getAdapter('HUBSPOT');
      expect(adapter).toBeDefined();
    });
  });

  // ==========================================================================
  // TEST CONNECTION
  // ==========================================================================

  describe('testConnection', () => {
    it('should test connection successfully', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.testConnection.mockResolvedValue({
        success: true,
        message: 'Connected successfully',
      });

      const result = await service.testConnection(mockIntegrationId, mockTenantId);

      expect(result.success).toBe(true);
      expect(hubSpotAdapter.testConnection).toHaveBeenCalled();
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
      } as any);

      const result = await service.testConnection(mockIntegrationId, mockTenantId);

      expect(result.success).toBe(false);
      expect(result.message).toBe('No credentials configured');
    });

    it('should return failure if provider is null', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        provider: null,
      } as any);

      const result = await service.testConnection(mockIntegrationId, mockTenantId);

      expect(result.success).toBe(false);
    });
  });

  // ==========================================================================
  // SYNC CUSTOMERS FROM CRM
  // ==========================================================================

  describe('syncCustomersFromCrm', () => {
    it('should sync customers successfully', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.crmIntegration.update.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.fetchContacts.mockResolvedValue([mockCrmContact]);
      prisma.customer.findFirst.mockResolvedValue(null);
      prisma.customer.create.mockResolvedValue(mockCustomer as any);

      const result = await service.syncCustomersFromCrm(mockIntegrationId, mockTenantId);

      expect(result.created).toBe(1);
      expect(result.updated).toBe(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should update existing customer by email', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.crmIntegration.update.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.fetchContacts.mockResolvedValue([mockCrmContact]);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer as any);
      prisma.customer.update.mockResolvedValue(mockCustomer as any);

      const result = await service.syncCustomersFromCrm(mockIntegrationId, mockTenantId);

      expect(result.created).toBe(0);
      expect(result.updated).toBe(1);
    });

    it('should throw NotFoundException if integration not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.syncCustomersFromCrm('nonexistent', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if no credentials', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: null,
      } as any);

      await expect(
        service.syncCustomersFromCrm(mockIntegrationId, mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if sync disabled', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        syncEnabled: false,
      } as any);

      await expect(
        service.syncCustomersFromCrm(mockIntegrationId, mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update sync status on failure', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.crmIntegration.update.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.fetchContacts.mockRejectedValue(new Error('API error'));

      await expect(
        service.syncCustomersFromCrm(mockIntegrationId, mockTenantId),
      ).rejects.toThrow('API error');

      expect(prisma.crmIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            syncStatus: 'failed',
          }),
        }),
      );
    });

    it('should handle individual contact sync errors gracefully', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.crmIntegration.update.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.fetchContacts.mockResolvedValue([
        mockCrmContact,
        { ...mockCrmContact, externalId: 'contact-2' },
      ]);
      prisma.customer.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);
      prisma.customer.create
        .mockResolvedValueOnce(mockCustomer as any)
        .mockRejectedValueOnce(new Error('DB error'));

      const result = await service.syncCustomersFromCrm(mockIntegrationId, mockTenantId);

      expect(result.created).toBe(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain('contact-2');
    });

    it('should support incremental sync with since date', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.crmIntegration.update.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.fetchContacts.mockResolvedValue([]);

      const sinceDate = new Date('2024-01-01');
      await service.syncCustomersFromCrm(mockIntegrationId, mockTenantId, sinceDate);

      expect(hubSpotAdapter.fetchContacts).toHaveBeenCalledWith(
        expect.anything(),
        sinceDate,
      );
    });
  });

  // ==========================================================================
  // PUSH CUSTOMER TO CRM
  // ==========================================================================

  describe('pushCustomerToCrm', () => {
    it('should push new customer to CRM', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.customer.findFirst.mockResolvedValue(mockCustomer as any);
      hubSpotAdapter.pushContact.mockResolvedValue(mockCrmContact);
      prisma.customer.update.mockResolvedValue(mockCustomer as any);

      const result = await service.pushCustomerToCrm(
        mockIntegrationId,
        mockTenantId,
        'customer-123',
      );

      expect(result.externalId).toBe('crm-contact-123');
      expect(hubSpotAdapter.pushContact).toHaveBeenCalled();
      expect(prisma.customer.update).toHaveBeenCalled();
    });

    it('should update existing CRM contact', async () => {
      const customerWithCrmId = {
        ...mockCustomer,
        preferences: {
          crmIds: { hubspot: 'existing-crm-id' },
        },
      };

      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.customer.findFirst.mockResolvedValue(customerWithCrmId as any);
      hubSpotAdapter.updateContact.mockResolvedValue(mockCrmContact);

      const result = await service.pushCustomerToCrm(
        mockIntegrationId,
        mockTenantId,
        'customer-123',
      );

      expect(hubSpotAdapter.updateContact).toHaveBeenCalledWith(
        expect.anything(),
        'existing-crm-id',
        expect.anything(),
      );
    });

    it('should throw NotFoundException if integration not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.pushCustomerToCrm('nonexistent', mockTenantId, 'customer-123'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException if customer not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      prisma.customer.findFirst.mockResolvedValue(null);

      await expect(
        service.pushCustomerToCrm(mockIntegrationId, mockTenantId, 'nonexistent'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if no credentials', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: null,
      } as any);

      await expect(
        service.pushCustomerToCrm(mockIntegrationId, mockTenantId, 'customer-123'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // FULL SYNC
  // ==========================================================================

  describe('fullSync', () => {
    it('should perform full bidirectional sync', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.sync.mockResolvedValue({
        success: true,
        created: 5,
        updated: 3,
        deleted: 0,
        errors: [],
      });

      const result = await service.fullSync(mockIntegrationId, mockTenantId, {
        direction: 'bidirectional',
      });

      expect(result.success).toBe(true);
      expect(result.created).toBe(5);
      expect(result.updated).toBe(3);
    });

    it('should throw NotFoundException if integration not found', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(null);

      await expect(
        service.fullSync('nonexistent', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if no credentials', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: null,
      } as any);

      await expect(
        service.fullSync(mockIntegrationId, mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should pass field mappings to adapter', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.sync.mockResolvedValue({
        success: true,
        created: 0,
        updated: 0,
        deleted: 0,
        errors: [],
      });

      await service.fullSync(mockIntegrationId, mockTenantId);

      expect(hubSpotAdapter.sync).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          fieldMappings: { email: 'email', name: 'name' },
        }),
      );
    });

    it('should support push-only sync', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.sync.mockResolvedValue({
        success: true,
        created: 0,
        updated: 0,
        deleted: 0,
        errors: [],
      });

      await service.fullSync(mockIntegrationId, mockTenantId, {
        direction: 'push',
      });

      expect(hubSpotAdapter.sync).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          direction: 'push',
        }),
      );
    });

    it('should support pull-only sync', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      hubSpotAdapter.sync.mockResolvedValue({
        success: true,
        created: 0,
        updated: 0,
        deleted: 0,
        errors: [],
      });

      await service.fullSync(mockIntegrationId, mockTenantId, {
        direction: 'pull',
      });

      expect(hubSpotAdapter.sync).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          direction: 'pull',
        }),
      );
    });
  });

  // ==========================================================================
  // CREDENTIAL DECRYPTION
  // ==========================================================================

  describe('credential decryption', () => {
    it('should throw BadRequestException for invalid encrypted format', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: 'invalid-format-no-colon',
      } as any);

      await expect(
        service.testConnection(mockIntegrationId, mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for corrupted encrypted data', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        credentialsEncrypted: 'abcd1234:corrupted-data',
      } as any);

      await expect(
        service.testConnection(mockIntegrationId, mockTenantId),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // DIFFERENT ADAPTERS
  // ==========================================================================

  describe('adapter routing', () => {
    it('should use Salesforce adapter for salesforce provider', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        provider: 'salesforce',
      } as any);
      salesforceAdapter.testConnection.mockResolvedValue({
        success: true,
        message: 'Connected',
      });

      await service.testConnection(mockIntegrationId, mockTenantId);

      expect(salesforceAdapter.testConnection).toHaveBeenCalled();
      expect(hubSpotAdapter.testConnection).not.toHaveBeenCalled();
    });

    it('should use Zoho adapter for zoho provider', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        provider: 'zoho',
      } as any);
      zohoAdapter.testConnection.mockResolvedValue({
        success: true,
        message: 'Connected',
      });

      await service.testConnection(mockIntegrationId, mockTenantId);

      expect(zohoAdapter.testConnection).toHaveBeenCalled();
    });

    it('should use Pipedrive adapter for pipedrive provider', async () => {
      prisma.crmIntegration.findFirst.mockResolvedValue({
        ...mockIntegration,
        provider: 'pipedrive',
      } as any);
      pipedriveAdapter.testConnection.mockResolvedValue({
        success: true,
        message: 'Connected',
      });

      await service.testConnection(mockIntegrationId, mockTenantId);

      expect(pipedriveAdapter.testConnection).toHaveBeenCalled();
    });
  });
});
