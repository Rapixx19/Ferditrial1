# VECTERAI Production Deployment Guide

This guide covers the production deployment process for VECTERAI.

## Infrastructure Overview

| Service | Provider | Purpose |
|---------|----------|---------|
| API Gateway | Railway | NestJS backend API |
| Context Service | Railway | Customer context management |
| Business Dashboard | Vercel | Next.js frontend |
| Database | Supabase Pro | PostgreSQL with pgvector |
| Cache | Upstash | Redis for sessions/caching |
| Monitoring | Self-hosted | Prometheus + Grafana |

## Prerequisites

### Required Accounts
- [ ] Railway account with project created
- [ ] Vercel account with project linked
- [ ] Supabase Pro account
- [ ] Upstash Redis instance
- [ ] Stripe account (live mode)
- [ ] Twilio account
- [ ] Vapi account
- [ ] OpenAI API access
- [ ] Sentry account
- [ ] Domain registrar access

### Required Secrets

Configure these in GitHub repository secrets:

| Secret | Description | Source |
|--------|-------------|--------|
| `RAILWAY_TOKEN` | Railway API token | Railway Dashboard > Account > Tokens |
| `RAILWAY_PROJECT_ID` | Railway project ID | Railway Dashboard > Project Settings |
| `VERCEL_TOKEN` | Vercel API token | Vercel Dashboard > Settings > Tokens |
| `VERCEL_ORG_ID` | Vercel organization ID | Vercel Dashboard > Settings |
| `VERCEL_PROJECT_ID` | Vercel project ID | Vercel Dashboard > Project Settings |
| `SLACK_WEBHOOK_URL` | Slack notifications | Slack App > Incoming Webhooks |

### Required Variables

Configure these in GitHub repository variables:

| Variable | Example |
|----------|---------|
| `PRODUCTION_API_URL` | `https://api.vecterai.com` |
| `PRODUCTION_DASHBOARD_URL` | `https://app.vecterai.com` |

## Environment Configuration

### Railway Environment Variables

Set these in Railway project settings:

```bash
# Application
NODE_ENV=production
PORT=3000

# Database (from Supabase)
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres

# Redis (from Upstash)
REDIS_URL=rediss://default:[PASSWORD]@[ENDPOINT].upstash.io:6379

# Authentication
JWT_SECRET=[generate with: openssl rand -base64 64]
JWT_EXPIRES_IN=1d
REFRESH_TOKEN_EXPIRES_IN=7d

# Encryption
CRM_ENCRYPTION_KEY=[generate with: openssl rand -base64 32]

# Stripe (LIVE mode)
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

# Sentry
SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/123456
SENTRY_ENVIRONMENT=production

# CORS
CORS_ORIGINS=https://app.vecterai.com
FRONTEND_URL=https://app.vecterai.com
```

### Vercel Environment Variables

Set these in Vercel project settings:

```bash
NEXT_PUBLIC_API_URL=https://api.vecterai.com
NEXT_PUBLIC_SENTRY_DSN=https://xxxxx@o123456.ingest.sentry.io/123456
```

## Deployment Process

### Automatic Deployment (Recommended)

Production deployments are triggered by:

1. **GitHub Release**: Create a new release to deploy
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   # Then create release in GitHub UI
   ```

2. **Manual Trigger**: Go to Actions > Deploy to Production > Run workflow
   - Type "deploy" to confirm

### Manual Deployment

If needed, deploy manually:

```bash
# Railway
npm install -g @railway/cli
railway login
railway link [project-id]
railway up --service api-gateway --environment production

# Vercel
npm install -g vercel
cd apps/business-dashboard
vercel --prod
```

## Database Migrations

### Before First Deployment

```bash
# Set production DATABASE_URL
export DATABASE_URL="postgresql://..."

# Push schema (first time only)
npx prisma db push

# Or run migrations
npx prisma migrate deploy

# Seed initial data if needed
npm run db:seed
```

### During Updates

Migrations run automatically if included in the build command. For manual migrations:

```bash
DATABASE_URL="postgresql://..." npx prisma migrate deploy
```

## Health Checks

### API Gateway
- URL: `https://api.vecterai.com/health`
- Expected: `{ "status": "ok", "version": "x.x.x" }`

### Metrics Endpoint
- URL: `https://api.vecterai.com/metrics`
- Format: Prometheus text format

## Monitoring

### Grafana Dashboards
Access at: `https://monitoring.vecterai.com` (if self-hosted)

Key dashboards:
- VECTERAI Overview - Request rates, errors, latency
- VECTERAI API Performance - Per-route metrics

### Alerts
Configured alerts notify on:
- Error rate > 1%
- Response time p95 > 2s
- Service unavailable
- High memory/CPU usage

## Rollback Procedure

### Automatic Rollback
The deployment workflow includes automatic rollback if smoke tests fail.

### Manual Rollback

**Railway:**
```bash
railway rollback --service api-gateway
```

Or in Railway Dashboard:
1. Go to Deployments
2. Find previous successful deployment
3. Click "Rollback to this deployment"

**Vercel:**
1. Go to Vercel Dashboard > Deployments
2. Find previous deployment
3. Click "..." > "Promote to Production"

**Database:**
If schema changes caused issues:
```bash
DATABASE_URL="postgresql://..." npx prisma migrate resolve --rolled-back [migration-name]
```

## Scaling

### Railway
Adjust in `railway.toml` or Railway Dashboard:
```toml
[deploy]
numReplicas = 2  # Increase replicas
```

### Vercel
Vercel auto-scales. For enterprise needs, contact Vercel.

### Database
Upgrade Supabase plan or enable connection pooling:
```
DATABASE_URL=postgresql://...?pgbouncer=true
```

## Security Checklist

Before going live:

- [ ] All secrets rotated from development values
- [ ] JWT_SECRET is unique (64+ characters)
- [ ] HTTPS enforced on all endpoints
- [ ] CORS restricted to production domains
- [ ] Rate limiting enabled
- [ ] Stripe webhook secret configured
- [ ] Sentry error tracking active
- [ ] Database backups verified
- [ ] SSL certificates valid

## Troubleshooting

### Deployment Fails

1. Check GitHub Actions logs
2. Verify all secrets are set
3. Check Railway/Vercel build logs
4. Ensure Prisma client generates correctly

### API Returns 500

1. Check Sentry for error details
2. Review Railway logs: `railway logs --service api-gateway`
3. Verify database connection
4. Check environment variables

### Database Connection Issues

1. Verify DATABASE_URL is correct
2. Check Supabase dashboard for connection limits
3. Enable connection pooling if hitting limits
4. Verify IP allowlist if configured

### Slow Performance

1. Check Grafana dashboards for bottlenecks
2. Review database query performance
3. Check Redis cache hit rates
4. Consider scaling replicas

## Support Contacts

- **Railway**: support@railway.app
- **Vercel**: support@vercel.com
- **Supabase**: support@supabase.io
- **Internal**: [Your team contact]
