# VECTERAI Deployment Plan

> **Version:** 1.0.0  
> **Last Updated:** January 28, 2026  
> **Target Environments:** Development, Staging, Production

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Architecture Overview](#system-architecture-overview)
3. [Pre-Deployment Checklist](#pre-deployment-checklist)
4. [Phase 1: Infrastructure Provisioning](#phase-1-infrastructure-provisioning)
5. [Phase 2: Database Setup](#phase-2-database-setup)
6. [Phase 3: Core Services Deployment](#phase-3-core-services-deployment)
7. [Phase 4: Frontend Deployment](#phase-4-frontend-deployment)
8. [Phase 5: Integration Configuration](#phase-5-integration-configuration)
9. [Phase 6: Monitoring & Observability](#phase-6-monitoring--observability)
10. [Phase 7: DNS & SSL Configuration](#phase-7-dns--ssl-configuration)
11. [Phase 8: Post-Deployment Verification](#phase-8-post-deployment-verification)
12. [CI/CD Pipeline](#cicd-pipeline)
13. [Rollback Procedures](#rollback-procedures)
14. [Scaling Strategy](#scaling-strategy)
15. [Security Hardening](#security-hardening)
16. [Disaster Recovery](#disaster-recovery)
17. [Appendix: Environment Variables](#appendix-environment-variables)

---

## Executive Summary

VECTERAI is a multi-tenant AI-powered voice receptionist platform requiring deployment of:

| Component | Technology | Deployment Target |
|-----------|------------|-------------------|
| API Gateway | NestJS | Railway |
| Context Service | NestJS | Railway |
| Knowledge Service | NestJS | Railway |
| Business Dashboard | Next.js | Vercel |
| Admin Dashboard | Next.js | Vercel |
| Database | PostgreSQL + pgvector | Supabase Pro |
| Cache | Redis | Upstash |
| Workflow Engine | n8n | Railway / Self-hosted |
| Object Storage | S3-compatible | MinIO / AWS S3 |
| Monitoring | Prometheus + Grafana | Self-hosted / Grafana Cloud |

### Deployment Environments

| Environment | Purpose | Trigger |
|-------------|---------|---------|
| **Development** | Local testing | Manual |
| **Staging** | Pre-production testing | Push to `develop` branch |
| **Production** | Live system | GitHub Release / Manual |

---

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           INTERNET                                       │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                         ┌──────────┴──────────┐
                         │   Cloudflare CDN    │
                         │   (DNS + SSL + WAF) │
                         └──────────┬──────────┘
                                    │
           ┌────────────────────────┼────────────────────────┐
           │                        │                        │
           ▼                        ▼                        ▼
┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐
│  Business Dashboard │  │   Admin Dashboard   │  │     API Gateway     │
│      (Vercel)       │  │      (Vercel)       │  │     (Railway)       │
│   app.vecterai.com  │  │  admin.vecterai.com │  │   api.vecterai.com  │
└─────────────────────┘  └─────────────────────┘  └──────────┬──────────┘
                                                             │
                    ┌────────────────────────────────────────┤
                    │                                        │
           ┌────────┴────────┐                    ┌─────────┴─────────┐
           │                 │                    │                   │
           ▼                 ▼                    ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ Context Service │ │Knowledge Service│ │    Supabase     │ │     Upstash     │
│   (Railway)     │ │   (Railway)     │ │   PostgreSQL    │ │     Redis       │
└─────────────────┘ └─────────────────┘ └─────────────────┘ └─────────────────┘
                                                  │
                                                  │ pgvector
                                                  │
┌─────────────────────────────────────────────────┴───────────────────────────┐
│                          EXTERNAL INTEGRATIONS                               │
├─────────────┬─────────────┬─────────────┬─────────────┬─────────────────────┤
│    Vapi     │   Twilio    │   Stripe    │   OpenAI    │  CRMs (HubSpot,    │
│  (Voice AI) │  (Telephony)│  (Payments) │   (LLM)     │  Salesforce, etc.) │
└─────────────┴─────────────┴─────────────┴─────────────┴─────────────────────┘
```

---

## Pre-Deployment Checklist

### Required Accounts & Access

| Service | Purpose | Action Required |
|---------|---------|-----------------|
| **Railway** | Backend hosting | Create account, project, API token |
| **Vercel** | Frontend hosting | Create account, project, API token |
| **Supabase** | PostgreSQL database | Create Pro project with pgvector |
| **Upstash** | Redis cache | Create Redis instance |
| **GitHub** | Source control & CI/CD | Repository access, secrets configured |
| **Cloudflare** | DNS, SSL, CDN | Domain configured, API token |
| **Stripe** | Payment processing | Live keys configured |
| **Twilio** | Voice & SMS | Account SID, Auth Token, Phone numbers |
| **Vapi** | AI Voice Assistant | API key, Assistant configured |
| **OpenAI** | LLM for AI features | API key with GPT-4 access |
| **Sentry** | Error tracking | DSN configured |
| **Slack** | Deployment notifications | Webhook URL |

### Domain Requirements

| Domain | Service | Purpose |
|--------|---------|---------|
| `api.vecterai.com` | API Gateway | Backend API |
| `app.vecterai.com` | Business Dashboard | Tenant frontend |
| `admin.vecterai.com` | Admin Dashboard | Platform admin |
| `n8n.vecterai.com` | n8n (optional) | Workflow automation |
| `monitoring.vecterai.com` | Grafana | Monitoring dashboard |

### Security Prerequisites

- [ ] Generate JWT_SECRET (min 64 characters): `openssl rand -base64 64`
- [ ] Generate CRM_ENCRYPTION_KEY (32 characters): `openssl rand -base64 32`
- [ ] Generate N8N_ENCRYPTION_KEY: `openssl rand -base64 32`
- [ ] SSL certificates ready (or using Cloudflare)
- [ ] Stripe webhook endpoints configured
- [ ] Twilio webhook URLs configured
- [ ] Vapi webhook URLs configured

---

## Phase 1: Infrastructure Provisioning

### Step 1.1: Railway Project Setup

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login to Railway
railway login

# Create new project
railway init vecterai-production
```

**Create the following services in Railway:**

| Service Name | Type | Port | Health Check |
|--------------|------|------|--------------|
| `api-gateway` | Docker | 3000 | `/health` |
| `context-service` | Docker | 3003 | `/health` |
| `knowledge-service` | Docker | 3004 | `/health` |
| `n8n` | Docker | 5678 | `/healthz` |

### Step 1.2: Supabase Database Setup

1. Create new Supabase project (Pro plan recommended)
2. Enable pgvector extension:

```sql
-- Run in Supabase SQL Editor
CREATE EXTENSION IF NOT EXISTS vector;
```

3. Note the following connection strings:
   - **Direct URL**: `postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres`
   - **Pooler URL**: `postgresql://postgres.[PROJECT]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true`

### Step 1.3: Upstash Redis Setup

1. Create Redis database in Upstash
2. Enable TLS
3. Note the connection URL: `rediss://default:[PASSWORD]@[ENDPOINT].upstash.io:6379`

### Step 1.4: Vercel Project Setup

```bash
# Install Vercel CLI
npm install -g vercel

# Link Business Dashboard
cd apps/business-dashboard
vercel link --project=vecterai-dashboard

# Link Admin Dashboard
cd ../admin-dashboard
vercel link --project=vecterai-admin
```

---

## Phase 2: Database Setup

### Step 2.1: Schema Migration

```bash
# Set production DATABASE_URL
export DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres"

# Generate Prisma client
npx prisma generate --schema=packages/database/prisma/schema.prisma

# Push schema to production (first time)
npx prisma db push --schema=packages/database/prisma/schema.prisma

# For subsequent updates, use migrations
npx prisma migrate deploy --schema=packages/database/prisma/schema.prisma
```

### Step 2.2: Seed Initial Data

```bash
# Seed industry templates and initial admin
npm run db:seed
```

### Step 2.3: Create Database Users (Recommended)

```sql
-- Create application user with limited privileges
CREATE USER vecterai_app WITH PASSWORD 'secure_password';
GRANT CONNECT ON DATABASE postgres TO vecterai_app;
GRANT USAGE ON SCHEMA public TO vecterai_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO vecterai_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO vecterai_app;

-- Create read-only user for analytics
CREATE USER vecterai_readonly WITH PASSWORD 'another_secure_password';
GRANT CONNECT ON DATABASE postgres TO vecterai_readonly;
GRANT USAGE ON SCHEMA public TO vecterai_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO vecterai_readonly;
```

### Step 2.4: Enable Row Level Security (Optional but Recommended)

```sql
-- Example for customers table
ALTER TABLE "Customer" ENABLE ROW LEVEL SECURITY;

CREATE POLICY customer_tenant_isolation ON "Customer"
  USING (tenant_id = current_setting('app.current_tenant_id')::uuid);
```

---

## Phase 3: Core Services Deployment

### Deployment Order

Deploy services in this order to respect dependencies:

```
1. PostgreSQL (Supabase) ─┐
                         ├─► 3. API Gateway ─► 5. n8n Workflows
2. Redis (Upstash) ──────┘
                         ├─► 4. Context Service
                         └─► 4. Knowledge Service
```

### Step 3.1: Deploy API Gateway

**Railway Environment Variables:**

```bash
# Application
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres

# Redis
REDIS_URL=rediss://default:[PASSWORD]@[ENDPOINT].upstash.io:6379
CACHE_DRIVER=redis

# Authentication
JWT_SECRET=[64+ char secret]
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d

# Encryption
CRM_ENCRYPTION_KEY=[32 char key]

# Stripe
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx

# Twilio
TWILIO_ACCOUNT_SID=ACxxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_PHONE_NUMBER=+1xxxxx

# Vapi
VAPI_API_KEY=xxxxx
VAPI_ASSISTANT_ID=xxxxx

# OpenAI
OPENAI_API_KEY=sk-xxxxx

# Email
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_xxxxx
EMAIL_FROM=noreply@vecterai.com

# Security
CORS_ORIGINS=https://app.vecterai.com,https://admin.vecterai.com
FRONTEND_URL=https://app.vecterai.com
HELMET_ENABLED=true
SWAGGER_ENABLED=false

# Monitoring
SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/123456
SENTRY_ENVIRONMENT=production
```

**Deploy Command:**

```bash
railway link [PROJECT_ID]
railway up --service api-gateway --environment production
```

### Step 3.2: Deploy Context Service

```bash
railway up --service context-service --environment production
```

### Step 3.3: Deploy Knowledge Service

```bash
railway up --service knowledge-service --environment production
```

### Step 3.4: Verify Backend Health

```bash
# Check API Gateway
curl https://api.vecterai.com/health

# Expected response:
# { "status": "ok", "version": "1.0.0", "timestamp": "..." }
```

---

## Phase 4: Frontend Deployment

### Step 4.1: Deploy Business Dashboard

**Vercel Environment Variables:**

```bash
NEXT_PUBLIC_API_URL=https://api.vecterai.com
NEXT_PUBLIC_SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/dashboard
NEXT_PUBLIC_WS_URL=wss://api.vecterai.com
```

**Deploy Command:**

```bash
cd apps/business-dashboard
vercel --prod
```

### Step 4.2: Deploy Admin Dashboard

**Vercel Environment Variables:**

```bash
NEXT_PUBLIC_API_URL=https://api.vecterai.com
NEXT_PUBLIC_SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/admin
```

**Deploy Command:**

```bash
cd apps/admin-dashboard
vercel --prod
```

---

## Phase 5: Integration Configuration

### Step 5.1: Stripe Webhook Configuration

1. Go to Stripe Dashboard → Developers → Webhooks
2. Add endpoint: `https://api.vecterai.com/billing/webhook`
3. Select events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
4. Copy webhook signing secret to `STRIPE_WEBHOOK_SECRET`

### Step 5.2: Twilio Webhook Configuration

1. Go to Twilio Console → Phone Numbers
2. For each number, configure:
   - **Voice URL**: `https://api.vecterai.com/twilio/webhook/voice`
   - **SMS URL**: `https://api.vecterai.com/twilio/webhook/sms`
   - **Method**: POST

### Step 5.3: Vapi Webhook Configuration

1. Go to Vapi Dashboard → Assistants → Your Assistant
2. Configure server URL: `https://api.vecterai.com/vapi/webhook/server-event`
3. Add tool endpoints:
   - Check availability: `https://api.vecterai.com/vapi/webhook/check-availability`
   - Book appointment: `https://api.vecterai.com/vapi/webhook/book-appointment`
   - Cancel appointment: `https://api.vecterai.com/vapi/webhook/cancel-appointment`
   - Get business hours: `https://api.vecterai.com/vapi/webhook/get-business-hours`
   - Transfer to human: `https://api.vecterai.com/vapi/webhook/transfer-to-human`
   - Get customer info: `https://api.vecterai.com/vapi/webhook/get-customer-info`

### Step 5.4: n8n Workflow Import

1. Deploy n8n to Railway or self-host
2. Import workflows from `infrastructure/n8n-workflows/`:
   - `inbound-call-handler.json`
   - `appointment-reminder.json`
   - `follow-up-manager.json`
   - `escalation-alert.json`
   - `voicemail-processor.json`
3. Configure credentials in n8n for each integration

---

## Phase 6: Monitoring & Observability

### Step 6.1: Prometheus + Grafana Setup

**Option A: Self-Hosted (Docker)**

```bash
cd infrastructure/monitoring
docker-compose -f docker-compose.monitoring.yml up -d
```

**Option B: Grafana Cloud**

1. Create Grafana Cloud account
2. Configure Prometheus remote write in API Gateway
3. Import dashboards from `infrastructure/monitoring/grafana-cloud/dashboards/`

### Step 6.2: Configure Alerting

**Key Alerts to Configure:**

| Alert | Condition | Severity | Notification |
|-------|-----------|----------|--------------|
| High Error Rate | Error rate > 1% for 5 min | Critical | Slack + PagerDuty |
| Slow Response | p95 latency > 2s for 5 min | Warning | Slack |
| Service Down | Health check fails 3x | Critical | Slack + PagerDuty |
| High Memory | Memory > 90% for 5 min | Warning | Slack |
| Database Connection | Pool exhausted | Critical | Slack + PagerDuty |
| Redis Connection | Connection failed | Critical | Slack + PagerDuty |

### Step 6.3: Sentry Error Tracking

1. Create Sentry project for each service
2. Configure source map uploads in CI/CD
3. Set up release tracking

```bash
# In CI/CD pipeline
npx @sentry/cli releases new $VERSION
npx @sentry/cli releases set-commits --auto $VERSION
npx @sentry/cli releases finalize $VERSION
```

---

## Phase 7: DNS & SSL Configuration

### Step 7.1: Cloudflare Setup

1. Add domain to Cloudflare
2. Update nameservers at registrar
3. Configure DNS records:

| Type | Name | Target | Proxy |
|------|------|--------|-------|
| CNAME | api | `[railway-domain].railway.app` | Yes |
| CNAME | app | `cname.vercel-dns.com` | Yes |
| CNAME | admin | `cname.vercel-dns.com` | Yes |
| CNAME | n8n | `[railway-domain].railway.app` | Yes |

### Step 7.2: SSL Configuration

- Cloudflare: Enable "Full (strict)" SSL mode
- Railway: SSL certificates are automatic
- Vercel: SSL certificates are automatic

### Step 7.3: Security Headers (Cloudflare)

Configure Page Rules or Transform Rules:

```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
```

---

## Phase 8: Post-Deployment Verification

### Step 8.1: Health Check Verification

```bash
# API Gateway Health
curl -f https://api.vecterai.com/health || exit 1

# Metrics Endpoint
curl -f https://api.vecterai.com/metrics || exit 1

# Dashboard Accessibility
curl -f https://app.vecterai.com || exit 1
curl -f https://admin.vecterai.com || exit 1
```

### Step 8.2: Smoke Test Suite

```bash
# Run automated smoke tests
npm run test:e2e:smoke

# Manual verification checklist:
# [ ] User registration works
# [ ] User login works
# [ ] MFA enrollment works
# [ ] Tenant creation works
# [ ] Customer creation works
# [ ] Appointment booking works
# [ ] Voice call routing works (test call)
# [ ] SMS sending works
# [ ] Stripe checkout works (test mode)
# [ ] WebSocket connection establishes
```

### Step 8.3: Performance Baseline

```bash
# Run load test to establish baseline
k6 run tests/load/baseline.js

# Expected baselines:
# - p95 latency < 500ms
# - Error rate < 0.1%
# - Throughput > 100 req/s
```

### Step 8.4: Security Scan

```bash
# Run security scan
npm audit --production

# Check for exposed secrets
gitleaks detect --source=.

# OWASP ZAP scan (optional)
docker run -t owasp/zap2docker-stable zap-baseline.py -t https://api.vecterai.com
```

---

## CI/CD Pipeline

### GitHub Actions Workflow Summary

```
┌─────────────────────────────────────────────────────────────────────┐
│                         DEVELOPMENT                                  │
│   Push to feature/* → Run Tests → Code Review → Merge to develop    │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                           STAGING                                    │
│   Push to develop → Tests → Migrate DB → Deploy Services →          │
│   Deploy Dashboards → E2E Tests → Slack Notification                │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          PRODUCTION                                  │
│   GitHub Release OR Manual Trigger (type "deploy") →                │
│   Tests → Migrate DB → Deploy Services → Deploy Dashboards →        │
│   Smoke Tests → Slack Notification                                  │
│                                    │                                 │
│                          [On Failure]                                │
│                                    ▼                                 │
│                        Automatic Rollback                            │
└─────────────────────────────────────────────────────────────────────┘
```

### Required GitHub Secrets

| Secret | Description |
|--------|-------------|
| `RAILWAY_TOKEN` | Railway API token |
| `RAILWAY_PROJECT_ID` | Railway project ID |
| `VERCEL_TOKEN` | Vercel API token |
| `VERCEL_ORG_ID` | Vercel organization ID |
| `VERCEL_PROJECT_ID` | Vercel project ID for dashboard |
| `DIRECT_DATABASE_URL` | Direct PostgreSQL connection (for migrations) |
| `SENTRY_AUTH_TOKEN` | Sentry auth token for source maps |
| `SLACK_WEBHOOK_URL` | Slack webhook for notifications |

### Required GitHub Variables

| Variable | Example |
|----------|---------|
| `PRODUCTION_API_URL` | `https://api.vecterai.com` |
| `PRODUCTION_DASHBOARD_URL` | `https://app.vecterai.com` |
| `STAGING_API_URL` | `https://staging-api.vecterai.com` |
| `STAGING_DASHBOARD_URL` | `https://staging.vecterai.com` |
| `SENTRY_ORG` | `vecterai` |
| `SENTRY_PROJECT` | `api-gateway` |

---

## Rollback Procedures

### Automatic Rollback

The production deployment workflow includes automatic rollback when smoke tests fail.

### Manual Rollback

#### API Gateway (Railway)

```bash
# View deployment history
railway deployments --service api-gateway

# Rollback to previous deployment
railway rollback --service api-gateway

# Or via Railway Dashboard:
# 1. Go to Deployments tab
# 2. Find previous successful deployment
# 3. Click "Rollback to this deployment"
```

#### Frontend (Vercel)

1. Go to Vercel Dashboard → Deployments
2. Find previous successful deployment
3. Click "..." → "Promote to Production"

#### Database Schema Rollback

```bash
# If a migration caused issues, mark it as rolled back
DATABASE_URL="postgresql://..." npx prisma migrate resolve --rolled-back [migration-name]

# Apply any necessary down migrations manually
# (Prisma doesn't auto-generate down migrations)
```

### Rollback Checklist

- [ ] Identify the issue and affected components
- [ ] Notify team via Slack
- [ ] Execute rollback for affected services
- [ ] Verify health checks pass
- [ ] Run smoke tests
- [ ] Monitor error rates for 15 minutes
- [ ] Document incident and root cause

---

## Scaling Strategy

### Horizontal Scaling

#### API Gateway (Railway)

```toml
# railway.toml
[deploy]
numReplicas = 3  # Scale to 3 instances
```

Or configure in Railway Dashboard:
- Go to Service → Settings → Instances
- Increase replica count

#### Frontend (Vercel)

Vercel automatically scales. For enterprise needs:
- Enable Edge Functions
- Configure ISR (Incremental Static Regeneration)

### Vertical Scaling

#### Railway Resources

```toml
# railway.toml
[deploy.resources]
memory = "2GB"
cpu = "2"
```

#### Database (Supabase)

1. Upgrade plan for more resources
2. Enable connection pooling (PgBouncer)
3. Add read replicas for analytics queries

### Auto-Scaling Triggers

| Metric | Scale Up | Scale Down |
|--------|----------|------------|
| CPU | > 70% for 3 min | < 30% for 10 min |
| Memory | > 80% for 3 min | < 40% for 10 min |
| Request Queue | > 100 pending | < 10 pending |

### Caching Strategy

| Layer | Technology | TTL | Use Case |
|-------|------------|-----|----------|
| API Response | Redis | 5 min | Public endpoints |
| Session | Redis | 24 hours | User sessions |
| Customer Context | Redis | 15 min | AI context |
| Static Assets | Cloudflare CDN | 1 year | JS, CSS, images |
| API Edge | Cloudflare | 1 min | High-traffic endpoints |

---

## Security Hardening

### Pre-Production Security Checklist

- [ ] All secrets rotated from development values
- [ ] JWT_SECRET is unique and 64+ characters
- [ ] Database passwords are strong and unique
- [ ] CRM_ENCRYPTION_KEY is securely generated
- [ ] HTTPS enforced on all endpoints
- [ ] CORS restricted to production domains only
- [ ] Rate limiting enabled and tested
- [ ] Stripe webhook secret verified
- [ ] Twilio request validation enabled
- [ ] Sentry DSN is production-specific
- [ ] Debug logging disabled
- [ ] Swagger disabled in production
- [ ] Source maps uploaded to Sentry (not public)

### Network Security

- [ ] Database not publicly accessible
- [ ] Redis requires authentication
- [ ] n8n behind authentication
- [ ] Admin dashboard IP-restricted (optional)
- [ ] DDoS protection via Cloudflare

### Application Security

- [ ] Input validation on all endpoints
- [ ] SQL injection protection (Prisma ORM)
- [ ] XSS protection headers
- [ ] CSRF protection enabled
- [ ] Helmet.js security headers
- [ ] Multi-tenant data isolation verified

### Compliance

- [ ] Audit logging enabled
- [ ] PII encryption at rest
- [ ] Data retention policies configured
- [ ] GDPR data export capability
- [ ] GDPR data deletion capability

---

## Disaster Recovery

### Backup Strategy

| Component | Backup Frequency | Retention | Method |
|-----------|------------------|-----------|--------|
| Database | Daily + WAL | 30 days | Supabase automatic |
| Redis | N/A | Ephemeral | Rebuild from DB |
| File Storage | Daily | 90 days | S3 cross-region |
| Configuration | Git | Permanent | Version control |

### Recovery Procedures

#### Complete System Recovery

1. **Database Restore**
   ```bash
   # Supabase point-in-time recovery
   # Via Supabase Dashboard → Database → Backups → Restore
   ```

2. **Redeploy Services**
   ```bash
   # Trigger production deployment
   gh workflow run deploy-production.yml -f confirm=deploy
   ```

3. **Verify Recovery**
   ```bash
   npm run test:e2e:smoke
   ```

#### Recovery Time Objectives

| Scenario | RTO | RPO |
|----------|-----|-----|
| Single service failure | 5 min | 0 |
| Database failover | 15 min | 1 min |
| Complete region failure | 1 hour | 15 min |
| Data corruption | 2 hours | 24 hours |

---

## Appendix: Environment Variables

### Complete Environment Variable Reference

```bash
# ============================================================
# API Gateway Environment Variables
# ============================================================

# Application
NODE_ENV=production
PORT=3000
LOG_LEVEL=info

# Database
DATABASE_URL=postgresql://user:password@host:5432/database
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10

# Redis
REDIS_URL=rediss://default:password@host:6379
CACHE_DRIVER=redis
CACHE_TTL=300

# Authentication
JWT_SECRET=your-64-char-minimum-secret-key-here
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=7d
JWT_REFRESH_SECRET=another-64-char-secret-for-refresh-tokens

# Encryption
CRM_ENCRYPTION_KEY=32-character-encryption-key-here

# Stripe
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
STRIPE_PRICE_STARTER=price_xxxxx
STRIPE_PRICE_PROFESSIONAL=price_xxxxx
STRIPE_PRICE_ENTERPRISE=price_xxxxx

# Twilio
TWILIO_ACCOUNT_SID=ACxxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_PHONE_NUMBER=+1xxxxx

# Vapi
VAPI_API_KEY=xxxxx
VAPI_ASSISTANT_ID=xxxxx
VAPI_WEBHOOK_SECRET=xxxxx

# OpenAI
OPENAI_API_KEY=sk-xxxxx
OPENAI_MODEL=gpt-4-turbo-preview

# ElevenLabs
ELEVENLABS_API_KEY=xxxxx
ELEVENLABS_VOICE_ID=xxxxx

# Email
EMAIL_PROVIDER=resend
RESEND_API_KEY=re_xxxxx
SENDGRID_API_KEY=SG.xxxxx
MAILGUN_API_KEY=xxxxx
MAILGUN_DOMAIN=mg.vecterai.com
EMAIL_FROM=noreply@vecterai.com

# Storage
STORAGE_PROVIDER=s3
S3_BUCKET=vecterai-uploads
S3_REGION=us-east-1
S3_ACCESS_KEY=AKIA...
S3_SECRET_KEY=xxxxx
S3_ENDPOINT=https://s3.amazonaws.com

# Security
CORS_ORIGINS=https://app.vecterai.com,https://admin.vecterai.com
FRONTEND_URL=https://app.vecterai.com
HELMET_ENABLED=true
RATE_LIMIT_ENABLED=true
RATE_LIMIT_MAX=100
SWAGGER_ENABLED=false

# Monitoring
SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/123456
SENTRY_ENVIRONMENT=production
PROMETHEUS_ENABLED=true

# n8n Integration
N8N_WEBHOOK_URL=https://n8n.vecterai.com/webhook

# ============================================================
# Frontend Environment Variables (Vercel)
# ============================================================

# Business Dashboard
NEXT_PUBLIC_API_URL=https://api.vecterai.com
NEXT_PUBLIC_WS_URL=wss://api.vecterai.com
NEXT_PUBLIC_SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/dashboard
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_xxxxx
NEXT_PUBLIC_DEMO_MODE=false

# Admin Dashboard
NEXT_PUBLIC_API_URL=https://api.vecterai.com
NEXT_PUBLIC_SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/admin
```

---

## Deployment Timeline

### First Production Deployment

| Phase | Duration | Dependencies |
|-------|----------|--------------|
| Phase 1: Infrastructure | 2-4 hours | Accounts ready |
| Phase 2: Database | 1 hour | Phase 1 |
| Phase 3: Core Services | 2 hours | Phase 2 |
| Phase 4: Frontend | 1 hour | Phase 3 |
| Phase 5: Integrations | 2-4 hours | Phase 3 |
| Phase 6: Monitoring | 1-2 hours | Phase 3 |
| Phase 7: DNS & SSL | 1-4 hours | Phases 3-4 (DNS propagation) |
| Phase 8: Verification | 2-4 hours | All phases |
| **Total** | **12-22 hours** | |

### Subsequent Deployments

| Type | Duration |
|------|----------|
| Minor update (code only) | 10-15 minutes |
| Feature release | 20-30 minutes |
| Database migration | 30-60 minutes |
| Major release | 1-2 hours |

---

## Support Contacts

| Issue Type | Contact |
|------------|---------|
| Railway hosting | support@railway.app |
| Vercel hosting | support@vercel.com |
| Supabase database | support@supabase.io |
| Stripe payments | support@stripe.com |
| Twilio voice/SMS | support@twilio.com |
| Internal team | devops@vecterai.com |

---

*Document Version: 1.0.0*  
*Last Updated: January 28, 2026*  
*Maintained by: VECTERAI Engineering Team*
