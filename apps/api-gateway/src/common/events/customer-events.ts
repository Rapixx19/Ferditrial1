/**
 * Event names for customer-related events
 */
export const CustomerEvents = {
  CREATED: 'customer.created',
  UPDATED: 'customer.updated',
  CONTEXT_UPDATED: 'customer.context.updated',
} as const;

/**
 * Base class for customer events
 */
export abstract class BaseCustomerEvent {
  constructor(
    public readonly tenantId: string,
    public readonly customerId: string,
    public readonly timestamp: Date = new Date(),
  ) {}
}

/**
 * Event emitted when a customer is created
 */
export class CustomerCreatedEvent extends BaseCustomerEvent {
  constructor(
    tenantId: string,
    customerId: string,
    public readonly phone?: string,
    public readonly email?: string,
    public readonly name?: string,
    public readonly createdVia?: string,
  ) {
    super(tenantId, customerId);
  }
}

/**
 * Event emitted when a customer is updated
 */
export class CustomerUpdatedEvent extends BaseCustomerEvent {
  constructor(
    tenantId: string,
    customerId: string,
    public readonly changes: Record<string, unknown>,
  ) {
    super(tenantId, customerId);
  }
}

/**
 * Event emitted when customer context is updated
 */
export class CustomerContextUpdatedEvent extends BaseCustomerEvent {
  constructor(
    tenantId: string,
    customerId: string,
    public readonly totalCalls?: number,
    public readonly totalBookings?: number,
    public readonly lastContactAt?: Date,
    public readonly sentiment?: string,
  ) {
    super(tenantId, customerId);
  }
}
