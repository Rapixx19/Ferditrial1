import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { CrmIntegrationsService } from './crm-integrations.service.js';
import { CrmSyncService, CustomerSyncResult } from './crm-sync.service.js';
import { CrmContact, SyncResult } from './adapters/crm-adapter.interface.js';
import {
  CreateCrmIntegrationDto,
  UpdateCrmIntegrationDto,
  CrmIntegrationResponse,
  CrmIntegrationListResponse,
  SyncOptionsDto,
} from './dto/crm-integration.dto.js';

@ApiTags('CRM Integrations')
@Controller('tenants/:tenantId/crm-integrations')
@UseGuards(JwtAuthGuard)
export class CrmIntegrationsController {
  constructor(
    private readonly crmIntegrationsService: CrmIntegrationsService,
    private readonly crmSyncService: CrmSyncService,
  ) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateCrmIntegrationDto,
  ): Promise<CrmIntegrationResponse> {
    return this.crmIntegrationsService.create(tenantId, dto);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<CrmIntegrationListResponse> {
    return this.crmIntegrationsService.findAll(tenantId);
  }

  @Get('providers')
  @Roles(UserRoles.BUSINESS_OWNER)
  async getSupportedProviders(): Promise<string[]> {
    return this.crmIntegrationsService.getSupportedProviders();
  }

  @Get('providers/:provider/field-mappings')
  @Roles(UserRoles.BUSINESS_OWNER)
  async getDefaultFieldMappings(
    @Param('provider') provider: string,
  ): Promise<Record<string, string>> {
    return this.crmIntegrationsService.getDefaultFieldMappings(provider);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CrmIntegrationResponse> {
    return this.crmIntegrationsService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCrmIntegrationDto,
  ): Promise<CrmIntegrationResponse> {
    return this.crmIntegrationsService.update(id, tenantId, dto);
  }

  @Post(':id/sync')
  @Roles(UserRoles.BUSINESS_OWNER)
  async triggerSync(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ status: string; message: string }> {
    return this.crmIntegrationsService.triggerSync(id, tenantId);
  }

  @Post(':id/test')
  @Roles(UserRoles.BUSINESS_OWNER)
  async testConnection(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.crmIntegrationsService.testConnection(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  async patch(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCrmIntegrationDto,
  ): Promise<CrmIntegrationResponse> {
    return this.crmIntegrationsService.update(id, tenantId, dto);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.crmIntegrationsService.remove(id, tenantId);
  }

  // ============ CRM Sync Endpoints ============

  @Get('adapters')
  @Roles(UserRoles.BUSINESS_OWNER)
  async getAvailableAdapters(): Promise<string[]> {
    return this.crmSyncService.getAvailableAdapters();
  }

  @Post(':id/sync/customers')
  @Roles(UserRoles.BUSINESS_OWNER)
  async syncCustomersFromCrm(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('since') since?: string,
  ): Promise<CustomerSyncResult> {
    const sinceDate = since ? new Date(since) : undefined;
    return this.crmSyncService.syncCustomersFromCrm(id, tenantId, sinceDate);
  }

  @Post(':id/sync/full')
  @Roles(UserRoles.BUSINESS_OWNER)
  async fullSync(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() options?: SyncOptionsDto,
  ): Promise<SyncResult> {
    return this.crmSyncService.fullSync(id, tenantId, options);
  }

  @Post(':id/push-customer/:customerId')
  @Roles(UserRoles.BUSINESS_OWNER)
  async pushCustomerToCrm(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ): Promise<CrmContact> {
    return this.crmSyncService.pushCustomerToCrm(id, tenantId, customerId);
  }

  @Post(':id/test-connection')
  @Roles(UserRoles.BUSINESS_OWNER)
  async testAdapterConnection(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.crmSyncService.testConnection(id, tenantId);
  }
}
