# VECTERAI - Cursor Implementation Plan

## What We Can Build Right Now (No Design Decisions Needed)

This plan focuses on backend code, API enhancements, and infrastructure that can be implemented immediately without waiting for UI/UX decisions.

---

## Priority 1: Critical Backend Gaps

### 1.1 Add More Industries (30 min)

**Status:** ✅ COMPLETED
**Why:** More industries = more market coverage

Added these industries to the seed script:

- [x] Restaurant/Cafe
- [x] Fitness/Gym
- [x] Real Estate
- [x] Legal Services
- [x] Veterinary Clinic
- [x] Photography Studio
- [x] Tutoring/Education
- [x] Plumbing/HVAC
- [x] Cleaning Services
- [x] Accounting/Tax

**Total: 15 industries with 84 knowledge entries**

### 1.2 Appointment Reminders System (2-3 hours)

**Status:** ✅ COMPLETED
**Why:** Core business feature for reducing no-shows

Already implemented in `apps/api-gateway/src/scheduler/`:

- [x] `AppointmentReminderService` with cron job
- [x] Checks upcoming appointments every 15 minutes
- [x] Sends reminders 24 hours before appointment
- [x] Supports n8n integration for multi-channel delivery (SMS, WhatsApp, Email)
- [x] Tracks reminder status in database

### 1.3 WhatsApp AI Integration (2-3 hours)

**Status:** ✅ COMPLETED
**Why:** WhatsApp is huge for appointments

Created `apps/api-gateway/src/whatsapp/` module:

- [x] `WhatsAppService` - Full conversation handling with AI
- [x] `WhatsAppConversationService` - Multi-turn state management
- [x] Full booking flow via WhatsApp (date/time parsing, confirmation)
- [x] Message history stored in database
- [x] Commands: BOOK, CANCEL, CHANGE, HOURS, PRICES, STATUS

**Files created:**

- `apps/api-gateway/src/whatsapp/whatsapp.module.ts`
- `apps/api-gateway/src/whatsapp/whatsapp.service.ts`
- `apps/api-gateway/src/whatsapp/whatsapp-conversation.service.ts`

### 1.4 Outbound Call Initiation (1-2 hours)

**Status:** Not implemented
**Why:** Enables appointment confirmations, follow-ups

- [ ] Add Vapi outbound call API integration
- [ ] Create endpoint `POST /api/tenants/:id/calls/outbound`
- [ ] Support callback scheduling
- [ ] Track outbound call records

---

## Priority 2: API Enhancements

### 2.1 Analytics Endpoints (2-3 hours)

**Status:** ✅ COMPLETED
**Why:** Business owners need metrics

Created analytics module with:

- [x] `GET /analytics/tenants/:id/calls` - Call volume, duration, outcomes
- [x] `GET /analytics/tenants/:id/appointments` - Booking rates, no-shows
- [x] `GET /analytics/tenants/:id/customers` - New vs returning
- [x] `GET /analytics/tenants/:id/costs` - Vapi costs per tenant
- [x] `GET /analytics/tenants/:id/dashboard` - Summary dashboard
- [x] Support date range filtering

**Files created:**

- `apps/api-gateway/src/analytics/analytics.module.ts`
- `apps/api-gateway/src/analytics/analytics.service.ts`
- `apps/api-gateway/src/analytics/analytics.controller.ts`
- `apps/api-gateway/src/analytics/dto/analytics.dto.ts`

### 2.2 Bulk Operations (1-2 hours)

**Status:** Only single-record CRUD
**Why:** Admin efficiency

- [ ] `POST /customers/bulk` - Import customers
- [ ] `DELETE /appointments/bulk` - Cancel multiple
- [ ] `POST /services/bulk` - Import services

### 2.3 Search & Filtering (1-2 hours)

**Status:** Basic list endpoints
**Why:** Better data access

Enhance existing endpoints:

- [ ] Full-text search on customers (name, phone, email)
- [ ] Advanced appointment filters (date range, status, service)
- [ ] Call search by transcript content

### 2.4 Webhook Outbound System (2 hours)

**Status:** ✅ COMPLETED
**Why:** Third-party integrations

Created `apps/api-gateway/src/webhooks-outbound/` module:

- [x] `WebhooksOutboundService` - Event delivery with retry logic
- [x] Events: call.started, call.ended, appointment.created/updated/cancelled/confirmed, customer.created, message.received/sent
- [x] Exponential backoff retry (1s, 5s, 30s)
- [x] HMAC SHA-256 signature verification
- [x] Convenience methods for common events

**Files created:**

- `apps/api-gateway/src/webhooks-outbound/webhooks-outbound.module.ts`
- `apps/api-gateway/src/webhooks-outbound/webhooks-outbound.service.ts`

---

## Priority 3: Testing & Quality

### 3.1 Unit Tests for Services (3-4 hours)

**Status:** ✅ COMPLETED
**Why:** Code reliability

Created unit tests with **64 passing tests**:

- [x] `appointments.service.spec.ts` - CRUD, availability, status transitions, overlap detection
- [x] `webhooks-outbound.service.spec.ts` - Event delivery, HMAC signatures, retry logic
- [x] `whatsapp-conversation.service.spec.ts` - State management, date/time parsing

**Files created:**

- `apps/api-gateway/src/appointments/appointments.service.spec.ts`
- `apps/api-gateway/src/webhooks-outbound/webhooks-outbound.service.spec.ts`
- `apps/api-gateway/src/whatsapp/whatsapp-conversation.service.spec.ts`

**Test configuration:**

- `apps/api-gateway/jest.config.ts`
- `apps/api-gateway/tsconfig.spec.json`
- `jest.preset.js` (workspace root)

Run tests with: `npx nx test api-gateway`

### 3.2 Integration Tests (2-3 hours)

**Status:** Not implemented
**Why:** API reliability

- [ ] Auth flow tests (login, register, refresh)
- [ ] Appointment booking flow
- [ ] Vapi webhook processing

### 3.3 API Documentation (2 hours)

**Status:** No OpenAPI spec
**Why:** Developer experience

- [ ] Add Swagger/OpenAPI decorators to controllers
- [ ] Generate API documentation
- [ ] Add request/response examples

---

## Priority 4: Performance & Reliability

### 4.1 Rate Limiting (1 hour)

**Status:** ✅ COMPLETED
**Why:** Prevent abuse

- [x] Added `@nestjs/throttler`
- [x] Three rate limit tiers: short (10/sec), medium (100/min), long (1000/hour)
- [x] `ThrottlerBehindProxyGuard` for accurate IP detection behind proxies

**Files created:**

- `apps/api-gateway/src/common/guards/throttler-behind-proxy.guard.ts`

### 4.2 Request Validation (1 hour)

**Status:** Basic DTOs
**Why:** Data integrity

- [ ] Add more comprehensive DTO validation
- [ ] Phone number format validation
- [ ] Date/time validation helpers

### 4.3 Error Handling Standardization (1-2 hours)

**Status:** ✅ COMPLETED
**Why:** Better debugging, client handling

- [x] `AllExceptionsFilter` - Global exception filter
- [x] `StandardErrorResponse` - Consistent error format
- [x] `ErrorCodes` - Categorized codes (AUTH, VAL, RES, BUS, EXT, RATE, ERR)
- [x] `BusinessException` classes for domain-specific errors

**Files created:**

- `apps/api-gateway/src/common/filters/http-exception.filter.ts`
- `apps/api-gateway/src/common/exceptions/business.exception.ts`

### 4.4 Logging Enhancement (1 hour)

**Status:** Basic Logger
**Why:** Debugging, monitoring

- [ ] Add request correlation IDs
- [ ] Structure logs as JSON
- [ ] Add performance timing logs

---

## Priority 5: Data & Seeding

### 5.1 Demo Data Seed (1-2 hours)

**Status:** ✅ COMPLETED
**Why:** Testing, demos

Created `packages/database/prisma/seed-demo-data.ts`:

- [x] Created realistic demo tenant "Bella's Hair Studio"
- [x] Added 4 staff members with specialties
- [x] Added 10 services with pricing
- [x] Added 15 sample customers
- [x] Added 95 appointments (75 past, 20 future)
- [x] Added 50 call records with costs and transcripts

Run with: `npx ts-node prisma/seed-demo-data.ts`

### 5.2 Industry Knowledge Expansion (2 hours)

**Status:** ✅ COMPLETED (as part of 1.1)
**Why:** Better AI responses

- [x] 15 industries now with 5-6 FAQs each
- [x] Each industry has terminology definitions
- [x] Each industry has compliance rules
- [x] Each industry has call flow configuration

**Total: 84 knowledge entries across 15 industries**

---

## Implementation Order (Recommended)

### Session 1 ✅ COMPLETED

1. ✅ Add more industries (30 min)
2. ✅ Create analytics endpoints (2 hours)
3. ✅ Add demo data seed (30 min)

### Session 2 ✅ COMPLETED

1. ✅ Appointment reminders system (already existed)
2. ✅ Rate limiting (30 min)
3. ✅ Error handling standardization (30 min)

### Session 3 ✅ COMPLETED

1. ✅ WhatsApp AI integration (2 hours)
2. ✅ Webhook outbound system (1 hour)

### Session 4 (Testing - 3-4 hours) - NEXT

1. Unit tests for core services (3 hours)
2. Integration tests (1 hour)

---

## Quick Wins (Can Do in 15-30 min each)

- [ ] Add phone number validation helper
- [ ] Add date parsing utility for natural language
- [ ] Create health check for all services
- [ ] Add version endpoint
- [ ] Add tenant usage stats endpoint
- [ ] Create backup/export endpoint for tenant data

---

## Files to Create

```
apps/api-gateway/src/
├── analytics/
│   ├── analytics.module.ts
│   ├── analytics.controller.ts
│   └── analytics.service.ts
├── reminders/
│   ├── reminders.module.ts
│   ├── reminders.service.ts
│   └── reminders.cron.ts
├── webhooks-outbound/
│   ├── webhooks-outbound.module.ts
│   └── webhooks-outbound.service.ts
├── common/
│   ├── filters/
│   │   └── http-exception.filter.ts
│   ├── interceptors/
│   │   └── logging.interceptor.ts
│   └── utils/
│       ├── phone.util.ts
│       └── date.util.ts
└── __tests__/
    ├── appointments.service.spec.ts
    ├── auth.service.spec.ts
    └── vapi-webhook.service.spec.ts
```

---

## What NOT to Do Yet (Needs Decisions)

- ❌ Dashboard UI (needs design)
- ❌ Component library setup (needs framework choice)
- ❌ Real-time Socket.io (needs frontend first)
- ❌ CRM integrations (needs customer input on which CRMs)
- ❌ Multi-language (needs translation strategy)

---

## Ready to Start?

Pick any item from Priority 1 or 2 and say "implement [item name]" and I'll build it.

**Suggested first task:** "Add more industries" or "Create analytics endpoints"
