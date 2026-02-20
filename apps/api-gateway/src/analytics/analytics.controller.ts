import { Controller, Get, Query, Param, UseGuards, Logger } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { AnalyticsService } from './analytics.service.js';
import { DateRangeQueryDto, RevenueByPeriodQueryDto, RevenuePeriod } from './dto/analytics.dto.js';

@ApiTags('Analytics')
@Controller('analytics')
@UseGuards(JwtAuthGuard)
export class AnalyticsController {
  private readonly logger = new Logger(AnalyticsController.name);

  constructor(private readonly analyticsService: AnalyticsService) {}

  /**
   * Get call analytics for a tenant
   * GET /analytics/tenants/:tenantId/calls
   */
  @Get('tenants/:tenantId/calls')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getCallAnalytics(@Param('tenantId') tenantId: string, @Query() query: DateRangeQueryDto) {
    this.logger.log(`Fetching call analytics for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getCallAnalytics(tenantId, startDate, endDate);
  }

  /**
   * Get appointment analytics for a tenant
   * GET /analytics/tenants/:tenantId/appointments
   */
  @Get('tenants/:tenantId/appointments')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getAppointmentAnalytics(
    @Param('tenantId') tenantId: string,
    @Query() query: DateRangeQueryDto,
  ) {
    this.logger.log(`Fetching appointment analytics for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getAppointmentAnalytics(tenantId, startDate, endDate);
  }

  /**
   * Get customer analytics for a tenant
   * GET /analytics/tenants/:tenantId/customers
   */
  @Get('tenants/:tenantId/customers')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getCustomerAnalytics(
    @Param('tenantId') tenantId: string,
    @Query() query: DateRangeQueryDto,
  ) {
    this.logger.log(`Fetching customer analytics for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getCustomerAnalytics(tenantId, startDate, endDate);
  }

  /**
   * Get cost analytics for a tenant (Vapi costs)
   * GET /analytics/tenants/:tenantId/costs
   */
  @Get('tenants/:tenantId/costs')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getCostAnalytics(@Param('tenantId') tenantId: string, @Query() query: DateRangeQueryDto) {
    this.logger.log(`Fetching cost analytics for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getCostAnalytics(tenantId, startDate, endDate);
  }

  /**
   * Get dashboard summary for a tenant (quick overview)
   * GET /analytics/tenants/:tenantId/dashboard
   */
  @Get('tenants/:tenantId/dashboard')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getDashboardSummary(@Param('tenantId') tenantId: string) {
    this.logger.log(`Fetching dashboard summary for tenant: ${tenantId}`);
    return this.analyticsService.getDashboardSummary(tenantId);
  }

  // ============================================================================
  // REVENUE ANALYTICS ENDPOINTS
  // ============================================================================

  /**
   * Get revenue analytics summary for a tenant
   * GET /analytics/tenants/:tenantId/revenue
   */
  @Get('tenants/:tenantId/revenue')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getRevenueAnalyticsSummary(
    @Param('tenantId') tenantId: string,
    @Query() query: DateRangeQueryDto,
  ) {
    this.logger.log(`Fetching revenue analytics summary for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getRevenueAnalyticsSummary(tenantId, startDate, endDate);
  }

  /**
   * Get revenue by period (daily, weekly, monthly)
   * GET /analytics/tenants/:tenantId/revenue/by-period
   */
  @Get('tenants/:tenantId/revenue/by-period')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getRevenueByPeriod(
    @Param('tenantId') tenantId: string,
    @Query() query: RevenueByPeriodQueryDto,
  ) {
    this.logger.log(
      `Fetching revenue by period for tenant: ${tenantId}, period: ${query.period || 'daily'}`,
    );
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;
    const period = (query.period || 'daily') as RevenuePeriod;

    return this.analyticsService.getRevenueByPeriod(tenantId, period, startDate, endDate);
  }

  /**
   * Get revenue breakdown by service
   * GET /analytics/tenants/:tenantId/revenue/by-service
   */
  @Get('tenants/:tenantId/revenue/by-service')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getRevenueByService(
    @Param('tenantId') tenantId: string,
    @Query() query: DateRangeQueryDto,
  ) {
    this.logger.log(`Fetching revenue by service for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getRevenueByService(tenantId, startDate, endDate);
  }

  /**
   * Get revenue breakdown by staff member
   * GET /analytics/tenants/:tenantId/revenue/by-staff
   */
  @Get('tenants/:tenantId/revenue/by-staff')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getRevenueByStaff(@Param('tenantId') tenantId: string, @Query() query: DateRangeQueryDto) {
    this.logger.log(`Fetching revenue by staff for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getRevenueByStaff(tenantId, startDate, endDate);
  }

  /**
   * Get revenue trends over time
   * GET /analytics/tenants/:tenantId/revenue/trends
   */
  @Get('tenants/:tenantId/revenue/trends')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getRevenueTrends(@Param('tenantId') tenantId: string, @Query() query: DateRangeQueryDto) {
    this.logger.log(`Fetching revenue trends for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getRevenueTrends(tenantId, startDate, endDate);
  }

  /**
   * Get average transaction value analytics
   * GET /analytics/tenants/:tenantId/revenue/average-transaction
   */
  @Get('tenants/:tenantId/revenue/average-transaction')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getAverageTransactionValue(
    @Param('tenantId') tenantId: string,
    @Query() query: DateRangeQueryDto,
  ) {
    this.logger.log(`Fetching average transaction value for tenant: ${tenantId}`);
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;

    return this.analyticsService.getAverageTransactionValue(tenantId, startDate, endDate);
  }
}
