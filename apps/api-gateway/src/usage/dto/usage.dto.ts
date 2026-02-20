import 'reflect-metadata';

/**
 * Subscription tier type for type safety
 */
export type SubscriptionTier =
  | 'starter'
  | 'professional'
  | 'business'
  | 'enterprise'
  | 'agency_partner'
  | 'enterprise_reseller';

/**
 * Plan configuration interface for included quotas and limits
 */
export interface PlanConfig {
  /** Included AI call minutes per month */
  includedMinutes: number;
  /** Included SMS messages per month */
  includedMessages: number;
  /** Maximum phone numbers allowed (-1 = unlimited) */
  phoneNumbers: number;
  /** Maximum staff members allowed (-1 = unlimited) */
  staffMembers: number;
  /** Maximum locations allowed (-1 = unlimited) */
  locations: number;
  /** Maximum knowledge base documents (-1 = unlimited) */
  knowledgeDocuments: number;
  /** Overage rate per minute in cents */
  overageMinutesCents: number;
  /** Overage rate per SMS in cents */
  overageSmsCents: number;
  /** Monthly price in cents (annual billing) */
  monthlyPriceCents: number;
  /** Monthly price in cents (monthly billing) */
  monthlyPriceCentsMonthly: number;
}

/**
 * Usage statistics response DTO
 */
export interface UsageStatsDto {
  /** Included AI call minutes per month */
  includedMinutes: number;
  /** Used AI call minutes this period */
  usedMinutes: number;
  /** Remaining AI call minutes */
  remainingMinutes: number;
  /** Included SMS/WhatsApp messages per month */
  includedMessages: number;
  /** Used messages this period */
  usedMessages: number;
  /** Remaining messages */
  remainingMessages: number;
  /** Current billing period start date */
  currentPeriodStart: Date | null;
  /** Current billing period end date */
  currentPeriodEnd: Date | null;
}

/**
 * Plan limits check response DTO
 */
export interface PlanLimitsDto {
  /** Whether the tenant is within their plan limits */
  withinLimits: boolean;
  /** Remaining AI call minutes */
  minutesRemaining: number;
  /** Remaining messages */
  messagesRemaining: number;
  /** Percentage of minutes used (0-100) */
  percentMinutesUsed: number;
  /** Percentage of messages used (0-100) */
  percentMessagesUsed: number;
}

/**
 * Overage calculation result
 */
export interface OverageResultDto {
  /** Minutes over the included amount */
  minutesOverage: number;
  /** Messages over the included amount */
  smsOverage: number;
  /** Total overage cost in cents */
  totalCents: number;
}

/**
 * Plan details response DTO
 */
export interface PlanDetailsDto {
  /** Current plan tier */
  tier: SubscriptionTier;
  /** Plan configuration */
  config: PlanConfig;
  /** Subscription status */
  status: string;
  /** Whether this subscription is admin-managed (manual billing) */
  adminManaged: boolean;
  /** Current billing period start */
  currentPeriodStart: Date | null;
  /** Current billing period end */
  currentPeriodEnd: Date | null;
}

/**
 * All available plans response
 */
export interface AllPlansDto {
  plans: Record<SubscriptionTier, PlanConfig>;
}
