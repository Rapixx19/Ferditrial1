/**
 * Feature Flags for Gradual Microservice Migration
 *
 * These flags control the routing of requests between the monolithic
 * API Gateway and extracted microservices. They enable:
 *
 * 1. Safe rollout: Enable microservices for a subset of traffic
 * 2. Quick rollback: Disable microservices instantly if issues arise
 * 3. Testing: Enable microservices in development/staging only
 *
 * Usage:
 * ```typescript
 * import { FeatureFlags } from '@vecterai/shared-config';
 *
 * if (FeatureFlags.USE_BILLING_MICROSERVICE) {
 *   // Route to billing microservice
 * } else {
 *   // Use local billing service
 * }
 * ```
 */

/**
 * Parse boolean environment variable.
 * Returns true only if the value is exactly 'true' (case-insensitive).
 */
function parseBoolean(value: string | undefined, defaultValue = false): boolean {
  if (value === undefined) {
    return defaultValue;
  }
  return value.toLowerCase() === 'true';
}

/**
 * Parse percentage environment variable (0-100).
 * Used for gradual rollout (e.g., route 10% of traffic to microservice).
 */
function parsePercentage(value: string | undefined, defaultValue = 0): number {
  if (value === undefined) {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed) || parsed < 0 || parsed > 100) {
    return defaultValue;
  }
  return parsed;
}

/**
 * Feature flags for microservice routing.
 *
 * All flags default to false (monolithic mode) unless explicitly enabled.
 * This ensures backward compatibility during migration.
 */
export const FeatureFlags = {
  // ============================================================================
  // MICROSERVICE ROUTING FLAGS
  // ============================================================================

  /**
   * Route billing operations to the Billing Microservice.
   * When true, BillingProxyService is used instead of local BillingService.
   *
   * Environment: FEATURE_BILLING_MICROSERVICE
   */
  USE_BILLING_MICROSERVICE: parseBoolean(process.env.FEATURE_BILLING_MICROSERVICE),

  /**
   * Route voice/Vapi operations to the Voice Microservice.
   * When true, VoiceProxyService is used instead of local VapiService.
   *
   * Environment: FEATURE_VOICE_MICROSERVICE
   */
  USE_VOICE_MICROSERVICE: parseBoolean(process.env.FEATURE_VOICE_MICROSERVICE),

  /**
   * Route communications (SMS/WhatsApp) to the Communications Microservice.
   * When true, CommsProxyService is used instead of local MessagingService.
   *
   * Environment: FEATURE_COMMS_MICROSERVICE
   */
  USE_COMMS_MICROSERVICE: parseBoolean(process.env.FEATURE_COMMS_MICROSERVICE),

  /**
   * Route AI/NLP operations to the AI Microservice.
   * When true, AiProxyService is used instead of local AiClientService.
   *
   * Environment: FEATURE_AI_MICROSERVICE
   */
  USE_AI_MICROSERVICE: parseBoolean(process.env.FEATURE_AI_MICROSERVICE),

  /**
   * Route customer operations to the Customers Microservice.
   * When true, CustomersProxyService is used instead of local CustomersService.
   *
   * Environment: FEATURE_CUSTOMERS_MICROSERVICE
   */
  USE_CUSTOMERS_MICROSERVICE: parseBoolean(process.env.FEATURE_CUSTOMERS_MICROSERVICE),

  /**
   * Route appointment operations to the Scheduling Microservice.
   * When true, SchedulingProxyService is used instead of local AppointmentsService.
   *
   * Environment: FEATURE_SCHEDULING_MICROSERVICE
   */
  USE_SCHEDULING_MICROSERVICE: parseBoolean(process.env.FEATURE_SCHEDULING_MICROSERVICE),

  // ============================================================================
  // GRADUAL ROLLOUT FLAGS
  // ============================================================================

  /**
   * Percentage of requests to route to billing microservice (0-100).
   * Used for gradual rollout. Only effective when USE_BILLING_MICROSERVICE is true.
   *
   * Environment: FEATURE_BILLING_MICROSERVICE_PERCENTAGE
   */
  BILLING_MICROSERVICE_PERCENTAGE: parsePercentage(
    process.env.FEATURE_BILLING_MICROSERVICE_PERCENTAGE,
  ),

  /**
   * Percentage of requests to route to voice microservice (0-100).
   *
   * Environment: FEATURE_VOICE_MICROSERVICE_PERCENTAGE
   */
  VOICE_MICROSERVICE_PERCENTAGE: parsePercentage(
    process.env.FEATURE_VOICE_MICROSERVICE_PERCENTAGE,
  ),

  /**
   * Percentage of requests to route to comms microservice (0-100).
   *
   * Environment: FEATURE_COMMS_MICROSERVICE_PERCENTAGE
   */
  COMMS_MICROSERVICE_PERCENTAGE: parsePercentage(
    process.env.FEATURE_COMMS_MICROSERVICE_PERCENTAGE,
  ),

  // ============================================================================
  // FEATURE FLAGS (Non-Microservice)
  // ============================================================================

  /**
   * Enable Industry Brain RAG features.
   *
   * Environment: FEATURE_INDUSTRY_BRAIN
   */
  ENABLE_INDUSTRY_BRAIN: parseBoolean(process.env.FEATURE_INDUSTRY_BRAIN, true),

  /**
   * Enable token governance for AI operations.
   *
   * Environment: FEATURE_TOKEN_GOVERNANCE
   */
  ENABLE_TOKEN_GOVERNANCE: parseBoolean(process.env.FEATURE_TOKEN_GOVERNANCE, true),

  /**
   * Enable real-time WebSocket notifications.
   *
   * Environment: FEATURE_REALTIME_NOTIFICATIONS
   */
  ENABLE_REALTIME_NOTIFICATIONS: parseBoolean(
    process.env.FEATURE_REALTIME_NOTIFICATIONS,
    true,
  ),

  /**
   * Enable audit logging for all operations.
   *
   * Environment: FEATURE_AUDIT_LOGGING
   */
  ENABLE_AUDIT_LOGGING: parseBoolean(process.env.FEATURE_AUDIT_LOGGING, true),

  /**
   * Enable enhanced security features (MFA, password policies).
   *
   * Environment: FEATURE_ENHANCED_SECURITY
   */
  ENABLE_ENHANCED_SECURITY: parseBoolean(process.env.FEATURE_ENHANCED_SECURITY, true),
} as const;

/**
 * Check if a feature flag indicates microservice usage based on percentage.
 * Use this for gradual rollout scenarios.
 *
 * @param enabled - Whether the microservice feature is enabled
 * @param percentage - The percentage of traffic to route (0-100)
 * @returns true if this request should use the microservice
 */
export function shouldUseMicroservice(enabled: boolean, percentage: number): boolean {
  if (!enabled) {
    return false;
  }

  // If percentage is 100, always use microservice
  if (percentage >= 100) {
    return true;
  }

  // If percentage is 0, never use microservice (but flag is enabled for future)
  if (percentage <= 0) {
    return false;
  }

  // Random rollout based on percentage
  return Math.random() * 100 < percentage;
}

/**
 * Get all feature flag values for logging/debugging.
 */
export function getFeatureFlagValues(): Record<string, boolean | number> {
  return { ...FeatureFlags };
}

/**
 * Type for feature flag keys.
 */
export type FeatureFlagKey = keyof typeof FeatureFlags;
