import 'reflect-metadata';
import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  SetMetadata,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PhoneNumbersService } from './phone-numbers.service.js';
import { ArchivesService } from './archives.service.js';
import { CoolingOffScheduler } from './cooling-off.scheduler.js';
import {
  AddPhoneNumberDto,
  AssignPhoneNumberDto,
  ReleasePhoneNumberDto,
  PhoneNumberPoolResponse,
  PhoneNumberListResponse,
  PhoneNumberHistoryResponse,
  ArchivedConversationListResponse,
} from './dto/phone-number.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { SKIP_TENANT_CHECK_KEY } from '../common/guards/tenant.guard.js';

// Decorator to skip tenant check for admin endpoints
const SkipTenantCheck = () => SetMetadata(SKIP_TENANT_CHECK_KEY, true);

/**
 * Phone Number Pool Management Controller
 * All endpoints require platform_admin role
 */
@ApiTags('Phone Numbers')
@Controller('admin/phone-numbers')
@UseGuards(JwtAuthGuard)
@SkipTenantCheck()
@Roles(UserRoles.PLATFORM_ADMIN)
export class PhoneNumbersController {
  constructor(
    private readonly phoneNumbersService: PhoneNumbersService,
    private readonly archivesService: ArchivesService,
    private readonly coolingOffScheduler: CoolingOffScheduler,
  ) {}

  /**
   * GET /api/admin/phone-numbers
   * List all phone numbers in the pool with optional filtering
   */
  @Get()
  async findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
  ): Promise<PhoneNumberListResponse> {
    return this.phoneNumbersService.findAll(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      status,
      type,
    );
  }

  /**
   * GET /api/admin/phone-numbers/available
   * Get all available phone numbers, optionally filtered by type
   */
  @Get('available')
  async getAvailableNumbers(@Query('type') type?: string): Promise<PhoneNumberPoolResponse[]> {
    return this.phoneNumbersService.getAvailableNumbers(type);
  }

  /**
   * GET /api/admin/phone-numbers/cooling-off
   * Get all phone numbers currently in cooling-off period
   */
  @Get('cooling-off')
  async getCoolingOffNumbers(): Promise<PhoneNumberPoolResponse[]> {
    return this.phoneNumbersService.getCoolingOffNumbers();
  }

  /**
   * GET /api/admin/phone-numbers/archives
   * Get archived conversations by phone number
   */
  @Get('archives')
  async getArchivedConversations(
    @Query('phoneNumber') phoneNumber?: string,
    @Query('tenantId') tenantId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<ArchivedConversationListResponse> {
    if (phoneNumber) {
      return this.archivesService.getArchivedConversationsByPhone(
        phoneNumber,
        page ? parseInt(page, 10) : 1,
        limit ? parseInt(limit, 10) : 20,
      );
    }
    if (tenantId) {
      return this.archivesService.getArchivedConversationsByTenant(
        tenantId,
        page ? parseInt(page, 10) : 1,
        limit ? parseInt(limit, 10) : 20,
      );
    }
    // Return empty list if no filter provided
    return { data: [], total: 0, page: 1, limit: 20 };
  }

  /**
   * GET /api/admin/phone-numbers/:phoneNumber
   * Get a specific phone number by its E.164 formatted number
   */
  @Get(':phoneNumber')
  async getNumberByPhone(
    @Param('phoneNumber') phoneNumber: string,
  ): Promise<PhoneNumberPoolResponse> {
    return this.phoneNumbersService.getNumberByPhone(phoneNumber);
  }

  /**
   * POST /api/admin/phone-numbers
   * Add a new phone number to the pool
   */
  @Post()
  async addNumberToPool(@Body() dto: AddPhoneNumberDto): Promise<PhoneNumberPoolResponse> {
    return this.phoneNumbersService.addNumberToPool(dto);
  }

  /**
   * DELETE /api/admin/phone-numbers/:phoneNumber
   * Retire a phone number from the pool
   */
  @Delete(':phoneNumber')
  @HttpCode(HttpStatus.NO_CONTENT)
  async retireNumber(@Param('phoneNumber') phoneNumber: string): Promise<void> {
    return this.phoneNumbersService.retireNumber(phoneNumber);
  }

  /**
   * POST /api/admin/phone-numbers/:phoneNumber/assign
   * Assign a phone number to a tenant
   */
  @Post(':phoneNumber/assign')
  async assignNumberToTenant(
    @Param('phoneNumber') phoneNumber: string,
    @Body() dto: AssignPhoneNumberDto,
  ): Promise<PhoneNumberPoolResponse> {
    return this.phoneNumbersService.assignNumberToTenant(phoneNumber, dto.tenantId);
  }

  /**
   * POST /api/admin/phone-numbers/:phoneNumber/release
   * Release a phone number from its current tenant
   */
  @Post(':phoneNumber/release')
  async releaseNumberFromTenant(
    @Param('phoneNumber') phoneNumber: string,
    @Body() dto: ReleasePhoneNumberDto,
  ): Promise<PhoneNumberPoolResponse> {
    // Get the current number to archive conversations before releasing
    const number = await this.phoneNumbersService.getNumberByPhone(phoneNumber);

    // Archive conversations if the number was assigned
    if (number.currentTenantId) {
      await this.archivesService.archiveConversationsForNumber(
        phoneNumber,
        number.currentTenantId,
        dto.reason,
      );
    }

    return this.phoneNumbersService.releaseNumberFromTenant(phoneNumber, dto.reason);
  }

  /**
   * GET /api/admin/phone-numbers/:phoneNumber/history
   * Get the assignment history for a phone number
   */
  @Get(':phoneNumber/history')
  async getNumberHistory(
    @Param('phoneNumber') phoneNumber: string,
  ): Promise<PhoneNumberHistoryResponse> {
    return this.phoneNumbersService.getNumberHistory(phoneNumber);
  }

  /**
   * POST /api/admin/phone-numbers/maintenance/process-cooling-off
   * Manually trigger cooling-off processing
   */
  @Post('maintenance/process-cooling-off')
  async processManualCoolingOff(): Promise<{ releasedCount: number }> {
    return this.coolingOffScheduler.manualProcessCoolingOff();
  }

  /**
   * POST /api/admin/phone-numbers/maintenance/cleanup-archives
   * Manually trigger archive cleanup
   */
  @Post('maintenance/cleanup-archives')
  async cleanupArchives(): Promise<{ deletedCount: number }> {
    return this.coolingOffScheduler.manualCleanupArchives();
  }
}
