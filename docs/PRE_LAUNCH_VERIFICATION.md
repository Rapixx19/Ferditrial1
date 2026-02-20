# VECTERAI Pre-Launch Verification Guide

This guide provides step-by-step verification procedures for production deployment of the VECTERAI platform. Each section includes specific commands, expected outputs, and troubleshooting guidance.

## Quick Start

Run the automated verification script:

```bash
# From project root
./scripts/verify-prelaunch.sh https://api.yourdomain.com

# Or check environment variables only
node scripts/verify-env.js
```

---

## 1. Environment Variables

### Required Variables

These MUST be set or the application will not start:

| Variable | Description | How to Generate |
|----------|-------------|-----------------|
| `DATABASE_URL` | PostgreSQL connection string | From your database provider |
| `DIRECT_URL` | PostgreSQL direct connection | From your database provider |
| `JWT_SECRET` | JWT signing secret (64+ chars) | `openssl rand -base64 64` |
| `JWT_REFRESH_SECRET` | Refresh token secret (64+ chars) | `openssl rand -base64 64` |
| `CRM_ENCRYPTION_KEY` | Encryption key (32 bytes) | `openssl rand -base64 32` |

### Verification Command

```bash
node scripts/verify-env.js
```

**Expected Output:**
```
=== Required Variables ===
[PASS] DATABASE_URL = post...base
[PASS] JWT_SECRET = XkJ2...4mPq
...
All required variables set
```

### Recommended Variables

| Variable | Purpose |
|----------|---------|
| `VAPI_API_KEY` | AI voice features |
| `VAPI_WEBHOOK_SECRET` | Webhook security |
| `TWILIO_ACCOUNT_SID` | SMS/Voice |
| `TWILIO_AUTH_TOKEN` | SMS/Voice |
| `RESEND_API_KEY` | Email sending |
| `OPENAI_API_KEY` | AI features |
| `SENTRY_DSN` | Error tracking |
| `REDIS_HOST` | Caching |

---

## 2. Database Migrations

### Pre-Migration Check

```bash
cd packages/database
npx prisma db pull --schema=prisma/schema.prisma
```

### Run Migrations

```bash
# Apply all pending migrations
npx prisma migrate deploy --schema=packages/database/prisma/schema.prisma

# Verify migration status
npx prisma migrate status --schema=packages/database/prisma/schema.prisma
```

**Expected Output:**
```
Prisma schema loaded from packages/database/prisma/schema.prisma
X migrations found in prisma/migrations
All migrations have been applied
```

### Generate Prisma Client

```bash
npx prisma generate --schema=packages/database/prisma/schema.prisma
```

---

## 3. Twilio Webhook Configuration

### Configure in Twilio Console

| Webhook | URL |
|---------|-----|
| Voice Inbound | `https://{API_DOMAIN}/webhooks/voice/inbound` |
| Voice Status | `https://{API_DOMAIN}/webhooks/voice/status` |
| SMS Inbound | `https://{API_DOMAIN}/webhooks/sms/inbound` |
| SMS Status | `https://{API_DOMAIN}/webhooks/sms/status` |
| WhatsApp Inbound | `https://{API_DOMAIN}/webhooks/whatsapp/inbound` |

### Verification Steps

1. **Check signature verification is enabled**
   ```bash
   # Must be 'true' in production
   echo $TWILIO_WEBHOOK_VERIFICATION_ENABLED
   ```

2. **Make test call** to your Twilio number
   - Check logs for: `[WEBHOOK] Inbound call from +1...`
   - Expect TwiML response

3. **Send test SMS** to your Twilio number
   - Check logs for: `Inbound SMS webhook received from +1...`

### Troubleshooting

| Issue | Solution |
|-------|----------|
| 401 Invalid signature | Verify `WEBHOOK_BASE_URL` matches public URL |
| No webhook received | Check Twilio console for errors |

---

## 4. Vapi Webhook Configuration

### Configure in Vapi Dashboard

```
Server URL: https://{API_DOMAIN}/webhooks/vapi
```

### Verification Steps

1. **Verify configuration**
   ```bash
   echo $VAPI_API_KEY
   echo $VAPI_WEBHOOK_SECRET
   ```

2. **Check metrics endpoint**
   ```bash
   curl https://{API_DOMAIN}/webhooks/vapi/metrics
   ```

3. **Make test call** to your Vapi phone number
   - Verify logs show: `Vapi webhook received`

### Troubleshooting

| Issue | Solution |
|-------|----------|
| 400 Invalid signature | Ensure `VAPI_WEBHOOK_SECRET` matches dashboard |
| Missing callId | Check Vapi sends `message.call.id` in payload |

---

## 5. Email Configuration

### Test Email Providers

```bash
curl -X GET https://{API_DOMAIN}/api/notifications/email/test-providers \
  -H "Authorization: Bearer {ACCESS_TOKEN}"
```

**Expected Response:**
```json
[
  { "provider": "resend", "success": true, "message": "Connected" },
  { "provider": "sendgrid", "success": true, "message": "Connected" }
]
```

### Send Test Email

```bash
curl -X POST https://{API_DOMAIN}/api/notifications/email/send \
  -H "Authorization: Bearer {ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{
    "to": ["your-email@example.com"],
    "subject": "Pre-Launch Test",
    "html": "<p>Email integration working!</p>"
  }'
```

### Troubleshooting

- Verify `RESEND_API_KEY` or `SENDGRID_API_KEY` is valid
- Check sender domain is verified in email provider

---

## 6. Sentry Error Tracking

### Configuration Check

```bash
echo $SENTRY_DSN
echo $NODE_ENV  # Should be "production"
```

### Trigger Test Error (Admin Only)

```bash
curl -X POST https://{API_DOMAIN}/api/health/test-error \
  -H "Authorization: Bearer {ADMIN_ACCESS_TOKEN}"
```

### Verify in Sentry Dashboard

1. Go to your Sentry project issues page
2. Look for error: "Pre-launch verification test error"
3. Verify tags: `environment: production`

---

## 7. SSL/HTTPS Verification

### Certificate Check

```bash
# Check certificate validity
curl -vI https://{API_DOMAIN}/health 2>&1 | grep -E "SSL|certificate|issuer"

# Check expiry dates
echo | openssl s_client -servername {DOMAIN} -connect {DOMAIN}:443 2>/dev/null | openssl x509 -noout -dates
```

### Security Headers Check

```bash
curl -I https://{API_DOMAIN}/health
```

**Expected Headers:**
```
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Content-Security-Policy: default-src 'self'...
```

---

## 8. Authentication Flow

### Step 1: Login (without MFA)

```bash
curl -X POST https://{API_DOMAIN}/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "SecureP@ss123!"}' \
  -c cookies.txt
```

**Expected:** `{ "accessToken": "...", "user": {...} }`

### Step 2: Setup MFA

```bash
curl -X POST https://{API_DOMAIN}/api/mfa/setup \
  -H "Authorization: Bearer {ACCESS_TOKEN}"
```

**Expected:** `{ "secret": "...", "qrCodeDataUrl": "data:image/png;base64,..." }`

### Step 3: Verify MFA Setup

```bash
curl -X POST https://{API_DOMAIN}/api/mfa/setup/verify \
  -H "Authorization: Bearer {ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"totpCode": "123456"}'
```

**Expected:** `{ "enabled": true, "recoveryCodes": [...] }`

### Step 4: Login with MFA

```bash
# Initial login returns challenge
curl -X POST https://{API_DOMAIN}/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "SecureP@ss123!"}'
```

**Expected:** `{ "mfaRequired": true, "challengeToken": "..." }`

```bash
# Verify MFA challenge
curl -X POST https://{API_DOMAIN}/api/mfa/challenge/verify \
  -H "Content-Type: application/json" \
  -d '{"challengeToken": "...", "totpCode": "123456"}'
```

**Expected:** `{ "accessToken": "...", "user": {...} }`

### Step 5: Verify Access

```bash
curl https://{API_DOMAIN}/api/auth/me \
  -H "Authorization: Bearer {ACCESS_TOKEN}"
```

**Expected:** `{ "user": {...}, "tenant": {...} }`

---

## Verification Summary Checklist

| # | Item | Verification | Pass Criteria |
|---|------|--------------|---------------|
| 1 | Environment Variables | `node scripts/verify-env.js` | All required vars set |
| 2 | Database Migrations | `prisma migrate status` | All migrations applied |
| 3 | Twilio Webhooks | Test call | TwiML returned, logs show receipt |
| 4 | Vapi Webhooks | Test call | `/metrics` shows activity |
| 5 | Email Sending | `/email/test-providers` | At least one provider "success" |
| 6 | Sentry Tracking | `/health/test-error` | Error in Sentry dashboard |
| 7 | SSL/HTTPS | Certificate check | Valid cert, HSTS header |
| 8 | Auth + MFA Flow | Complete login test | Dashboard accessible |

---

## Key Files Reference

| Category | File Path |
|----------|-----------|
| Env Template | `apps/api-gateway/.env.production.example` |
| Prisma Schema | `packages/database/prisma/schema.prisma` |
| Twilio Webhooks | `apps/api-gateway/src/webhooks/webhooks.controller.ts` |
| Twilio Guard | `apps/api-gateway/src/common/guards/twilio-signature.guard.ts` |
| Vapi Webhooks | `apps/api-gateway/src/vapi/vapi-webhook.controller.ts` |
| Email Service | `apps/api-gateway/src/notifications/email.service.ts` |
| Email Controller | `apps/api-gateway/src/notifications/notifications.controller.ts` |
| Sentry Config | `apps/api-gateway/src/common/sentry/sentry.service.ts` |
| Auth Controller | `apps/api-gateway/src/auth/auth.controller.ts` |
| MFA Controller | `apps/api-gateway/src/auth/mfa/mfa.controller.ts` |
| Main Bootstrap | `apps/api-gateway/src/main.ts` |
| Health Controller | `apps/api-gateway/src/health/health.controller.ts` |

---

## Automated Verification Script

The `scripts/verify-prelaunch.sh` script automates most verification checks:

```bash
./scripts/verify-prelaunch.sh https://api.yourdomain.com
```

This script will:
- Check all environment variables
- Verify database connectivity
- Test API health endpoints
- Check webhook configurations
- Verify email provider setup
- Check SSL certificate and security headers
- Report pass/fail status for each check
