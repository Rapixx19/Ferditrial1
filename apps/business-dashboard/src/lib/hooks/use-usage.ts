'use client';

import { useState, useCallback, useEffect } from 'react';
import { useTenantId } from './use-auth';
import { usageApi, type UsageStats, type PlanDetails, type PlanLimits, type SubscriptionTier } from '../api/usage';
import { toast } from './use-toast';

// Demo mode check
const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

// =============================================================================
// TYPES
// =============================================================================

export interface Plan {
  id: SubscriptionTier;
  name: string;
  price: number;
  billing: 'monthly' | 'yearly';
  features: string[];
  limits: {
    aiCallMinutes: number;
    smsMessages: number;
    phoneNumbers: number;
    staffMembers: number;
    locations: number;
    knowledgeDocuments: number;
  };
}

export interface FormattedUsage {
  aiCalls: { used: number; limit: number; unit: string };
  messages: { used: number; limit: number; unit: string };
}

// =============================================================================
// CONSTANTS
// =============================================================================

/**
 * Plan display information for the UI
 */
export const planDisplayInfo: Record<SubscriptionTier, { name: string; features: string[] }> = {
  starter: {
    name: 'Starter',
    features: [
      '500 AI call minutes',
      '1,000 SMS/WhatsApp messages',
      '1 phone number',
      '5 team members',
      '1 location',
      '50 knowledge documents',
      'Basic analytics',
      'Email support',
    ],
  },
  professional: {
    name: 'Professional',
    features: [
      '2,000 AI call minutes',
      '5,000 SMS/WhatsApp messages',
      '3 phone numbers',
      '25 team members',
      '5 locations',
      '250 knowledge documents',
      'Advanced analytics',
      'CRM integrations',
      'Priority support',
    ],
  },
  business: {
    name: 'Business',
    features: [
      '6,000 AI call minutes',
      '15,000 SMS/WhatsApp messages',
      '10 phone numbers',
      'Unlimited team members',
      '25 locations',
      '1,000 knowledge documents',
      'Custom analytics',
      'All integrations',
      'API access',
      'Dedicated support',
    ],
  },
  enterprise: {
    name: 'Enterprise',
    features: [
      '20,000 AI call minutes',
      '50,000 SMS/WhatsApp messages',
      'Unlimited phone numbers',
      'Unlimited team members',
      'Unlimited locations',
      'Unlimited knowledge documents',
      'Custom integrations',
      'White-label options',
      'SLA guarantee',
      'Dedicated account manager',
    ],
  },
  agency_partner: {
    name: 'Agency Partner',
    features: [
      'Per-client usage',
      'Unlimited resources',
      'White-label platform',
      'Client management',
      'Revenue sharing',
      'Partner support',
    ],
  },
  enterprise_reseller: {
    name: 'Enterprise Reseller',
    features: [
      'Per-client usage',
      'Unlimited resources',
      'Full white-label',
      'Custom branding',
      'Volume discounts',
      'Enterprise support',
    ],
  },
};

// =============================================================================
// MOCK DATA (for demo mode)
// =============================================================================

const mockUsage: UsageStats = {
  includedMinutes: 2000,
  usedMinutes: 1247,
  remainingMinutes: 753,
  includedMessages: 5000,
  usedMessages: 3421,
  remainingMessages: 1579,
  currentPeriodStart: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
  currentPeriodEnd: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
};

const mockPlan: PlanDetails = {
  tier: 'professional',
  config: {
    includedMinutes: 2000,
    includedMessages: 5000,
    phoneNumbers: 3,
    staffMembers: 25,
    locations: 5,
    knowledgeDocuments: 250,
    overageMinutesCents: 12,
    overageSmsCents: 4,
    monthlyPriceCents: 129900,
    monthlyPriceCentsMonthly: 149900,
  },
  status: 'active',
  adminManaged: true,
  currentPeriodStart: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
  currentPeriodEnd: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
};

const mockLimits: PlanLimits = {
  withinLimits: true,
  minutesRemaining: 753,
  messagesRemaining: 1579,
  percentMinutesUsed: 62.35,
  percentMessagesUsed: 68.42,
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatPlan(plan: PlanDetails): Plan {
  const displayInfo = planDisplayInfo[plan.tier] || planDisplayInfo.starter;
  return {
    id: plan.tier,
    name: displayInfo.name,
    price: plan.config.monthlyPriceCents / 100,
    billing: 'monthly',
    features: displayInfo.features,
    limits: {
      aiCallMinutes: plan.config.includedMinutes,
      smsMessages: plan.config.includedMessages,
      phoneNumbers: plan.config.phoneNumbers,
      staffMembers: plan.config.staffMembers,
      locations: plan.config.locations,
      knowledgeDocuments: plan.config.knowledgeDocuments,
    },
  };
}

function formatUsageForDisplay(usage: UsageStats): FormattedUsage {
  return {
    aiCalls: {
      used: usage.usedMinutes,
      limit: usage.includedMinutes,
      unit: 'minutes',
    },
    messages: {
      used: usage.usedMessages,
      limit: usage.includedMessages,
      unit: 'messages',
    },
  };
}

// =============================================================================
// HOOK
// =============================================================================

export function useUsage() {
  const tenantId = useTenantId();

  // Loading states
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Data states
  const [usage, setUsage] = useState<UsageStats | null>(null);
  const [plan, setPlan] = useState<PlanDetails | null>(null);
  const [limits, setLimits] = useState<PlanLimits | null>(null);

  // Derived state
  const formattedPlan = plan ? formatPlan(plan) : null;
  const formattedUsage = usage ? formatUsageForDisplay(usage) : null;

  // Load initial data
  useEffect(() => {
    const loadUsageData = async () => {
      if (!tenantId && !isDemoMode) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        if (isDemoMode) {
          // Use mock data in demo mode
          await new Promise((resolve) => setTimeout(resolve, 500));
          setUsage(mockUsage);
          setPlan(mockPlan);
          setLimits(mockLimits);
        } else {
          // Fetch real data from API
          const [usageData, planData, limitsData] = await Promise.all([
            usageApi.getUsage(tenantId!),
            usageApi.getPlan(tenantId!).catch(() => null),
            usageApi.getLimits(tenantId!),
          ]);

          setUsage(usageData);
          setPlan(planData);
          setLimits(limitsData);
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to load usage data');
        setError(error);
        toast.error('Failed to load usage data', error.message);
      } finally {
        setIsLoading(false);
      }
    };

    loadUsageData();
  }, [tenantId]);

  // Refresh all usage data
  const refresh = useCallback(async () => {
    if (!tenantId && !isDemoMode) return;

    setIsLoading(true);
    try {
      if (isDemoMode) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      } else {
        const [usageData, planData, limitsData] = await Promise.all([
          usageApi.getUsage(tenantId!),
          usageApi.getPlan(tenantId!).catch(() => null),
          usageApi.getLimits(tenantId!),
        ]);

        setUsage(usageData);
        setPlan(planData);
        setLimits(limitsData);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to refresh usage data');
      toast.error('Failed to refresh', error.message);
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  return {
    // Loading state
    isLoading,
    error,

    // Raw data
    usage,
    plan,
    limits,

    // Formatted data for display
    formattedPlan,
    formattedUsage,

    // Plan display info
    planDisplayInfo,

    // Actions
    refresh,
  };
}

export default useUsage;
