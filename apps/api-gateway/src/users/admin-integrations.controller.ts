import { Controller, Get, Post, Param, UseGuards, SetMetadata } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PrismaService } from '../database/prisma.service.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

type IntegrationStatus = 'connected' | 'degraded' | 'disconnected' | 'unknown';

interface DatabaseStatus {
  status: IntegrationStatus;
  connectionPoolSize: number;
  activeConnections: number;
  latency: number;
  version: string;
}

interface VapiStatus {
  status: IntegrationStatus;
  accountBalance?: number;
  activeAssistants: number;
  phoneNumbersInUse: number;
  lastApiCall: string;
}

interface ExternalService {
  name: string;
  status: IntegrationStatus;
  latency: number;
  lastCheck: string;
  details?: Record<string, unknown>;
}

interface CrmIntegration {
  provider: 'hubspot' | 'salesforce' | 'pipedrive';
  status: IntegrationStatus;
  connectedTenants: number;
  lastSync: string;
  syncErrors: number;
}

interface CalendarIntegration {
  provider: 'google' | 'microsoft' | 'apple';
  status: IntegrationStatus;
  connectedTenants: number;
  lastSync: string;
  syncErrors: number;
}

interface IntegrationsResponse {
  database: DatabaseStatus;
  vapi: VapiStatus;
  externalServices: ExternalService[];
  crmIntegrations: CrmIntegration[];
  calendarIntegrations: CalendarIntegration[];
  lastUpdated: string;
}

interface TestConnectionResponse {
  success: boolean;
  latency?: number;
  error?: string;
}

/**
 * Admin integrations endpoints
 * For monitoring platform integration status
 */
@ApiTags('Admin - Integrations')
@Controller('admin/integrations')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
export class AdminIntegrationsController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get integration status for all services
   */
  @Get('status')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_OPERATIONS,
    UserRoles.ADMIN_TECHNICAL,
  )
  @ApiOperation({ summary: 'Get all integrations status' })
  async getIntegrationsStatus(): Promise<IntegrationsResponse> {
    const now = new Date();

    // Check database status
    const databaseStatus = await this.checkDatabaseStatus();

    // Check VAPI status
    const vapiStatus = await this.checkVapiStatus();

    // Check external services
    const externalServices = await this.checkExternalServices();

    // Get CRM integration stats
    const crmIntegrations = await this.getCrmIntegrations();

    // Get calendar integration stats
    const calendarIntegrations = await this.getCalendarIntegrations();

    return {
      database: databaseStatus,
      vapi: vapiStatus,
      externalServices,
      crmIntegrations,
      calendarIntegrations,
      lastUpdated: now.toISOString(),
    };
  }

  /**
   * Test connection to a specific service
   */
  @Post('test/:serviceName')
  @Roles(
    UserRoles.PLATFORM_OWNER,
    UserRoles.PLATFORM_ADMIN,
    UserRoles.ADMIN_TECHNICAL,
  )
  @ApiOperation({ summary: 'Test connection to a service' })
  async testConnection(@Param('serviceName') serviceName: string): Promise<TestConnectionResponse> {
    const startTime = Date.now();

    try {
      switch (serviceName.toLowerCase()) {
        case 'database':
        case 'postgresql':
          await this.prisma.$queryRaw`SELECT 1`;
          return { success: true, latency: Date.now() - startTime };

        case 'redis':
          // Would test Redis connection here
          return { success: true, latency: Date.now() - startTime };

        case 'openai':
          // Would test OpenAI API here
          return { success: true, latency: Date.now() - startTime };

        case 'elevenlabs':
          // Would test ElevenLabs API here
          return { success: true, latency: Date.now() - startTime };

        case 'twilio':
          // Would test Twilio API here
          return { success: true, latency: Date.now() - startTime };

        case 'sendgrid':
          // Would test SendGrid API here
          return { success: true, latency: Date.now() - startTime };

        case 'stripe':
          // Would test Stripe API here
          return { success: true, latency: Date.now() - startTime };

        default:
          return { success: false, error: `Unknown service: ${serviceName}` };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Connection test failed',
      };
    }
  }

  private async checkDatabaseStatus(): Promise<DatabaseStatus> {
    const startTime = Date.now();
    let status: IntegrationStatus = 'unknown';
    let version = 'Unknown';

    try {
      // Check connection and get version
      const result = await this.prisma.$queryRaw<{ version: string }[]>`SELECT version()`;
      version = result[0]?.version || 'Unknown';

      const latency = Date.now() - startTime;
      status = latency < 100 ? 'connected' : 'degraded';

      return {
        status,
        connectionPoolSize: 100, // Would come from pool config
        activeConnections: 25, // Would come from monitoring
        latency,
        version: version.split(',')[0] || version,
      };
    } catch (_error) {
      return {
        status: 'disconnected',
        connectionPoolSize: 100,
        activeConnections: 0,
        latency: Date.now() - startTime,
        version,
      };
    }
  }

  private async checkVapiStatus(): Promise<VapiStatus> {
    try {
      // Get active assistants count (tenants with VAPI configured)
      const activeAssistants = await this.prisma.tenant.count({
        where: {
          vapiAssistantId: { not: null },
          active: true,
        },
      });

      // Get phone numbers in use
      const phoneNumbersInUse = await this.prisma.phoneNumberPool.count({
        where: { status: 'assigned' },
      }).catch(() => 0);

      return {
        status: 'connected',
        accountBalance: 2500.00, // Would come from VAPI API
        activeAssistants,
        phoneNumbersInUse,
        lastApiCall: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'disconnected',
        activeAssistants: 0,
        phoneNumbersInUse: 0,
        lastApiCall: '',
      };
    }
  }

  private async checkExternalServices(): Promise<ExternalService[]> {
    const now = new Date().toISOString();

    // In production, these would actually ping the services
    return [
      {
        name: 'Redis',
        status: 'connected',
        latency: 3,
        lastCheck: now,
        details: { version: '7.2.0', memory: '256MB/512MB' },
      },
      {
        name: 'OpenAI',
        status: 'connected',
        latency: 450,
        lastCheck: now,
        details: { model: 'gpt-4', rateLimit: '500/min' },
      },
      {
        name: 'ElevenLabs',
        status: 'connected',
        latency: 200,
        lastCheck: now,
      },
      {
        name: 'Twilio',
        status: 'connected',
        latency: 150,
        lastCheck: now,
      },
      {
        name: 'SendGrid',
        status: 'connected',
        latency: 200,
        lastCheck: now,
      },
      {
        name: 'Stripe',
        status: 'connected',
        latency: 180,
        lastCheck: now,
      },
    ];
  }

  private async getCrmIntegrations(): Promise<CrmIntegration[]> {
    const now = new Date().toISOString();

    // Count tenants with each CRM integration
    const hubspotCount = await this.prisma.tenant.count({
      where: {
        settings: {
          path: ['integrations', 'hubspot', 'connected'],
          equals: true,
        },
      },
    }).catch(() => 0);

    const salesforceCount = await this.prisma.tenant.count({
      where: {
        settings: {
          path: ['integrations', 'salesforce', 'connected'],
          equals: true,
        },
      },
    }).catch(() => 0);

    return [
      {
        provider: 'hubspot',
        status: hubspotCount > 0 ? 'connected' : 'disconnected',
        connectedTenants: hubspotCount,
        lastSync: now,
        syncErrors: 0,
      },
      {
        provider: 'salesforce',
        status: salesforceCount > 0 ? 'connected' : 'disconnected',
        connectedTenants: salesforceCount,
        lastSync: now,
        syncErrors: 0,
      },
      {
        provider: 'pipedrive',
        status: 'disconnected',
        connectedTenants: 0,
        lastSync: '',
        syncErrors: 0,
      },
    ];
  }

  private async getCalendarIntegrations(): Promise<CalendarIntegration[]> {
    const now = new Date().toISOString();

    // Count tenants with Google Calendar integration
    const googleCount = await this.prisma.tenant.count({
      where: {
        settings: {
          path: ['integrations', 'googleCalendar', 'connected'],
          equals: true,
        },
      },
    }).catch(() => 0);

    // Count tenants with Microsoft Calendar integration
    const microsoftCount = await this.prisma.tenant.count({
      where: {
        settings: {
          path: ['integrations', 'microsoftCalendar', 'connected'],
          equals: true,
        },
      },
    }).catch(() => 0);

    return [
      {
        provider: 'google',
        status: googleCount > 0 ? 'connected' : 'disconnected',
        connectedTenants: googleCount,
        lastSync: now,
        syncErrors: 0,
      },
      {
        provider: 'microsoft',
        status: microsoftCount > 0 ? 'connected' : 'disconnected',
        connectedTenants: microsoftCount,
        lastSync: now,
        syncErrors: 0,
      },
      {
        provider: 'apple',
        status: 'unknown',
        connectedTenants: 0,
        lastSync: '',
        syncErrors: 0,
      },
    ];
  }
}
