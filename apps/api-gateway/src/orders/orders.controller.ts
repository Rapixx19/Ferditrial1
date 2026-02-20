import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { DualAuth } from '../auth/decorators/dual-auth.decorator.js';
import { RequireScopes } from '../auth/decorators/require-scopes.decorator.js';
import { TenantGuard } from '../common/guards/tenant.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { OrdersService } from './orders.service.js';
import { TenantRequiredException } from '../common/exceptions/business.exception.js';
import {
  CreateOrderDto,
  UpdateOrderDto,
  UpdateOrderStatusDto,
  CancelOrderDto,
  OrderFiltersDto,
  OrderResponse,
  OrderListResponse,
  KanbanDataResponse,
  OrderStatsResponse,
} from './dto/order.dto.js';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: string;
  tenantId: string | null;
}

@ApiTags('Orders')
@Controller('orders')
@DualAuth()
@UseGuards(TenantGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * List all orders with filters
   * GET /orders
   */
  @Get()
  @RequireScopes('read:orders')
  async findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() filters: OrderFiltersDto,
  ): Promise<OrderListResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.ordersService.findAll(user.tenantId, filters);
  }

  /**
   * Get Kanban board data
   * GET /orders/kanban
   */
  @Get('kanban')
  @RequireScopes('read:orders')
  async getKanban(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<KanbanDataResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.ordersService.getKanbanData(user.tenantId);
  }

  /**
   * Get order statistics
   * GET /orders/stats
   */
  @Get('stats')
  @RequireScopes('read:orders')
  async getStats(
    @CurrentUser() user: AuthenticatedUser,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ): Promise<OrderStatsResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.ordersService.getOrderStats(
      user.tenantId,
      startDate,
      endDate,
    );
  }

  /**
   * Get a single order by ID
   * GET /orders/:id
   */
  @Get(':id')
  @RequireScopes('read:orders')
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OrderResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.ordersService.findOne(user.tenantId, id);
  }

  /**
   * Create a new order (manual order creation)
   * POST /orders
   */
  @Post()
  @RequireScopes('write:orders')
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrderDto,
  ): Promise<OrderResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.ordersService.create(user.tenantId, dto);
  }

  /**
   * Update an order
   * PATCH /orders/:id
   */
  @Patch(':id')
  @RequireScopes('write:orders')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderDto,
  ): Promise<OrderResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    return this.ordersService.update(user.tenantId, id, dto);
  }

  /**
   * Update order status
   * PATCH /orders/:id/status
   */
  @Patch(':id/status')
  @RequireScopes('write:orders')
  async updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ): Promise<OrderResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    // Set changedBy to current user if not provided
    if (!dto.changedBy) {
      dto.changedBy = user.id;
      dto.changedByType = 'staff';
    }
    return this.ordersService.updateStatus(user.tenantId, id, dto);
  }

  /**
   * Cancel an order
   * POST /orders/:id/cancel
   */
  @Post(':id/cancel')
  @RequireScopes('write:orders')
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelOrderDto,
  ): Promise<OrderResponse> {
    if (!user.tenantId) {
      throw new TenantRequiredException();
    }
    // Set cancelledBy to current user if not provided
    if (!dto.cancelledBy) {
      dto.cancelledBy = user.id;
    }
    return this.ordersService.cancel(user.tenantId, id, dto);
  }
}
