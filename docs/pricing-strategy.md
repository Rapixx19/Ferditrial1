# VECTERAI Premium Pricing Strategy

> Last Updated: January 2026

## Executive Summary

VECTERAI positions as a **premium AI receptionist solution** that replaces human receptionists at a fraction of the cost while delivering 24/7 availability. The pricing reflects enterprise-grade reliability, multi-tenant architecture, and white-label capabilities.

**Pricing Model:** Hybrid (Base Subscription + Usage Overage)

---

## Tier Structure

### Tier 1: Starter (SMB)

**$499/month** (billed annually) or **$599/month** (monthly)

| Feature | Included |
|---------|----------|
| AI Call Minutes | 500 minutes/month |
| SMS Messages | 1,000 messages/month |
| Phone Numbers | 1 local number |
| Staff Members | Up to 5 |
| Locations | 1 |
| CRM Integrations | Basic (HubSpot, Pipedrive) |
| Knowledge Base | 50 documents |
| Appointment Booking | Included |
| Email Notifications | Included |
| Support | Email (48h response) |

**Overage Rates:**
- Additional minutes: $0.15/minute
- Additional SMS: $0.05/message

**Stripe Product ID:** `prod_starter`
**Stripe Price IDs:**
- Annual: `price_starter_annual`
- Monthly: `price_starter_monthly`

---

### Tier 2: Professional (Growing Business)

**$1,299/month** (billed annually) or **$1,499/month** (monthly)

| Feature | Included |
|---------|----------|
| AI Call Minutes | 2,000 minutes/month |
| SMS Messages | 5,000 messages/month |
| Phone Numbers | 3 numbers (local or toll-free) |
| Staff Members | Up to 25 |
| Locations | Up to 5 |
| CRM Integrations | All (Salesforce, Zoho, HubSpot, Pipedrive) |
| Knowledge Base | 250 documents |
| Calendar Sync | Google, Outlook, Apple |
| Custom Voice | ElevenLabs voice cloning |
| Analytics Dashboard | Advanced |
| API Access | Full REST API |
| Support | Priority email (24h) + Chat |

**Overage Rates:**
- Additional minutes: $0.12/minute
- Additional SMS: $0.04/message

**Stripe Product ID:** `prod_professional`
**Stripe Price IDs:**
- Annual: `price_professional_annual`
- Monthly: `price_professional_monthly`

---

### Tier 3: Business (Multi-Location)

**$2,999/month** (billed annually) or **$3,499/month** (monthly)

| Feature | Included |
|---------|----------|
| AI Call Minutes | 6,000 minutes/month |
| SMS Messages | 15,000 messages/month |
| Phone Numbers | 10 numbers |
| Staff Members | Unlimited |
| Locations | Up to 25 |
| CRM Integrations | All + Custom webhooks |
| Knowledge Base | 1,000 documents |
| Multi-Language | Up to 5 languages |
| Call Recording | 90-day retention |
| Dedicated Onboarding | 5 hours included |
| SLA | 99.9% uptime guarantee |
| Support | Phone + Slack channel |

**Overage Rates:**
- Additional minutes: $0.10/minute
- Additional SMS: $0.03/message

**Stripe Product ID:** `prod_business`
**Stripe Price IDs:**
- Annual: `price_business_annual`
- Monthly: `price_business_monthly`

---

### Tier 4: Enterprise

**$7,999/month** minimum (custom pricing, annual contract required)

| Feature | Included |
|---------|----------|
| AI Call Minutes | 20,000+ minutes/month |
| SMS Messages | 50,000+ messages/month |
| Phone Numbers | Unlimited |
| Staff Members | Unlimited |
| Locations | Unlimited |
| Custom Integrations | Dedicated engineering support |
| Knowledge Base | Unlimited |
| Multi-Language | All supported languages |
| Call Recording | 1-year retention |
| HIPAA Compliance | Available |
| SSO/SAML | Included |
| Dedicated Account Manager | Named contact |
| Custom SLA | 99.99% uptime option |
| On-premise Option | Available |
| Support | 24/7 phone + dedicated Slack |

**Overage Rates:** Volume-based discounts negotiated

**Stripe Product ID:** `prod_enterprise`
**Stripe Price IDs:** Custom per customer

---

## Agency/Reseller Program (White-Label)

### Agency Partner

**$4,999/month** platform fee + per-client pricing

| Feature | Details |
|---------|---------|
| White-Label Branding | Full customization |
| Client Sub-Accounts | Unlimited |
| Per-Client Pricing | $299/month minimum per client |
| Revenue Share | 30% margin to agency |
| Partner Portal | Full management dashboard |
| Co-Branded Support | Available |
| Marketing Materials | Provided |
| Training | Certification program included |

**Stripe Product ID:** `prod_agency_partner`

### Enterprise Reseller

**$14,999/month** platform fee + volume licensing

| Feature | Details |
|---------|---------|
| Private Instance | Dedicated infrastructure |
| Custom Domain | Full white-label |
| API White-Label | Your branding on all endpoints |
| Minimum Commitment | 50 end-clients |
| Per-Client Pricing | Volume tiered from $199/client |
| Dedicated Success Team | Included |
| Custom Development | 20 hours/quarter included |

**Stripe Product ID:** `prod_enterprise_reseller`

---

## Add-Ons (All Tiers)

| Add-On | Price | Stripe Product ID |
|--------|-------|-------------------|
| Additional Phone Number | $25/month each | `prod_addon_phone_number` |
| Toll-Free Number | $50/month each | `prod_addon_tollfree` |
| International Numbers | $75-150/month (varies by country) | `prod_addon_international` |
| Additional Minutes Bundle (1,000) | $99/month | `prod_addon_minutes_1000` |
| Additional SMS Bundle (2,500) | $79/month | `prod_addon_sms_2500` |
| HIPAA Compliance Package | $500/month | `prod_addon_hipaa` |
| Custom Voice Cloning | $299 one-time + $99/month | `prod_addon_voice_clone` |
| Extended Call Recording (1 year) | $199/month | `prod_addon_recording_extended` |
| Dedicated IP Address | $149/month | `prod_addon_dedicated_ip` |
| Priority Queue Routing | $199/month | `prod_addon_priority_queue` |
| Advanced Analytics Export | $149/month | `prod_addon_analytics_export` |
| Custom Integration Development | $2,500+ one-time | `prod_addon_custom_integration` |

---

## Setup Fees

| Tier | Setup Fee | Stripe Product ID |
|------|-----------|-------------------|
| Starter | $299 (waived with annual) | `prod_setup_starter` |
| Professional | $499 (waived with annual) | `prod_setup_professional` |
| Business | $999 (waived with annual) | `prod_setup_business` |
| Enterprise | Custom (typically $2,500-10,000) | `prod_setup_enterprise` |
| Agency Partner | $1,999 | `prod_setup_agency` |
| Enterprise Reseller | $9,999 | `prod_setup_reseller` |

---

## Usage Metering Configuration

### Metered Usage Products (Stripe)

| Usage Type | Unit | Stripe Meter ID |
|------------|------|-----------------|
| AI Call Minutes | per minute | `meter_call_minutes` |
| SMS Messages | per message | `meter_sms_messages` |
| API Requests | per 1,000 requests | `meter_api_requests` |

### Tier Limits (for overage calculation)

```typescript
export const TIER_LIMITS = {
  starter: {
    callMinutes: 500,
    smsMessages: 1000,
    phoneNumbers: 1,
    staffMembers: 5,
    locations: 1,
    knowledgeDocuments: 50,
  },
  professional: {
    callMinutes: 2000,
    smsMessages: 5000,
    phoneNumbers: 3,
    staffMembers: 25,
    locations: 5,
    knowledgeDocuments: 250,
  },
  business: {
    callMinutes: 6000,
    smsMessages: 15000,
    phoneNumbers: 10,
    staffMembers: -1, // unlimited
    locations: 25,
    knowledgeDocuments: 1000,
  },
  enterprise: {
    callMinutes: 20000,
    smsMessages: 50000,
    phoneNumbers: -1, // unlimited
    staffMembers: -1, // unlimited
    locations: -1, // unlimited
    knowledgeDocuments: -1, // unlimited
  },
} as const;
```

### Overage Rates (per unit, in cents)

```typescript
export const OVERAGE_RATES = {
  starter: {
    callMinutesCents: 15, // $0.15/minute
    smsCents: 5, // $0.05/message
  },
  professional: {
    callMinutesCents: 12, // $0.12/minute
    smsCents: 4, // $0.04/message
  },
  business: {
    callMinutesCents: 10, // $0.10/minute
    smsCents: 3, // $0.03/message
  },
  enterprise: {
    callMinutesCents: 0, // negotiated
    smsCents: 0, // negotiated
  },
} as const;
```

---

## Annual Revenue Projections (Per Customer)

| Tier | Monthly | Annual Value |
|------|---------|--------------|
| Starter | $499 | $5,988 |
| Professional | $1,299 | $15,588 |
| Business | $2,999 | $35,988 |
| Enterprise | $7,999+ | $95,988+ |
| Agency (10 clients) | $4,999 + ~$3,000 | $95,988+ |

---

## Competitive Positioning

| Competitor | Their Pricing | VECTERAI Advantage |
|------------|---------------|-------------------|
| Smith.ai | $240-$900/month | More AI automation, less human dependency |
| Ruby Receptionists | $319-$789/month | 24/7 AI availability, no staffing limits |
| Dialpad AI | $15-$25/user | Full receptionist replacement, not just assistant |
| Bland AI | $0.09/min | White-label ready, full platform vs API-only |

**Value Proposition**: VECTERAI costs less than one part-time receptionist ($2,000-3,000/month) while providing 24/7 coverage across unlimited locations.

---

## Discount Structure

| Discount Type | Amount | Coupon Code Format |
|---------------|--------|-------------------|
| Annual prepay | 2 months free (17% off) | `ANNUAL17` |
| 2-year contract | 25% off | `COMMIT25` |
| Non-profit | 20% off | `NONPROFIT20` |
| Startup (< 2 years, < $1M ARR) | 30% off first year | `STARTUP30` |
| Referral credit | $500 per converted referral | `REF_{referrer_id}` |

---

## Implementation Requirements

### Billing Service Requirements

1. **Multi-tenant billing** via Stripe with metered usage tracking
2. **Usage alerts** at 80% and 100% of included limits
3. **Soft limits** with overage billing (no service interruption)
4. **Grace period** of 7 days for overages before billing
5. **Downgrade restrictions** - 30-day notice required

### Database Schema Requirements

```sql
-- Subscription tier enum
CREATE TYPE subscription_tier AS ENUM (
  'starter',
  'professional', 
  'business',
  'enterprise',
  'agency_partner',
  'enterprise_reseller'
);

-- Billing interval enum
CREATE TYPE billing_interval AS ENUM ('monthly', 'annual');

-- Usage tracking table
CREATE TABLE usage_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  usage_type VARCHAR(50) NOT NULL, -- 'call_minutes', 'sms_messages', 'api_requests'
  quantity INTEGER NOT NULL,
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  billing_period_start DATE NOT NULL,
  billing_period_end DATE NOT NULL,
  synced_to_stripe BOOLEAN DEFAULT FALSE,
  stripe_usage_record_id VARCHAR(255)
);

-- Index for efficient usage queries
CREATE INDEX idx_usage_tenant_period ON usage_records(tenant_id, billing_period_start, billing_period_end);
```

### API Endpoints Required

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/billing/subscription` | GET | Get current subscription details |
| `/billing/subscription` | POST | Create new subscription |
| `/billing/subscription` | PATCH | Update subscription (upgrade/downgrade) |
| `/billing/subscription/cancel` | POST | Cancel subscription |
| `/billing/usage` | GET | Get current usage for billing period |
| `/billing/usage/history` | GET | Get historical usage |
| `/billing/invoices` | GET | List invoices |
| `/billing/payment-methods` | GET/POST/DELETE | Manage payment methods |
| `/billing/portal` | POST | Create Stripe customer portal session |

---

## Webhook Events to Handle

| Stripe Event | Action |
|--------------|--------|
| `customer.subscription.created` | Provision tenant resources |
| `customer.subscription.updated` | Update tier limits |
| `customer.subscription.deleted` | Trigger offboarding flow |
| `invoice.payment_succeeded` | Update payment status |
| `invoice.payment_failed` | Send payment failure notification |
| `customer.subscription.trial_will_end` | Send trial ending reminder |
| `usage_record.summary.created` | Log usage for reporting |

---

## Feature Flags by Tier

```typescript
export const TIER_FEATURES = {
  starter: {
    crmIntegrations: ['hubspot', 'pipedrive'],
    calendarSync: false,
    customVoice: false,
    apiAccess: false,
    multiLanguage: false,
    callRecording: false,
    analytics: 'basic',
    sla: null,
  },
  professional: {
    crmIntegrations: ['hubspot', 'pipedrive', 'salesforce', 'zoho'],
    calendarSync: true,
    customVoice: true,
    apiAccess: true,
    multiLanguage: false,
    callRecording: false,
    analytics: 'advanced',
    sla: null,
  },
  business: {
    crmIntegrations: ['hubspot', 'pipedrive', 'salesforce', 'zoho', 'custom'],
    calendarSync: true,
    customVoice: true,
    apiAccess: true,
    multiLanguage: true,
    callRecording: true,
    callRecordingRetentionDays: 90,
    analytics: 'advanced',
    sla: '99.9',
  },
  enterprise: {
    crmIntegrations: ['all'],
    calendarSync: true,
    customVoice: true,
    apiAccess: true,
    multiLanguage: true,
    callRecording: true,
    callRecordingRetentionDays: 365,
    analytics: 'enterprise',
    sla: '99.99',
    hipaaCompliance: true,
    sso: true,
  },
} as const;
```
