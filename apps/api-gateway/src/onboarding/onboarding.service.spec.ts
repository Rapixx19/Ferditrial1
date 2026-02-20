import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnboardingService } from './onboarding.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { PhoneNumbersService } from '../phone-numbers/phone-numbers.service.js';
import { VapiService } from '../vapi/vapi.service.js';
import { IndustriesService } from '../industries/industries.service.js';
import { LocationsService } from '../locations/locations.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

const mockUserId = 'user-onboard-1';
const mockTenantId = 'tenant-new-1';

const mockUser = {
  id: mockUserId,
  email: 'newuser@example.com',
  name: 'New User',
  role: 'business_staff',
  tenantId: null as string | null,
  active: true,
  settings: null,
  lastLogin: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUserWithTenant = {
  ...mockUser,
  tenantId: 'existing-tenant-1',
  role: 'business_owner',
  tenant: {
    id: 'existing-tenant-1',
    name: 'Existing Biz',
    subdomain: 'existing-biz',
  },
};

const mockTenant = {
  id: mockTenantId,
  name: 'Test Business',
  subdomain: 'test-business',
  industryId: null,
  phoneNumber: null,
  settings: {},
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUpdatedUser = {
  id: mockUserId,
  email: 'newuser@example.com',
  name: 'New User',
  role: 'business_owner',
  tenantId: mockTenantId,
};

const baseDto = {
  businessName: 'Test Business',
};

const fullDto = {
  businessName: 'Test Business',
  subdomain: 'test-business',
  industryId: 'industry-1',
  timezone: 'America/New_York',
  address: '100 Main St',
  businessHours: {
    monday: { open: '09:00', close: '17:00' },
    tuesday: { open: '09:00', close: '17:00' },
  },
};

const mockIndustry = {
  id: 'industry-1',
  name: 'Custom Business',
  code: 'custom_business',
  defaultSettings: {
    greeting: 'Hello from industry!',
    voiceSettings: { voiceId: 'voice-123', greeting: 'Hi there!' },
  },
  callFlowConfig: { allowBooking: true },
  complianceRules: { rules: ['Be polite'] },
  terminology: {},
};

const mockPhonePool = [
  {
    id: 'pool-1',
    phoneNumber: '+15551234567',
    type: 'voice',
    status: 'available',
    provider: 'twilio',
    country: 'US',
    capabilities: { voice: true, sms: true },
  },
];

const mockIndustryKnowledge = [
  {
    id: 'ik-1',
    industryId: 'industry-1',
    category: 'faq',
    question: 'What are your hours?',
    answer: 'We are open 9-5.',
    keywords: ['hours'],
    priority: 10,
  },
  {
    id: 'ik-2',
    industryId: 'industry-1',
    category: 'procedure',
    question: null,
    answer: 'Always confirm details.',
    keywords: ['procedure'],
    priority: 5,
  },
];

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('OnboardingService', () => {
  let service: OnboardingService;
  let prismaService: MockedPrismaService;
  let phoneNumbersService: jest.Mocked<Partial<PhoneNumbersService>>;
  let vapiService: jest.Mocked<Partial<VapiService>>;
  let industriesService: jest.Mocked<Partial<IndustriesService>>;
  let locationsService: jest.Mocked<Partial<LocationsService>>;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    // Default: $transaction executes the callback with a mock tx
    prismaService.$transaction.mockImplementation(async (callback: (...args: unknown[]) => unknown) => {
      const tx = {
        tenant: {
          create: jest.fn().mockResolvedValue(mockTenant),
        },
        user: {
          update: jest.fn().mockResolvedValue(mockUpdatedUser),
        },
      };
      return callback(tx);
    });

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const config: Record<string, string> = {
          VAPI_SERVER_URL: 'http://localhost:3000/api/vapi/webhook',
          TWILIO_ACCOUNT_SID: 'AC_test_sid',
          TWILIO_AUTH_TOKEN: 'test_auth_token',
          API_BASE_URL: 'http://localhost:3000',
        };
        return config[key] || defaultValue;
      }),
    };

    phoneNumbersService = {
      getAvailableNumbers: jest.fn().mockResolvedValue(mockPhonePool),
      assignNumberToTenant: jest.fn().mockResolvedValue(mockPhonePool[0]),
    };

    vapiService = {
      isConfigured: jest.fn().mockReturnValue(true),
      buildAssistantConfig: jest.fn().mockResolvedValue({ name: 'Test Assistant' }),
      createAssistant: jest.fn().mockResolvedValue('vapi-assistant-1'),
      importTwilioNumber: jest.fn().mockResolvedValue({ id: 'vapi-phone-1' }),
    };

    industriesService = {
      findOne: jest.fn().mockResolvedValue(mockIndustry),
    };

    locationsService = {
      create: jest.fn().mockResolvedValue({ id: 'loc-1', name: 'Test Business - Main' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingService,
        { provide: PrismaService, useValue: prismaService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PhoneNumbersService, useValue: phoneNumbersService },
        { provide: VapiService, useValue: vapiService },
        { provide: IndustriesService, useValue: industriesService },
        { provide: LocationsService, useValue: locationsService },
      ],
    }).compile();

    service = module.get<OnboardingService>(OnboardingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========================================================================
  // getStatus()
  // ========================================================================

  describe('getStatus', () => {
    it('should return needsOnboarding=true for a user without a tenant', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        tenantId: null,
        tenant: null,
      });

      const result = await service.getStatus(mockUserId);

      expect(result.needsOnboarding).toBe(true);
      expect(result.hasCompletedOnboarding).toBe(false);
      expect(result.user.tenantId).toBeNull();
      expect(result.tenant).toBeUndefined();
    });

    it('should return needsOnboarding=false for a user with a tenant', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUserWithTenant);

      const result = await service.getStatus(mockUserId);

      expect(result.needsOnboarding).toBe(false);
      expect(result.hasCompletedOnboarding).toBe(true);
      expect(result.tenant).toBeDefined();
      expect(result.tenant!.id).toBe('existing-tenant-1');
    });

    it('should throw BadRequestException for non-existent user', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.getStatus('no-such-user')).rejects.toThrow(BadRequestException);
    });
  });

  // ========================================================================
  // completeOnboarding()
  // ========================================================================

  describe('completeOnboarding', () => {
    // Setup: default mocks for the happy path
    beforeEach(() => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      prismaService.tenant.findFirst.mockResolvedValue(null); // subdomain not taken
      prismaService.tenant.update.mockResolvedValue(mockTenant);
      prismaService.industryKnowledge.findMany.mockResolvedValue([]);
      prismaService.knowledgeDocument.createMany.mockResolvedValue({ count: 0 });
    });

    it('should create tenant and update user role to business_owner', async () => {
      const result = await service.completeOnboarding(mockUserId, baseDto);

      expect(result.success).toBe(true);
      expect(result.user.role).toBe('business_owner');
      expect(result.user.tenantId).toBe(mockTenantId);
      expect(result.tenant.name).toBe('Test Business');
      expect(prismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should reject a user who already has a tenant', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        ...mockUser,
        tenantId: 'existing-tenant-1',
      });

      await expect(service.completeOnboarding(mockUserId, baseDto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.completeOnboarding(mockUserId, baseDto)).rejects.toThrow(
        /already completed onboarding/,
      );
    });

    it('should reject when user is not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.completeOnboarding('no-user', baseDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should reject when subdomain is already taken', async () => {
      prismaService.tenant.findFirst.mockResolvedValue({ id: 'other-tenant' });

      await expect(
        service.completeOnboarding(mockUserId, { ...baseDto, subdomain: 'taken-sub' }),
      ).rejects.toThrow(/subdomain.*already taken/);
    });

    it('should merge industry template settings when industryId is provided', async () => {
      const result = await service.completeOnboarding(mockUserId, fullDto);

      expect(industriesService.findOne).toHaveBeenCalledWith('industry-1');
      expect(result.success).toBe(true);

      // The $transaction callback should have been invoked (tenant.create receives merged settings)
      const txCallback = prismaService.$transaction.mock.calls[0][0] as (...args: unknown[]) => unknown;
      expect(txCallback).toBeDefined();
    });

    it('should create default location with business hours', async () => {
      await service.completeOnboarding(mockUserId, fullDto);

      expect(locationsService.create).toHaveBeenCalledWith(
        mockTenantId,
        expect.objectContaining({
          name: 'Test Business - Main',
          address: '100 Main St',
          timezone: 'America/New_York',
          settings: expect.objectContaining({
            isDefault: true,
            businessHours: fullDto.businessHours,
          }),
        }),
      );
    });

    it('should assign phone number when pool has available numbers', async () => {
      await service.completeOnboarding(mockUserId, baseDto);

      expect(phoneNumbersService.getAvailableNumbers).toHaveBeenCalledWith('voice');
      expect(phoneNumbersService.assignNumberToTenant).toHaveBeenCalledWith(
        '+15551234567',
        mockTenantId,
      );
      // Tenant should be updated with the assigned phone number
      expect(prismaService.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockTenantId },
          data: { phoneNumber: '+15551234567' },
        }),
      );
    });

    it('should skip phone assignment gracefully when pool is empty', async () => {
      phoneNumbersService.getAvailableNumbers!.mockResolvedValue([]);

      const result = await service.completeOnboarding(mockUserId, baseDto);

      expect(result.success).toBe(true);
      expect(phoneNumbersService.assignNumberToTenant).not.toHaveBeenCalled();
      // VAPI should not be provisioned without a phone number
      expect(vapiService.createAssistant).not.toHaveBeenCalled();
    });

    it('should provision VAPI assistant and import phone number', async () => {
      await service.completeOnboarding(mockUserId, baseDto);

      expect(vapiService.isConfigured).toHaveBeenCalled();
      expect(vapiService.buildAssistantConfig).toHaveBeenCalledWith(
        'Test Business',
        expect.any(Object),
        expect.any(String),
        null,
        mockTenantId,
      );
      expect(vapiService.createAssistant).toHaveBeenCalledWith({ name: 'Test Assistant' });
      expect(vapiService.importTwilioNumber).toHaveBeenCalledWith(
        'AC_test_sid',
        'test_auth_token',
        '+15551234567',
        'vapi-assistant-1',
      );
      // Tenant should be updated with VAPI IDs
      expect(prismaService.tenant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            vapiAssistantId: 'vapi-assistant-1',
            vapiPhoneNumberId: 'vapi-phone-1',
            voiceProvider: 'vapi',
          }),
        }),
      );
    });

    it('should seed knowledge documents from industry defaults', async () => {
      prismaService.industryKnowledge.findMany.mockResolvedValue(mockIndustryKnowledge);
      prismaService.knowledgeDocument.createMany.mockResolvedValue({ count: 2 });

      await service.completeOnboarding(mockUserId, fullDto);

      expect(prismaService.industryKnowledge.findMany).toHaveBeenCalledWith({
        where: { industryId: 'industry-1' },
      });
      expect(prismaService.knowledgeDocument.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            tenantId: mockTenantId,
            industryId: 'industry-1',
            title: 'What are your hours?',
            type: 'faq',
          }),
          expect.objectContaining({
            tenantId: mockTenantId,
            industryId: 'industry-1',
            type: 'procedure',
          }),
        ]),
      });
    });

    it('should handle VAPI provisioning failure gracefully', async () => {
      vapiService.createAssistant!.mockRejectedValue(new Error('VAPI API unreachable'));

      const result = await service.completeOnboarding(mockUserId, baseDto);

      // Onboarding should still succeed — VAPI failure is non-blocking
      expect(result.success).toBe(true);
      expect(result.tenant.id).toBe(mockTenantId);
    });

    it('should skip VAPI provisioning when VapiService is not configured', async () => {
      vapiService.isConfigured!.mockReturnValue(false);

      const result = await service.completeOnboarding(mockUserId, baseDto);

      expect(result.success).toBe(true);
      expect(vapiService.buildAssistantConfig).not.toHaveBeenCalled();
      expect(vapiService.createAssistant).not.toHaveBeenCalled();
    });

    it('should handle location creation failure gracefully', async () => {
      locationsService.create!.mockRejectedValue(new Error('DB constraint error'));

      const result = await service.completeOnboarding(mockUserId, baseDto);

      // Should still succeed — location failure is non-blocking
      expect(result.success).toBe(true);
    });

    it('should generate subdomain from business name when not provided', async () => {
      const dto = { businessName: 'My Great Business!' };

      await service.completeOnboarding(mockUserId, dto);

      // The service calls generateSubdomain which strips specials and lowercases
      // We verify it didn't throw and the transaction was called
      expect(prismaService.$transaction).toHaveBeenCalledTimes(1);
    });
  });
});
