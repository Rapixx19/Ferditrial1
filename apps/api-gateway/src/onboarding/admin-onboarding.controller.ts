import 'reflect-metadata';
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { AdminOnboardingService } from './admin-onboarding.service.js';
import {
  CreateTenantShellDto,
  ConfigureTenantDto,
  UpdateAiConfigDto,
  QaSimulationRequestDto,
  TenantShellResponse,
  DeploymentStatusResponse,
  QaSimulationResultDto,
  PreviewTokenResponse,
} from './dto/admin-onboarding.dto.js';

@ApiTags('Admin Onboarding')
@Controller('admin/onboarding')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('platform_admin')
export class AdminOnboardingController {
  constructor(
    private readonly adminOnboardingService: AdminOnboardingService,
  ) {}

  /**
   * Create a tenant shell with an owner user.
   */
  @Post('tenants')
  async createTenantShell(
    @Body() dto: CreateTenantShellDto,
  ): Promise<TenantShellResponse> {
    return this.adminOnboardingService.createTenantShell(dto);
  }

  /**
   * Update tenant configuration (hours, language, tone, etc.).
   */
  @Patch('tenants/:id/configure')
  async configureTenant(
    @Param('id') id: string,
    @Body() dto: ConfigureTenantDto,
  ): Promise<{ success: boolean; message: string }> {
    return this.adminOnboardingService.configureTenant(id, dto);
  }

  /**
   * Provision VAPI AI assistant for the tenant.
   */
  @Post('tenants/:id/provision-ai')
  async provisionAiAssistant(
    @Param('id') id: string,
  ): Promise<{ success: boolean; assistantId: string | null; message: string }> {
    return this.adminOnboardingService.provisionAiAssistant(id);
  }

  /**
   * Update AI assistant configuration (prompt, voice, tools).
   */
  @Patch('tenants/:id/ai-config')
  async updateAiConfig(
    @Param('id') id: string,
    @Body() dto: UpdateAiConfigDto,
  ): Promise<{ success: boolean; message: string }> {
    return this.adminOnboardingService.updateAiAssistant(id, dto);
  }

  /**
   * Run QA simulation scenarios against the tenant's AI config.
   */
  @Post('tenants/:id/qa-simulate')
  async runQaSimulation(
    @Param('id') id: string,
    @Body() dto: QaSimulationRequestDto,
  ): Promise<QaSimulationResultDto> {
    return this.adminOnboardingService.runQaSimulation(id, dto);
  }

  /**
   * Generate a preview link for the business owner.
   */
  @Post('tenants/:id/preview-token')
  async generatePreviewToken(
    @Param('id') id: string,
  ): Promise<PreviewTokenResponse> {
    return this.adminOnboardingService.generatePreviewToken(id);
  }

  /**
   * Activate the tenant (go live).
   */
  @Post('tenants/:id/activate')
  async activateTenant(
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.adminOnboardingService.activateTenant(id);
  }

  /**
   * Get deployment status and checklist for a tenant.
   */
  @Get('tenants/:id/status')
  async getDeploymentStatus(
    @Param('id') id: string,
  ): Promise<DeploymentStatusResponse> {
    return this.adminOnboardingService.getDeploymentStatus(id);
  }
}
