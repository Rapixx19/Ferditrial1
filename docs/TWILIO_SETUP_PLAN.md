# Twilio Integration Setup Plan

Complete step-by-step guide to connect Twilio for SMS, Voice, and WhatsApp.

---

## Overview

| Step | Task | Time Estimate |
|------|------|---------------|
| 1 | Create/Access Twilio Account | 5 min |
| 2 | Get Phone Numbers | 5-10 min |
| 3 | Configure Environment Variables | 5 min |
| 4 | Set Up Local Development (ngrok) | 10 min |
| 5 | Configure Twilio Webhooks | 10 min |
| 6 | Test SMS Integration | 5 min |
| 7 | Test Voice Integration | 5 min |
| 8 | (Optional) Set Up WhatsApp | 15 min |
| 9 | Production Deployment | 10 min |

**Total Time: ~45-60 minutes**

---

## Step 1: Create/Access Twilio Account

### 1.1 Sign Up or Log In
- Go to: https://www.twilio.com/try-twilio
- Create a free account or log in to existing account

### 1.2 Locate Your Credentials
- Go to: https://console.twilio.com
- Find on the dashboard:
  - **Account SID**: `ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
  - **Auth Token**: Click "Show" to reveal (keep this secret!)

### 1.3 Copy Credentials
```
Account SID: ___________________________________
Auth Token:  ___________________________________
```

---

## Step 2: Get Phone Numbers

### 2.1 Get a Twilio Phone Number (for SMS & Voice)
1. Go to: **Phone Numbers** → **Manage** → **Buy a number**
2. Search for a number in your country
3. Ensure it has **SMS** and **Voice** capabilities
4. Click **Buy** (free trial includes credits)

### 2.2 Record Your Phone Number
```
Phone Number: +___________________________________
```

### 2.3 (Optional) WhatsApp Sandbox
For testing WhatsApp without a business account:
1. Go to: **Messaging** → **Try it out** → **Send a WhatsApp message**
2. Follow the sandbox setup instructions
3. Note the sandbox number: `whatsapp:+14155238886` (or similar)

---

## Step 3: Configure Environment Variables

### 3.1 Open Your `.env` File
Location: `/apps/api-gateway/.env`

### 3.2 Add Twilio Configuration
```env
# =============================================================================
# TWILIO CONFIGURATION
# =============================================================================

# Authentication (from Step 1)
TWILIO_ACCOUNT_SID="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
TWILIO_AUTH_TOKEN="your-auth-token-here"

# Phone Numbers (from Step 2)
TWILIO_PHONE_NUMBER="+1234567890"
TWILIO_WHATSAPP_NUMBER="whatsapp:+14155238886"

# Webhook URL (will be set in Step 4)
WEBHOOK_BASE_URL="https://your-ngrok-url.ngrok.io"
```

### 3.3 Verify Configuration
- [ ] Account SID starts with `AC`
- [ ] Auth Token is correct (no extra spaces)
- [ ] Phone number is in E.164 format (+1234567890)

---

## Step 4: Set Up Local Development (ngrok)

### 4.1 Install ngrok
```bash
# macOS (with Homebrew)
brew install ngrok

# Or download from https://ngrok.com/download
```

### 4.2 Sign Up for ngrok (Free)
1. Go to: https://dashboard.ngrok.com/signup
2. Get your auth token from: https://dashboard.ngrok.com/get-started/your-authtoken

### 4.3 Configure ngrok
```bash
ngrok config add-authtoken YOUR_AUTH_TOKEN
```

### 4.4 Start ngrok Tunnel
```bash
# In a new terminal, run:
ngrok http 3000
```

### 4.5 Copy Your ngrok URL
Look for the line like:
```
Forwarding    https://abc123.ngrok.io -> http://localhost:3000
```

Copy the `https://` URL (e.g., `https://abc123.ngrok.io`)

### 4.6 Update `.env` with ngrok URL
```env
WEBHOOK_BASE_URL="https://abc123.ngrok.io"
API_BASE_URL="https://abc123.ngrok.io"
```

### 4.7 Restart the API Gateway
```bash
# Stop the current server (Ctrl+C) and restart
cd apps/api-gateway
npm run start:dev
```

---

## Step 5: Configure Twilio Webhooks

### 5.1 Configure SMS Webhooks
1. Go to: https://console.twilio.com/us1/develop/phone-numbers/manage/incoming
2. Click on your phone number
3. Scroll to **Messaging Configuration**
4. Set:
   - **A MESSAGE COMES IN**: Webhook
   - **URL**: `https://your-ngrok-url.ngrok.io/webhooks/sms/inbound`
   - **HTTP Method**: POST
5. Click **Save configuration**

### 5.2 Configure Voice Webhooks
1. Still on the same phone number page
2. Scroll to **Voice Configuration**
3. Set:
   - **A CALL COMES IN**: Webhook
   - **URL**: `https://your-ngrok-url.ngrok.io/webhooks/voice/inbound`
   - **HTTP Method**: POST
   - **PRIMARY HANDLER FAILS**: (leave default or set backup URL)
4. Click **Save configuration**

### 5.3 Configure Status Callbacks (Optional but Recommended)
In the same phone number settings:
- **SMS Status Callback URL**: `https://your-ngrok-url.ngrok.io/webhooks/sms/status`
- **Voice Status Callback URL**: `https://your-ngrok-url.ngrok.io/webhooks/voice/status`

### 5.4 (Optional) Configure WhatsApp Sandbox
1. Go to: **Messaging** → **Settings** → **WhatsApp sandbox settings**
2. Set:
   - **WHEN A MESSAGE COMES IN**: `https://your-ngrok-url.ngrok.io/webhooks/whatsapp/inbound`
   - **STATUS CALLBACK URL**: `https://your-ngrok-url.ngrok.io/webhooks/whatsapp/status`
3. Click **Save**

---

## Step 6: Test SMS Integration

### 6.1 Test Sending an SMS
Use the API to send a test SMS:

```bash
curl -X POST http://localhost:3000/api/messaging/sms \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "to": "+1YOUR_PERSONAL_PHONE",
    "message": "Hello from VECTERAI! This is a test message."
  }'
```

Or use the dashboard to send a message.

### 6.2 Test Receiving an SMS
1. Send an SMS from your personal phone to your Twilio number
2. Check your terminal for webhook logs
3. You should see the message being processed

### 6.3 Verify in Twilio Console
- Go to: **Monitor** → **Logs** → **Messaging**
- You should see both outbound and inbound messages

### 6.4 Troubleshooting SMS
| Issue | Solution |
|-------|----------|
| SMS not sending | Check Account SID and Auth Token |
| Webhook not received | Verify ngrok is running and URL is correct |
| 401 Error | Check WEBHOOK_BASE_URL matches ngrok URL |

---

## Step 7: Test Voice Integration

### 7.1 Test Inbound Call
1. Call your Twilio phone number from your personal phone
2. You should hear a TwiML response (greeting message)
3. Check terminal logs for the webhook being processed

### 7.2 Test Outbound Call (Optional)
```bash
curl -X POST http://localhost:3000/api/calls/outbound \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "to": "+1YOUR_PERSONAL_PHONE",
    "from": "+1YOUR_TWILIO_NUMBER"
  }'
```

### 7.3 Verify in Twilio Console
- Go to: **Monitor** → **Logs** → **Calls**
- You should see call records

### 7.4 Troubleshooting Voice
| Issue | Solution |
|-------|----------|
| Call disconnects immediately | Check webhook URL is accessible |
| No audio | Verify TwiML response is valid |
| Webhook timeout | Ensure server responds within 15 seconds |

---

## Step 8: (Optional) Set Up WhatsApp

### 8.1 WhatsApp Sandbox Testing
1. Go to: **Messaging** → **Try it out** → **Send a WhatsApp message**
2. Send the join code from your phone to the sandbox number
3. Example: Send "join whatever-word" to +1 415 523 8886

### 8.2 Test WhatsApp Messaging
```bash
curl -X POST http://localhost:3000/api/messaging/whatsapp \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "to": "whatsapp:+1YOUR_PERSONAL_PHONE",
    "message": "Hello from VECTERAI via WhatsApp!"
  }'
```

### 8.3 WhatsApp Business (Production)
For production WhatsApp:
1. Apply for WhatsApp Business API
2. Go through Facebook Business verification
3. Get a dedicated WhatsApp number from Twilio

---

## Step 9: Production Deployment

### 9.1 Update Production Environment
Replace ngrok URL with your production domain:

```env
WEBHOOK_BASE_URL="https://api.yourdomain.com"
API_BASE_URL="https://api.yourdomain.com"
```

### 9.2 Update Twilio Webhooks
Replace all ngrok URLs in Twilio Console with:
- SMS: `https://api.yourdomain.com/webhooks/sms/inbound`
- Voice: `https://api.yourdomain.com/webhooks/voice/inbound`
- WhatsApp: `https://api.yourdomain.com/webhooks/whatsapp/inbound`

### 9.3 Enable Webhook Signature Validation
In production, the `TwilioSignatureGuard` automatically validates webhooks.
Ensure `TWILIO_AUTH_TOKEN` is correct.

### 9.4 Set Up Monitoring
- Enable Twilio Error Alerts: **Monitor** → **Alerts**
- Set up logging in your application
- Configure Sentry for error tracking

---

## Verification Checklist

### Environment Setup
- [ ] Twilio account created
- [ ] Account SID copied to `.env`
- [ ] Auth Token copied to `.env`
- [ ] Phone number purchased and configured
- [ ] ngrok installed and running (dev)
- [ ] `WEBHOOK_BASE_URL` set correctly

### Webhook Configuration
- [ ] SMS inbound webhook configured
- [ ] SMS status callback configured
- [ ] Voice inbound webhook configured
- [ ] Voice status callback configured
- [ ] (Optional) WhatsApp webhooks configured

### Testing Complete
- [ ] Outbound SMS works
- [ ] Inbound SMS works
- [ ] Inbound voice call works
- [ ] (Optional) Outbound voice call works
- [ ] (Optional) WhatsApp messaging works

### Production Ready
- [ ] Production domain configured
- [ ] Twilio webhooks updated for production
- [ ] Signature validation working
- [ ] Monitoring/alerts set up

---

## Quick Reference: Webhook URLs

| Service | Webhook URL |
|---------|-------------|
| SMS Inbound | `/webhooks/sms/inbound` |
| SMS Status | `/webhooks/sms/status` |
| Voice Inbound | `/webhooks/voice/inbound` |
| Voice Gather | `/webhooks/voice/gather` |
| Voice Status | `/webhooks/voice/status` |
| WhatsApp Inbound | `/webhooks/whatsapp/inbound` |
| WhatsApp Status | `/webhooks/whatsapp/status` |

---

## Support & Resources

- **Twilio Console**: https://console.twilio.com
- **Twilio Docs**: https://www.twilio.com/docs
- **ngrok Dashboard**: https://dashboard.ngrok.com
- **Test Credentials**: Available in Twilio Console for testing without charges

---

## Next Steps After Setup

1. **Configure AI Voice** - Connect VAPI for intelligent voice interactions
2. **Set Up Templates** - Create SMS/WhatsApp message templates
3. **Enable Appointments** - Allow customers to book via SMS/Voice
4. **Add Analytics** - Track message delivery and call metrics
