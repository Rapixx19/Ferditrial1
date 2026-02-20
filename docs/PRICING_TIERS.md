# VECTERAI Pricing Tiers & Profit Analysis

> **Currency:** EUR (€)  
> **Billing:** Monthly (Annual discounts available)  
> **Last Updated:** January 28, 2026

---

## Pricing Tiers Overview

| Tier | Monthly Price | Target Customer | Positioning |
|------|---------------|-----------------|-------------|
| **Starter** | €699 | Solo practitioners, small businesses | Entry-level AI receptionist |
| **Professional** | €2,500 | Growing businesses, multi-staff | Full-featured solution |
| **Business** | €7,000 | Multi-location businesses | Advanced features + integrations |
| **Enterprise** | €14,000 | Large organizations, agencies | Unlimited + white-label |

---

## Tier 1: Starter - €699/month

### Included Features
| Feature | Allocation |
|---------|------------|
| AI Voice Minutes | 500 minutes/month |
| SMS Messages | 500 messages/month |
| WhatsApp Messages | 200 messages/month |
| Customers | 500 contacts |
| Appointments | Unlimited |
| Staff Members | 3 |
| Locations | 1 |
| Knowledge Documents | 10 |
| CRM Integration | None |
| Support | Email (48h response) |

### Cost Breakdown (Per Tenant)

| Cost Category | Monthly Cost | Notes |
|---------------|--------------|-------|
| **Infrastructure** | | |
| Railway (API share) | €8 | Shared compute allocation |
| Supabase (DB share) | €5 | ~50MB storage, pooled connections |
| Upstash Redis | €2 | Shared cache allocation |
| Vercel (Frontend) | €0 | Free tier sufficient |
| **Variable Costs** | | |
| Vapi Voice (500 min) | €50 | €0.10/min average |
| Twilio Voice (500 min) | €10 | €0.02/min blended rate |
| Twilio SMS (500 msg) | €5 | €0.01/msg average |
| OpenAI (GPT-4 Turbo) | €15 | ~400K tokens/month |
| **Overhead** | | |
| Stripe Fees (2.9% + €0.30) | €20.57 | On €699 |
| Support Allocation | €10 | Minimal support |
| **Total Cost** | **€125.57** | |

### Profit Analysis - Starter

| Metric | Value |
|--------|-------|
| Revenue | €699.00 |
| Total Cost | €125.57 |
| **Gross Profit** | **€573.43** |
| **Gross Margin** | **82.0%** |

---

## Tier 2: Professional - €2,500/month

### Included Features
| Feature | Allocation |
|---------|------------|
| AI Voice Minutes | 1,500 minutes/month |
| SMS Messages | 1,500 messages/month |
| WhatsApp Messages | 750 messages/month |
| Customers | 2,000 contacts |
| Appointments | Unlimited |
| Staff Members | 10 |
| Locations | 3 |
| Knowledge Documents | 50 |
| CRM Integration | 1 (HubSpot, Salesforce, Zoho, or Pipedrive) |
| Calendar Sync | Google Calendar |
| Support | Email (24h) + Chat |
| Analytics | Advanced dashboards |

### Cost Breakdown (Per Tenant)

| Cost Category | Monthly Cost | Notes |
|---------------|--------------|-------|
| **Infrastructure** | | |
| Railway (API share) | €12 | Shared compute allocation |
| Supabase (DB share) | €8 | ~150MB storage |
| Upstash Redis | €4 | Shared cache |
| Vercel (Frontend) | €0 | Free tier |
| **Variable Costs** | | |
| Vapi Voice (1,500 min) | €150 | €0.10/min average |
| Twilio Voice (1,500 min) | €30 | €0.02/min blended rate |
| Twilio SMS (1,500 msg) | €15 | €0.01/msg average |
| WhatsApp (750 msg) | €30 | €0.04/msg |
| OpenAI (GPT-4 Turbo) | €40 | ~1M tokens/month |
| **Overhead** | | |
| Stripe Fees (2.9% + €0.30) | €72.80 | On €2,500 |
| CRM API Costs | €5 | Minimal API calls |
| Support Allocation | €20 | Standard support |
| **Total Cost** | **€386.80** | |

### Profit Analysis - Professional

| Metric | Value |
|--------|-------|
| Revenue | €2,500.00 |
| Total Cost | €386.80 |
| **Gross Profit** | **€2,113.20** |
| **Gross Margin** | **84.5%** |

---

## Tier 3: Business - €7,000/month

### Included Features
| Feature | Allocation |
|---------|------------|
| AI Voice Minutes | 3,000 minutes/month |
| SMS Messages | 3,000 messages/month |
| WhatsApp Messages | 1,500 messages/month |
| Customers | 10,000 contacts |
| Appointments | Unlimited |
| Staff Members | 25 |
| Locations | 10 |
| Knowledge Documents | 200 |
| CRM Integration | Unlimited (all providers) |
| Calendar Sync | Google + Outlook |
| Webhooks | 10 endpoints |
| Custom Voice | 1 cloned voice |
| Lead Management | Full pipeline + scoring |
| Customer Segmentation | Dynamic + Static |
| Support | Priority (4h response) + Phone |
| Analytics | Full suite + exports |
| API Access | 10,000 calls/month |

### Cost Breakdown (Per Tenant)

| Cost Category | Monthly Cost | Notes |
|---------------|--------------|-------|
| **Infrastructure** | | |
| Railway (API share) | €20 | Shared dedicated |
| Supabase (DB share) | €15 | ~500MB storage |
| Upstash Redis | €8 | Shared instance |
| Vercel (Frontend) | €0 | Free tier |
| **Variable Costs** | | |
| Vapi Voice (3,000 min) | €300 | €0.10/min average |
| Twilio Voice (3,000 min) | €60 | €0.02/min blended rate |
| Twilio SMS (3,000 msg) | €30 | €0.01/msg average |
| WhatsApp (1,500 msg) | €60 | €0.04/msg |
| OpenAI (GPT-4 Turbo) | €80 | ~2M tokens/month |
| ElevenLabs (Clone) | €15 | Creator tier share |
| **Overhead** | | |
| Stripe Fees (2.9% + €0.30) | €203.30 | On €7,000 |
| CRM API Costs | €15 | API calls |
| Support Allocation | €40 | Priority support |
| **Total Cost** | **€846.30** | |

### Profit Analysis - Business

| Metric | Value |
|--------|-------|
| Revenue | €7,000.00 |
| Total Cost | €846.30 |
| **Gross Profit** | **€6,153.70** |
| **Gross Margin** | **87.9%** |

---

## Tier 4: Enterprise - €14,000/month

### Included Features
| Feature | Allocation |
|---------|------------|
| AI Voice Minutes | 10,000 minutes/month |
| SMS Messages | 10,000 messages/month |
| WhatsApp Messages | 5,000 messages/month |
| Customers | Unlimited |
| Appointments | Unlimited |
| Staff Members | Unlimited |
| Locations | Unlimited |
| Knowledge Documents | Unlimited |
| CRM Integration | All + Custom |
| Calendar Sync | All providers |
| Webhooks | Unlimited |
| Custom Voice | 5 cloned voices |
| Lead Management | Full suite |
| Customer Segmentation | Advanced AI-powered |
| White-Label | Full branding removal |
| Custom Domain | Dedicated subdomain |
| Support | Dedicated CSM + SLA |
| Analytics | Custom reports + BI export |
| API Access | Unlimited |
| Onboarding | Dedicated (included) |
| Training | 2 hours/month |

### Cost Breakdown (Per Tenant)

| Cost Category | Monthly Cost | Notes |
|---------------|--------------|-------|
| **Infrastructure** | | |
| Railway (Dedicated) | €40 | Dedicated containers |
| Supabase (DB) | €30 | Dedicated instance portion |
| Upstash Redis | €15 | Dedicated cluster |
| Vercel (Enterprise) | €20 | Enterprise features |
| Custom Domain/SSL | €5 | DNS + certificates |
| **Variable Costs** | | |
| Vapi Voice (10,000 min) | €900 | €0.09/min (volume discount) |
| Twilio Voice (10,000 min) | €180 | €0.018/min (volume) |
| Twilio SMS (10,000 msg) | €80 | €0.008/msg (volume) |
| WhatsApp (5,000 msg) | €175 | €0.035/msg (volume) |
| OpenAI (GPT-4 Turbo) | €150 | ~5M tokens/month |
| ElevenLabs (5 Clones) | €40 | Pro tier share |
| **Overhead** | | |
| Stripe Fees (2.9% + €0.30) | €406.30 | On €14,000 |
| CRM/Custom Integrations | €30 | Enterprise integrations |
| Support (Dedicated CSM) | €100 | Fractional CSM time |
| Training Allocation | €30 | 2 hours/month |
| **Total Cost** | **€2,201.30** | |

### Profit Analysis - Enterprise

| Metric | Value |
|--------|-------|
| Revenue | €14,000.00 |
| Total Cost | €2,201.30 |
| **Gross Profit** | **€11,798.70** |
| **Gross Margin** | **84.3%** |

---

## Summary: Profit Margins by Tier

| Tier | Price | Cost | Gross Profit | Margin |
|------|-------|------|--------------|--------|
| Starter | €699 | €125.57 | €573.43 | **82.0%** |
| Professional | €2,500 | €386.80 | €2,113.20 | **84.5%** |
| Business | €7,000 | €846.30 | €6,153.70 | **87.9%** |
| Enterprise | €14,000 | €2,201.30 | €11,798.70 | **84.3%** |

### Blended Margin Analysis

Assuming typical customer distribution:

| Tier | % of Customers | Revenue Weight | Margin Contribution |
|------|----------------|----------------|---------------------|
| Starter | 40% | €279.60 | €229.37 |
| Professional | 35% | €875.00 | €739.62 |
| Business | 20% | €1,400.00 | €1,230.74 |
| Enterprise | 5% | €700.00 | €589.94 |
| **Weighted Average** | 100% | **€3,255/customer** | **€2,790/customer** |

**Blended Gross Margin: ~85.7%**

---

---

## One-Time Implementation Fees

| Tier | Implementation Fee | What's Included |
|------|-------------------|-----------------|
| **Starter** | €1,000 | Account setup, basic configuration, 1 training session |
| **Professional** | €2,000 | Full setup, CRM integration, calendar sync, 2 training sessions |
| **Business** | €3,500 | Complete deployment, all integrations, custom voice setup, 4 training sessions |
| **Enterprise** | €5,000 | White-glove onboarding, white-label setup, all integrations, dedicated implementation manager |

### Implementation Cost Breakdown

| Tier | Fee | Internal Cost | Profit | Margin |
|------|-----|---------------|--------|--------|
| Starter | €1,000 | €150 | €850 | **85%** |
| Professional | €2,000 | €350 | €1,650 | **82.5%** |
| Business | €3,500 | €600 | €2,900 | **82.9%** |
| Enterprise | €5,000 | €1,200 | €3,800 | **76%** |

---

## 12-Month Revenue Projection (Per Customer)

### Starter Tier - 12 Month Revenue

| Revenue Source | Amount |
|----------------|--------|
| Implementation Fee (Month 1) | €1,000 |
| Monthly Subscription (€699 × 12) | €8,388 |
| **Total 12-Month Revenue** | **€9,388** |
| **Total 12-Month Cost** | €1,657 |
| **Total 12-Month Profit** | **€7,731** |
| **12-Month Margin** | **82.4%** |

### Professional Tier - 12 Month Revenue

| Revenue Source | Amount |
|----------------|--------|
| Implementation Fee (Month 1) | €2,000 |
| Monthly Subscription (€2,500 × 12) | €30,000 |
| **Total 12-Month Revenue** | **€32,000** |
| **Total 12-Month Cost** | €4,992 |
| **Total 12-Month Profit** | **€27,008** |
| **12-Month Margin** | **84.4%** |

### Business Tier - 12 Month Revenue

| Revenue Source | Amount |
|----------------|--------|
| Implementation Fee (Month 1) | €3,500 |
| Monthly Subscription (€7,000 × 12) | €84,000 |
| **Total 12-Month Revenue** | **€87,500** |
| **Total 12-Month Cost** | €10,756 |
| **Total 12-Month Profit** | **€76,744** |
| **12-Month Margin** | **87.7%** |

### Enterprise Tier - 12 Month Revenue

| Revenue Source | Amount |
|----------------|--------|
| Implementation Fee (Month 1) | €5,000 |
| Monthly Subscription (€14,000 × 12) | €168,000 |
| **Total 12-Month Revenue** | **€173,000** |
| **Total 12-Month Cost** | €27,616 |
| **Total 12-Month Profit** | **€145,384** |
| **12-Month Margin** | **84.0%** |

---

## 12-Month Revenue Projection (100 Customers)

Assuming customer distribution: 40% Starter, 35% Professional, 20% Business, 5% Enterprise

| Tier | Customers | Implementation | 12-Mo Subscriptions | Total Revenue |
|------|-----------|----------------|---------------------|---------------|
| Starter | 40 | €40,000 | €335,520 | €375,520 |
| Professional | 35 | €70,000 | €1,050,000 | €1,120,000 |
| Business | 20 | €70,000 | €1,680,000 | €1,750,000 |
| Enterprise | 5 | €25,000 | €840,000 | €865,000 |
| **TOTAL** | **100** | **€205,000** | **€3,905,520** | **€4,110,520** |

### 12-Month Financial Summary (100 Customers)

| Metric | Value |
|--------|-------|
| **Total 12-Month Revenue** | **€4,110,520** |
| Implementation Revenue | €205,000 |
| Subscription Revenue | €3,905,520 |
| **Total 12-Month Costs** | €604,844 |
| **Gross Profit** | **€3,505,676** |
| **Gross Margin** | **85.3%** |
| Less: Annual Overhead (€45K × 12) | €540,000 |
| **Net Profit (Year 1)** | **€2,965,676** |
| **Net Margin** | **72.1%** |

---

## Annual Pricing (15% Discount)

| Tier | Monthly | Annual | Annual Savings |
|------|---------|--------|----------------|
| Starter | €699 | €7,130 (€594/mo) | €1,258 |
| Professional | €2,500 | €25,500 (€2,125/mo) | €4,500 |
| Business | €7,000 | €71,400 (€5,950/mo) | €12,600 |
| Enterprise | €14,000 | €142,800 (€11,900/mo) | €25,200 |

### Annual Margin Impact

| Tier | Annual Revenue | Annual Cost | Annual Profit | Margin |
|------|----------------|-------------|---------------|--------|
| Starter | €7,130 | €1,507 | €5,623 | **78.9%** |
| Professional | €25,500 | €4,642 | €20,858 | **81.8%** |
| Business | €71,400 | €10,156 | €61,244 | **85.8%** |
| Enterprise | €142,800 | €26,416 | €116,384 | **81.5%** |

> ✅ **Note:** All tiers now maintain healthy margins even with annual discounts.

---

## Overage Pricing

When customers exceed their included allocations:

| Resource | Overage Rate |
|----------|--------------|
| Voice Minutes | €0.15/minute |
| SMS Messages | €0.02/message |
| WhatsApp Messages | €0.06/message |
| API Calls | €0.001/call |
| Knowledge Documents | €5/document/month |
| Additional Staff | €20/staff/month |
| Additional Locations | €50/location/month |

---

## Add-Ons (All Tiers)

| Add-On | Monthly Price | Target |
|--------|---------------|--------|
| Additional Voice Minutes (500) | €65 | All tiers |
| Additional SMS (1,000) | €15 | All tiers |
| Additional WhatsApp (500) | €35 | All tiers |
| Custom Voice Clone | €99/voice | Professional+ |
| Dedicated Phone Number | €25/number | All tiers |
| Priority Support Upgrade | €149 | Starter/Professional |
| White-Label Branding | €299 | Business (included in Enterprise) |
| Custom Integration Development | €199/hour | Enterprise |

---

## Competitive Analysis

| Competitor | Similar Tier | Price | VECTERAI Advantage |
|------------|--------------|-------|-------------------|
| Dialpad AI | Professional | $115/user/mo | Full platform vs per-seat |
| Aircall | Pro | €70/user/mo | AI-native vs bolt-on |
| Smith.ai | Starter | $240/mo (20 calls) | More minutes, full platform |
| Ruby Receptionist | Pro | $449/mo | AI 24/7 vs human hours |

**Positioning:** VECTERAI is priced as a premium, full-platform AI solution—not a per-seat tool or limited answering service.

---

## Stripe Price IDs Configuration

```bash
# .env configuration
STRIPE_PRICE_STARTER=price_starter_monthly_699
STRIPE_PRICE_STARTER_ANNUAL=price_starter_annual_7130
STRIPE_PRICE_PROFESSIONAL=price_professional_monthly_2500
STRIPE_PRICE_PROFESSIONAL_ANNUAL=price_professional_annual_25500
STRIPE_PRICE_BUSINESS=price_business_monthly_7000
STRIPE_PRICE_BUSINESS_ANNUAL=price_business_annual_71400
STRIPE_PRICE_ENTERPRISE=price_enterprise_monthly_14000
STRIPE_PRICE_ENTERPRISE_ANNUAL=price_enterprise_annual_142800
```

---

## Recommendations

### 1. Pricing Strategy
- All tiers now maintain 57%+ gross margins
- Annual discounts remain profitable across all tiers
- Premium pricing justified by AI-native platform value

### 2. Upsell Opportunities
- Voice minute overages are high-margin (€0.15 vs €0.10 cost)
- Custom voice clones at €99 have ~60% margin
- White-label branding at €299 is pure margin
- Additional locations at €50/month is high-margin

### 3. Cost Optimization
- Negotiate volume discounts with Vapi at 50K+ minutes/month
- Consider OpenAI batch API for non-real-time processing (50% cheaper)
- Implement aggressive caching to reduce AI token usage

### 4. Tier Migration Strategy
- **Starter → Professional:** Highlight CRM integration + 3x voice minutes
- **Professional → Business:** Emphasize multi-location (10 locations) + custom voice
- **Business → Enterprise:** Lead with unlimited everything + dedicated CSM + white-label

---

## Financial Projections

### 100 Customers Scenario

| Tier | Customers | MRR | Gross Profit |
|------|-----------|-----|--------------|
| Starter (40%) | 40 | €27,960 | €22,937 |
| Professional (35%) | 35 | €87,500 | €73,962 |
| Business (20%) | 20 | €140,000 | €123,074 |
| Enterprise (5%) | 5 | €70,000 | €58,994 |
| **Total** | **100** | **€325,460** | **€278,967** |

**Monthly Overhead (not per-tenant):**
- Team salaries: ~€30,000
- Office/tools: ~€5,000
- Marketing: ~€10,000

**Net Monthly Profit (100 customers):** ~€233,967 (71.9% net margin)

### Break-Even Analysis
- **Per-tenant fixed costs:** ~€50,000/month overhead ÷ avg €2,790 profit = **18 customers to break even**
- **Target for 50% net margin:** ~25 customers
- **Target for 70% net margin:** ~50 customers

---

*Document Version: 1.0.0*  
*Last Updated: January 28, 2026*
