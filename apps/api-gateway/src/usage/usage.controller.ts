import 'reflect-metadata';
import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { UsageService } from './usage.service.js';
import {
  UsageStatsDto,
  PlanLimitsDto,
  PlanDetailsDto,
  AllPlansDto,
} from './dto/usage.dto.js';

@ApiTags('Usage')
@ApiBearerAuth('JWT-auth')
@Controller('tenants/:tenantId/usage')
@UseGuards(JwtAuthGuard, TenantGuard)
export class UsageController {
  constructor(private readonly usageService: UsageService) {}

  @Get()
  @ApiOperation({
    summary: 'Get tenant usage statistics',
    description: 'Returns current usage (minutes, messages) for the billing period',
  })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  @ApiResponse({ status: 200, description: 'Usage statistics' })
  @ApiResponse({ status: 404, description: 'Tenant not found' })
  async getUsage(@Param('tenantId') tenantId: string): Promise<UsageStatsDto> {
    return this.usageService.getTenantUsage(tenantId);
  }

  @Get('limits')
  @ApiOperation({
    summary: 'Check plan limits status',
    description: 'Returns whether the tenant is within their plan limits and usage percentages',
  })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  @ApiResponse({ status: 200, description: 'Plan limits status' })
  async getLimits(@Param('tenantId') tenantId: string): Promise<PlanLimitsDto> {
    return this.usageService.checkPlanLimits(tenantId);
  }

  @Get('plan')
  @ApiOperation({
    summary: 'Get current plan details',
    description: 'Returns the tenant\'s current plan tier and configuration',
  })
  @ApiParam({ name: 'tenantId', description: 'Tenant UUID' })
  @ApiResponse({ status: 200, description: 'Plan details' })
  @ApiResponse({ status: 404, description: 'No subscription found' })
  async getPlan(@Param('tenantId') tenantId: string): Promise<PlanDetailsDto> {
    return this.usageService.getTenantPlan(tenantId);
  }

  @Get('plans')
  @ApiOperation({
    summary: 'Get all available plans',
    description: 'Returns configuration for all available subscription tiers',
  })
  @ApiResponse({ status: 200, description: 'All plan configurations' })
  async getAllPlans(): Promise<AllPlansDto> {
    return { plans: this.usageService.getAllPlanConfigs() };
  }
}
