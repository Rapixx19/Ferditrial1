# Webhook Configuration Guide

This document covers all webhook endpoints in the VECTERAI platform, how to configure them with external providers, and how to test them locally.

## Webhook Endpoints

All webhook endpoints are excluded from the `/api` prefix and are accessible directly at `/webhooks/...`.

### Stripe

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/webhooks/stripe` | POST | Stripe event webhook (signature-verified) |

**Events handled:**
- `checkout.session.completed` — New subscription checkout
- `checkout.session.expired` — Abandoned checkout
- `customer.subscription.created` — Subscription created
- `customer.subscription.updated` — Plan change, renewal
- `customer.subscription.deleted` — Cancellation
- `invoice.paid` — Successful payment
- `invoice.payment_failed` — Failed payment
- `payment_intent.succeeded` — One-time payment success
- `payment_intent.payment_failed` — One-time payment failure

### Twilio (Voice & SMS)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/webhooks/voice/inbound` | POST | Incoming voice call |
| `/webhooks/voice/gather` | POST | DTMF input during call |
| `/webhooks/voice/booking` | POST | Booking flow voice handler |
| `/webhooks/voice/booking/confirm` | POST | Booking confirmation |
| `/webhooks/voice/cancellation` | POST | Cancellation flow |
| `/webhooks/voice/reschedule` | POST | Reschedule flow |
| `/webhooks/voice/pricing` | POST | Pricing inquiry |
| `/webhooks/voice/status` | POST | Call status callback |
| `/webhooks/sms/inbound` | POST | Incoming SMS |
| `/webhooks/sms/status` | POST | SMS delivery status |
| `/webhooks/whatsapp/inbound` | POST | Incoming WhatsApp message |
| `/webhooks/whatsapp/status` | POST | WhatsApp delivery status |

### Vapi (Voice AI)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/webhooks/vapi` | POST | Vapi server events (status-update, end-of-call, etc.) |
| `/webhooks/vapi/tools/check-availability` | POST | Check appointment availability |
| `/webhooks/vapi/tools/book-appointment` | POST | Book an appointment |
| `/webhooks/vapi/tools/cancel-appointment` | POST | Cancel an appointment |
| `/webhooks/vapi/tools/get-business-hours` | POST | Get business hours |
| `/webhooks/vapi/tools/transfer-to-human` | POST | Transfer call to human |
| `/webhooks/vapi/tools/get-customer-info` | POST | Look up customer |
| `/webhooks/vapi/tools/reschedule-appointment` | POST | Reschedule appointment |
| `/webhooks/vapi/tools/get-services` | POST | List available services |
| `/webhooks/vapi/tools/query-knowledge` | POST | Query knowledge base |

---

## Required Environment Variables

### Stripe
```
STRIPE_SECRET_KEY=sk_test_...        # API key for Stripe SDK
STRIPE_WEBHOOK_SECRET=whsec_...      # Webhook signing secret
```

### Twilio
```
TWILIO_ACCOUNT_SID=AC...             # Account SID
TWILIO_AUTH_TOKEN=...                 # Auth token (used for signature verification)
TWILIO_PHONE_NUMBER=+1...            # Your Twilio phone number
```

### Vapi
```
VAPI_API_KEY=...                     # Vapi API key
VAPI_ASSISTANT_ID=...                # Vapi assistant ID
VAPI_WEBHOOK_SECRET=...              # Webhook verification secret
```

---

## Provider Configuration

### Stripe Dashboard Setup

1. Go to [Stripe Dashboard](https://dashboard.stripe.com) → Developers → Webhooks
2. Click "Add endpoint"
3. Set the endpoint URL:
   - **Staging:** `https://<railway-url>/webhooks/stripe`
   - **Production:** `https://api.vecterai.com/webhooks/stripe`
4. Select events to listen for:
   - `checkout.session.completed`
   - `checkout.session.expired`
   - `customer.subscription.*`
   - `invoice.*`
   - `payment_intent.*`
5. Copy the signing secret (`whsec_...`) and set it as `STRIPE_WEBHOOK_SECRET`

### Twilio Dashboard Setup

1. Go to [Twilio Console](https://console.twilio.com) → Phone Numbers → Manage → Active Numbers
2. Select your phone number
3. Configure webhooks:
   - **Voice & Fax → A call comes in:**
     - URL: `https://<railway-url>/webhooks/voice/inbound`
     - Method: POST
   - **Voice & Fax → Call status changes:**
     - URL: `https://<railway-url>/webhooks/voice/status`
     - Method: POST
   - **Messaging → A message comes in:**
     - URL: `https://<railway-url>/webhooks/sms/inbound`
     - Method: POST
   - **Messaging → Status callback:**
     - URL: `https://<railway-url>/webhooks/sms/status`
     - Method: POST

For WhatsApp, configure in Twilio Console → Messaging → Senders → WhatsApp senders.

### Vapi Dashboard Setup

1. Go to [Vapi Dashboard](https://vapi.ai) → Settings → Webhooks
2. Set the server URL: `https://<railway-url>/webhooks/vapi`
3. Set the webhook secret and save it as `VAPI_WEBHOOK_SECRET`
4. In your assistant configuration, tool endpoints are automatically routed to `/webhooks/vapi/tools/<tool-name>`

---

## Local Testing

### Stripe (using Stripe CLI)

1. Install Stripe CLI:
   ```bash
   brew install stripe/stripe-cli/stripe
   ```

2. Login:
   ```bash
   stripe login
   ```

3. Start forwarding in one terminal:
   ```bash
   ./scripts/test-stripe-webhooks.sh http://localhost:3000/webhooks/stripe
   ```
   Copy the webhook signing secret printed by the CLI and set it as `STRIPE_WEBHOOK_SECRET`.

4. Trigger test events in another terminal:
   ```bash
   ./scripts/trigger-stripe-test-events.sh
   # Or trigger a specific event:
   ./scripts/trigger-stripe-test-events.sh invoice.paid
   ```

### Twilio (using ngrok)

1. Install ngrok:
   ```bash
   brew install ngrok
   ```

2. Start your local API server:
   ```bash
   npm run start:dev
   ```

3. Start ngrok tunnel:
   ```bash
   ngrok http 3000
   ```

4. Copy the ngrok URL (e.g., `https://abc123.ngrok-free.app`)

5. Update Twilio phone number webhooks to use the ngrok URL:
   - Voice: `https://abc123.ngrok-free.app/webhooks/voice/inbound`
   - SMS: `https://abc123.ngrok-free.app/webhooks/sms/inbound`

6. Call or text your Twilio number to test

**Note:** In non-production mode (`NODE_ENV !== 'production'`), the Twilio signature validation guard is skipped, so ngrok URLs work without additional configuration.

### Vapi (using ngrok)

1. Start ngrok (same as above)
2. Update Vapi dashboard webhook URL to your ngrok URL
3. Make a test call through the Vapi dashboard

---

## E2E Testing

Run webhook integration tests against staging:

```bash
# Run all webhook tests
npx playwright test tests/e2e/api/webhooks.spec.ts

# Run against a specific base URL
BASE_URL=https://api-staging.vecterai.com npx playwright test tests/e2e/api/webhooks.spec.ts
```

---

## Signature Verification

### Stripe
The `StripeSignatureGuard` validates the `Stripe-Signature` header using the `STRIPE_WEBHOOK_SECRET`. Raw body parsing is configured for the `/webhooks/stripe` route in `main.ts`.

### Twilio
The `TwilioSignatureGuard` validates the `X-Twilio-Signature` header using the `TWILIO_AUTH_TOKEN`. This guard is **skipped in non-production environments** for easier local testing.

### Vapi
Vapi webhook verification uses the `VAPI_WEBHOOK_SECRET` to validate incoming requests. The exact verification method depends on the Vapi SDK version.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Stripe returns 400 | Check `STRIPE_WEBHOOK_SECRET` matches the endpoint's signing secret |
| Stripe returns 401 | Ensure raw body parsing is enabled for `/webhooks/stripe` |
| Twilio returns 403 | In production, verify `TWILIO_AUTH_TOKEN` is correct |
| Twilio signature fails locally | Set `NODE_ENV=development` to skip signature validation |
| Vapi tools return empty results | Check that the tenant has data (services, appointments, etc.) |
| Webhooks not received | Verify the URL is publicly accessible and HTTPS |
