import {
  Controller,
  Get,
  Post,
  Put,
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
import { CustomerContextsService } from './customer-contexts.service.js';
import {
  CreateCustomerContextDto,
  UpdateCustomerContextDto,
  IncrementStatsDto,
  CustomerContextResponse,
  CustomerContextListResponse,
} from './dto/customer-context.dto.js';

@ApiTags('Customer Contexts')
@Controller('tenants/:tenantId/customer-contexts')
@UseGuards(JwtAuthGuard)
export class CustomerContextsController {
  constructor(private readonly customerContextsService: CustomerContextsService) {}

  @Post()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateCustomerContextDto,
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.create(tenantId, dto);
  }

  @Get()
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findAll(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('activeOnly') activeOnly?: string,
    @Query('needsFollowUp') needsFollowUp?: string,
  ): Promise<CustomerContextListResponse> {
    return this.customerContextsService.findAll(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
      activeOnly === 'true',
      needsFollowUp === 'true',
    );
  }

  @Get('active')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getActiveConversations(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<CustomerContextResponse[]> {
    return this.customerContextsService.getActiveConversations(tenantId);
  }

  @Get('follow-ups')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getFollowUps(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<CustomerContextListResponse> {
    return this.customerContextsService.getFollowUps(
      tenantId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get('customer/:customerId')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findByCustomer(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.findByCustomer(customerId, tenantId);
  }

  @Post('customer/:customerId/get-or-create')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async getOrCreate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.getOrCreate(customerId, tenantId);
  }

  @Post('customer/:customerId/start-conversation')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async startConversation(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body('channel') channel: string,
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.startConversation(customerId, tenantId, channel);
  }

  @Post('customer/:customerId/end-conversation')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async endConversation(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() summary?: { intent?: string; sentiment?: string; summary?: string },
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.endConversation(customerId, tenantId, summary);
  }

  @Post('customer/:customerId/increment-stats')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async incrementStats(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('customerId', ParseUUIDPipe) customerId: string,
    @Body() dto: IncrementStatsDto,
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.incrementStats(customerId, tenantId, dto);
  }

  @Get(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async findOne(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.findOne(id, tenantId);
  }

  @Put(':id')
  @Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
  async update(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerContextDto,
  ): Promise<CustomerContextResponse> {
    return this.customerContextsService.update(id, tenantId, dto);
  }

  @Delete(':id')
  @Roles(UserRoles.BUSINESS_OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.customerContextsService.remove(id, tenantId);
  }
}
