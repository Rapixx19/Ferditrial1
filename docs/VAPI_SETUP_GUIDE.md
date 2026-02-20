# Vapi.ai Integration Setup Guide

This guide walks you through setting up the Vapi.ai voice integration for VECTERAI.

## Prerequisites

- VECTERAI backend running (api-gateway)
- PostgreSQL database with migrations applied
- n8n cloud account (https://rapixx19.app.n8n.cloud)
- Vapi.ai account (https://dashboard.vapi.ai)

## Step 1: Database Migration

Apply the Vapi database migration to add required fields:

```bash
# Option A: Run Prisma migrate (if database is running)
cd vecterai
npx prisma migrate dev --schema=packages/database/prisma/schema.prisma

# Option B: Run SQL directly on PostgreSQL
psql -U vecterai -d vecterai -f packages/database/prisma/migrations/20250118_add_vapi_integration/migration.sql
```

## Step 2: Environment Configuration

Add the following to your `.env` file:

```env
# Vapi.ai Configuration
VAPI_API_KEY="your-vapi-api-key-here"
VAPI_WEBHOOK_SECRET="your-webhook-secret-here"
VAPI_DEFAULT_VOICE_ID="XrExE9yKIg1WjnnlVkGX"

# Public API URL (for Vapi webhooks)
API_BASE_URL="https://your-api-domain.com"

# Feature flag
FEATURE_VAPI="true"
```

### Getting Your Vapi API Key

1. Go to https://dashboard.vapi.ai
2. Navigate to Settings > API Keys
3. Create a new API key
4. Copy and save securely

## Step 3: Import n8n Workflow

1. Open your n8n instance: https://rapixx19.app.n8n.cloud
2. Click **Add workflow** > **Import from file**
3. Select `infrastructure/n8n-workflows/vapi-call-handler.json`
4. Click **Import**
5. The workflow will be created with the following webhook URL:
   - `https://rapixx19.app.n8n.cloud/webhook/vapi-call-event`
6. **Activate** the workflow

### Configure n8n Webhook URL

Update your `.env` with the n8n webhook URL:

```env
N8N_WEBHOOK_URL="https://rapixx19.app.n8n.cloud"
```

## Step 4: Configure Vapi Phone Number

### Option A: Buy a New Phone Number via API

```bash
# Using the VECTERAI API (once tenant endpoints are created)
curl -X POST http://localhost:3000/api/tenants/{tenantId}/vapi/phone-numbers/buy \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{
    "areaCode": "415",
    "name": "Main Business Line"
  }'
```

### Option B: Use Vapi Dashboard

1. Go to https://dashboard.vapi.ai
2. Navigate to Phone Numbers
3. Buy or import a phone number
4. Copy the Phone Number ID

### Configure Phone Number Webhook

Set the Server URL in Vapi to point to your API:

```
https://your-api-domain.com/webhooks/vapi
```

This webhook receives all Vapi events and handles:

- Assistant configuration requests
- Tool/function calls
- Call status updates
- End of call reports

## Step 5: Create/Configure Vapi Assistant

### Option A: Dynamic Assistant (Recommended)

VECTERAI creates assistants dynamically based on tenant settings. No Vapi dashboard configuration needed.

### Option B: Pre-configured Assistant

1. Go to Vapi Dashboard > Assistants
2. Create a new assistant with your desired configuration
3. Copy the Assistant ID
4. Update tenant settings:

```sql
UPDATE tenants
SET vapi_assistant_id = 'your-assistant-id',
    vapi_phone_number_id = 'your-phone-number-id',
    voice_provider = 'vapi'
WHERE id = 'tenant-uuid';
```

## Step 6: Configure Tenant for Vapi

Update tenant settings to enable Vapi:

```json
{
  "voiceProvider": "vapi",
  "voiceSettings": {
    "greeting": "Hello, thanks for calling! I'm Lucie, your virtual assistant. How can I help you today?",
    "voiceId": "XrExE9yKIg1WjnnlVkGX",
    "systemPrompt": "You are a helpful receptionist for a professional business..."
  },
  "transferNumber": "+1234567890",
  "businessHours": "Monday-Friday 9am-5pm"
}
```

## Step 7: Test the Integration

### Test Webhook Connectivity

```bash
# Test the webhook endpoint
curl -X POST http://localhost:3000/webhooks/vapi \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "type": "status-update",
      "call": {
        "id": "test-call-id"
      },
      "status": "started"
    }
  }'
```

### Make a Test Call

1. Call the Vapi phone number configured for your tenant
2. The AI assistant should answer
3. Test booking an appointment:
   - "I'd like to book an appointment for tomorrow at 2pm"
4. Test checking availability:
   - "What times are available next Monday?"
5. Test business hours:
   - "What are your business hours?"

## Available Voice Tools

The Vapi integration supports the following tools:

| Tool               | Endpoint                                  | Description              |
| ------------------ | ----------------------------------------- | ------------------------ |
| Check Availability | `/webhooks/vapi/tools/check-availability` | Check appointment slots  |
| Book Appointment   | `/webhooks/vapi/tools/book-appointment`   | Create a new booking     |
| Cancel Appointment | `/webhooks/vapi/tools/cancel-appointment` | Cancel existing booking  |
| Get Business Hours | `/webhooks/vapi/tools/get-business-hours` | Get operating hours      |
| Transfer to Human  | `/webhooks/vapi/tools/transfer-to-human`  | Initiate call transfer   |
| Get Customer Info  | `/webhooks/vapi/tools/get-customer-info`  | Look up customer details |

## Webhook Events

The integration handles these Vapi webhook events:

| Event                          | Description                     |
| ------------------------------ | ------------------------------- |
| `assistant-request`            | Returns assistant configuration |
| `function-call`                | Legacy function call (Vapi v1)  |
| `tool-calls`                   | Tool invocation (Vapi v2)       |
| `status-update`                | Call status changes             |
| `end-of-call-report`           | Final call summary              |
| `transcript`                   | Real-time transcript            |
| `hang`                         | Call ended                      |
| `transfer-destination-request` | Transfer number request         |

## n8n Workflow Events

The n8n workflow handles these events:

- `vapi.call.started` - New call initiated
- `vapi.call.ended` - Call completed with full details
- `vapi.tool.called` - Tool was invoked during call
- `vapi.transfer.initiated` - Transfer to human requested

## Troubleshooting

### Call Not Answered by AI

1. Check that `voice_provider` is set to `'vapi'` for the tenant
2. Verify `vapi_phone_number_id` is correctly configured
3. Check API logs: `docker logs api-gateway`
4. Verify Vapi webhook URL is accessible

### Tools Not Working

1. Ensure the call record exists with `vapiCallId`
2. Check that customer was created/found
3. Verify services exist for the tenant
4. Check tool endpoint logs

### n8n Workflow Not Triggering

1. Verify workflow is activated
2. Check webhook URL in environment
3. Test webhook manually with curl
4. Check n8n execution logs

### Database Errors

1. Ensure migration has been applied
2. Run `npx prisma generate` to update client
3. Check PostgreSQL connection

## Security Considerations

1. **Webhook Secret**: Always verify Vapi webhook signatures in production
2. **API Key**: Keep VAPI_API_KEY secure, never commit to git
3. **Phone Number**: Protect tenant phone numbers from unauthorized access
4. **Recordings**: Handle call recordings according to privacy regulations

## Cost Monitoring

Vapi costs are tracked per call in the database:

- `calls.vapi_cost` - Cost for the call
- `vapi_calls.cost` - Detailed cost in VapiCall record

Monitor costs via:

```sql
SELECT
  tenant_id,
  DATE(created_at) as date,
  COUNT(*) as calls,
  SUM(vapi_cost) as total_cost
FROM calls
WHERE voice_provider = 'vapi'
GROUP BY tenant_id, DATE(created_at);
```
