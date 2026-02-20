import { apiClient } from './client';

// ============================================================================
// TYPES
// ============================================================================

export interface OnboardingStatus {
  needsOnboarding: boolean;
  hasCompletedOnboarding: boolean;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    tenantId: string | null;
  };
  tenant?: {
    id: string;
    name: string;
    subdomain: string | null;
  };
}

export interface CompleteOnboardingRequest {
  businessName: string;
  subdomain?: string;
  industryId?: string;
  phoneNumber?: string;
  businessHours?: Record<string, { open: string; close: string }>;
  timezone?: string;
  transferNumber?: string;
  address?: string;
  email?: string;
  website?: string;
  language?: string;
  greeting?: string;
  tone?: string;
}

export interface OnboardingCompleteResponse {
  success: boolean;
  message: string;
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    tenantId: string;
  };
  tenant: {
    id: string;
    name: string;
    subdomain: string | null;
  };
}

// ============================================================================
// API FUNCTIONS
// ============================================================================

/**
 * Gets the current user's onboarding status.
 * Returns whether the user needs to complete onboarding.
 */
export async function getOnboardingStatus(): Promise<OnboardingStatus> {
  return apiClient.get<OnboardingStatus>('/api/v1/onboarding/status');
}

/**
 * Completes the onboarding flow by creating a business.
 * Creates a tenant and makes the current user the business owner.
 */
export async function completeOnboarding(
  data: CompleteOnboardingRequest,
): Promise<OnboardingCompleteResponse> {
  return apiClient.post<OnboardingCompleteResponse>('/api/v1/onboarding/complete', data);
}

export const onboardingApi = {
  getStatus: getOnboardingStatus,
  complete: completeOnboarding,
};
