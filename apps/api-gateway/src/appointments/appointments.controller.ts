import 'reflect-metadata';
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
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppointmentsService } from './appointments.service.js';
import { RecurringAppointmentsService } from './recurring-appointments.service.js';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  AppointmentResponse,
  AppointmentListResponse,
  AvailabilitySlot,
} from './dto/appointment.dto.js';
import { RescheduleAppointmentDto, RescheduleAppointmentResponse } from './dto/reschedule.dto.js';
import {
  CreateRecurringAppointmentDto,
  RecurringAppointmentSeriesResponse,
  RecurringSeriesAppointmentsResponse,
  CancelSeriesResponse,
  CancelRecurringSeriesDto,
  AddRecurrenceExceptionDto,
  ExceptionResponse,
  ExceptionListResponse,
  ModifySeriesFromDto,
  ModifySeriesFromResponse,
  TerminateSeriesDto,
  TerminateSeriesResponse,
  UpdateSingleOccurrenceDto,
  UpdateSingleOccurrenceResponse,
} from './dto/recurring.dto.js';
import { DualAuth } from '../auth/decorators/dual-auth.decorator.js';
import { RequireScopes } from '../auth/decorators/require-scopes.decorator.js';
import { Roles, UserRoles } from '../common/decorators/roles.decorator.js';
import { PaginationDto } from '../common/dto/pagination.dto.js';

@ApiTags('Appointments')
@Controller('tenants/:tenantId/appointments')
@DualAuth()
export class AppointmentsController {
  constructor(
    private readonly appointmentsService: AppointmentsService,
    private readonly recurringAppointmentsService: RecurringAppointmentsService,
  ) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateAppointmentDto,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.create({ ...dto, tenantId });
  }

  @Post('bulk')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:appointments')
  async createBulk(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dtos: CreateAppointmentDto[],
  ): Promise<AppointmentResponse[]> {
    return this.appointmentsService.createBulk(tenantId, dtos);
  }

  @Patch('bulk/status')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async updateBulkStatus(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body('ids') ids: string[],
    @Body('status') status: string,
  ): Promise<AppointmentResponse[]> {
    return this.appointmentsService.updateBulkStatus(ids, tenantId, status);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:appointments')
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() pagination: PaginationDto,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('status') status?: string,
    @Query('customerId') customerId?: string,
    @Query('staffId') staffId?: string,
    @Query('includeDeleted') includeDeleted?: string,
  ): Promise<AppointmentListResponse> {
    return this.appointmentsService.findAllByTenant(
      tenantId,
      pagination.page,
      pagination.limit,
      startDate,
      endDate,
      status,
      customerId,
      staffId,
      includeDeleted === 'true',
    );
  }

  @Get('availability')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:appointments')
  async getAvailability(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('date') date: string,
    @Query('serviceId') serviceId?: string,
    @Query('staffId') staffId?: string,
    @Query('timezone') timezone?: string,
  ): Promise<AvailabilitySlot[]> {
    return this.appointmentsService.getAvailability(tenantId, date, serviceId, staffId, timezone);
  }

  @Get('customer/:customerId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:appointments')
  async findByCustomer(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Query() pagination: PaginationDto,
  ): Promise<AppointmentListResponse> {
    return this.appointmentsService.findByCustomer(
      tenantId,
      customerId,
      pagination.page,
      pagination.limit,
    );
  }

  @Get('customer/:customerId/upcoming')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:appointments')
  async getUpcoming(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ): Promise<AppointmentResponse[]> {
    return this.appointmentsService.getUpcoming(tenantId, customerId);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:appointments')
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAppointmentDto,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.update(id, tenantId, dto);
  }

  @Patch(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async patch(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAppointmentDto,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.update(id, tenantId, dto);
  }

  @Post(':id/confirm')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async confirm(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.confirm(id, tenantId);
  }

  @Post(':id/cancel')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async cancel(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.cancel(id, tenantId);
  }

  @Post(':id/complete')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async complete(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.complete(id, tenantId);
  }

  @Post(':id/no-show')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async markNoShow(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.markNoShow(id, tenantId);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:appointments')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.appointmentsService.remove(id, tenantId);
  }

  @Post(':id/restore')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async restore(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AppointmentResponse> {
    return this.appointmentsService.restore(id, tenantId);
  }

  @Delete('bulk')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:appointments')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeBulk(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body('ids') ids: string[],
  ): Promise<void> {
    return this.appointmentsService.removeBulk(ids, tenantId);
  }

  @Post('bulk/delete')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:appointments')
  @HttpCode(HttpStatus.NO_CONTENT)
  async bulkDelete(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body('ids') ids: string[],
  ): Promise<void> {
    return this.appointmentsService.removeBulk(ids, tenantId);
  }

  // ============================================
  // Reschedule Endpoints
  // ============================================

  /**
   * Reschedules an existing appointment to a new date/time.
   * Tracks the original appointment date and emits a real-time event.
   */
  @Patch(':id/reschedule')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async reschedule(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RescheduleAppointmentDto,
  ): Promise<RescheduleAppointmentResponse> {
    return this.appointmentsService.reschedule(id, tenantId, dto);
  }

  // ============================================
  // Recurring Appointment Endpoints
  // ============================================

  /**
   * Creates a recurring appointment series.
   * Generates multiple appointments based on the recurrence pattern.
   */
  @Post('recurring')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async createRecurring(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateRecurringAppointmentDto,
  ): Promise<RecurringAppointmentSeriesResponse> {
    return this.recurringAppointmentsService.createRecurringSeries({ ...dto, tenantId });
  }

  /**
   * Retrieves all appointments in a recurring series.
   */
  @Get('series/:groupId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:appointments')
  async getSeriesAppointments(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('groupId') groupId: string,
    @Query() pagination: PaginationDto,
  ): Promise<RecurringSeriesAppointmentsResponse> {
    return this.recurringAppointmentsService.getSeriesAppointments(
      groupId,
      tenantId,
      pagination.page,
      pagination.limit,
    );
  }

  /**
   * Cancels all or future appointments in a recurring series.
   */
  @Delete('series/:groupId')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:appointments')
  async cancelSeries(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('groupId') groupId: string,
    @Body() dto?: CancelRecurringSeriesDto,
  ): Promise<CancelSeriesResponse> {
    return this.recurringAppointmentsService.cancelSeries(groupId, tenantId, dto);
  }

  // ============================================
  // Extended Recurring Appointment Endpoints
  // ============================================

  /**
   * Adds an exception date to a recurring series (skip a specific occurrence).
   */
  @Post('series/:groupId/exceptions')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async addException(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('groupId') groupId: string,
    @Body() dto: AddRecurrenceExceptionDto,
  ): Promise<ExceptionResponse> {
    return this.recurringAppointmentsService.addException(groupId, tenantId, dto);
  }

  /**
   * Removes an exception date from a recurring series.
   */
  @Delete('series/:groupId/exceptions/:date')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeException(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('groupId') groupId: string,
    @Param('date') exceptionDate: string,
  ): Promise<void> {
    return this.recurringAppointmentsService.removeException(groupId, tenantId, exceptionDate);
  }

  /**
   * Lists all exception dates for a recurring series.
   */
  @Get('series/:groupId/exceptions')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('read:appointments')
  async getExceptions(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('groupId') groupId: string,
  ): Promise<ExceptionListResponse> {
    return this.recurringAppointmentsService.getExceptions(groupId, tenantId);
  }

  /**
   * Modifies all appointments in a series from a specific date onwards.
   */
  @Put('series/:groupId/from/:date')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async modifySeriesFrom(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('groupId') groupId: string,
    @Param('date') fromDate: string,
    @Body() dto: ModifySeriesFromDto,
  ): Promise<ModifySeriesFromResponse> {
    return this.recurringAppointmentsService.modifySeriesFrom(groupId, tenantId, fromDate, dto);
  }

  /**
   * Terminates a recurring series after a specific date.
   */
  @Post('series/:groupId/terminate')
  @Roles(UserRoles.BUSINESS_OWNER)
  @RequireScopes('write:appointments')
  async terminateSeries(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('groupId') groupId: string,
    @Body() dto: TerminateSeriesDto,
  ): Promise<TerminateSeriesResponse> {
    return this.recurringAppointmentsService.terminateSeries(groupId, tenantId, dto);
  }

  /**
   * Updates a single occurrence without affecting the rest of the series.
   */
  @Put(':id/override')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  @RequireScopes('write:appointments')
  async updateSingleOccurrence(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) appointmentId: string,
    @Body() dto: UpdateSingleOccurrenceDto,
  ): Promise<UpdateSingleOccurrenceResponse> {
    return this.recurringAppointmentsService.updateSingleOccurrence(appointmentId, tenantId, dto);
  }
}
