# VECTERAI Operations Runbook

This runbook contains procedures for common operational tasks and incident response.

## Table of Contents

1. [Service Overview](#service-overview)
2. [Health Checks](#health-checks)
3. [Common Incidents](#common-incidents)
4. [Maintenance Procedures](#maintenance-procedures)
5. [Escalation](#escalation)

---

## Service Overview

### Architecture

```
                    ┌─────────────────┐
                    │   CloudFlare    │
                    │   (CDN/WAF)     │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
       ┌──────────┐   ┌──────────┐   ┌──────────┐
       │ Dashboard│   │   API    │   │ Context  │
       │ (Vercel) │   │(Railway) │   │(Railway) │
       └──────────┘   └────┬─────┘   └────┬─────┘
                           │              │
                    ┌──────┴──────────────┴──────┐
                    │                            │
              ┌─────┴─────┐              ┌───────┴───────┐
              │ PostgreSQL│              │    Redis      │
              │ (Supabase)│              │  (Upstash)    │
              └───────────┘              └───────────────┘
```

### Service Endpoints

| Service | URL | Health Check |
|---------|-----|--------------|
| API Gateway | api.vecterai.com | /health |
| Dashboard | app.vecterai.com | / |
| Monitoring | monitoring.vecterai.com | / |

### Critical Dependencies

| Dependency | Impact if Down |
|------------|----------------|
| PostgreSQL | Complete outage |
| Redis | Degraded (no caching, sessions affected) |
| Stripe | Billing non-functional |
| Twilio | SMS/Calls non-functional |
| Vapi | Voice AI non-functional |
| OpenAI | AI features degraded |

---

## Health Checks

### Quick Status Check

```bash
# API Health
curl -s https://api.vecterai.com/health | jq

# Expected response:
# { "status": "ok", "version": "1.0.0", "uptime": 12345 }
```

### Detailed Health Check

```bash
# Check all services
curl -s https://api.vecterai.com/health/detailed | jq

# Check specific metrics
curl -s https://api.vecterai.com/metrics | grep -E "^(http_requests|nodejs_heap)"
```

### Database Connection Test

```bash
# Via Railway CLI
railway run --service api-gateway -- npx prisma db execute --stdin <<< "SELECT 1"
```

---

## Common Incidents

### INC-001: High Error Rate Alert

**Symptoms:**
- Grafana alert: HighErrorRate
- Error rate > 1% for 5+ minutes

**Investigation:**

1. Check error distribution:
   ```bash
   # In Grafana, query:
   sum(rate(http_requests_total{status=~"5.."}[5m])) by (route)
   ```

2. Check recent deployments:
   - GitHub Actions > Recent workflows
   - Railway > Deployments

3. Check logs:
   ```bash
   railway logs --service api-gateway | grep -i error | tail -50
   ```

4. Check Sentry for error details

**Resolution:**

- If deployment related: Rollback
  ```bash
  railway rollback --service api-gateway
  ```

- If database related: Check connection pool, restart if needed

- If external service: Check status pages, implement circuit breaker

**Post-incident:**
- Document in incident log
- Create follow-up ticket if needed

---

### INC-002: API Unresponsive

**Symptoms:**
- Health check failing
- Users reporting timeouts

**Investigation:**

1. Check service status:
   ```bash
   curl -v --max-time 10 https://api.vecterai.com/health
   ```

2. Check Railway service status:
   - Railway Dashboard > api-gateway > Deployments

3. Check resource usage:
   - Railway Dashboard > Metrics
   - Grafana > Node.js Memory Usage

**Resolution:**

1. If memory exhausted:
   ```bash
   # Restart service
   railway service restart --service api-gateway
   ```

2. If crashed:
   - Check logs for crash reason
   - Railway auto-restarts, verify it's coming back

3. If network issue:
   - Check Railway status page
   - Check DNS resolution

---

### INC-003: Database Connection Errors

**Symptoms:**
- "ECONNREFUSED" or "Connection timeout" in logs
- Prisma connection errors

**Investigation:**

1. Check Supabase status:
   - https://status.supabase.com/

2. Check connection count:
   ```sql
   SELECT count(*) FROM pg_stat_activity WHERE datname = 'postgres';
   ```

3. Check if pooler is enabled

**Resolution:**

1. If connection limit hit:
   - Enable connection pooling in DATABASE_URL:
     ```
     ?pgbouncer=true&connection_limit=10
     ```

2. If Supabase maintenance:
   - Wait for maintenance to complete
   - Enable maintenance page if extended

3. If credentials issue:
   - Verify DATABASE_URL in Railway

---

### INC-004: Slow Response Times

**Symptoms:**
- Grafana alert: SlowResponseTime
- P95 > 2 seconds

**Investigation:**

1. Identify slow endpoints:
   ```
   # Grafana query:
   topk(5, histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le, route)))
   ```

2. Check database queries:
   ```
   # Grafana query:
   histogram_quantile(0.95, sum(rate(prisma_query_duration_seconds_bucket[5m])) by (le, operation))
   ```

3. Check external service latency (Stripe, Twilio, etc.)

**Resolution:**

1. If database slow:
   - Check for missing indexes
   - Analyze slow queries in Supabase

2. If specific endpoint:
   - Add caching if appropriate
   - Optimize query

3. If external service:
   - Add timeout handling
   - Consider caching responses

---

### INC-005: Stripe Webhook Failures

**Symptoms:**
- Stripe dashboard shows failed webhooks
- Billing not updating

**Investigation:**

1. Check webhook logs in Stripe Dashboard

2. Verify webhook secret:
   ```bash
   # Should match STRIPE_WEBHOOK_SECRET
   railway variables --service api-gateway | grep STRIPE_WEBHOOK_SECRET
   ```

3. Check API logs for webhook processing errors

**Resolution:**

1. If secret mismatch:
   - Update STRIPE_WEBHOOK_SECRET in Railway

2. If endpoint unreachable:
   - Verify webhook URL in Stripe Dashboard
   - Check API is running

3. Retry failed webhooks in Stripe Dashboard

---

## Maintenance Procedures

### MAINT-001: Deploy New Version

1. Create release in GitHub:
   ```bash
   git tag v1.x.x
   git push origin v1.x.x
   ```

2. Create GitHub release from tag

3. Monitor deployment:
   - GitHub Actions > Deploy to Production

4. Verify:
   ```bash
   curl -s https://api.vecterai.com/health | jq .version
   ```

---

### MAINT-002: Database Migration

1. Backup database (Supabase handles automatically)

2. Run migration:
   ```bash
   DATABASE_URL="..." npx prisma migrate deploy
   ```

3. Verify:
   ```bash
   DATABASE_URL="..." npx prisma migrate status
   ```

4. If issues, rollback:
   ```bash
   DATABASE_URL="..." npx prisma migrate resolve --rolled-back [migration-name]
   ```

---

### MAINT-003: Rotate Secrets

1. Generate new secret:
   ```bash
   openssl rand -base64 64
   ```

2. Update in Railway:
   - Railway Dashboard > Variables
   - Update JWT_SECRET or other secret

3. Redeploy:
   ```bash
   railway up --service api-gateway
   ```

4. Verify service is healthy

---

### MAINT-004: Scale Services

**Horizontal scaling:**
1. Update `railway.toml`:
   ```toml
   [deploy]
   numReplicas = 2
   ```

2. Deploy changes

**Vertical scaling:**
1. Railway Dashboard > Service > Settings
2. Adjust memory/CPU limits
3. Redeploy

---

### MAINT-005: Clear Cache

1. Connect to Redis:
   ```bash
   # Using Upstash CLI or redis-cli
   redis-cli -u $REDIS_URL
   ```

2. Clear specific keys:
   ```
   DEL cache:customers:*
   ```

3. Or flush all (caution - clears sessions too):
   ```
   FLUSHDB
   ```

---

## Escalation

### Severity Levels

| Level | Description | Response Time | Examples |
|-------|-------------|---------------|----------|
| P1 | Complete outage | Immediate | API down, database unreachable |
| P2 | Major feature broken | 1 hour | Payments failing, auth broken |
| P3 | Minor feature broken | 4 hours | Slow performance, non-critical feature |
| P4 | Cosmetic/minor | Next business day | UI bugs, typos |

### Escalation Path

1. **On-call engineer** (P1-P3)
   - Primary responder
   - Access to all systems

2. **Engineering lead** (P1-P2)
   - Escalate if unresolved in 30 min (P1) or 2 hours (P2)

3. **External support** (as needed)
   - Railway: support@railway.app
   - Supabase: support@supabase.io
   - Stripe: support@stripe.com

### Communication

**During incident:**
- Update #incidents Slack channel every 15 minutes
- Post status at status.vecterai.com (if configured)

**After incident:**
- Create incident report within 24 hours
- Schedule post-mortem for P1/P2 incidents

---

## Useful Commands Reference

```bash
# Railway
railway logs --service api-gateway
railway logs --service api-gateway | grep ERROR
railway service restart --service api-gateway
railway rollback --service api-gateway
railway variables --service api-gateway

# Vercel
vercel logs app.vecterai.com
vercel rollback

# Database
npx prisma migrate status
npx prisma migrate deploy
npx prisma db execute --stdin <<< "SELECT NOW()"

# Monitoring
curl https://api.vecterai.com/health
curl https://api.vecterai.com/metrics
```

---

## Appendix: Environment Variables Reference

| Variable | Service | Purpose |
|----------|---------|---------|
| DATABASE_URL | API, Context | PostgreSQL connection |
| REDIS_URL | API | Cache and sessions |
| JWT_SECRET | API | Token signing |
| STRIPE_SECRET_KEY | API | Payment processing |
| STRIPE_WEBHOOK_SECRET | API | Webhook verification |
| TWILIO_AUTH_TOKEN | API | SMS/Voice |
| VAPI_API_KEY | API | Voice AI |
| OPENAI_API_KEY | API | AI features |
| SENTRY_DSN | API, Dashboard | Error tracking |
