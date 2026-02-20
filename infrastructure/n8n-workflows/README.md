# VECTERAI n8n Workflows

This directory contains n8n workflow JSON files for the VECTERAI platform.

## Workflows

### 1. Inbound Call Handler (`inbound-call-handler.json`)

Handles incoming phone calls via Twilio webhook.

**Flow:**

```
Twilio Webhook → Parse Request → Identify Tenant → Lookup Customer
                                       ↓
                              [Tenant Found?]
                                 ↓       ↓
                               Yes      No → Error Response
                                 ↓
                    Get/Create Customer Context
                                 ↓
                       Check Business Hours
                                 ↓
                          [Business Open?]
                            ↓         ↓
                          Yes        No → After-Hours + Voicemail
                            ↓
                    Create Call Record
                            ↓
                    Start Conversation
                            ↓
                 Build ElevenLabs TwiML
                            ↓
               Connect to AI Voice Stream
```

**Nodes:**

| Node                        | Purpose                                    |
| --------------------------- | ------------------------------------------ |
| Twilio Webhook              | Receives POST from Twilio on incoming call |
| Parse Twilio Request        | Extracts CallSid, From, To, etc.           |
| Identify Tenant by Phone    | Looks up tenant by called phone number     |
| Lookup Customer by Phone    | Finds existing customer or returns null    |
| Get/Create Customer Context | Initializes context via Context Service    |
| Check Business Hours        | Validates call is within operating hours   |
| Create Call Record          | Logs call to database                      |
| Start Conversation          | Updates context state to active            |
| Build ElevenLabs TwiML      | Generates TwiML to connect to AI voice     |

**Required Credentials:**

- `internal-api-key`: HTTP Header Auth with `Authorization: Bearer <INTERNAL_API_KEY>`

**Environment Variables:**

- `API_GATEWAY_URL`: e.g., `http://localhost:3000`
- `CONTEXT_SERVICE_URL`: e.g., `http://localhost:3001`
- `N8N_WEBHOOK_URL`: Public URL for n8n webhooks

---

## Setup Instructions

### 1. Add n8n to Docker Compose

Add to `docker-compose.dev.yml`:

```yaml
n8n:
  image: n8nio/n8n:latest
  container_name: vecterai-n8n
  environment:
    - N8N_BASIC_AUTH_ACTIVE=true
    - N8N_BASIC_AUTH_USER=admin
    - N8N_BASIC_AUTH_PASSWORD=vecterai_dev
    - N8N_HOST=localhost
    - N8N_PORT=5678
    - N8N_PROTOCOL=http
    - WEBHOOK_URL=http://localhost:5678/
    - GENERIC_TIMEZONE=America/New_York
  ports:
    - '5678:5678'
  volumes:
    - n8n_data:/home/node/.n8n
```

### 2. Import Workflow

1. Open n8n at http://localhost:5678
2. Go to **Workflows** → **Import from File**
3. Select `inbound-call-handler.json`
4. Configure credentials (Internal API Key)
5. Activate the workflow

### 3. Configure Twilio

Set your Twilio phone number's Voice webhook to:

```
https://your-domain.com/webhook/twilio/voice/inbound
```

Or use ngrok for local development:

```bash
ngrok http 5678
```

---

## Workflow Templates

### Available Workflows

| Workflow                    | Status  | Description                                        |
| --------------------------- | ------- | -------------------------------------------------- |
| `inbound-call-handler.json` | ✅ Done | Handle incoming calls                              |
| `call-ended-crm-sync.json`  | ✅ Done | Process call completion, sync to CRM (HubSpot)     |
| `appointment-reminder.json` | ✅ Done | Send reminders via email and SMS                   |
| `escalation-alert.json`     | ✅ Done | Notify staff when AI escalates (Slack, email, SMS) |
| `follow-up-manager.json`    | ✅ Done | Process follow-up queue hourly (SMS, email, calls) |
| `voicemail-processor.json`  | ✅ Done | Transcribe, analyze, and notify on voicemails      |

---

## Development Notes

### Testing Webhooks Locally

Use ngrok to expose n8n webhooks:

```bash
ngrok http 5678
```

Then configure Twilio to use the ngrok URL.

### Debugging

1. Enable **Debug** mode in n8n workflow settings
2. Check **Executions** tab for workflow run history
3. Use **Manual Execution** with test data

### TwiML Reference

- [TwiML Voice Documentation](https://www.twilio.com/docs/voice/twiml)
- [Media Streams](https://www.twilio.com/docs/voice/tutorials/consume-real-time-media-stream-using-websockets-python-and-flask)
