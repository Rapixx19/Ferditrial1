import {
  IsString,
  IsOptional,
  IsNumber,
  IsArray,
  IsEnum,
  IsUUID,
  IsEmail,
  IsDateString,
  ValidateNested,
  Min,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Order types
 */
export type OrderType = 'delivery' | 'pickup';

/**
 * Order status values
 */
export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'completed'
  | 'cancelled';

/**
 * Order item customization
 */
export class OrderItemCustomizationDto {
  @IsString()
  name!: string;

  @IsString()
  value!: string;

  @IsOptional()
  @IsNumber()
  priceModifier?: number;
}

/**
 * Create order item DTO
 */
export class CreateOrderItemDto {
  @IsOptional()
  @IsUUID()
  menuItemId?: string;

  @IsString()
  itemName!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemCustomizationDto)
  customizations?: OrderItemCustomizationDto[];

  @IsOptional()
  @IsString()
  specialRequests?: string;
}

/**
 * Create order DTO
 */
export class CreateOrderDto {
  @IsEnum(['delivery', 'pickup'])
  orderType!: OrderType;

  @IsOptional()
  @IsString()
  customerName?: string;

  @IsString()
  customerPhone!: string;

  @IsOptional()
  @IsEmail()
  customerEmail?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  callId?: string;

  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  deliveryInstructions?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  taxRate?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  deliveryFee?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  tipAmount?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  estimatedPrepMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  estimatedDeliveryMinutes?: number;
}

/**
 * Update order DTO
 */
export class UpdateOrderDto {
  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsEmail()
  customerEmail?: string;

  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  deliveryInstructions?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  tipAmount?: number;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsUUID()
  assignedDriverId?: string;

  @IsOptional()
  @IsDateString()
  estimatedReadyTime?: string;

  @IsOptional()
  @IsDateString()
  estimatedDeliveryTime?: string;
}

/**
 * Update order status DTO
 */
export class UpdateOrderStatusDto {
  @IsEnum([
    'pending',
    'confirmed',
    'preparing',
    'ready',
    'out_for_delivery',
    'delivered',
    'completed',
    'cancelled',
  ])
  status!: OrderStatus;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsUUID()
  changedBy?: string;

  @IsOptional()
  @IsEnum(['staff', 'system', 'customer'])
  changedByType?: 'staff' | 'system' | 'customer';
}

/**
 * Cancel order DTO
 */
export class CancelOrderDto {
  @IsString()
  reason!: string;

  @IsOptional()
  @IsUUID()
  cancelledBy?: string;
}

/**
 * Order filters DTO
 */
export class OrderFiltersDto {
  @IsOptional()
  @IsEnum(['delivery', 'pickup'])
  orderType?: OrderType;

  @IsOptional()
  @IsEnum([
    'pending',
    'confirmed',
    'preparing',
    'ready',
    'out_for_delivery',
    'delivered',
    'completed',
    'cancelled',
  ])
  status?: OrderStatus;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  statuses?: OrderStatus[];

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsUUID()
  customerId?: string;

  @IsOptional()
  @IsUUID()
  assignedStaffId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  limit?: number;
}

/**
 * Order item response
 */
export interface OrderItemResponse {
  id: string;
  orderId: string;
  menuItemId: string | null;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  customizations: OrderItemCustomizationDto[];
  specialRequests: string | null;
  createdAt: Date;
  /** Allergens from the associated menu item */
  allergens?: string[];
}

/**
 * Order status history response
 */
export interface OrderStatusHistoryResponse {
  id: string;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  changedBy: string | null;
  changedByType: string | null;
  reason: string | null;
  createdAt: Date;
}

/**
 * Order response
 */
export interface OrderResponse {
  id: string;
  tenantId: string;
  orderNumber: string;
  customerId: string | null;
  callId: string | null;
  orderType: OrderType;
  status: OrderStatus;
  customerName: string | null;
  customerPhone: string;
  customerEmail: string | null;
  deliveryAddress: string | null;
  deliveryInstructions: string | null;
  subtotal: number;
  taxAmount: number;
  deliveryFee: number;
  tipAmount: number;
  totalAmount: number;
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
  items: OrderItemResponse[];
  statusHistory?: OrderStatusHistoryResponse[];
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
}

/**
 * Order list response with pagination
 */
export interface OrderListResponse {
  data: OrderResponse[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Kanban column data
 */
export interface KanbanColumn {
  id: string;
  title: string;
  status: OrderStatus;
  color: string;
  orders: OrderResponse[];
  count: number;
}

/**
 * Kanban data response
 */
export interface KanbanDataResponse {
  columns: KanbanColumn[];
  totalOrders: number;
  lastUpdated: string;
}

/**
 * Order statistics
 */
export interface OrderStatsResponse {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  averageOrderValue: number;
  totalRevenue: number;
  ordersByType: {
    delivery: number;
    pickup: number;
  };
  ordersByStatus: Record<OrderStatus, number>;
  averagePrepTime: number | null;
  averageDeliveryTime: number | null;
}
