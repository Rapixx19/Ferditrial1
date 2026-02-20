# VECTERAI + Vapi.ai Integration Plan

## Executive Summary

This document outlines a comprehensive plan to integrate Vapi.ai as the primary voice AI platform for VECTERAI, replacing the current Twilio + Polly direct implementation. This will provide:

- **Natural conversations** with sub-600ms latency
- **Premium ElevenLabs voices** without custom streaming infrastructure
- **Flexible phone number options** (new, porting, BYOC, forwarding)
- **Simplified architecture** - Vapi handles voice complexity

---

## Current Architecture vs. Proposed Architecture

### Current (Twilio Direct)

```
Customer Call → Twilio → Your API → AI Processing → TwiML Response → Twilio plays Polly voice
                                         ↓
                              [1-2 second latency per exchange]
```

**Problems:**

- Turn-based conversation (not natural)
- Polly voice quality is "good" but not premium
- ElevenLabs integration requires complex streaming infrastructure
- Your server handles all voice orchestration

### Proposed (Vapi.ai)

```
Customer Call → Vapi → [Real-time STT + LLM + TTS] → Natural conversation
                  ↓
         Your API (webhooks for actions only)
                  ↓
         Book appointments, check availability, etc.
```

**Benefits:**

- Sub-600ms response time (natural conversation)
- ElevenLabs/PlayHT premium voices built-in
- Interruption handling (customer can interrupt AI)
- Your server only handles business logic, not voice orchestration

---

## Cost Analysis

### Current Costs (Twilio + Your Infrastructure)

| Component                | Cost                   |
| ------------------------ | ---------------------- |
| Twilio voice             | ~$0.02/min             |
| Your server (processing) | ~$0.01/min (estimated) |
| **Total**                | **~$0.03/min**         |

### Vapi Costs

| Component                   | Cost                |
| --------------------------- | ------------------- |
| Vapi orchestration          | $0.05/min           |
| Transcription (Deepgram)    | ~$0.01/min          |
| LLM (GPT-4)                 | ~$0.03-0.08/min     |
| TTS (ElevenLabs)            | ~$0.04/min          |
| Telephony (Twilio via Vapi) | ~$0.01/min          |
| **Total**                   | **~$0.15-0.20/min** |

**Cost increase**: ~5-6x higher per minute

**But consider:**

- Much better customer experience
- Faster development (no streaming infrastructure)
- Lower maintenance burden
- Premium voice quality
- Can pass costs to business customers ($99-299/mo plans)

---

## Phone Number Options for Businesses

### Option 1: Vapi-Provisioned Number (Simplest)

- Business gets a new number from Vapi
- Instant setup
- You manage via Vapi API

### Option 2: Call Forwarding (Easiest for Business)

- Business keeps existing number
- Sets up forwarding to Vapi number
- Works with any carrier
- Setup: 5 minutes

### Option 3: Number Porting (Cleanest)

- Transfer business's existing number to Vapi
- 2-4 weeks process
- Number becomes Vapi-managed

### Option 4: BYOC / SIP Trunk (Most Flexible)

- Business keeps their carrier
- SIP trunk connects to Vapi
- Technical setup required
- Best for enterprises

**Recommendation:** Offer Options 1 & 2 initially, add 3 & 4 later.

---

## Integration Architecture

### Components Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        VAPI.AI PLATFORM                         │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Phone Numbers ─── Assistant ─── Tools (webhooks to you) │  │
│  └──────────────────────────────────────────────────────────┘  │
└───────────────────────────────┬─────────────────────────────────┘
                                │ Webhooks
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                     VECTERAI API GATEWAY                        │
│  ┌───────────────┐  ┌───────────────┐  ┌──────────────────┐   │
│  │ Vapi Webhooks │  │ Appointments  │  │ Customers        │   │
│  │ Controller    │──│ Service       │──│ Service          │   │
│  └───────────────┘  └───────────────┘  └──────────────────┘   │
│           │                                     │              │
│           ▼                                     ▼              │
│  ┌───────────────┐                    ┌──────────────────┐    │
│  │ Vapi Service  │                    │ Database         │    │
│  │ (API calls)   │                    │ (PostgreSQL)     │    │
│  └───────────────┘                    └──────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

### How It Works

1. **Tenant Onboarding**
   - Create Vapi Assistant for tenant (via Vapi API)
   - Assign phone number (Vapi or import)
   - Configure tools (book appointment, check availability, etc.)
   - Store Vapi assistant ID in tenant record

2. **Incoming Call**
   - Customer calls → Vapi answers with assistant
   - Vapi handles STT, LLM, TTS
   - When action needed → Vapi calls your webhook (tool)

3. **Your Backend (Tools)**
   - Receive tool calls from Vapi
   - Execute business logic (check DB, book appointment)
   - Return result to Vapi
   - Vapi continues conversation with result

4. **Call Ends**
   - Vapi sends end-of-call report webhook
   - You store call record, transcript, analytics

---

## Database Schema Changes

### New Fields for Tenant Model

```prisma
model Tenant {
  // ... existing fields ...

  // Vapi Integration
  vapiAssistantId    String?  @map("vapi_assistant_id")
  vapiPhoneNumberId  String?  @map("vapi_phone_number_id")
  voiceProvider      String   @default("vapi") @map("voice_provider") // "vapi" | "twilio" | "none"
  voiceSettings      Json     @default("{}") @map("voice_settings")

  // Phone number configuration
  phoneNumberType    String?  @map("phone_number_type") // "vapi" | "forwarded" | "ported" | "byoc"
  originalPhoneNumber String? @map("original_phone_number") // Business's original number (if forwarding)
}
```

### New VapiCall Model

```prisma
model VapiCall {
  id              String   @id @default(uuid())
  tenantId        String   @map("tenant_id")
  customerId      String?  @map("customer_id")
  vapiCallId      String   @unique @map("vapi_call_id")
  phoneNumber     String   @map("phone_number")
  direction       String   // "inbound" | "outbound"
  status          String   // "ringing" | "in-progress" | "ended"
  startedAt       DateTime @map("started_at")
  endedAt         DateTime? @map("ended_at")
  durationSeconds Int?     @map("duration_seconds")
  endReason       String?  @map("end_reason")
  transcript      Json     @default("[]")
  summary         String?
  recordingUrl    String?  @map("recording_url")
  cost            Float?
  metadata        Json     @default("{}")
  createdAt       DateTime @default(now())

  tenant   Tenant    @relation(fields: [tenantId], references: [id])
  customer Customer? @relation(fields: [customerId], references: [id])

  @@index([tenantId])
  @@index([vapiCallId])
  @@map("vapi_calls")
}
```

---

## Vapi Assistant Configuration

### Per-Tenant Assistant Template

```json
{
  "name": "{{tenant.name}} AI Receptionist",
  "model": {
    "provider": "openai",
    "model": "gpt-4-turbo",
    "temperature": 0.7,
    "messages": [
      {
        "role": "system",
        "content": "You are Lucie, the AI receptionist for {{tenant.name}}. {{industry.systemPrompt}} Be helpful, professional, and friendly. {{tenant.customInstructions}}"
      }
    ],
    "tools": [
      // Defined below
    ]
  },
  "voice": {
    "provider": "elevenlabs",
    "voiceId": "{{tenant.voiceSettings.voiceId || 'XrExE9yKIg1WjnnlVkGX'}}",
    "stability": 0.5,
    "similarityBoost": 0.75
  },
  "transcriber": {
    "provider": "deepgram",
    "model": "nova-2",
    "language": "en"
  },
  "firstMessage": "Thank you for calling {{tenant.name}}. I'm Lucie, your AI assistant. How can I help you today?",
  "serverUrl": "https://your-api.com/api/vapi/webhook",
  "serverUrlSecret": "{{VAPI_WEBHOOK_SECRET}}"
}
```

### Tools (Functions) Configuration

```json
{
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "check_availability",
        "description": "Check available appointment slots for a specific date and service",
        "parameters": {
          "type": "object",
          "properties": {
            "date": {
              "type": "string",
              "description": "The date to check (YYYY-MM-DD format or natural language like 'tomorrow')"
            },
            "service": {
              "type": "string",
              "description": "The service type (e.g., 'dental cleaning', 'consultation')"
            }
          },
          "required": ["date"]
        }
      },
      "server": {
        "url": "https://your-api.com/api/vapi/tools/check-availability"
      }
    },
    {
      "type": "function",
      "function": {
        "name": "book_appointment",
        "description": "Book an appointment for the customer",
        "parameters": {
          "type": "object",
          "properties": {
            "date": { "type": "string" },
            "time": { "type": "string" },
            "service": { "type": "string" },
            "customer_name": { "type": "string" },
            "customer_phone": { "type": "string" },
            "notes": { "type": "string" }
          },
          "required": ["date", "time", "service"]
        }
      },
      "server": {
        "url": "https://your-api.com/api/vapi/tools/book-appointment"
      }
    },
    {
      "type": "function",
      "function": {
        "name": "cancel_appointment",
        "description": "Cancel an existing appointment",
        "parameters": {
          "type": "object",
          "properties": {
            "appointment_id": { "type": "string" },
            "customer_phone": { "type": "string" },
            "reason": { "type": "string" }
          }
        }
      },
      "server": {
        "url": "https://your-api.com/api/vapi/tools/cancel-appointment"
      }
    },
    {
      "type": "function",
      "function": {
        "name": "get_business_hours",
        "description": "Get business operating hours",
        "parameters": { "type": "object", "properties": {} }
      },
      "server": {
        "url": "https://your-api.com/api/vapi/tools/get-hours"
      }
    },
    {
      "type": "function",
      "function": {
        "name": "transfer_to_human",
        "description": "Transfer the call to a human staff member",
        "parameters": {
          "type": "object",
          "properties": {
            "reason": { "type": "string" },
            "urgency": { "type": "string", "enum": ["low", "medium", "high"] }
          }
        }
      },
      "server": {
        "url": "https://your-api.com/api/vapi/tools/transfer"
      }
    }
  ]
}
```

---

## API Endpoints to Create

### Vapi Service (`vapi.service.ts`)

```typescript
// Methods needed:
class VapiService {
  // Assistant management
  createAssistant(tenantId: string, config: AssistantConfig): Promise<string>;
  updateAssistant(assistantId: string, config: Partial<AssistantConfig>): Promise<void>;
  deleteAssistant(assistantId: string): Promise<void>;

  // Phone number management
  createPhoneNumber(assistantId: string): Promise<PhoneNumber>;
  importPhoneNumber(number: string, sipConfig: SipConfig): Promise<PhoneNumber>;
  assignAssistantToPhone(phoneId: string, assistantId: string): Promise<void>;

  // Call management
  makeOutboundCall(phoneNumberId: string, customerNumber: string): Promise<string>;
  getCallDetails(callId: string): Promise<CallDetails>;

  // Analytics
  getCallAnalytics(tenantId: string, dateRange: DateRange): Promise<Analytics>;
}
```

### Webhook Controller (`vapi-webhook.controller.ts`)

```typescript
@Controller('api/vapi')
export class VapiWebhookController {
  // Main webhook endpoint (receives all Vapi events)
  @Post('webhook')
  async handleWebhook(@Body() event: VapiEvent): Promise<any>

  // Tool endpoints
  @Post('tools/check-availability')
  async checkAvailability(@Body() toolCall: ToolCall): Promise<ToolResponse>

  @Post('tools/book-appointment')
  async bookAppointment(@Body() toolCall: ToolCall): Promise<ToolResponse>

  @Post('tools/cancel-appointment')
  async cancelAppointment(@Body() toolCall: ToolCall): Promise<ToolResponse>

  @Post('tools/get-hours')
  async getBusinessHours(@Body() toolCall: ToolCall): Promise<ToolResponse>

  @Post('tools/transfer')
  async transferToHuman(@Body() toolCall: ToolCall): Promise<ToolResponse>
}
```

---

## Implementation Phases

### Phase 1: Foundation (Week 1)

- [ ] Create VapiService with basic API integration
- [ ] Add Vapi-related fields to database schema
- [ ] Create basic webhook controller
- [ ] Test with hardcoded assistant (no tenant integration)

### Phase 2: Tool Integration (Week 2)

- [ ] Implement check_availability tool
- [ ] Implement book_appointment tool
- [ ] Implement cancel_appointment tool
- [ ] Implement get_business_hours tool
- [ ] Implement transfer_to_human tool
- [ ] Test full booking conversation flow

### Phase 3: Multi-Tenant (Week 3)

- [ ] Create assistant per tenant on signup
- [ ] Store Vapi IDs in tenant record
- [ ] Implement tenant context in webhook handlers
- [ ] Phone number provisioning per tenant
- [ ] Test with multiple tenants

### Phase 4: Phone Options (Week 4)

- [ ] Implement call forwarding instructions
- [ ] Implement BYOC/SIP trunk setup
- [ ] Create tenant onboarding wizard for phone setup
- [ ] Test all phone configuration options

### Phase 5: Migration & Polish (Week 5)

- [ ] Migrate existing tenants from Twilio to Vapi
- [ ] Keep Twilio as fallback option
- [ ] Add analytics dashboard
- [ ] Monitor and optimize

---

## Files to Create

```
apps/api-gateway/src/
├── vapi/
│   ├── vapi.module.ts
│   ├── vapi.service.ts              # Vapi API integration
│   ├── vapi-webhook.controller.ts   # Webhook handlers
│   ├── vapi-webhook.service.ts      # Webhook business logic
│   ├── vapi-tools.service.ts        # Tool implementations
│   ├── dto/
│   │   ├── vapi-event.dto.ts
│   │   ├── tool-call.dto.ts
│   │   └── assistant-config.dto.ts
│   └── interfaces/
│       ├── vapi-assistant.interface.ts
│       └── vapi-call.interface.ts
```

---

## Environment Variables

```env
# Vapi Configuration
VAPI_API_KEY="your-vapi-api-key"
VAPI_WEBHOOK_SECRET="your-webhook-secret"
VAPI_DEFAULT_VOICE_ID="XrExE9yKIg1WjnnlVkGX"  # ElevenLabs Matilda

# Feature flags
VOICE_PROVIDER="vapi"  # "vapi" | "twilio"
ENABLE_VAPI_OUTBOUND="true"
```

---

## Keeping Twilio as Fallback

The current Twilio integration should remain as:

1. **Fallback** if Vapi has issues
2. **SMS/WhatsApp** (Vapi is voice-only)
3. **Cheaper option** for price-sensitive customers

```typescript
// In tenant settings
{
  "voiceProvider": "vapi",     // or "twilio"
  "smsProvider": "twilio",     // Always Twilio for now
  "whatsappProvider": "twilio" // Always Twilio for now
}
```

---

## Risk Assessment

| Risk           | Mitigation                             |
| -------------- | -------------------------------------- |
| Vapi downtime  | Keep Twilio as fallback                |
| Higher costs   | Pass to customers in pricing           |
| API changes    | Version-lock Vapi API                  |
| Vendor lock-in | Abstract behind VoiceService interface |
| Data privacy   | Vapi is SOC2/HIPAA compliant           |

---

## Success Metrics

- **Response latency**: < 600ms (from Vapi)
- **Customer satisfaction**: Track call ratings
- **Booking conversion**: Compare to Twilio baseline
- **Support tickets**: Should decrease with better UX

---

## Next Steps

1. **Get Vapi API key** from https://vapi.ai
2. **Review this plan** and approve approach
3. **Begin Phase 1** implementation

---

## Sources

- [Vapi Documentation](https://docs.vapi.ai)
- [Vapi Pricing](https://vapi.ai/pricing)
- [Vapi SIP Trunking](https://docs.vapi.ai/advanced/sip/sip-trunk)
- [Vapi Server Events](https://docs.vapi.ai/server-url/events)
- [Vapi Tools](https://docs.vapi.ai/tools)
- [Vapi Express Starter](https://github.com/VapiAI/vapi-express-starter)
