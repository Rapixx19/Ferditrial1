# VecteraAI Production Deployment Checklist

## Pre-Deployment Checklist

### 1. Infrastructure Setup

#### Database (PostgreSQL)
- [ ] Provision managed PostgreSQL (Supabase/Neon/AWS RDS)
- [ ] Enable SSL/TLS for all connections
- [ ] Configure connection pooling (min: 5, max: 20)
- [ ] Enable automated daily backups (30-day retention)
- [ ] Set up point-in-time recovery
- [ ] Create read replica for analytics queries
- [ ] Install pgvector extension for embeddings

#### Cache (Redis)
- [ ] Provision managed Redis (Upstash/ElastiCache)
- [ ] Enable TLS encryption
- [ ] Configure persistence (AOF mode)
- [ ] Set up cluster mode for high availability

#### Object Storage
- [ ] Create S3 bucket for recordings (`vecterai-recordings`)
- [ ] Create S3 bucket for documents (`vecterai-documents`)
- [ ] Enable versioning on both buckets
- [ ] Configure lifecycle rules (Glacier after 6 months)
- [ ] Enable server-side encryption (KMS)

### 2. Security Configuration

#### Secrets Management
- [ ] Generate JWT_SECRET (64+ characters): `openssl rand -base64 64`
- [ ] Generate CRM_ENCRYPTION_KEY: `openssl rand -base64 32`
- [ ] Generate CALENDAR_ENCRYPTION_KEY: `openssl rand -base64 32`
- [ ] Generate INTERNAL_API_KEY: `openssl rand -base64 32`
- [ ] Store all secrets in secrets manager (not .env files)

#### CORS & URLs
- [ ] Configure CORS_ORIGINS with production domains only
- [ ] Ensure all URLs use HTTPS
- [ ] Remove localhost from allowed origins

#### Rate Limiting
- [ ] Verify rate limiting uses Redis (not in-memory)
- [ ] Configure appropriate limits for your traffic

#### Authentication
- [ ] Disable Swagger/docs endpoint in production
- [ ] Enable HSTS headers
- [ ] Verify password policy requirements (12+ chars, complexity)
- [ ] Test account lockout after 5 failed attempts

### 3. Database Migrations

- [ ] Review all pending migrations
- [ ] Test migrations in staging environment
- [ ] Create rollback plan for each migration
- [ ] Run: `npx prisma migrate deploy`
- [ ] Verify all indexes created

#### Missing Indexes to Add
```sql
-- Vector search (CRITICAL) — HNSW index on knowledge_chunks
-- Created by migration 20260128_upgrade_hnsw_index
CREATE EXTENSION IF NOT EXISTS vector;
CREATE INDEX knowledge_chunks_embedding_hnsw_idx
  ON knowledge_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 128);

-- Time-range queries
CREATE INDEX interactions_tenant_time
  ON interactions(tenant_id, created_at DESC, type);

CREATE INDEX calls_tenant_time
  ON calls(tenant_id, created_at DESC, voice_provider);

-- Appointment availability
CREATE INDEX appointments_availability
  ON appointments(tenant_id, start_time, end_time)
  WHERE status IN ('scheduled', 'confirmed');

-- Lead pipeline
CREATE INDEX leads_pipeline
  ON leads(tenant_id, status, score DESC);
```

### 4. External Services Setup

#### Required Services
- [ ] **Twilio**: Account SID, Auth Token, Phone Number
- [ ] **OpenAI**: API Key, verify model access
- [ ] **Stripe**: Secret Key, Webhook Secret, Price IDs

#### Optional Services (enable as needed)
- [ ] **Vapi.ai**: API Key, Webhook Secret
- [ ] **ElevenLabs**: API Key, Voice ID
- [ ] **Email Provider**: Resend/SendGrid/Mailgun API Key
- [ ] **Google Calendar**: OAuth credentials
- [ ] **CRM Integrations**: OAuth credentials

### 5. Frontend Deployment

#### Vercel Setup
- [ ] Connect GitHub repository
- [ ] Set environment variables
- [ ] Configure production domain
- [ ] Enable preview deployments for PRs
- [ ] Set up automatic deployments from main branch

#### Environment Variables
- [ ] `NEXT_PUBLIC_API_URL` = production API URL
- [ ] `NEXT_PUBLIC_DEMO_MODE` = false
- [ ] `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` = pk_live_...

### 6. Backend Deployment

#### Railway/Render Setup
- [ ] Create project and connect repository
- [ ] Configure all environment variables
- [ ] Set up PostgreSQL add-on or external connection
- [ ] Set up Redis add-on or external connection
- [ ] Configure health check endpoint
- [ ] Enable auto-scaling

#### Docker Build Verification
- [ ] Build images locally: `docker-compose build`
- [ ] Test containers locally
- [ ] Push to container registry

### 7. CI/CD Pipeline

- [ ] Set up GitHub Actions workflow
- [ ] Configure secrets in GitHub repository
- [ ] Test lint/type-check/test stages
- [ ] Configure deployment triggers
- [ ] Set up Slack/Discord notifications

### 8. Monitoring & Alerting

- [ ] Set up Sentry for error tracking
- [ ] Configure DataDog/New Relic for APM
- [ ] Set up uptime monitoring
- [ ] Configure alerts for:
  - [ ] 5xx error rate > 1%
  - [ ] Response time > 2s
  - [ ] Database connection failures
  - [ ] Redis connection failures
  - [ ] CPU/Memory > 80%

---

## Deployment Day Checklist

### Pre-Deployment (1 hour before)
- [ ] Notify team of deployment window
- [ ] Verify staging environment is stable
- [ ] Take database backup
- [ ] Document current version numbers

### Deployment
1. [ ] Run database migrations
2. [ ] Deploy backend services
3. [ ] Verify health checks pass
4. [ ] Deploy frontend
5. [ ] Verify frontend loads correctly

### Post-Deployment Verification
- [ ] Test login/registration flow
- [ ] Test creating a customer
- [ ] Test creating an appointment
- [ ] Test API rate limiting
- [ ] Check error tracking for new errors
- [ ] Monitor performance metrics

### Rollback Procedure (if needed)
1. [ ] Revert frontend to previous version
2. [ ] Revert backend services to previous version
3. [ ] If migration caused issues, restore database backup
4. [ ] Notify team of rollback

---

## Monthly Maintenance Checklist

- [ ] Rotate JWT_SECRET (with graceful rollover)
- [ ] Review and rotate API keys
- [ ] Review access logs for suspicious activity
- [ ] Update dependencies and patch vulnerabilities
- [ ] Review database performance (slow queries)
- [ ] Archive old audit logs (90+ days)
- [ ] Test backup restoration procedure
- [ ] Review and optimize costs

---

## Cost Estimates

### MVP Stage (~$500-1000/month)
| Service | Provider | Cost |
|---------|----------|------|
| Backend | Railway | $100-200 |
| Database | Supabase | $50-100 |
| Cache | Upstash | $10-30 |
| Frontend | Vercel | $20-50 |
| External APIs | Various | $200-500 |

### Growth Stage (~$2000-5000/month)
| Service | Provider | Cost |
|---------|----------|------|
| Backend | Railway (scaled) | $300-600 |
| Database | Supabase Pro | $100-200 |
| Cache | Upstash Pro | $30-100 |
| Frontend | Vercel Pro | $50-100 |
| Monitoring | DataDog | $100-300 |
| External APIs | Various | $1000-3000 |

### Enterprise Stage (~$10000-20000/month)
| Service | Provider | Cost |
|---------|----------|------|
| Compute | AWS ECS | $1500-3000 |
| Database | AWS RDS | $2000-4000 |
| Cache | ElastiCache | $1500-2000 |
| Storage | S3 | $300-1000 |
| Monitoring | Full stack | $500-1000 |
| External APIs | Enterprise | $3000-7000 |

---

## Emergency Contacts

| Service | Support URL |
|---------|-------------|
| Railway | https://railway.app/help |
| Supabase | https://supabase.com/support |
| Vercel | https://vercel.com/support |
| Twilio | https://www.twilio.com/help/contact |
| Stripe | https://support.stripe.com |
| OpenAI | https://help.openai.com |
