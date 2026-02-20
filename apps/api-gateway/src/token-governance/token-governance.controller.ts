import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  SetMetadata,
} from '@nestjs/common';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { TokenGovernanceService } from './token-governance.service.js';
import {
  CreateTokenTierDto,
  UpdateTokenTierDto,
  AssignTierDto,
  UpdateTenantTokenConfigDto,
  PauseAiDto,
  AddBonusTokensDto,
  TokenUsageQueryDto,
} from './dto/token-governance.dto.js';

const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

@Controller('api/admin/token-governance')
@Roles(UserRoles.PLATFORM_ADMIN)
@SkipTenantCheck()
export class TokenGovernanceController {
  constructor(private readonly tokenGovernanceService: TokenGovernanceService) {}

  // ===========================================================================
  // Tier Management
  // ===========================================================================

  @Get('tiers')
  async listTiers() {
    return this.tokenGovernanceService.listTiers();
  }

  @Post('tiers')
  async createTier(
    @Body() dto: CreateTokenTierDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.tokenGovernanceService.createTier(dto, user.id);
  }

  @Get('tiers/:id')
  async getTier(@Param('id') id: string) {
    return this.tokenGovernanceService.getTier(id);
  }

  @Put('tiers/:id')
  async updateTier(
    @Param('id') id: string,
    @Body() dto: UpdateTokenTierDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.tokenGovernanceService.updateTier(id, dto, user.id);
  }

  @Delete('tiers/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTier(
    @Param('id') id: string,
    @CurrentUser() user: { id: string },
  ) {
    await this.tokenGovernanceService.deleteTier(id, user.id);
  }

  // ===========================================================================
  // Overview / Analytics
  // ===========================================================================

  @Get('overview')
  async getOverview() {
    return this.tokenGovernanceService.getOverview();
  }

  @Get('usage')
  async getAllTenantsUsage(@Query() query: TokenUsageQueryDto) {
    return this.tokenGovernanceService.getAllTenantsUsage(query);
  }

  @Get('tier-distribution')
  async getTierDistribution() {
    return this.tokenGovernanceService.getTierDistribution();
  }

  // ===========================================================================
  // Per-Tenant Config
  // ===========================================================================

  @Get('tenants/:tenantId')
  async getTenantConfig(@Param('tenantId') tenantId: string) {
    const config = await this.tokenGovernanceService.getTenantConfig(tenantId);
    if (!config) {
      return { message: 'No token config assigned to this tenant' };
    }
    return config;
  }

  @Post('tenants/:tenantId/assign')
  async assignTier(
    @Param('tenantId') tenantId: string,
    @Body() dto: AssignTierDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.tokenGovernanceService.assignTierToTenant(tenantId, dto, user.id);
  }

  @Put('tenants/:tenantId')
  async updateTenantConfig(
    @Param('tenantId') tenantId: string,
    @Body() dto: UpdateTenantTokenConfigDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.tokenGovernanceService.updateTenantConfig(tenantId, dto, user.id);
  }

  @Post('tenants/:tenantId/pause')
  @HttpCode(HttpStatus.OK)
  async pauseAi(
    @Param('tenantId') tenantId: string,
    @Body() dto: PauseAiDto,
    @CurrentUser() user: { id: string },
  ) {
    await this.tokenGovernanceService.pauseAiForTenant(tenantId, dto.reason, user.id);
    return { message: 'AI paused for tenant' };
  }

  @Post('tenants/:tenantId/resume')
  @HttpCode(HttpStatus.OK)
  async resumeAi(
    @Param('tenantId') tenantId: string,
    @CurrentUser() user: { id: string },
  ) {
    await this.tokenGovernanceService.resumeAiForTenant(tenantId, user.id);
    return { message: 'AI resumed for tenant' };
  }

  @Post('tenants/:tenantId/bonus')
  @HttpCode(HttpStatus.OK)
  async addBonusTokens(
    @Param('tenantId') tenantId: string,
    @Body() dto: AddBonusTokensDto,
    @CurrentUser() user: { id: string },
  ) {
    await this.tokenGovernanceService.addBonusTokens(tenantId, dto.amount, user.id);
    return { message: `Added ${dto.amount} bonus tokens` };
  }

  @Get('tenants/:tenantId/usage')
  async getTenantUsage(
    @Param('tenantId') tenantId: string,
    @Query('periodStart') periodStart?: string,
    @Query('periodEnd') periodEnd?: string,
  ) {
    return this.tokenGovernanceService.getTenantUsage(tenantId, periodStart, periodEnd);
  }

  @Get('tenants/:tenantId/trends')
  async getTenantTrends(
    @Param('tenantId') tenantId: string,
    @Query('days') days?: string,
  ) {
    return this.tokenGovernanceService.getUsageTrends(tenantId, days ? parseInt(days, 10) : 30);
  }
}
