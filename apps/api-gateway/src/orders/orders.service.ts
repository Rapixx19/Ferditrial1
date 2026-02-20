import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import {
  CreateOrderDto,
  UpdateOrderDto,
  UpdateOrderStatusDto,
  CancelOrderDto,
  OrderFiltersDto,
  OrderResponse,
  OrderListResponse,
  KanbanDataResponse,
  KanbanColumn,
  OrderStatsResponse,
  OrderStatus,
} from './dto/order.dto.js';

/**
 * Kanban column configuration
 */
const KANBAN_COLUMNS: Array<{
  id: string;
  title: string;
  status: OrderStatus;
  color: string;
}> = [
  { id: 'pending', title: 'New Orders', status: 'pending', color: 'blue' },
  { id: 'confirmed', title: 'Confirmed', status: 'confirmed', color: 'purple' },
  { id: 'preparing', title: 'Preparing', status: 'preparing', color: 'yellow' },
  { id: 'ready', title: 'Ready', status: 'ready', color: 'green' },
  { id: 'delivery', title: 'Out for Delivery', status: 'out_for_delivery', color: 'orange' },
  { id: 'completed', title: 'Completed', status: 'completed', color: 'gray' },
];

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtimeService: RealtimeService,
  ) {}

  /**
   * Generate unique order number using atomic counter
   * Uses PostgreSQL upsert with row-level locking to prevent race conditions
   */
  private async generateOrderNumber(tenantId: string): Promise<string> {
    const today = new Date();
    const dateKey = today.toISOString().slice(0, 10).replace(/-/g, '');

    // Use raw SQL for atomic increment with INSERT ... ON CONFLICT to guarantee uniqueness
    // This uses PostgreSQL's native upsert with RETURNING for atomic counter increment
    const result = await this.prisma.$queryRaw<Array<{ counter: number }>>`
      INSERT INTO tenant_order_counters (id, tenant_id, date_key, counter, created_at, updated_at)
      VALUES (gen_random_uuid(), ${tenantId}::uuid, ${dateKey}, 1, NOW(), NOW())
      ON CONFLICT (tenant_id, date_key)
      DO UPDATE SET counter = tenant_order_counters.counter + 1, updated_at = NOW()
      RETURNING counter
    `;

    const sequence = String(result[0].counter).padStart(3, '0');
    return `ORD-${dateKey}-${sequence}`;
  }

  /**
   * Create a new order
   */
  async create(tenantId: string, dto: CreateOrderDto): Promise<OrderResponse> {
    // Generate order number
    const orderNumber = await this.generateOrderNumber(tenantId);

    // Calculate subtotal from items
    let subtotal = 0;
    const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];

    for (const item of dto.items) {
      let itemTotal = item.unitPrice * item.quantity;

      // Apply customization price modifiers
      if (item.customizations) {
        for (const customization of item.customizations) {
          if (customization.priceModifier) {
            itemTotal += customization.priceModifier * item.quantity;
          }
        }
      }

      subtotal += itemTotal;

      orderItems.push({
        menuItem: item.menuItemId ? { connect: { id: item.menuItemId } } : undefined,
        itemName: item.itemName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: itemTotal,
        customizations: (item.customizations || []) as unknown as Prisma.InputJsonValue,
        specialRequests: item.specialRequests || null,
      });
    }

    // Calculate totals
    const taxRate = dto.taxRate ?? 0.08; // Default 8% tax
    const taxAmount = subtotal * taxRate;
    const deliveryFee = dto.orderType === 'delivery' ? (dto.deliveryFee ?? 0) : 0;
    const tipAmount = dto.tipAmount ?? 0;
    const totalAmount = subtotal + taxAmount + deliveryFee + tipAmount;

    // Calculate estimated times
    const now = new Date();
    const estimatedReadyTime = dto.estimatedPrepMinutes
      ? new Date(now.getTime() + dto.estimatedPrepMinutes * 60000)
      : null;
    const estimatedDeliveryTime =
      dto.orderType === 'delivery' && dto.estimatedDeliveryMinutes
        ? new Date(
            now.getTime() +
              (dto.estimatedPrepMinutes || 0) * 60000 +
              dto.estimatedDeliveryMinutes * 60000,
          )
        : null;

    // Create order with items
    const order = await this.prisma.order.create({
      data: {
        tenantId,
        orderNumber,
        customerId: dto.customerId || null,
        callId: dto.callId || null,
        orderType: dto.orderType,
        status: 'pending',
        customerName: dto.customerName || null,
        customerPhone: dto.customerPhone,
        customerEmail: dto.customerEmail || null,
        deliveryAddress: dto.orderType === 'delivery' ? dto.deliveryAddress : null,
        deliveryInstructions: dto.orderType === 'delivery' ? dto.deliveryInstructions : null,
        subtotal,
        taxAmount,
        deliveryFee,
        tipAmount,
        totalAmount,
        estimatedReadyTime,
        estimatedDeliveryTime,
        notes: dto.notes || null,
        items: {
          create: orderItems,
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: 'pending',
            changedByType: 'system',
          },
        },
      },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                allergens: true,
              },
            },
          },
        },
        statusHistory: true,
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
      },
    });

    this.logger.log(`Order created: ${orderNumber} for tenant ${tenantId}`);

    // Emit real-time event
    this.emitOrderCreated(tenantId, order);

    return this.mapToResponse(order);
  }

  /**
   * Find all orders with filters and pagination
   */
  async findAll(tenantId: string, filters: OrderFiltersDto = {}): Promise<OrderListResponse> {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      tenantId,
      ...(filters.orderType && { orderType: filters.orderType }),
      ...(filters.status && { status: filters.status }),
      ...(filters.statuses && { status: { in: filters.statuses } }),
      ...(filters.customerId && { customerId: filters.customerId }),
      ...(filters.assignedStaffId && { assignedStaffId: filters.assignedStaffId }),
      ...(filters.startDate && {
        createdAt: { gte: new Date(filters.startDate) },
      }),
      ...(filters.endDate && {
        createdAt: { lte: new Date(filters.endDate) },
      }),
      ...(filters.search && {
        OR: [
          { orderNumber: { contains: filters.search, mode: 'insensitive' } },
          { customerName: { contains: filters.search, mode: 'insensitive' } },
          { customerPhone: { contains: filters.search } },
        ],
      }),
    };

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          items: {
            include: {
              menuItem: {
                select: {
                  allergens: true,
                },
              },
            },
          },
          customer: {
            select: {
              id: true,
              name: true,
              phone: true,
              email: true,
            },
          },
          assignedStaff: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  /**
   * Find a single order by ID
   */
  async findOne(tenantId: string, id: string): Promise<OrderResponse> {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                allergens: true,
              },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
        },
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        assignedStaff: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return this.mapToResponse(order);
  }

  /**
   * Update an order
   */
  async update(tenantId: string, id: string, dto: UpdateOrderDto): Promise<OrderResponse> {
    const existing = await this.prisma.order.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Order not found');
    }

    // Don't allow updates to cancelled orders
    if (existing.status === 'cancelled') {
      throw new BadRequestException('Cannot update a cancelled order');
    }

    const order = await this.prisma.order.update({
      where: { id },
      data: {
        customerName: dto.customerName,
        customerEmail: dto.customerEmail,
        deliveryAddress: dto.deliveryAddress,
        deliveryInstructions: dto.deliveryInstructions,
        tipAmount: dto.tipAmount !== undefined ? new Prisma.Decimal(dto.tipAmount) : undefined,
        notes: dto.notes,
        assignedStaffId: dto.assignedStaffId,
        assignedDriverId: dto.assignedDriverId,
        estimatedReadyTime: dto.estimatedReadyTime ? new Date(dto.estimatedReadyTime) : undefined,
        estimatedDeliveryTime: dto.estimatedDeliveryTime
          ? new Date(dto.estimatedDeliveryTime)
          : undefined,
      },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                allergens: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        assignedStaff: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    this.logger.log(`Order updated: ${order.orderNumber}`);

    // Emit real-time event
    this.realtimeService.emitToTenant(tenantId, 'order.updated', {
      order: this.mapToResponse(order),
      timestamp: new Date().toISOString(),
    });

    return this.mapToResponse(order);
  }

  /**
   * Update order status
   */
  async updateStatus(
    tenantId: string,
    id: string,
    dto: UpdateOrderStatusDto,
  ): Promise<OrderResponse> {
    const existing = await this.prisma.order.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Order not found');
    }

    // Validate status transition
    this.validateStatusTransition(existing.status, dto.status);

    // Determine timestamp field to update
    const timestampUpdates = this.getStatusTimestampUpdate(dto.status);

    const order = await this.prisma.order.update({
      where: { id },
      data: {
        status: dto.status,
        ...timestampUpdates,
        statusHistory: {
          create: {
            fromStatus: existing.status,
            toStatus: dto.status,
            changedBy: dto.changedBy || null,
            changedByType: dto.changedByType || 'system',
            reason: dto.reason || null,
          },
        },
      },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                allergens: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        assignedStaff: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    this.logger.log(
      `Order status changed: ${order.orderNumber} ${existing.status} -> ${dto.status}`,
    );

    // Emit real-time event
    this.emitOrderStatusChanged(tenantId, order, existing.status, dto.changedBy);

    return this.mapToResponse(order);
  }

  /**
   * Cancel an order
   */
  async cancel(tenantId: string, id: string, dto: CancelOrderDto): Promise<OrderResponse> {
    const existing = await this.prisma.order.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      throw new NotFoundException('Order not found');
    }

    // Can't cancel completed or already cancelled orders
    if (['completed', 'cancelled'].includes(existing.status)) {
      throw new BadRequestException(`Cannot cancel an order with status: ${existing.status}`);
    }

    const order = await this.prisma.order.update({
      where: { id },
      data: {
        status: 'cancelled',
        cancellationReason: dto.reason,
        cancelledAt: new Date(),
        statusHistory: {
          create: {
            fromStatus: existing.status,
            toStatus: 'cancelled',
            changedBy: dto.cancelledBy || null,
            changedByType: 'staff',
            reason: dto.reason,
          },
        },
      },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                allergens: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
      },
    });

    this.logger.log(`Order cancelled: ${order.orderNumber} - ${dto.reason}`);

    // Emit real-time event
    this.realtimeService.emitToTenant(tenantId, 'order.cancelled', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      reason: dto.reason,
      timestamp: new Date().toISOString(),
    });

    return this.mapToResponse(order);
  }

  /**
   * Get orders by status
   */
  async findByStatus(tenantId: string, status: OrderStatus): Promise<OrderResponse[]> {
    const orders = await this.prisma.order.findMany({
      where: { tenantId, status },
      orderBy: { createdAt: 'asc' },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                allergens: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        assignedStaff: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return orders.map(this.mapToResponse);
  }

  /**
   * Get Kanban board data
   */
  async getKanbanData(tenantId: string): Promise<KanbanDataResponse> {
    // Get all active orders (not cancelled)
    const orders = await this.prisma.order.findMany({
      where: {
        tenantId,
        status: { notIn: ['cancelled'] },
        // Only show orders from today for completed status
        OR: [
          { status: { not: 'completed' } },
          {
            status: 'completed',
            completedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
          },
        ],
      },
      orderBy: { createdAt: 'asc' },
      include: {
        items: {
          include: {
            menuItem: {
              select: {
                allergens: true,
              },
            },
          },
        },
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        assignedStaff: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Group orders by status
    const ordersByStatus = new Map<OrderStatus, OrderResponse[]>();
    for (const status of [
      'pending',
      'confirmed',
      'preparing',
      'ready',
      'out_for_delivery',
      'completed',
    ] as OrderStatus[]) {
      ordersByStatus.set(status, []);
    }

    for (const order of orders) {
      const mappedOrder = this.mapToResponse(order);
      const statusOrders = ordersByStatus.get(mappedOrder.status);
      if (statusOrders) {
        statusOrders.push(mappedOrder);
      }
    }

    // Build columns
    const columns: KanbanColumn[] = KANBAN_COLUMNS.map((col) => ({
      ...col,
      orders: ordersByStatus.get(col.status) || [],
      count: (ordersByStatus.get(col.status) || []).length,
    }));

    return {
      columns,
      totalOrders: orders.length,
      lastUpdated: new Date().toISOString(),
    };
  }

  /**
   * Get order statistics
   * Optimized: Uses groupBy aggregation instead of multiple COUNT queries
   */
  async getOrderStats(
    tenantId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<OrderStatsResponse> {
    const where: Prisma.OrderWhereInput = {
      tenantId,
      ...(startDate && {
        createdAt: { gte: new Date(startDate) },
      }),
      ...(endDate && {
        createdAt: { lte: new Date(endDate) },
      }),
    };

    // OPTIMIZATION: Use groupBy aggregations instead of multiple COUNT queries
    // This reduces the number of database round-trips from 7+ to 3
    const [statusAndTypeCounts, revenueData] = await Promise.all([
      // Single groupBy query for both status and orderType counts
      this.prisma.order.groupBy({
        by: ['status', 'orderType'],
        where,
        _count: { _all: true },
      }),
      this.prisma.order.aggregate({
        where: { ...where, status: { notIn: ['cancelled'] } },
        _sum: { totalAmount: true },
        _avg: { totalAmount: true },
      }),
    ]);

    // Calculate totals from groupBy results
    let totalOrders = 0;
    let deliveryOrders = 0;
    let pickupOrders = 0;

    // Get order counts by status from groupBy results
    const statusCounts = statusAndTypeCounts;

    const ordersByStatus: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      preparing: 0,
      ready: 0,
      out_for_delivery: 0,
      delivered: 0,
      completed: 0,
      cancelled: 0,
    };

    // Process groupBy results to get all counts in a single pass
    for (const item of statusCounts) {
      const count = item._count._all;
      totalOrders += count;

      // Aggregate by status
      ordersByStatus[item.status as OrderStatus] =
        (ordersByStatus[item.status as OrderStatus] || 0) + count;

      // Aggregate by orderType
      if (item.orderType === 'delivery') {
        deliveryOrders += count;
      } else if (item.orderType === 'pickup') {
        pickupOrders += count;
      }
    }

    // Calculate specific status counts from aggregated data
    const pendingOrders = ordersByStatus.pending;
    const completedOrders = ordersByStatus.completed;
    const cancelledOrders = ordersByStatus.cancelled;

    // Calculate average prep and delivery times for completed orders
    const completedOrdersWithTimes = await this.prisma.order.findMany({
      where: {
        ...where,
        status: 'completed',
        readyAt: { not: null },
      },
      select: {
        createdAt: true,
        readyAt: true,
        deliveredAt: true,
        orderType: true,
      },
    });

    let totalPrepTime = 0;
    let prepTimeCount = 0;
    let totalDeliveryTime = 0;
    let deliveryTimeCount = 0;

    for (const order of completedOrdersWithTimes) {
      if (order.readyAt) {
        totalPrepTime += order.readyAt.getTime() - order.createdAt.getTime();
        prepTimeCount++;

        if (order.orderType === 'delivery' && order.deliveredAt) {
          totalDeliveryTime += order.deliveredAt.getTime() - order.readyAt.getTime();
          deliveryTimeCount++;
        }
      }
    }

    const averagePrepTime =
      prepTimeCount > 0 ? Math.round(totalPrepTime / prepTimeCount / 60000) : null;
    const averageDeliveryTime =
      deliveryTimeCount > 0 ? Math.round(totalDeliveryTime / deliveryTimeCount / 60000) : null;

    return {
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      averageOrderValue: revenueData._avg.totalAmount ? Number(revenueData._avg.totalAmount) : 0,
      totalRevenue: revenueData._sum.totalAmount ? Number(revenueData._sum.totalAmount) : 0,
      ordersByType: {
        delivery: deliveryOrders,
        pickup: pickupOrders,
      },
      ordersByStatus,
      averagePrepTime,
      averageDeliveryTime,
    };
  }

  /**
   * Validate status transition
   */
  private validateStatusTransition(currentStatus: string, newStatus: OrderStatus): void {
    const validTransitions: Record<string, OrderStatus[]> = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['preparing', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['out_for_delivery', 'completed', 'cancelled'],
      out_for_delivery: ['delivered', 'cancelled'],
      delivered: ['completed'],
      completed: [],
      cancelled: [],
    };

    const allowed = validTransitions[currentStatus] || [];
    if (!allowed.includes(newStatus)) {
      throw new BadRequestException(
        `Invalid status transition from '${currentStatus}' to '${newStatus}'`,
      );
    }
  }

  /**
   * Get timestamp field update based on new status
   */
  private getStatusTimestampUpdate(status: OrderStatus): Partial<Prisma.OrderUpdateInput> {
    const now = new Date();
    const updates: Partial<Prisma.OrderUpdateInput> = {};

    switch (status) {
      case 'confirmed':
        updates.confirmedAt = now;
        break;
      case 'preparing':
        updates.preparingAt = now;
        break;
      case 'ready':
        updates.readyAt = now;
        updates.actualReadyTime = now;
        break;
      case 'out_for_delivery':
        updates.outForDeliveryAt = now;
        break;
      case 'delivered':
        updates.deliveredAt = now;
        updates.actualDeliveryTime = now;
        break;
      case 'completed':
        updates.completedAt = now;
        break;
      case 'cancelled':
        updates.cancelledAt = now;
        break;
    }

    return updates;
  }

  /**
   * Emit order created event
   */
  private emitOrderCreated(tenantId: string, order: unknown): void {
    this.realtimeService.emitToTenant(tenantId, 'order.created', {
      order: this.mapToResponse(order),
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Emit order status changed event
   */
  private emitOrderStatusChanged(
    tenantId: string,
    order: unknown,
    previousStatus: string,
    changedBy?: string,
  ): void {
    this.realtimeService.emitToTenant(tenantId, 'order.status.changed', {
      order: this.mapToResponse(order),
      previousStatus,
      changedBy,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Map database order to response format
   */
  private mapToResponse = (order: unknown): OrderResponse => {
    const o = order as {
      id: string;
      tenantId: string;
      orderNumber: string;
      customerId: string | null;
      callId: string | null;
      orderType: string;
      status: string;
      customerName: string | null;
      customerPhone: string;
      customerEmail: string | null;
      deliveryAddress: string | null;
      deliveryInstructions: string | null;
      subtotal: Prisma.Decimal;
      taxAmount: Prisma.Decimal;
      deliveryFee: Prisma.Decimal;
      tipAmount: Prisma.Decimal;
      totalAmount: Prisma.Decimal;
      estimatedReadyTime: Date | null;
      estimatedDeliveryTime: Date | null;
      actualReadyTime: Date | null;
      actualDeliveryTime: Date | null;
      assignedStaffId: string | null;
      assignedDriverId: string | null;
      notes: string | null;
      cancellationReason: string | null;
      createdAt: Date;
      updatedAt: Date;
      confirmedAt: Date | null;
      preparingAt: Date | null;
      readyAt: Date | null;
      outForDeliveryAt: Date | null;
      deliveredAt: Date | null;
      completedAt: Date | null;
      cancelledAt: Date | null;
      items?: Array<{
        id: string;
        orderId: string;
        menuItemId: string | null;
        itemName: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
        totalPrice: Prisma.Decimal;
        customizations: unknown;
        specialRequests: string | null;
        createdAt: Date;
        menuItem?: {
          allergens: string[];
        } | null;
      }>;
      statusHistory?: Array<{
        id: string;
        orderId: string;
        fromStatus: string | null;
        toStatus: string;
        changedBy: string | null;
        changedByType: string | null;
        reason: string | null;
        createdAt: Date;
      }>;
      customer?: {
        id: string;
        name: string | null;
        phone: string | null;
        email: string | null;
      } | null;
      assignedStaff?: {
        id: string;
        name: string;
      } | null;
    };

    return {
      id: o.id,
      tenantId: o.tenantId,
      orderNumber: o.orderNumber,
      customerId: o.customerId,
      callId: o.callId,
      orderType: o.orderType as OrderResponse['orderType'],
      status: o.status as OrderResponse['status'],
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerEmail: o.customerEmail,
      deliveryAddress: o.deliveryAddress,
      deliveryInstructions: o.deliveryInstructions,
      subtotal: Number(o.subtotal),
      taxAmount: Number(o.taxAmount),
      deliveryFee: Number(o.deliveryFee),
      tipAmount: Number(o.tipAmount),
      totalAmount: Number(o.totalAmount),
      estimatedReadyTime: o.estimatedReadyTime,
      estimatedDeliveryTime: o.estimatedDeliveryTime,
      actualReadyTime: o.actualReadyTime,
      actualDeliveryTime: o.actualDeliveryTime,
      assignedStaffId: o.assignedStaffId,
      assignedDriverId: o.assignedDriverId,
      notes: o.notes,
      cancellationReason: o.cancellationReason,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
      confirmedAt: o.confirmedAt,
      preparingAt: o.preparingAt,
      readyAt: o.readyAt,
      outForDeliveryAt: o.outForDeliveryAt,
      deliveredAt: o.deliveredAt,
      completedAt: o.completedAt,
      cancelledAt: o.cancelledAt,
      items: (o.items || []).map((item) => ({
        id: item.id,
        orderId: item.orderId,
        menuItemId: item.menuItemId,
        itemName: item.itemName,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
        customizations: item.customizations as OrderResponse['items'][0]['customizations'],
        specialRequests: item.specialRequests,
        createdAt: item.createdAt,
        allergens: item.menuItem?.allergens || [],
      })),
      statusHistory: o.statusHistory?.map((h) => ({
        id: h.id,
        orderId: h.orderId,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        changedBy: h.changedBy,
        changedByType: h.changedByType,
        reason: h.reason,
        createdAt: h.createdAt,
      })),
      customer: o.customer,
      assignedStaff: o.assignedStaff,
    };
  };
}
