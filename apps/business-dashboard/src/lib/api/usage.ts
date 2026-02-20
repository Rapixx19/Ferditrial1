/**
 * Usage API endpoints
 * For tracking plan limits and consumption metrics
 */

import apiClient from './client';

/**
 * Usage statistics response
 */
export interface UsageStats {
  includedMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;
  includedMessages: number;
  usedMessages: number;
  remainingMessages: number;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
}

/**
 * Plan limits status response
 */
export interface PlanLimits {
  withinLimits: boolean;
  minutesRemaining: number;
  messagesRemaining: number;
  percentMinutesUsed: number;
  percentMessagesUsed: number;
}

/**
 * Plan configuration
 */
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

/**
 * Subscription tier types
 */
export type SubscriptionTier =
  | 'starter'
  | 'professional'
  | 'business'
  | 'enterprise'
  | 'agency_partner'
  | 'enterprise_reseller';

/**
 * Plan details response
 */
export interface PlanDetails {
  tier: SubscriptionTier;
  config: PlanConfig;
  status: string;
  adminManaged: boolean;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
}

/**
 * All plans response
 */
export interface AllPlans {
  plans: Record<SubscriptionTier, PlanConfig>;
}

export const usageApi = {
  /**
   * Get current usage statistics
   */
  getUsage: (tenantId: string): Promise<UsageStats> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/usage`),

  /**
   * Check plan limits status
   */
  getLimits: (tenantId: string): Promise<PlanLimits> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/usage/limits`),

  /**
   * Get current plan details
   */
  getPlan: (tenantId: string): Promise<PlanDetails> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/usage/plan`),

  /**
   * Get all available plans
   */
  getAllPlans: (tenantId: string): Promise<AllPlans> =>
    apiClient.get(`/api/v1/tenants/${tenantId}/usage/plans`),
};

export default usageApi;
