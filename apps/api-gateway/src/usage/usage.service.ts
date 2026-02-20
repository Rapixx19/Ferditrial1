import 'reflect-metadata';
import { Injectable, Logger } from '@nestjs/common';
import {
  SubscriptionTier,
  PlanConfig,
  UsageStatsDto,
  PlanLimitsDto,
  OverageResultDto,
  PlanDetailsDto,
} from './dto/usage.dto.js';

/**
 * Usage tracking service for plan limits and consumption metrics.
 *
 * NOTE: Billing/subscription models have been removed.
 * This service now provides static plan configuration reference only.
 * Usage tracking and billing are handled externally via Stripe Dashboard.
 *
 * Tier Structure (for reference):
 * - Starter: $499/mo - 500 min, 1,000 SMS
 * - Professional: $1,299/mo - 2,000 min, 5,000 SMS
 * - Business: $2,999/mo - 6,000 min, 15,000 SMS
 * - Enterprise: $7,999/mo - 20,000 min, 50,000 SMS
 * - Agency Partner: $4,999/mo platform fee
 * - Enterprise Reseller: $14,999/mo platform fee
 */
@Injectable()
export class UsageService {
  private readonly logger = new Logger(UsageService.name);
  private readonly planConfigs: Record<SubscriptionTier, PlanConfig>;

  constructor() {
    // Plan configurations matching pricing strategy (docs/pricing-strategy.md)
    this.planConfigs = {
      starter: {
        includedMinutes: 500,
        includedMessages: 1000,
        phoneNumbers: 1,
        staffMembers: 5,
        locations: 1,
        knowledgeDocuments: 50,
        overageMinutesCents: 15, // $0.15/minute
        overageSmsCents: 5, // $0.05/message
        monthlyPriceCents: 49900, // $499/month (annual)
        monthlyPriceCentsMonthly: 59900, // $599/month (monthly)
      },
      professional: {
        includedMinutes: 2000,
        includedMessages: 5000,
        phoneNumbers: 3,
        staffMembers: 25,
        locations: 5,
        knowledgeDocuments: 250,
        overageMinutesCents: 12, // $0.12/minute
        overageSmsCents: 4, // $0.04/message
        monthlyPriceCents: 129900, // $1,299/month (annual)
        monthlyPriceCentsMonthly: 149900, // $1,499/month (monthly)
      },
      business: {
        includedMinutes: 6000,
        includedMessages: 15000,
        phoneNumbers: 10,
        staffMembers: -1, // unlimited
        locations: 25,
        knowledgeDocuments: 1000,
        overageMinutesCents: 10, // $0.10/minute
        overageSmsCents: 3, // $0.03/message
        monthlyPriceCents: 299900, // $2,999/month (annual)
        monthlyPriceCentsMonthly: 349900, // $3,499/month (monthly)
      },
      enterprise: {
        includedMinutes: 20000,
        includedMessages: 50000,
        phoneNumbers: -1, // unlimited
        staffMembers: -1, // unlimited
        locations: -1, // unlimited
        knowledgeDocuments: -1, // unlimited
        overageMinutesCents: 0, // negotiated
        overageSmsCents: 0, // negotiated
        monthlyPriceCents: 799900, // $7,999/month minimum
        monthlyPriceCentsMonthly: 799900, // custom pricing
      },
      agency_partner: {
        includedMinutes: 0, // per-client
        includedMessages: 0, // per-client
        phoneNumbers: -1,
        staffMembers: -1,
        locations: -1,
        knowledgeDocuments: -1,
        overageMinutesCents: 0,
        overageSmsCents: 0,
        monthlyPriceCents: 499900, // $4,999/month platform fee
        monthlyPriceCentsMonthly: 499900,
      },
      enterprise_reseller: {
        includedMinutes: 0, // per-client
        includedMessages: 0, // per-client
        phoneNumbers: -1,
        staffMembers: -1,
        locations: -1,
        knowledgeDocuments: -1,
        overageMinutesCents: 0,
        overageSmsCents: 0,
        monthlyPriceCents: 1499900, // $14,999/month platform fee
        monthlyPriceCentsMonthly: 1499900,
      },
    };
  }

  /**
   * Get plan configuration for a given tier.
   */
  getPlanConfig(tier: SubscriptionTier): PlanConfig {
    return this.planConfigs[tier] || this.planConfigs.starter;
  }

  /**
   * Get all available plan configurations.
   */
  getAllPlanConfigs(): Record<SubscriptionTier, PlanConfig> {
    return { ...this.planConfigs };
  }

  /**
   * Calculate overage charges for a tenant based on usage.
   */
  calculateOverageCharges(
    tier: SubscriptionTier,
    usedMinutes: number,
    usedMessages: number,
  ): OverageResultDto {
    const config = this.getPlanConfig(tier);
    const minutesOverage = Math.max(0, usedMinutes - config.includedMinutes);
    const smsOverage = Math.max(0, usedMessages - config.includedMessages);

    const totalCents =
      minutesOverage * config.overageMinutesCents + smsOverage * config.overageSmsCents;

    return { minutesOverage, smsOverage, totalCents };
  }

  /**
   * Check if a tenant has exceeded their plan limits.
   * NOTE: Returns unlimited access as billing is handled externally.
   */
  async checkPlanLimits(tenantId: string): Promise<PlanLimitsDto> {
    this.logger.debug(`Plan limits check for tenant ${tenantId} - billing handled externally`);

    // Return unlimited access - billing is managed externally via Stripe Dashboard
    return {
      withinLimits: true,
      minutesRemaining: -1, // -1 indicates unlimited
      messagesRemaining: -1,
      percentMinutesUsed: 0,
      percentMessagesUsed: 0,
    };
  }

  /**
   * Get usage information for a tenant.
   * NOTE: Returns default values as billing is handled externally.
   */
  async getTenantUsage(tenantId: string): Promise<UsageStatsDto> {
    this.logger.debug(`Usage request for tenant ${tenantId} - billing handled externally`);

    // Return default unlimited values - billing is managed externally
    return {
      includedMinutes: -1, // -1 indicates unlimited
      usedMinutes: 0,
      remainingMinutes: -1,
      includedMessages: -1,
      usedMessages: 0,
      remainingMessages: -1,
      currentPeriodStart: null,
      currentPeriodEnd: null,
    };
  }

  /**
   * Get plan details for a tenant.
   * NOTE: Returns default starter plan as billing is handled externally.
   */
  async getTenantPlan(tenantId: string): Promise<PlanDetailsDto> {
    this.logger.debug(`Plan details request for tenant ${tenantId} - billing handled externally`);

    const tier: SubscriptionTier = 'starter';
    const config = this.getPlanConfig(tier);

    return {
      tier,
      config,
      status: 'active',
      adminManaged: true, // All billing is admin-managed externally
      currentPeriodStart: null,
      currentPeriodEnd: null,
    };
  }

  /**
   * Increment usage for a tenant (called by AI call and messaging services).
   * NOTE: Usage is logged but not tracked in database - billing handled externally.
   */
  async incrementUsage(
    tenantId: string,
    minutes: number = 0,
    messages: number = 0,
  ): Promise<void> {
    // Log usage for operational monitoring
    this.logger.debug(
      `Usage recorded for tenant ${tenantId}: +${minutes} minutes, +${messages} messages (billing handled externally)`,
    );
  }

  /**
   * Reset usage counters for a new billing period.
   * NOTE: No-op as billing is handled externally.
   */
  async resetUsage(tenantId: string): Promise<void> {
    this.logger.log(`Reset usage request for tenant ${tenantId} - billing handled externally`);
  }
}
