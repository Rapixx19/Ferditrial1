/**
 * Billing Service Interface
 *
 * This interface defines the contract for billing operations.
 * It can be implemented by:
 * - Direct service (BillingService) for monolithic deployment
 * - Proxy service (BillingProxyService) for microservice deployment
 *
 * The interface is tenant-scoped, meaning all operations are performed
 * in the context of a specific tenant.
 */

import {
  Subscription,
  CreateSubscriptionInput,
  UpdateSubscriptionInput,
  CancelSubscriptionInput,
  Invoice,
  InvoiceListResult,
  ListInvoicesInput,
  PaymentMethod,
  PaymentMethodListResult,
  AttachPaymentMethodInput,
  CheckoutSessionInput,
  CheckoutSessionResult,
  PortalSessionInput,
  PortalSessionResult,
  SetupIntentInput,
  SetupIntentResult,
  UsageInfo,
  PlanLimitsCheck,
  OverageCharges,
  PlanConfig,
  SubscriptionTier,
  CreditNote,
  CreateCreditNoteInput,
} from './types.js';

/**
 * Core billing service interface for tenant-scoped operations.
 *
 * All methods operate in the context of a tenant, identified by tenantId.
 * This enables multi-tenant billing with proper isolation.
 */
export interface IBillingService {
  // ============================================================================
  // SUBSCRIPTION OPERATIONS
  // ============================================================================

  /**
   * Get the current subscription for a tenant.
   * @throws NotFoundException if no subscription exists
   */
  getTenantSubscription(tenantId: string): Promise<Subscription>;

  /**
   * Create a new subscription for a tenant.
   * @throws BadRequestException if tenant already has an active subscription
   */
  createTenantSubscription(
    tenantId: string,
    input: CreateSubscriptionInput,
  ): Promise<Subscription>;

  /**
   * Update an existing subscription.
   * Can change plan, quantity, or schedule cancellation.
   */
  updateTenantSubscription(
    tenantId: string,
    input: UpdateSubscriptionInput,
  ): Promise<Subscription>;

  /**
   * Cancel a subscription.
   * Can cancel immediately or at period end.
   */
  cancelTenantSubscription(
    tenantId: string,
    input: CancelSubscriptionInput,
  ): Promise<Subscription>;

  // ============================================================================
  // CHECKOUT & PORTAL
  // ============================================================================

  /**
   * Create a Stripe Checkout session for subscription purchase.
   * Returns a URL to redirect the customer to.
   */
  createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionResult>;

  /**
   * Create a Stripe Customer Portal session.
   * Allows customers to manage their subscription and billing.
   */
  createTenantPortalSession(
    tenantId: string,
    input: PortalSessionInput,
  ): Promise<PortalSessionResult>;

  // ============================================================================
  // INVOICE OPERATIONS
  // ============================================================================

  /**
   * List invoices for a tenant.
   * Supports pagination and filtering by status.
   */
  listTenantInvoices(
    tenantId: string,
    input: ListInvoicesInput,
  ): Promise<InvoiceListResult>;

  /**
   * Get a specific invoice by ID.
   */
  getInvoice(invoiceId: string): Promise<Invoice>;

  /**
   * Get the upcoming invoice preview.
   * Shows what the next invoice will look like.
   */
  getUpcomingInvoice(tenantId: string): Promise<Invoice>;

  /**
   * Pay an outstanding invoice.
   */
  payInvoice(invoiceId: string, paymentMethodId?: string): Promise<Invoice>;

  /**
   * Void an invoice.
   */
  voidInvoice(invoiceId: string): Promise<Invoice>;

  /**
   * Create a credit note for refunds.
   */
  createCreditNote(input: CreateCreditNoteInput): Promise<CreditNote>;

  // ============================================================================
  // PAYMENT METHOD OPERATIONS
  // ============================================================================

  /**
   * List payment methods for a tenant.
   */
  listTenantPaymentMethods(tenantId: string): Promise<PaymentMethodListResult>;

  /**
   * Attach a payment method to a tenant.
   */
  attachTenantPaymentMethod(
    tenantId: string,
    input: AttachPaymentMethodInput,
  ): Promise<PaymentMethod>;

  /**
   * Detach (remove) a payment method.
   */
  detachTenantPaymentMethod(
    tenantId: string,
    paymentMethodId: string,
  ): Promise<void>;

  /**
   * Create a setup intent for securely collecting payment method details.
   */
  createTenantSetupIntent(
    tenantId: string,
    input: SetupIntentInput,
  ): Promise<SetupIntentResult>;

  // ============================================================================
  // USAGE & LIMITS
  // ============================================================================

  /**
   * Get current usage information for a tenant.
   * Shows included and used minutes/messages.
   */
  getTenantUsage(tenantId: string): Promise<UsageInfo>;

  /**
   * Check if a tenant is within their plan limits.
   */
  checkPlanLimits(tenantId: string): Promise<PlanLimitsCheck>;

  /**
   * Calculate overage charges based on usage.
   */
  calculateOverageCharges(
    tier: SubscriptionTier,
    usedMinutes: number,
    usedMessages: number,
  ): OverageCharges;

  // ============================================================================
  // PLAN CONFIGURATION
  // ============================================================================

  /**
   * Get configuration for a specific plan tier.
   */
  getPlanConfig(tier: SubscriptionTier): PlanConfig;

  /**
   * Get all available plan configurations.
   */
  getAllPlanConfigs(): Record<SubscriptionTier, PlanConfig>;
}

/**
 * Symbol for dependency injection.
 * Use this to inject the billing service in your modules:
 *
 * @example
 * ```typescript
 * @Inject(BILLING_SERVICE)
 * private readonly billingService: IBillingService
 * ```
 */
export const BILLING_SERVICE = Symbol('IBillingService');
