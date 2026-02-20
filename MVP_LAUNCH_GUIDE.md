# VECTERAI MVP Launch Guide

> **Status:** Ready for Deployment
> **Build Status:** All 13 projects passing
> **Last Updated:** January 29, 2026

---

## Quick Start (TL;DR)

```bash
# 1. Build verification (already passing)
npx nx run-many --target=build --all

# 2. Run pre-deployment check
./scripts/pre-deploy-check.sh

# 3. Deploy database migrations (replace with your Supabase URL)
cd packages/database
DATABASE_URL="your-supabase-url" npx prisma migrate deploy
npx prisma db seed
cd ../..

# 4. Deploy to Railway (from GitHub) or Docker
docker-compose -f infrastructure/docker/docker-compose.prod.yml up -d

# 5. Verify deployment
./scripts/verify-deployment.sh https://api.yourdomain.com https://app.yourdomain.com
```

---

## Your Setup Status

| Service | Status | Notes |
|---------|--------|-------|
| Vapi.ai | ✅ Ready | Have API key |
| OpenAI | ✅ Ready | Have API key |
| Twilio | ✅ Ready | Have account SID, token, phone |
| Supabase | ✅ Ready | PostgreSQL with pgvector |
| Backend Hosting | ⏳ Needed | Railway recommended |
| Frontend Hosting | ⏳ Needed | Vercel recommended |

---

## Step-by-Step Deployment

### Step 1: Set Up Environment Variables

Create a `.env` file from the example:

```bash
cp .env.example .env
```

Fill in the **required** variables:

```env
# Database (Supabase)
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres"
DIRECT_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres"

# Authentication (generate with: openssl rand -base64 32)
JWT_SECRET="your-64-char-secret"
JWT_REFRESH_SECRET="your-64-char-refresh-secret"

# Vapi.ai
VAPI_API_KEY="your-vapi-api-key"

# OpenAI
OPENAI_API_KEY="sk-your-openai-key"

# Twilio
TWILIO_ACCOUNT_SID="ACxxxxxxxxxxxxxxxx"
TWILIO_AUTH_TOKEN="your-auth-token"
TWILIO_PHONE_NUMBER="+1234567890"

# URLs (update after deployment)
API_BASE_URL="https://api.yourdomain.com"
FRONTEND_URL="https://app.yourdomain.com"
```

### Step 2: Run Database Migrations

```bash
cd packages/database

# Deploy migrations
DATABASE_URL="your-supabase-url" npx prisma migrate deploy

# Seed demo data
npx prisma db seed

cd ../..
```

**Demo Credentials After Seeding:**
- Platform Admin: `admin@vecterai.com` / `SecureDemo2024$`
- Business Owner: `owner@sunshinedental.com` / `SecureDemo2024$`
- Staff: `receptionist@sunshinedental.com` / `SecureDemo2024$`

### Step 3: Deploy Backend to Railway

1. Go to [railway.app](https://railway.app) and sign in with GitHub
2. Create new project → Deploy from GitHub repo
3. Railway will auto-detect services from `railway.toml`
4. Add environment variables in Railway dashboard
5. Services to deploy:
   - `api-gateway` (Port 3000)
   - `context-service` (Port 3001)
   - `knowledge-service` (Port 3002)

**Alternative: Docker Deployment**

```bash
cd infrastructure/docker

# Set required environment variables
export POSTGRES_PASSWORD=your-password
export JWT_SECRET=your-jwt-secret
export CRM_ENCRYPTION_KEY=your-encryption-key
export N8N_BASIC_AUTH_PASSWORD=your-n8n-password
export MINIO_ROOT_PASSWORD=your-minio-password

# Start all services
docker-compose -f docker-compose.prod.yml up -d
```

### Step 4: Deploy Frontend to Vercel

**Business Dashboard:**

1. Go to [vercel.com](https://vercel.com) and import the repo
2. Select `apps/business-dashboard` as the root directory
3. Set environment variables:
   ```
   NEXT_PUBLIC_API_URL=https://api.yourdomain.com
   NEXT_PUBLIC_APP_URL=https://app.yourdomain.com
   ```
4. Deploy

**Admin Dashboard:**

1. Create another Vercel project
2. Select `apps/admin-dashboard` as the root directory
3. Set environment variables:
   ```
   NEXT_PUBLIC_API_URL=https://api.yourdomain.com
   NEXT_PUBLIC_ADMIN_URL=https://admin.yourdomain.com
   ```
4. Deploy

### Step 5: Configure Vapi Webhooks

1. Go to [dashboard.vapi.ai](https://dashboard.vapi.ai)
2. Navigate to Settings → Webhooks
3. Set Server URL to: `https://api.yourdomain.com/api/vapi/webhook`
4. Copy the webhook secret and add to your environment as `VAPI_WEBHOOK_SECRET`

### Step 6: Verify Deployment

```bash
# Run verification script
./scripts/verify-deployment.sh https://api.yourdomain.com https://app.yourdomain.com
```

Or manually test:

```bash
# 1. Health check
curl https://api.yourdomain.com/health

# 2. Auth endpoint (should return 400, not 404)
curl -X POST https://api.yourdomain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{}'

# 3. Vapi webhook
curl -X POST https://api.yourdomain.com/api/vapi/webhook \
  -H "Content-Type: application/json" \
  -d '{"message":{"type":"assistant-request"}}'

# 4. Frontend
curl -I https://app.yourdomain.com
```

---

## End-to-End Testing Checklist

### Admin Flow
- [ ] Login to admin dashboard (`admin@vecterai.com`)
- [ ] View existing demo tenant
- [ ] Create a new tenant
- [ ] Configure AI assistant settings
- [ ] Assign phone number to tenant

### Business Owner Flow
- [ ] Login to business dashboard (`owner@sunshinedental.com`)
- [ ] View dashboard with demo data
- [ ] Add/edit services
- [ ] Add/edit staff
- [ ] Configure business hours
- [ ] Upload knowledge documents

### Customer Call Flow
- [ ] Call the AI phone number
- [ ] Test greeting response
- [ ] Test appointment booking
- [ ] Test knowledge queries ("What are your hours?")
- [ ] Test escalation to human

### Notifications
- [ ] Verify SMS notifications work
- [ ] Verify email notifications (if configured)

---

## Troubleshooting

### Build Fails
```bash
# Clean and rebuild
npx nx reset
rm -rf node_modules
npm install
npx nx run-many --target=build --all
```

### Database Connection Issues
```bash
# Test connection
npx prisma db push --preview-feature

# Generate client
npx prisma generate
```

### Vapi Webhook Not Responding
1. Check webhook URL is correct in Vapi dashboard
2. Ensure API is publicly accessible (not localhost)
3. Check `VAPI_WEBHOOK_SECRET` matches Vapi settings

### Frontend Not Loading
1. Check `NEXT_PUBLIC_API_URL` is set correctly
2. Ensure CORS_ORIGINS includes your frontend domain
3. Check browser console for errors

---

## Production Checklist

Before going live:

- [ ] All environment variables set
- [ ] Database migrations applied
- [ ] Demo data seeded (or production data imported)
- [ ] Vapi webhooks configured
- [ ] Twilio phone number connected
- [ ] SSL certificates active
- [ ] Health checks passing
- [ ] Error monitoring set up (Sentry)
- [ ] Backup strategy in place

---

## Architecture Reference

```
┌──────────────────────────────────────────────────────────────────┐
│                        VECTERAI Platform                          │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Frontend (Vercel)                                                │
│  ├── Business Dashboard (Next.js)                                 │
│  └── Admin Dashboard (Next.js)                                    │
│                                                                   │
│  Backend (Railway)                                                │
│  ├── API Gateway (NestJS) - Main entry point                      │
│  ├── Context Service - Customer context management                │
│  └── Knowledge Service - RAG and document search                  │
│                                                                   │
│  Database (Supabase)                                              │
│  └── PostgreSQL + pgvector                                        │
│                                                                   │
│  External Services                                                │
│  ├── Vapi.ai - Voice AI calls                                     │
│  ├── OpenAI - LLM & embeddings                                    │
│  ├── Twilio - SMS/WhatsApp                                        │
│  └── ElevenLabs - Voice synthesis (optional)                      │
│                                                                   │
└──────────────────────────────────────────────────────────────────┘
```

---

## Key Files Reference

| Purpose | File |
|---------|------|
| API Gateway Main | `apps/api-gateway/src/main.ts` |
| Vapi Webhooks | `apps/api-gateway/src/vapi/vapi-webhook.service.ts` |
| Database Schema | `packages/database/prisma/schema.prisma` |
| Environment Template | `.env.example` |
| Docker Production | `infrastructure/docker/docker-compose.prod.yml` |
| Railway Config | `railway.toml` |
| Pre-Deploy Check | `scripts/pre-deploy-check.sh` |
| Verify Deployment | `scripts/verify-deployment.sh` |

---

## Support

- Documentation: `docs/`
- Platform Docs: `PLATFORM_DOCUMENTATION.md`
- Deployment Plan: `docs/DEPLOYMENT_PLAN.md`
- Production Checklist: `docs/PRODUCTION_DEPLOYMENT_CHECKLIST.md`

---

**You're 95% done. Deploy and test the full call flow to complete MVP launch.**
