/**
 * Shared types for Orders and Menu Items (Delivery-based businesses)
 */

/**
 * Order type - delivery or pickup
 */
export type OrderType = 'delivery' | 'pickup';

/**
 * Order status values representing the order lifecycle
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
 * Menu item customization option configuration
 */
export interface MenuItemCustomization {
  /** Name of the customization (e.g., "Size", "Toppings") */
  name: string;
  /** Available options for this customization */
  options: string[];
  /** Price modifiers for each option (key = option name, value = price delta) */
  priceModifiers?: Record<string, number>;
  /** Whether this customization is required */
  required?: boolean;
}

/**
 * Menu item for ordering
 */
export interface MenuItem {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  price: number;
  category?: string | null;
  isAvailable: boolean;
  customizations: MenuItemCustomization[];
  imageUrl?: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  /** Allergens present in this menu item (e.g., "gluten", "dairy", "nuts") */
  allergens?: string[];
  /** Estimated preparation time in minutes */
  preparationTime?: number | null;
  /** Whether the item is vegetarian */
  isVegetarian?: boolean;
  /** Whether the item is vegan */
  isVegan?: boolean;
  /** Whether the item is gluten-free */
  isGlutenFree?: boolean;
}

/**
 * Selected customization for an order item
 */
export interface OrderItemCustomization {
  name: string;
  value: string;
  priceModifier?: number;
}

/**
 * Individual item within an order
 */
export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId?: string | null;
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  customizations: OrderItemCustomization[];
  specialRequests?: string | null;
  createdAt: string;
  /** Allergens from the associated menu item */
  allergens?: string[];
}

/**
 * Order status history entry for audit trail
 */
export interface OrderStatusHistory {
  id: string;
  orderId: string;
  fromStatus?: string | null;
  toStatus: string;
  changedBy?: string | null;
  changedByType?: 'staff' | 'system' | 'customer' | null;
  reason?: string | null;
  createdAt: string;
}

/**
 * Customer information in an order
 */
export interface OrderCustomer {
  id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
}

/**
 * Staff member assigned to an order
 */
export interface OrderStaff {
  id: string;
  name: string;
}

/**
 * Complete order object
 */
export interface Order {
  id: string;
  tenantId: string;
  orderNumber: string;
  customerId?: string | null;
  callId?: string | null;
  orderType: OrderType;
  status: OrderStatus;
  customerName?: string | null;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryAddress?: string | null;
  deliveryInstructions?: string | null;
  subtotal: number;
  taxAmount: number;
  deliveryFee: number;
  tipAmount: number;
  totalAmount: number;
  estimatedReadyTime?: string | null;
  estimatedDeliveryTime?: string | null;
  actualReadyTime?: string | null;
  actualDeliveryTime?: string | null;
  assignedStaffId?: string | null;
  assignedDriverId?: string | null;
  notes?: string | null;
  cancellationReason?: string | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string | null;
  preparingAt?: string | null;
  readyAt?: string | null;
  outForDeliveryAt?: string | null;
  deliveredAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  items: OrderItem[];
  statusHistory?: OrderStatusHistory[];
  customer?: OrderCustomer | null;
  assignedStaff?: OrderStaff | null;
}

/**
 * Kanban column configuration
 */
export interface KanbanColumn {
  id: string;
  title: string;
  status: OrderStatus;
  color: string;
  orders: Order[];
  count: number;
}

/**
 * Kanban board data
 */
export interface KanbanData {
  columns: KanbanColumn[];
  totalOrders: number;
  lastUpdated: string;
}

/**
 * Order statistics
 */
export interface OrderStats {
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

/**
 * Order filters for querying
 */
export interface OrderFilters {
  orderType?: OrderType;
  status?: OrderStatus;
  statuses?: OrderStatus[];
  startDate?: string;
  endDate?: string;
  search?: string;
  customerId?: string;
  assignedStaffId?: string;
  page?: number;
  limit?: number;
}

/**
 * Menu item filters for querying
 */
export interface MenuItemFilters {
  category?: string;
  isAvailable?: boolean;
  search?: string;
  includeDeleted?: boolean;
  page?: number;
  limit?: number;
  /** Filter for vegetarian items */
  isVegetarian?: boolean;
  /** Filter for vegan items */
  isVegan?: boolean;
  /** Filter for gluten-free items */
  isGlutenFree?: boolean;
  /** Exclude items containing these allergens */
  excludeAllergens?: string[];
}

/**
 * Paginated list response
 */
export interface PaginatedList<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Create order input
 */
export interface CreateOrderInput {
  orderType: OrderType;
  customerName?: string;
  customerPhone: string;
  customerEmail?: string;
  customerId?: string;
  callId?: string;
  deliveryAddress?: string;
  deliveryInstructions?: string;
  items: Array<{
    menuItemId?: string;
    itemName: string;
    quantity: number;
    unitPrice: number;
    customizations?: OrderItemCustomization[];
    specialRequests?: string;
  }>;
  taxRate?: number;
  deliveryFee?: number;
  tipAmount?: number;
  notes?: string;
  estimatedPrepMinutes?: number;
  estimatedDeliveryMinutes?: number;
}

/**
 * Update order input
 */
export interface UpdateOrderInput {
  customerName?: string;
  customerEmail?: string;
  deliveryAddress?: string;
  deliveryInstructions?: string;
  tipAmount?: number;
  notes?: string;
  assignedStaffId?: string;
  assignedDriverId?: string;
  estimatedReadyTime?: string;
  estimatedDeliveryTime?: string;
}

/**
 * Create menu item input
 */
export interface CreateMenuItemInput {
  name: string;
  description?: string;
  price: number;
  category?: string;
  isAvailable?: boolean;
  customizations?: MenuItemCustomization[];
  imageUrl?: string;
  sortOrder?: number;
  /** Allergens present in this menu item */
  allergens?: string[];
  /** Estimated preparation time in minutes */
  preparationTime?: number;
  /** Whether the item is vegetarian */
  isVegetarian?: boolean;
  /** Whether the item is vegan */
  isVegan?: boolean;
  /** Whether the item is gluten-free */
  isGlutenFree?: boolean;
}

/**
 * Update menu item input
 */
export interface UpdateMenuItemInput {
  name?: string;
  description?: string;
  price?: number;
  category?: string;
  isAvailable?: boolean;
  customizations?: MenuItemCustomization[];
  imageUrl?: string;
  sortOrder?: number;
  /** Allergens present in this menu item */
  allergens?: string[];
  /** Estimated preparation time in minutes */
  preparationTime?: number;
  /** Whether the item is vegetarian */
  isVegetarian?: boolean;
  /** Whether the item is vegan */
  isVegan?: boolean;
  /** Whether the item is gluten-free */
  isGlutenFree?: boolean;
}

/**
 * Order status display configuration
 */
export const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; color: string; bgColor: string }
> = {
  pending: { label: 'New', color: 'text-blue-700', bgColor: 'bg-blue-100' },
  confirmed: { label: 'Confirmed', color: 'text-purple-700', bgColor: 'bg-purple-100' },
  preparing: { label: 'Preparing', color: 'text-yellow-700', bgColor: 'bg-yellow-100' },
  ready: { label: 'Ready', color: 'text-green-700', bgColor: 'bg-green-100' },
  out_for_delivery: {
    label: 'Out for Delivery',
    color: 'text-orange-700',
    bgColor: 'bg-orange-100',
  },
  delivered: { label: 'Delivered', color: 'text-teal-700', bgColor: 'bg-teal-100' },
  completed: { label: 'Completed', color: 'text-gray-700', bgColor: 'bg-gray-100' },
  cancelled: { label: 'Cancelled', color: 'text-red-700', bgColor: 'bg-red-100' },
};

/**
 * Valid status transitions
 */
export const VALID_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'completed', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: ['completed'],
  completed: [],
  cancelled: [],
};
