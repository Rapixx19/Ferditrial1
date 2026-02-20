import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CalendarSyncService } from './calendar-sync.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { GoogleCalendarAdapter, GoogleTokens } from './adapters/google-calendar.adapter.js';
import { SyncStatus } from './dto/calendar-sync.dto.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';

// Mock data
const mockUserId = 'user-123';
const mockTenantId = 'tenant-123';
const mockCalendarId = 'primary@calendar.google.com';

const mockTokens: GoogleTokens = {
  accessToken: 'new-access-token',
  refreshToken: 'new-refresh-token',
  expiryDate: Date.now() + 3600000,
  tokenType: 'Bearer',
  scope: 'calendar.events',
};

const mockIntegration = {
  id: 'integration-123',
  tenantId: mockTenantId,
  userId: mockUserId,
  provider: 'google',
  accessToken: 'encrypted-access-token',
  refreshToken: 'encrypted-refresh-token',
  tokenExpiresAt: new Date(Date.now() + 3600000),
  calendarId: mockCalendarId,
  calendarName: 'Primary Calendar',
  syncEnabled: true,
  syncDirection: 'both',
  lastSyncAt: new Date(),
  lastSyncStatus: 'completed',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockAppointment = {
  id: 'apt-123',
  tenantId: mockTenantId,
  customerId: 'customer-123',
  serviceId: 'service-123',
  staffId: 'staff-123',
  locationId: 'location-123',
  startTime: new Date('2025-01-20T10:00:00Z'),
  endTime: new Date('2025-01-20T11:00:00Z'),
  status: 'scheduled',
  notes: 'Test appointment',
  deletedAt: null,
  customer: {
    id: 'customer-123',
    name: 'John Doe',
    email: 'john@example.com',
    phone: '+1234567890',
  },
  service: {
    id: 'service-123',
    name: 'Haircut',
    durationMinutes: 60,
  },
  staff: {
    id: 'staff-123',
    name: 'Jane Smith',
  },
  location: {
    id: 'location-123',
    address: '123 Main St',
  },
};

const mockGoogleEvent = {
  id: 'event-123',
  calendarId: mockCalendarId,
  summary: 'Haircut - John Doe',
  description: 'Test appointment',
  startTime: new Date('2025-01-20T10:00:00Z'),
  endTime: new Date('2025-01-20T11:00:00Z'),
  location: '123 Main St',
  status: 'confirmed',
  htmlLink: 'https://calendar.google.com/event?id=123',
  attendees: [],
  created: new Date(),
  updated: new Date(),
};

describe('CalendarSyncService', () => {
  let service: CalendarSyncService;
  let prismaService: MockedPrismaService;
  let googleAdapter: jest.Mocked<GoogleCalendarAdapter>;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const mockGoogleAdapter = {
      generateAuthUrl: jest.fn(),
      exchangeCodeForTokens: jest.fn(),
      getUserInfo: jest.fn(),
      refreshAccessToken: jest.fn(),
      revokeTokens: jest.fn(),
      listCalendars: jest.fn(),
      getCalendar: jest.fn(),
      listEvents: jest.fn(),
      getEvent: jest.fn(),
      createEvent: jest.fn(),
      updateEvent: jest.fn(),
      deleteEvent: jest.fn(),
      setupWebhook: jest.fn(),
      stopWebhook: jest.fn(),
      getChanges: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string) => {
        const config: Record<string, string> = {
          CALENDAR_ENCRYPTION_KEY: 'test-encryption-key-for-tests-32ch',
          CRM_ENCRYPTION_KEY: 'test-encryption-key-for-tests-32ch',
          GOOGLE_REDIRECT_URI: 'https://api.example.com/calendar/callback',
          API_BASE_URL: 'https://api.example.com',
        };
        return config[key];
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CalendarSyncService,
        { provide: PrismaService, useValue: prismaService },
        { provide: GoogleCalendarAdapter, useValue: mockGoogleAdapter },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<CalendarSyncService>(CalendarSyncService);
    googleAdapter = module.get(GoogleCalendarAdapter);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================================
  // OAUTH FLOW TESTS
  // ============================================================================

  describe('initiateOAuth', () => {
    it('should generate OAuth URL with state token', async () => {
      const expectedUrl = 'https://accounts.google.com/oauth/authorize?state=xyz';
      googleAdapter.generateAuthUrl.mockReturnValue(expectedUrl);

      const result = await service.initiateOAuth(mockTenantId, mockUserId, 'google');

      expect(result).toHaveProperty('url');
      expect(result).toHaveProperty('state');
      expect(result.url).toBe(expectedUrl);
      expect(googleAdapter.generateAuthUrl).toHaveBeenCalled();
    });

    it('should encode tenantId, userId, and provider in state token', async () => {
      googleAdapter.generateAuthUrl.mockReturnValue('https://oauth.url');

      const result = await service.initiateOAuth(mockTenantId, mockUserId, 'google');

      // State should be base64url encoded
      const decodedState = JSON.parse(Buffer.from(result.state, 'base64url').toString());
      expect(decodedState.tenantId).toBe(mockTenantId);
      expect(decodedState.userId).toBe(mockUserId);
      expect(decodedState.provider).toBe('google');
      expect(decodedState).toHaveProperty('timestamp');
    });
  });

  describe('handleOAuthCallback', () => {
    const mockCode = 'authorization-code-123';

    it('should exchange code for tokens and store configuration', async () => {
      const statePayload = {
        tenantId: mockTenantId,
        userId: mockUserId,
        provider: 'google',
        timestamp: Date.now(),
      };
      const state = Buffer.from(JSON.stringify(statePayload)).toString('base64url');

      googleAdapter.exchangeCodeForTokens.mockResolvedValue(mockTokens);
      googleAdapter.getUserInfo.mockResolvedValue({
        email: 'test@example.com',
        name: 'Test User',
      });
      prismaService.calendarIntegration.upsert.mockResolvedValue(mockIntegration as any);

      const result = await service.handleOAuthCallback(mockCode, state);

      expect(result.success).toBe(true);
      expect(result.email).toBe('test@example.com');
      expect(result.userId).toBe(mockUserId);
      expect(googleAdapter.exchangeCodeForTokens).toHaveBeenCalledWith(mockCode);
      expect(googleAdapter.getUserInfo).toHaveBeenCalledWith(mockTokens.accessToken);
      expect(prismaService.calendarIntegration.upsert).toHaveBeenCalled();
    });

    it('should throw BadRequestException for invalid state', async () => {
      const invalidState = 'invalid-state-token';

      await expect(service.handleOAuthCallback(mockCode, invalidState)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when state missing tenantId', async () => {
      const statePayload = { userId: mockUserId, timestamp: Date.now() };
      const state = Buffer.from(JSON.stringify(statePayload)).toString('base64url');

      await expect(service.handleOAuthCallback(mockCode, state)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw BadRequestException when state missing userId', async () => {
      const statePayload = { tenantId: mockTenantId, timestamp: Date.now() };
      const state = Buffer.from(JSON.stringify(statePayload)).toString('base64url');

      await expect(service.handleOAuthCallback(mockCode, state)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ============================================================================
  // SYNC OPERATIONS TESTS
  // ============================================================================

  describe('syncAppointmentsToCalendar', () => {
    beforeEach(() => {
      // Spy on private methods to bypass encryption
      jest
        .spyOn(service as any, 'refreshTokensIfNeeded')
        .mockResolvedValue('decrypted-access-token');
    });

    it('should sync appointments for integrations with calendars', async () => {
      prismaService.calendarIntegration.findMany.mockResolvedValue([mockIntegration as any]);
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment as any]);
      googleAdapter.createEvent.mockResolvedValue(mockGoogleEvent);
      prismaService.calendarIntegration.update.mockResolvedValue(mockIntegration as any);

      await service.syncAppointmentsToCalendar(mockTenantId);

      expect(prismaService.calendarIntegration.findMany).toHaveBeenCalledWith({
        where: {
          tenantId: mockTenantId,
          syncEnabled: true,
          provider: 'google',
        },
      });
      expect(prismaService.appointment.findMany).toHaveBeenCalled();
      expect(googleAdapter.createEvent).toHaveBeenCalled();
      expect(prismaService.calendarIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockIntegration.id },
          data: expect.objectContaining({
            lastSyncAt: expect.any(Date),
            lastSyncStatus: 'completed',
          }),
        }),
      );
    });

    it('should skip integrations without calendar selected', async () => {
      const integrationWithoutCalendar = { ...mockIntegration, calendarId: null };
      prismaService.calendarIntegration.findMany.mockResolvedValue([
        integrationWithoutCalendar as any,
      ]);

      await service.syncAppointmentsToCalendar(mockTenantId);

      expect(prismaService.appointment.findMany).not.toHaveBeenCalled();
      expect(googleAdapter.createEvent).not.toHaveBeenCalled();
    });

    it('should handle errors gracefully and update status to failed', async () => {
      (service as any).refreshTokensIfNeeded.mockRejectedValue(new Error('Token error'));
      prismaService.calendarIntegration.findMany.mockResolvedValue([mockIntegration as any]);
      prismaService.calendarIntegration.update.mockResolvedValue(mockIntegration as any);

      await service.syncAppointmentsToCalendar(mockTenantId);

      expect(prismaService.calendarIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockIntegration.id },
          data: expect.objectContaining({
            lastSyncStatus: 'failed',
          }),
        }),
      );
    });

    it('should handle individual appointment sync errors', async () => {
      prismaService.calendarIntegration.findMany.mockResolvedValue([mockIntegration as any]);
      prismaService.appointment.findMany.mockResolvedValue([mockAppointment as any]);
      googleAdapter.createEvent.mockRejectedValue(new Error('Google API error'));
      prismaService.calendarIntegration.update.mockResolvedValue(mockIntegration as any);

      // Should not throw, should handle gracefully
      await expect(service.syncAppointmentsToCalendar(mockTenantId)).resolves.not.toThrow();
    });
  });

  describe('syncCalendarToAppointments', () => {
    beforeEach(() => {
      // Spy on private methods to bypass encryption
      jest
        .spyOn(service as any, 'refreshTokensIfNeeded')
        .mockResolvedValue('decrypted-access-token');
    });

    it('should sync events from Google Calendar to appointments', async () => {
      prismaService.calendarIntegration.findMany.mockResolvedValue([mockIntegration as any]);
      googleAdapter.listEvents.mockResolvedValue({
        events: [mockGoogleEvent],
        nextPageToken: undefined,
      });
      prismaService.appointment.findFirst.mockResolvedValue(null);
      prismaService.appointment.create.mockResolvedValue(mockAppointment as any);
      prismaService.calendarIntegration.update.mockResolvedValue(mockIntegration as any);

      await service.syncCalendarToAppointments(mockTenantId);

      expect(googleAdapter.listEvents).toHaveBeenCalled();
      expect(prismaService.appointment.create).toHaveBeenCalled();
      expect(prismaService.calendarIntegration.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            lastSyncStatus: 'completed',
          }),
        }),
      );
    });

    it('should skip events that already exist as appointments', async () => {
      prismaService.calendarIntegration.findMany.mockResolvedValue([mockIntegration as any]);
      googleAdapter.listEvents.mockResolvedValue({
        events: [mockGoogleEvent],
        nextPageToken: undefined,
      });
      prismaService.appointment.findFirst.mockResolvedValue(mockAppointment as any); // Already exists
      prismaService.calendarIntegration.update.mockResolvedValue(mockIntegration as any);

      await service.syncCalendarToAppointments(mockTenantId);

      expect(prismaService.appointment.create).not.toHaveBeenCalled();
    });

    it('should skip integrations without calendar selected', async () => {
      const integrationWithoutCalendar = { ...mockIntegration, calendarId: null };
      prismaService.calendarIntegration.findMany.mockResolvedValue([
        integrationWithoutCalendar as any,
      ]);

      await service.syncCalendarToAppointments(mockTenantId);

      expect(googleAdapter.listEvents).not.toHaveBeenCalled();
    });
  });

  // ============================================================================
  // DISCONNECT TESTS
  // ============================================================================

  describe('disconnectCalendar', () => {
    beforeEach(() => {
      // Spy on private method to bypass encryption
      jest.spyOn(service as any, 'decryptToken').mockReturnValue('decrypted-token');
    });

    it('should disconnect and clean up successfully', async () => {
      prismaService.calendarIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      googleAdapter.revokeTokens.mockResolvedValue(undefined);
      prismaService.calendarIntegration.delete.mockResolvedValue(mockIntegration as any);

      const result = await service.disconnectCalendar(mockTenantId, mockUserId);

      expect(result.success).toBe(true);
      expect(result.message).toContain('disconnected successfully');
      expect(googleAdapter.revokeTokens).toHaveBeenCalled();
      expect(prismaService.calendarIntegration.delete).toHaveBeenCalledWith({
        where: { id: mockIntegration.id },
      });
    });

    it('should throw NotFoundException when no connection exists', async () => {
      prismaService.calendarIntegration.findFirst.mockResolvedValue(null);

      await expect(service.disconnectCalendar(mockTenantId, mockUserId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should still disconnect when token revocation fails', async () => {
      prismaService.calendarIntegration.findFirst.mockResolvedValue(mockIntegration as any);
      googleAdapter.revokeTokens.mockRejectedValue(new Error('Revoke error'));
      prismaService.calendarIntegration.delete.mockResolvedValue(mockIntegration as any);

      const result = await service.disconnectCalendar(mockTenantId, mockUserId);

      expect(result.success).toBe(true);
      expect(prismaService.calendarIntegration.delete).toHaveBeenCalled();
    });
  });

  // ============================================================================
  // CONNECTION STATUS TESTS
  // ============================================================================

  describe('getConnectionStatus', () => {
    it('should return connected status with details', async () => {
      prismaService.calendarIntegration.findFirst.mockResolvedValue(mockIntegration as any);

      const result = await service.getConnectionStatus(mockUserId, mockTenantId);

      expect(result.connected).toBe(true);
      expect(result.calendarId).toBe(mockCalendarId);
      expect(result.calendarName).toBe('Primary Calendar');
      expect(result.syncEnabled).toBe(true);
    });

    it('should return not connected when no config exists', async () => {
      prismaService.calendarIntegration.findFirst.mockResolvedValue(null);

      const result = await service.getConnectionStatus(mockUserId, mockTenantId);

      expect(result.connected).toBe(false);
      expect(result.calendarId).toBeNull();
      expect(result.syncEnabled).toBe(false);
      expect(result.lastSyncStatus).toBe(SyncStatus.IDLE);
    });
  });

  // ============================================================================
  // GET INTEGRATIONS TESTS
  // ============================================================================

  describe('getIntegrations', () => {
    it('should return list of integrations for tenant', async () => {
      const integrations = [
        { ...mockIntegration, accessToken: undefined, refreshToken: undefined },
      ];
      prismaService.calendarIntegration.findMany.mockResolvedValue(integrations as any);

      const result = await service.getIntegrations(mockTenantId);

      expect(result).toHaveLength(1);
      expect(prismaService.calendarIntegration.findMany).toHaveBeenCalledWith({
        where: { tenantId: mockTenantId },
        select: expect.objectContaining({
          id: true,
          userId: true,
          provider: true,
          calendarId: true,
        }),
      });
    });

    it('should return empty array when no integrations', async () => {
      prismaService.calendarIntegration.findMany.mockResolvedValue([]);

      const result = await service.getIntegrations(mockTenantId);

      expect(result).toHaveLength(0);
    });
  });

  // ============================================================================
  // WEBHOOK TESTS
  // ============================================================================

  describe('handleWebhookNotification', () => {
    it('should acknowledge sync state notification', async () => {
      await expect(
        service.handleWebhookNotification('channel-123', 'resource-123', 'sync'),
      ).resolves.not.toThrow();
    });

    it('should handle exists/update notification', async () => {
      await expect(
        service.handleWebhookNotification('channel-123', 'resource-123', 'exists'),
      ).resolves.not.toThrow();
    });

    it('should handle update notification', async () => {
      await expect(
        service.handleWebhookNotification('channel-123', 'resource-123', 'update'),
      ).resolves.not.toThrow();
    });
  });

  // ============================================================================
  // HELPER METHOD TESTS
  // ============================================================================

  describe('private helper methods', () => {
    describe('buildEventSummary', () => {
      it('should build summary with service and customer name', () => {
        const summary = service['buildEventSummary'](mockAppointment);

        expect(summary).toContain('Haircut');
        expect(summary).toContain('John Doe');
      });

      it('should use "Appointment" when no service', () => {
        const appointmentWithoutService = { ...mockAppointment, service: null };
        const summary = service['buildEventSummary'](appointmentWithoutService);

        expect(summary).toContain('Appointment');
      });

      it('should handle missing customer', () => {
        const appointmentWithoutCustomer = { ...mockAppointment, customer: null };
        const summary = service['buildEventSummary'](appointmentWithoutCustomer);

        expect(summary).toBe('Haircut');
      });
    });

    describe('buildEventDescription', () => {
      it('should include customer details in description', () => {
        const description = service['buildEventDescription'](mockAppointment);

        expect(description).toContain('John Doe');
        expect(description).toContain('john@example.com');
        expect(description).toContain('+1234567890');
      });

      it('should include service details', () => {
        const description = service['buildEventDescription'](mockAppointment);

        expect(description).toContain('Haircut');
        expect(description).toContain('60 minutes');
      });

      it('should include staff name', () => {
        const description = service['buildEventDescription'](mockAppointment);

        expect(description).toContain('Jane Smith');
      });

      it('should include notes if present', () => {
        const description = service['buildEventDescription'](mockAppointment);

        expect(description).toContain('Test appointment');
      });

      it('should include appointment status and ID', () => {
        const description = service['buildEventDescription'](mockAppointment);

        expect(description).toContain('scheduled');
        expect(description).toContain(mockAppointment.id);
      });
    });
  });

  // ============================================================================
  // TOKEN REFRESH TESTS
  // ============================================================================

  describe('refreshTokensIfNeeded', () => {
    it('should return existing token when not expired', async () => {
      const integrationWithValidToken = {
        ...mockIntegration,
        tokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes from now
      };

      // Restore the real method for this test
      jest.restoreAllMocks();
      jest.spyOn(service as any, 'decryptToken').mockReturnValue('decrypted-access-token');

      const result = await service['refreshTokensIfNeeded'](integrationWithValidToken);

      expect(result).toBe('decrypted-access-token');
      expect(googleAdapter.refreshAccessToken).not.toHaveBeenCalled();
    });

    it('should refresh token when about to expire', async () => {
      const integrationWithExpiringToken = {
        ...mockIntegration,
        tokenExpiresAt: new Date(Date.now() + 2 * 60 * 1000), // 2 minutes from now
      };

      // Restore the real method for this test
      jest.restoreAllMocks();
      jest.spyOn(service as any, 'decryptToken').mockReturnValue('decrypted-refresh-token');
      googleAdapter.refreshAccessToken.mockResolvedValue(mockTokens);
      prismaService.calendarIntegration.update.mockResolvedValue(mockIntegration as any);

      const result = await service['refreshTokensIfNeeded'](integrationWithExpiringToken);

      expect(result).toBe(mockTokens.accessToken);
      expect(googleAdapter.refreshAccessToken).toHaveBeenCalledWith('decrypted-refresh-token');
    });
  });
});
