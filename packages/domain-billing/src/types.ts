/**
 * Domain types for billing operations.
 * These types define the contract between services and can be used
 * for both direct implementation and microservice communication.
 */

// =============================================================================
// SUBSCRIPTION TYPES
// =============================================================================

export type SubscriptionStatus =
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'trialing'
  | 'incomplete'
  | 'incomplete_expired'
  | 'unpaid'
  | 'paused';

export type SubscriptionTier =
  | 'starter'
  | 'professional'
  | 'business'
  | 'enterprise'
  | 'agency_partner'
  | 'enterprise_reseller';

export type BillingInterval = 'day' | 'week' | 'month' | 'year';

export interface SubscriptionItem {
  id: string;
  priceId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitAmount: number;
  currency: string;
  interval: BillingInterval;
  intervalCount: number;
}

export interface Subscription {
  id: string;
  customerId: string;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
  endedAt: Date | null;
  trialStart: Date | null;
  trialEnd: Date | null;
  items: SubscriptionItem[];
  latestInvoiceId: string | null;
  defaultPaymentMethodId: string | null;
  metadata: Record<string, string>;
  createdAt: Date;
}

export interface CreateSubscriptionInput {
  tenantId: string;
  priceId: string;
  quantity?: number;
  paymentMethodId?: string;
  trialDays?: number;
  metadata?: Record<string, string>;
}

export interface UpdateSubscriptionInput {
  priceId?: string;
  quantity?: number;
  cancelAtPeriodEnd?: boolean;
  prorationBehavior?: 'create_prorations' | 'none' | 'always_invoice';
  metadata?: Record<string, string>;
}

export interface CancelSubscriptionInput {
  cancelAtPeriodEnd?: boolean;
  cancellationReason?: string;
}

// =============================================================================
// INVOICE TYPES
// =============================================================================

export type InvoiceStatus =
  | 'draft'
  | 'open'
  | 'paid'
  | 'void'
  | 'uncollectible';

export type InvoiceBillingReason =
  | 'subscription_create'
  | 'subscription_cycle'
  | 'subscription_update'
  | 'subscription'
  | 'manual'
  | 'upcoming'
  | 'subscription_threshold';

export interface InvoiceLineItem {
  id: string;
  description: string | null;
  amount: number;
  currency: string;
  quantity: number;
  unitAmount: number;
  priceId: string | null;
  productId: string | null;
  period: {
    start: Date;
    end: Date;
  };
  proration: boolean;
}

export interface Invoice {
  id: string;
  number: string | null;
  customerId: string;
  subscriptionId: string | null;
  status: InvoiceStatus;
  billingReason: InvoiceBillingReason | null;
  currency: string;
  subtotal: number;
  tax: number;
  total: number;
  amountDue: number;
  amountPaid: number;
  amountRemaining: number;
  dueDate: Date | null;
  paidAt: Date | null;
  periodStart: Date;
  periodEnd: Date;
  lines: InvoiceLineItem[];
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
  receiptNumber: string | null;
  description: string | null;
  footer: string | null;
  metadata: Record<string, string>;
  createdAt: Date;
}

export interface ListInvoicesInput {
  limit?: number;
  status?: InvoiceStatus;
  subscriptionId?: string;
  startingAfter?: string;
  endingBefore?: string;
}

export interface InvoiceListResult {
  data: Invoice[];
  hasMore: boolean;
}

// =============================================================================
// PAYMENT METHOD TYPES
// =============================================================================

export type PaymentMethodType = 'card' | 'bank_account' | 'sepa_debit';

export type CardBrand =
  | 'visa'
  | 'mastercard'
  | 'amex'
  | 'discover'
  | 'diners'
  | 'jcb'
  | 'unionpay'
  | 'unknown';

export interface CardDetails {
  brand: CardBrand;
  last4: string;
  expMonth: number;
  expYear: number;
  fingerprint: string;
  funding: 'credit' | 'debit' | 'prepaid' | 'unknown';
  country: string | null;
}

export interface BillingAddress {
  line1: string | null;
  line2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
}

export interface BillingDetails {
  name: string | null;
  email: string | null;
  phone: string | null;
  address: BillingAddress | null;
}

export interface PaymentMethod {
  id: string;
  type: PaymentMethodType;
  customerId: string | null;
  card: CardDetails | null;
  billingDetails: BillingDetails;
  isDefault: boolean;
  createdAt: Date;
}

export interface AttachPaymentMethodInput {
  paymentMethodId: string;
  setAsDefault?: boolean;
}

export interface PaymentMethodListResult {
  data: PaymentMethod[];
  hasMore: boolean;
}

// =============================================================================
// CHECKOUT & PORTAL TYPES
// =============================================================================

export interface CheckoutSessionInput {
  tenantId: string;
  priceId: string;
  quantity?: number;
  successUrl: string;
  cancelUrl: string;
  customerId?: string;
  trialDays?: number;
  allowPromotionCodes?: boolean;
  metadata?: Record<string, string>;
}

export interface CheckoutSessionResult {
  sessionId: string;
  url: string;
}

export interface PortalSessionInput {
  returnUrl: string;
}

export interface PortalSessionResult {
  url: string;
}

// =============================================================================
// SETUP INTENT TYPES
// =============================================================================

export interface SetupIntentInput {
  paymentMethodTypes?: string[];
  metadata?: Record<string, string>;
}

export interface SetupIntentResult {
  id: string;
  clientSecret: string;
  customerId: string;
  status: string;
  paymentMethodTypes: string[];
}

// =============================================================================
// USAGE TYPES
// =============================================================================

export interface UsageInfo {
  includedMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  includedMessages: number;
  usedMessages: number;
  remainingMessages: number;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
}

export interface PlanLimitsCheck {
  withinLimits: boolean;
  minutesRemaining: number;
  messagesRemaining: number;
  percentMinutesUsed: number;
  percentMessagesUsed: number;
}

export interface OverageCharges {
  minutesOverage: number;
  smsOverage: number;
  totalCents: number;
}

// =============================================================================
// PLAN CONFIGURATION TYPES
// =============================================================================

export interface PlanConfig {
  includedMinutes: number;
  includedMessages: number;
  phoneNumbers: number;
  staffMembers: number;
  locations: number;
  knowledgeDocuments: number;
  overageMinutesCents: number;
  overageSmsCents: number;
  monthlyPriceCents: number;
  monthlyPriceCentsMonthly: number;
}

// =============================================================================
// CREDIT NOTE TYPES
// =============================================================================

export interface CreateCreditNoteInput {
  invoiceId: string;
  amount?: number;
  reason?: 'duplicate' | 'fraudulent' | 'order_change' | 'product_unsatisfactory';
  refund?: boolean;
  metadata?: Record<string, string>;
}

export interface CreditNote {
  id: string;
  invoiceId: string;
  customerId: string;
  amount: number;
  currency: string;
  reason: string | null;
  status: string;
  createdAt: Date;
}
