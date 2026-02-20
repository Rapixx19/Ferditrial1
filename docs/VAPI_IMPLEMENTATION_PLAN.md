# VECTERAI Vapi.ai Implementation Plan

## Executive Summary

This document provides a detailed, step-by-step implementation plan for integrating Vapi.ai into VECTERAI. The integration will run alongside the existing Twilio implementation, allowing tenants to choose their voice provider.

---

## Current Architecture Analysis

### Existing Voice Flow (Twilio)

```
Customer Call → Twilio → /webhooks/voice/inbound → AI Analysis → TwiML Response
                                    ↓
                              Database Records:
                              - Call (twilioCallSid)
                              - Interaction
                              - CustomerContext
```

### Key Files Involved:

| File                     | Purpose                               | Lines |
| ------------------------ | ------------------------------------- | ----- |
| `webhooks.controller.ts` | Route definitions for Twilio webhooks | 157   |
| `webhooks.service.ts`    | Business logic for call handling      | 893   |
| `twilio.service.ts`      | Twilio API wrapper                    | 128   |
| `n8n.service.ts`         | Workflow automation triggers          | 239   |
| `schema.prisma`          | Database models                       | 430   |

### N8n Workflows Already Created:

1. `inbound-call-handler.json` - Process incoming calls
2. `appointment-reminder.json` - Send reminders
3. `call-ended-crm-sync.json` - Sync call data to CRM
4. `escalation-alert.json` - Alert on escalations
5. `follow-up-manager.json` - Track follow-ups
6. `voicemail-processor.json` - Handle voicemails

---

## Vapi.ai Integration Architecture

### How Vapi Works

```
Customer Call → Vapi Phone Number → Vapi AI Assistant
                                          ↓
                              [Real-time STT + LLM + TTS]
                                          ↓
                              Tool Call (function) → Your API
                                          ↓
                              Your API responds with data
                                          ↓
                              Vapi continues conversation
                                          ↓
                              Call ends → Vapi sends webhook
                                          ↓
                              Your API stores call record
```

### Vapi vs Current Twilio Flow

| Aspect             | Current (Twilio)  | Proposed (Vapi)     |
| ------------------ | ----------------- | ------------------- |
| Speech-to-Text     | Twilio (gather)   | Deepgram via Vapi   |
| LLM Processing     | Your Server       | Vapi (GPT-4/Claude) |
| Text-to-Speech     | Amazon Polly      | ElevenLabs via Vapi |
| Latency            | 1-2 seconds       | <600ms              |
| Your Server's Role | All orchestration | Tools only          |

---

## Database Schema Changes

### New Fields for Tenant Model

```prisma
// Add to Tenant model in schema.prisma
model Tenant {
  // ... existing fields ...

  // Vapi Integration
  vapiAssistantId    String?  @map("vapi_assistant_id")
  vapiPhoneNumberId  String?  @map("vapi_phone_number_id")
  voiceProvider      String   @default("twilio") @map("voice_provider") // "vapi" | "twilio"
}
```

### New Fields for Call Model

```prisma
// Add to Call model in schema.prisma
model Call {
  // ... existing fields ...

  // Vapi fields
  vapiCallId         String?  @unique @map("vapi_call_id")
  voiceProvider      String?  @map("voice_provider") // "vapi" | "twilio"
}
```

### New VapiCall Model (Optional - for detailed Vapi data)

```prisma
model VapiCall {
  id              String   @id @default(uuid()) @db.Uuid
  callId          String   @unique @map("call_id") @db.Uuid
  vapiCallId      String   @unique @map("vapi_call_id")
  assistantId     String   @map("assistant_id")
  transcript      Json     @default("[]") // Full transcript array
  messages        Json     @default("[]") // LLM messages
  toolCalls       Json     @default("[]") // Tool invocations
  cost            Decimal? @db.Decimal(10, 4)
  endReason       String?  @map("end_reason")
  summary         String?
  metadata        Json     @default("{}")
  createdAt       DateTime @default(now()) @map("created_at")

  call Call @relation(fields: [callId], references: [id], onDelete: Cascade)

  @@map("vapi_calls")
}
```

---

## Implementation Phases

### Phase 1: Foundation (Database + Service)

#### 1.1 Database Migration

Create migration to add Vapi fields:

```sql
-- Migration: add_vapi_fields
ALTER TABLE tenants ADD COLUMN vapi_assistant_id VARCHAR(255);
ALTER TABLE tenants ADD COLUMN vapi_phone_number_id VARCHAR(255);
ALTER TABLE tenants ADD COLUMN voice_provider VARCHAR(20) DEFAULT 'twilio';

ALTER TABLE calls ADD COLUMN vapi_call_id VARCHAR(255) UNIQUE;
ALTER TABLE calls ADD COLUMN voice_provider VARCHAR(20);
```

#### 1.2 VapiService

Create `apps/api-gateway/src/vapi/vapi.service.ts`:

```typescript
@Injectable()
export class VapiService {
  // Assistant Management
  createAssistant(tenantId: string, config: VapiAssistantConfig): Promise<string>;
  updateAssistant(assistantId: string, updates: Partial<VapiAssistantConfig>): Promise<void>;
  deleteAssistant(assistantId: string): Promise<void>;
  getAssistant(assistantId: string): Promise<VapiAssistant>;

  // Phone Number Management
  listPhoneNumbers(): Promise<VapiPhoneNumber[]>;
  buyPhoneNumber(areaCode?: string): Promise<VapiPhoneNumber>;
  assignAssistantToPhone(phoneNumberId: string, assistantId: string): Promise<void>;

  // Call Management
  createOutboundCall(
    phoneNumberId: string,
    customerNumber: string,
    assistantId: string,
  ): Promise<string>;
  getCall(callId: string): Promise<VapiCallDetails>;
  listCalls(filters: VapiCallFilters): Promise<VapiCallDetails[]>;

  // Webhook Verification
  verifyWebhookSignature(payload: string, signature: string): boolean;
}
```

---

### Phase 2: Vapi Webhook Handlers

#### 2.1 Webhook Controller

Create `apps/api-gateway/src/vapi/vapi-webhook.controller.ts`:

```typescript
@Controller('webhooks/vapi')
export class VapiWebhookController {
  // Main server URL endpoint (receives all Vapi events)
  @Post()
  async handleServerEvent(@Body() event: VapiServerEvent): Promise<VapiResponse>

  // Tool-specific endpoints (Vapi calls these for function execution)
  @Post('tools/check-availability')
  async checkAvailability(@Body() toolCall: VapiToolCall): Promise<VapiToolResponse>

  @Post('tools/book-appointment')
  async bookAppointment(@Body() toolCall: VapiToolCall): Promise<VapiToolResponse>

  @Post('tools/cancel-appointment')
  async cancelAppointment(@Body() toolCall: VapiToolCall): Promise<VapiToolResponse>

  @Post('tools/get-business-hours')
  async getBusinessHours(@Body() toolCall: VapiToolCall): Promise<VapiToolResponse>

  @Post('tools/transfer-to-human')
  async transferToHuman(@Body() toolCall: VapiToolCall): Promise<VapiToolResponse>

  @Post('tools/get-customer-info')
  async getCustomerInfo(@Body() toolCall: VapiToolCall): Promise<VapiToolResponse>
}
```

#### 2.2 Vapi Server Events

Handle these Vapi server URL events:

| Event                | When Triggered       | Action                        |
| -------------------- | -------------------- | ----------------------------- |
| `assistant-request`  | Call starts          | Return assistant config       |
| `function-call`      | Tool invoked         | Execute tool, return result   |
| `status-update`      | Call status changes  | Update Call record            |
| `end-of-call-report` | Call ends            | Store transcript, trigger n8n |
| `transcript`         | Real-time transcript | Update live transcript        |
| `hang`               | Call ends            | Cleanup                       |

---

### Phase 3: Tool Service (Function Calling)

#### 3.1 VapiToolsService

Create `apps/api-gateway/src/vapi/vapi-tools.service.ts`:

```typescript
@Injectable()
export class VapiToolsService {
  /**
   * Check appointment availability
   * Called when Vapi AI needs to check available slots
   */
  async checkAvailability(
    tenantId: string,
    date: string,
    service?: string,
  ): Promise<{ available: boolean; slots: string[]; message: string }>;

  /**
   * Book an appointment
   * Called when customer confirms booking
   */
  async bookAppointment(
    tenantId: string,
    customerId: string,
    data: {
      date: string;
      time: string;
      service: string;
      customerName?: string;
      customerPhone: string;
      notes?: string;
    },
  ): Promise<{ success: boolean; appointmentId?: string; message: string }>;

  /**
   * Cancel an appointment
   */
  async cancelAppointment(
    tenantId: string,
    appointmentId?: string,
    customerPhone?: string,
  ): Promise<{ success: boolean; message: string }>;

  /**
   * Get business hours
   */
  async getBusinessHours(tenantId: string): Promise<{ hours: BusinessHours; message: string }>;

  /**
   * Transfer call to human
   * Returns transfer destination for Vapi
   */
  async initiateTransfer(
    tenantId: string,
    reason: string,
    urgency: 'low' | 'medium' | 'high',
  ): Promise<{ transferNumber: string; message: string }>;

  /**
   * Get customer info from phone number
   */
  async getCustomerInfo(
    tenantId: string,
    phoneNumber: string,
  ): Promise<{ customer: CustomerInfo | null; message: string }>;
}
```

---

### Phase 4: Assistant Configuration

#### 4.1 Per-Tenant Assistant Template

When a tenant enables Vapi, create assistant with this config:

```typescript
const createAssistantConfig = (tenant: Tenant, industry?: Industry) => ({
  name: `${tenant.name} AI Receptionist`,

  model: {
    provider: 'openai',
    model: 'gpt-4-turbo',
    temperature: 0.7,
    messages: [
      {
        role: 'system',
        content: buildSystemPrompt(tenant, industry),
      },
    ],
  },

  voice: {
    provider: 'elevenlabs',
    voiceId: tenant.settings?.voiceId || 'XrExE9yKIg1WjnnlVkGX', // Matilda
    stability: 0.5,
    similarityBoost: 0.75,
  },

  transcriber: {
    provider: 'deepgram',
    model: 'nova-2',
    language: 'en',
  },

  firstMessage: buildFirstMessage(tenant),

  serverUrl: `${process.env.API_BASE_URL}/webhooks/vapi`,
  serverUrlSecret: process.env.VAPI_WEBHOOK_SECRET,

  // Tool definitions
  tools: buildToolDefinitions(tenant),
});
```

#### 4.2 Tool Definitions for Vapi

```typescript
const buildToolDefinitions = (tenant: Tenant) => [
  {
    type: 'function',
    function: {
      name: 'check_availability',
      description: 'Check available appointment slots for a specific date',
      parameters: {
        type: 'object',
        properties: {
          date: {
            type: 'string',
            description: 'Date to check (YYYY-MM-DD or natural language)',
          },
          service: {
            type: 'string',
            description: 'Service type (optional)',
          },
        },
        required: ['date'],
      },
    },
    server: {
      url: `${process.env.API_BASE_URL}/webhooks/vapi/tools/check-availability`,
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_appointment',
      description: 'Book an appointment for the customer',
      parameters: {
        type: 'object',
        properties: {
          date: { type: 'string' },
          time: { type: 'string' },
          service: { type: 'string' },
          customer_name: { type: 'string' },
          notes: { type: 'string' },
        },
        required: ['date', 'time', 'service'],
      },
    },
    server: {
      url: `${process.env.API_BASE_URL}/webhooks/vapi/tools/book-appointment`,
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_appointment',
      description: 'Cancel an existing appointment',
      parameters: {
        type: 'object',
        properties: {
          appointment_id: { type: 'string' },
          reason: { type: 'string' },
        },
      },
    },
    server: {
      url: `${process.env.API_BASE_URL}/webhooks/vapi/tools/cancel-appointment`,
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_business_hours',
      description: 'Get the business operating hours',
      parameters: { type: 'object', properties: {} },
    },
    server: {
      url: `${process.env.API_BASE_URL}/webhooks/vapi/tools/get-business-hours`,
    },
  },
  {
    type: 'function',
    function: {
      name: 'transfer_to_human',
      description: 'Transfer the call to a human staff member',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string' },
          urgency: { type: 'string', enum: ['low', 'medium', 'high'] },
        },
      },
    },
    server: {
      url: `${process.env.API_BASE_URL}/webhooks/vapi/tools/transfer-to-human`,
    },
  },
];
```

---

### Phase 5: N8n Integration

#### 5.1 Update N8nService Events

Add Vapi-specific events to `n8n.service.ts`:

```typescript
static readonly EVENTS = {
  // Existing events...

  // Vapi-specific events
  VAPI_CALL_STARTED: 'vapi.call.started',
  VAPI_CALL_ENDED: 'vapi.call.ended',
  VAPI_TOOL_CALLED: 'vapi.tool.called',
  VAPI_TRANSFER_INITIATED: 'vapi.transfer.initiated',
};
```

#### 5.2 Vapi Call Event Methods

Add to N8nService:

```typescript
async triggerVapiCallStarted(
  tenantId: string,
  callData: {
    vapiCallId: string;
    customerPhone: string;
    assistantId: string;
  },
  webhookUrl: string,
): Promise<boolean>

async triggerVapiCallEnded(
  tenantId: string,
  callData: {
    vapiCallId: string;
    customerPhone: string;
    duration: number;
    transcript: string;
    summary: string;
    cost: number;
    endReason: string;
    toolCalls: ToolCall[];
  },
  webhookUrl: string,
): Promise<boolean>
```

#### 5.3 N8n Workflow for Vapi

Create `infrastructure/n8n-workflows/vapi-call-handler.json`:

```json
{
  "name": "VECTERAI - Vapi Call Handler",
  "nodes": [
    {
      "name": "Webhook",
      "type": "n8n-nodes-base.webhook",
      "parameters": {
        "httpMethod": "POST",
        "path": "vapi-call-event"
      }
    },
    {
      "name": "Route Event",
      "type": "n8n-nodes-base.switch",
      "parameters": {
        "rules": [
          { "value": "vapi.call.started" },
          { "value": "vapi.call.ended" },
          { "value": "vapi.tool.called" }
        ]
      }
    },
    {
      "name": "Process Call Ended",
      "type": "n8n-nodes-base.code",
      "parameters": {
        "jsCode": "// Extract transcript, trigger CRM sync, etc."
      }
    }
  ]
}
```

---

## File Structure

```
apps/api-gateway/src/
├── vapi/
│   ├── vapi.module.ts              # NestJS module
│   ├── vapi.service.ts             # Vapi API client
│   ├── vapi-webhook.controller.ts  # Webhook endpoints
│   ├── vapi-webhook.service.ts     # Webhook business logic
│   ├── vapi-tools.service.ts       # Tool implementations
│   ├── vapi-assistant.service.ts   # Assistant management
│   ├── dto/
│   │   ├── vapi-event.dto.ts       # Server event DTOs
│   │   ├── vapi-tool-call.dto.ts   # Tool call DTOs
│   │   └── vapi-assistant.dto.ts   # Assistant config DTOs
│   └── interfaces/
│       ├── vapi-assistant.interface.ts
│       ├── vapi-call.interface.ts
│       └── vapi-tool.interface.ts
```

---

## Environment Variables

Add to `.env`:

```env
# -----------------------------------------------------------------------------
# Vapi.ai Configuration
# -----------------------------------------------------------------------------
VAPI_API_KEY="your-vapi-api-key"
VAPI_WEBHOOK_SECRET="your-webhook-secret"
VAPI_DEFAULT_VOICE_ID="XrExE9yKIg1WjnnlVkGX"

# Feature flag for Vapi
FEATURE_VAPI="true"

# Public API URL (for Vapi to call back)
API_BASE_URL="https://your-public-url.com"
```

---

## Implementation Order

### Step 1: Database Schema Update

1. Update `schema.prisma` with new fields
2. Run `npx prisma migrate dev --name add_vapi_fields`
3. Generate new Prisma client

### Step 2: Create VapiService

1. Create `vapi/vapi.service.ts`
2. Implement Vapi API wrapper methods
3. Add to IntegrationsModule

### Step 3: Create Webhook Handlers

1. Create `vapi/vapi-webhook.controller.ts`
2. Create `vapi/vapi-webhook.service.ts`
3. Handle all Vapi server events

### Step 4: Create Tools Service

1. Create `vapi/vapi-tools.service.ts`
2. Implement all tool functions
3. Connect to existing AppointmentsService

### Step 5: Create Vapi Module

1. Create `vapi/vapi.module.ts`
2. Import into AppModule
3. Configure routes

### Step 6: Update N8n Integration

1. Add Vapi events to N8nService
2. Create Vapi-specific workflow
3. Test webhook triggers

### Step 7: Testing

1. Create test tenant with Vapi enabled
2. Test inbound call flow
3. Test all tool functions
4. Verify n8n workflow triggers

---

## N8n Workflow Connections

### How Vapi Connects to N8n:

```
Vapi Call Event → VapiWebhookService → N8nService.triggerVapiCallEnded()
                                              ↓
                                       WebhookConfig lookup (per tenant)
                                              ↓
                                       POST to n8n webhook URL
                                              ↓
                                       n8n workflow executes
```

### Events Sent to N8n:

| Event                 | Trigger         | Data Included                            |
| --------------------- | --------------- | ---------------------------------------- |
| `vapi.call.started`   | Call begins     | vapiCallId, customerPhone, tenantId      |
| `vapi.call.ended`     | Call ends       | Full transcript, summary, cost, duration |
| `appointment.created` | Booking made    | appointmentId, customer, service, time   |
| `escalation.required` | Transfer needed | reason, urgency, customerContext         |

---

## Keeping Twilio as Fallback

The system will support both providers simultaneously:

```typescript
// In WebhooksService or a new VoiceService
async handleIncomingCall(phoneNumber: string) {
  const tenant = await this.findTenantByPhone(phoneNumber);

  if (tenant.voiceProvider === 'vapi') {
    // Vapi handles everything - nothing to do here
    // (Vapi's phone number receives the call directly)
    return;
  }

  // Existing Twilio flow
  return this.handleTwilioCall(tenant);
}
```

### Provider Selection Per Tenant:

```typescript
// Tenant settings
{
  "voiceProvider": "vapi",      // or "twilio"
  "smsProvider": "twilio",      // SMS still via Twilio
  "whatsappProvider": "twilio"  // WhatsApp still via Twilio
}
```

---

## Security Considerations

1. **Webhook Signature Verification**: Verify `x-vapi-signature` header
2. **Tool Authentication**: Include tenant context in tool calls
3. **Phone Number Validation**: Ensure phone belongs to tenant
4. **Rate Limiting**: Limit tool calls per tenant

---

## Cost Tracking

Add cost tracking for Vapi calls:

```typescript
// In Call model or separate VapiCall model
{
  cost: 0.15,           // Vapi cost per minute
  durationSeconds: 180, // 3 minutes
  totalCost: 0.45       // Calculated cost
}
```

---

## Rollback Plan

If Vapi integration fails:

1. Set `FEATURE_VAPI=false` in `.env`
2. Change tenant's `voiceProvider` back to "twilio"
3. Existing Twilio flow continues to work

---

## Next Steps

1. **Get Vapi API Key**: Sign up at https://vapi.ai
2. **Configure Public URL**: Set up ngrok or deploy to public server
3. **Begin Implementation**: Start with Phase 1 (Database + Service)

---

## References

- [Vapi Documentation](https://docs.vapi.ai)
- [Vapi Server URL Events](https://docs.vapi.ai/server-url/events)
- [Vapi Tools/Functions](https://docs.vapi.ai/tools)
- [Vapi Assistants API](https://docs.vapi.ai/assistants)
