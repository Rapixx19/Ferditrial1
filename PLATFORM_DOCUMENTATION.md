# VECTERAI Platform Documentation

> **Version:** 1.0.0
> **Last Updated:** January 2026
> **Status:** Production-Ready

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Authentication & Security](#1-authentication--security)
4. [Multi-Tenant Business Management](#2-multi-tenant-business-management)
5. [Customer Management](#3-customer-management)
6. [Appointment Scheduling](#4-appointment-scheduling)
7. [AI Voice Assistant (VAPI)](#5-ai-voice-assistant-vapi-integration)
8. [Communications](#6-communications)
9. [Billing & Payments](#7-billing--payments-stripe)
10. [CRM Integrations](#8-crm-integrations)
11. [Lead & Pipeline Management](#9-lead--pipeline-management)
12. [Customer Segmentation](#10-customer-segmentation)
13. [Analytics & Reporting](#11-analytics--reporting)
14. [Webhooks & Integrations](#12-webhooks--integrations)
15. [Knowledge Base](#13-knowledge-base)
16. [Real-Time Features](#14-real-time-features)
17. [File Storage](#15-file-storage)
18. [Customer Context](#16-customer-context-unified-view)
19. [Technical Architecture](#technical-architecture)
20. [API Reference](#api-reference)
21. [Database Schema](#database-schema)
22. [Getting Started](#getting-started)

---

## Overview

VECTERAI is an **AI-powered voice receptionist and business management platform** that enables businesses to automate customer interactions, manage appointments, track communications, and analyze performance.

### Key Capabilities

- 🤖 AI-powered voice receptionist (Vapi.ai)
- 🏢 Multi-tenant business management
- 👥 Customer relationship management
- 📅 Appointment scheduling with automation
- 💬 Multi-channel communications (SMS, WhatsApp, Email)
- 💳 Payment processing (Stripe)
- 🔗 CRM integrations (HubSpot, Salesforce, Zoho, Pipedrive)
- 📊 Lead/pipeline management
- 🎯 Customer segmentation
- 📈 Comprehensive analytics
- ⚡ Real-time updates via WebSocket
- 📝 Full audit trail
- 🔒 Enterprise security (MFA, RBAC, encryption)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND APPS                            │
├─────────────────────────────────────────────────────────────────┤
│  Business Dashboard (Next.js)  │  Admin Dashboard (Next.js)    │
│  - Customer management         │  - Platform management         │
│  - Appointments                │  - Tenant management           │
│  - Calls & Messages            │  - User management             │
│  - Analytics                   │  - System health               │
│  - Settings & Billing          │                                │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      API GATEWAY (NestJS)                       │
├─────────────────────────────────────────────────────────────────┤
│  Auth │ Tenants │ Customers │ Appointments │ Calls │ Messages  │
│  Leads │ Pipelines │ Segments │ Analytics │ Billing │ Webhooks │
│  CRM Integrations │ Knowledge Base │ Notifications │ Storage   │
└─────────────────────────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  PostgreSQL   │     │     Redis       │     │   External APIs │
│  (Database)   │     │  (Cache/Queue)  │     │  Vapi, Twilio,  │
│               │     │                 │     │  Stripe, CRMs   │
└───────────────┘     └─────────────────┘     └─────────────────┘
```

### Tech Stack

| Layer            | Technology                                     |
| ---------------- | ---------------------------------------------- |
| **Frontend**     | Next.js 16, React 19, TypeScript, Tailwind CSS |
| **Backend**      | NestJS, Node.js, TypeScript                    |
| **Database**     | PostgreSQL, Prisma ORM                         |
| **Cache**        | Redis                                          |
| **Auth**         | JWT, TOTP MFA, bcrypt                          |
| **Real-time**    | Socket.io                                      |
| **File Storage** | S3/MinIO                                       |

---

## 1. Authentication & Security

### Features

| Feature                     | Description                                                   |
| --------------------------- | ------------------------------------------------------------- |
| **JWT Authentication**      | Stateless token-based login with access/refresh tokens        |
| **Multi-Factor Auth (MFA)** | TOTP-based 2FA with QR code setup, recovery codes             |
| **Account Lockout**         | 5 failed attempts → 15 minute lockout                         |
| **Password Reset**          | Email-based password recovery with secure tokens              |
| **Role-Based Access**       | 3 roles: `platform_admin`, `business_owner`, `business_staff` |
| **Session Management**      | Logout from single device or all devices                      |
| **Audit Logging**           | All actions logged with user, IP, timestamp, duration         |

### API Endpoints

```
POST   /auth/login           - Authenticate user, return tokens or MFA challenge
POST   /auth/register        - Register new account
POST   /auth/refresh         - Refresh access token
GET    /auth/me              - Get current user profile
POST   /auth/logout          - Logout from current device
POST   /auth/logout-all      - Logout from all devices
POST   /auth/forgot-password - Initiate password reset
POST   /auth/reset-password  - Complete password reset
```

### MFA Endpoints

```
GET    /mfa/status           - Check MFA status
POST   /mfa/setup/initiate   - Start MFA setup (returns QR code)
POST   /mfa/setup/verify     - Verify and enable MFA
POST   /mfa/disable          - Disable MFA
POST   /mfa/challenge/verify - Verify MFA during login
POST   /mfa/recovery-codes   - Regenerate recovery codes
```

### Security Headers

- Helmet.js security headers
- CORS protection
- Rate limiting (10 req/sec, 100 req/min, 1000 req/hour)
- Input validation and sanitization
- SQL injection prevention (Prisma)
- XSS protection

---

## 2. Multi-Tenant Business Management

### Hierarchy

```
Industry Template → Tenant (Business) → Locations → Staff → Customers
```

### Features

| Feature                | Description                                        |
| ---------------------- | -------------------------------------------------- |
| **Multi-Tenant**       | Complete data isolation between businesses         |
| **Industry Templates** | Pre-configured settings for different industries   |
| **Subscription Tiers** | `starter`, `professional`, `enterprise`            |
| **Multi-Location**     | Each business can have multiple physical locations |
| **Business Hours**     | Configurable per location with timezone support    |

### Tenant Configuration

```typescript
interface TenantSettings {
  timezone: string;
  language: string;
  businessHours: {
    monday: { open: string; close: string; closed: boolean };
    // ... other days
  };
  voiceSettings: {
    voiceId: string;
    speed: number;
    pitch: number;
    greeting: string;
  };
  escalationSettings: {
    enabled: boolean;
    maxRetries: number;
    escalationPhrases: string[];
    notifyEmail: string | null;
    notifyPhone: string | null;
  };
}
```

### API Endpoints

```
GET    /tenants                    - List all tenants (admin)
POST   /tenants                    - Create tenant
GET    /tenants/:id                - Get tenant details
PUT    /tenants/:id                - Update tenant
DELETE /tenants/:id                - Delete tenant
GET    /tenants/:id/settings       - Get tenant settings
PUT    /tenants/:id/settings       - Update tenant settings
```

---

## 3. Customer Management

### Features

| Feature                 | Description                                 |
| ----------------------- | ------------------------------------------- |
| **Customer CRUD**       | Create, read, update, soft-delete customers |
| **CSV Import**          | Bulk import customers with validation       |
| **Export**              | Export to CSV or JSON                       |
| **Tagging**             | Organize customers with custom tags         |
| **VIP Flag**            | Mark high-value customers                   |
| **Blacklist**           | Block problematic customers                 |
| **Phone Deduplication** | Unique phone per tenant                     |

### Customer Data Model

```typescript
interface Customer {
  id: string;
  tenantId: string;
  phone: string; // Unique per tenant
  email?: string;
  firstName?: string;
  lastName?: string;
  preferredLanguage: string;
  isVip: boolean;
  isBlacklisted: boolean;
  tags: string[];
  preferences: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}
```

### API Endpoints

```
GET    /tenants/:tenantId/customers              - List customers
POST   /tenants/:tenantId/customers              - Create customer
GET    /tenants/:tenantId/customers/:id          - Get customer
PUT    /tenants/:tenantId/customers/:id          - Update customer
DELETE /tenants/:tenantId/customers/:id          - Soft delete customer
POST   /tenants/:tenantId/customers/:id/restore  - Restore deleted customer

# Bulk Operations
POST   /tenants/:tenantId/customers/import/csv   - Import from CSV
GET    /tenants/:tenantId/customers/export/:format - Export (csv/json)

# Tags
POST   /tenants/:tenantId/customers/:id/tags/:tag    - Add tag
DELETE /tenants/:tenantId/customers/:id/tags/:tag    - Remove tag

# Status
POST   /tenants/:tenantId/customers/:id/vip          - Toggle VIP
POST   /tenants/:tenantId/customers/:id/blacklist    - Toggle blacklist
```

---

## 4. Appointment Scheduling

### Features

| Feature                       | Description                                                   |
| ----------------------------- | ------------------------------------------------------------- |
| **Appointment Booking**       | Create appointments with service, staff, time                 |
| **Availability Checking**     | Find open slots based on staff/service                        |
| **Recurring Appointments**    | Weekly, monthly, custom patterns                              |
| **Rescheduling**              | Move appointments with history tracking                       |
| **Status Tracking**           | `scheduled` → `confirmed` → `completed`/`cancelled`/`no_show` |
| **Double-Booking Prevention** | Automatic conflict detection                                  |
| **Reminders**                 | SMS/Email reminders before appointments                       |

### Appointment Status Flow

```
scheduled → confirmed → completed
                     ↘ cancelled
                     ↘ no_show
```

### Appointment Data Model

```typescript
interface Appointment {
  id: string;
  tenantId: string;
  customerId: string;
  serviceId: string;
  staffId?: string;
  locationId: string;
  startTime: Date;
  endTime: Date;
  status: 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  isConfirmed: boolean;
  reminderSent: boolean;
  price?: number;
  notes?: string;
  recurringGroupId?: string; // For recurring appointments
  createdAt: Date;
  updatedAt: Date;
}
```

### API Endpoints

```
GET    /tenants/:tenantId/appointments                    - List appointments
POST   /tenants/:tenantId/appointments                    - Create appointment
GET    /tenants/:tenantId/appointments/:id                - Get appointment
PUT    /tenants/:tenantId/appointments/:id                - Update appointment
DELETE /tenants/:tenantId/appointments/:id                - Cancel appointment

# Availability
GET    /tenants/:tenantId/appointments/availability       - Get available slots

# Status Updates
POST   /tenants/:tenantId/appointments/:id/confirm        - Confirm booking
POST   /tenants/:tenantId/appointments/:id/cancel         - Cancel booking
POST   /tenants/:tenantId/appointments/:id/complete       - Mark completed
POST   /tenants/:tenantId/appointments/:id/no-show        - Mark no-show

# Rescheduling
PATCH  /tenants/:tenantId/appointments/:id/reschedule     - Reschedule

# Recurring
POST   /tenants/:tenantId/appointments/recurring          - Create recurring series
DELETE /tenants/:tenantId/appointments/series/:groupId    - Cancel entire series
POST   /tenants/:tenantId/appointments/series/:groupId/exceptions - Add exception
```

---

## 5. AI Voice Assistant (VAPI Integration)

### Features

| Feature                | Description                                |
| ---------------------- | ------------------------------------------ |
| **Inbound Calls**      | AI receptionist answers customer calls     |
| **Outbound Calls**     | Automated calling for reminders/follow-ups |
| **Transcription**      | Full call transcripts stored               |
| **Intent Detection**   | Identifies customer intent                 |
| **Sentiment Analysis** | Tracks emotional tone                      |
| **Escalation**         | Routes complex issues to human agents      |
| **Cost Tracking**      | Per-call pricing tracked                   |
| **Call Recording**     | Audio recordings stored and accessible     |

### Detected Intents

| Intent               | Description                           |
| -------------------- | ------------------------------------- |
| `booking_new`        | Customer wants to book an appointment |
| `booking_reschedule` | Customer wants to reschedule          |
| `booking_cancel`     | Customer wants to cancel              |
| `inquiry_hours`      | Asking about business hours           |
| `inquiry_services`   | Asking about services offered         |
| `inquiry_pricing`    | Asking about prices                   |
| `complaint`          | Customer has a complaint              |
| `general_question`   | General inquiry                       |
| `escalation_request` | Wants to speak to human               |

### Sentiment Values

- `positive` - Happy, satisfied customer
- `neutral` - Normal interaction
- `negative` - Unhappy customer
- `frustrated` - Extremely dissatisfied, needs escalation

### Call Data Model

```typescript
interface Call {
  id: string;
  tenantId: string;
  customerId: string;
  callSid: string; // Twilio SID
  vapiCallId?: string; // Vapi call ID
  direction: 'inbound' | 'outbound';
  duration: number; // seconds
  recordingUrl?: string;
  transcript?: string;
  intent?: string;
  sentiment?: string;
  intentConfidence?: number;
  sentimentConfidence?: number;
  wasEscalated: boolean;
  vapiCost?: number;
  summary?: string;
  endReason?: string;
  createdAt: Date;
}
```

### Webhook Events from VAPI

```
POST /vapi/webhook/server-event     - Main webhook endpoint
POST /vapi/webhook/check-availability
POST /vapi/webhook/book-appointment
POST /vapi/webhook/cancel-appointment
POST /vapi/webhook/get-business-hours
POST /vapi/webhook/transfer-to-human
POST /vapi/webhook/get-customer-info
POST /vapi/webhook/reschedule-appointment
POST /vapi/webhook/get-services
```

---

## 6. Communications

### SMS/WhatsApp Messaging

| Feature               | Description                                        |
| --------------------- | -------------------------------------------------- |
| **Send SMS**          | Individual and bulk SMS via Twilio                 |
| **WhatsApp**          | WhatsApp Business messaging                        |
| **Templates**         | Message templates with `{{variable}}` substitution |
| **Delivery Tracking** | Status updates for sent messages                   |
| **Message History**   | All messages logged per customer                   |

### Message Template Variables

```
{{customerName}}     - Customer's full name
{{firstName}}        - Customer's first name
{{appointmentDate}}  - Formatted appointment date
{{appointmentTime}}  - Formatted appointment time
{{serviceName}}      - Name of the service
{{businessName}}     - Tenant business name
{{confirmLink}}      - Confirmation link
{{cancelLink}}       - Cancellation link
```

### Email Providers

- **Resend** (Primary)
- **SendGrid** (Fallback)
- **Mailgun** (Fallback)

### API Endpoints

```
# SMS
POST   /tenants/:tenantId/messaging/sms           - Send SMS
POST   /tenants/:tenantId/messaging/bulk-sms      - Bulk SMS

# WhatsApp
POST   /tenants/:tenantId/messaging/whatsapp      - Send WhatsApp

# Message History
GET    /tenants/:tenantId/messages                - List messages
GET    /tenants/:tenantId/messages/:id            - Get message

# Templates
GET    /tenants/:tenantId/message-templates       - List templates
POST   /tenants/:tenantId/message-templates       - Create template
PUT    /tenants/:tenantId/message-templates/:id   - Update template
DELETE /tenants/:tenantId/message-templates/:id   - Delete template
```

---

## 7. Billing & Payments (Stripe)

### Features

| Feature               | Description                               |
| --------------------- | ----------------------------------------- |
| **Checkout Sessions** | Create Stripe checkout for payments       |
| **Subscriptions**     | Create, update, cancel subscriptions      |
| **Payment Methods**   | Store and manage customer payment methods |
| **Invoices**          | Generate and track invoices               |
| **Credit Notes**      | Issue refunds/credits                     |
| **Billing Portal**    | Self-service customer portal              |

### API Endpoints

```
# Customers
POST   /billing/customers                              - Create Stripe customer
GET    /billing/customers/:customerId                  - Get customer

# Checkout
POST   /billing/checkout/sessions                      - Create checkout session

# Subscriptions
POST   /billing/subscriptions                          - Create subscription
GET    /billing/subscriptions/:subscriptionId          - Get subscription
PUT    /billing/subscriptions/:subscriptionId          - Update subscription
POST   /billing/subscriptions/:subscriptionId/cancel   - Cancel subscription

# Invoices
GET    /billing/customers/:customerId/invoices         - List invoices
GET    /billing/invoices/:invoiceId                    - Get invoice
POST   /billing/invoices/:invoiceId/credit-note        - Create credit note

# Payment Methods
GET    /billing/customers/:customerId/payment-methods  - List payment methods
POST   /billing/setup-intents                          - Create setup intent
DELETE /billing/payment-methods/:paymentMethodId       - Remove payment method

# Payment Intents
POST   /billing/payment-intents                        - Create payment intent

# Billing Portal
POST   /billing/customers/:customerId/portal-session   - Create portal session
```

---

## 8. CRM Integrations

### Supported Providers

| Provider       | Capabilities                             |
| -------------- | ---------------------------------------- |
| **HubSpot**    | Customer sync, contact management, deals |
| **Salesforce** | Bidirectional sync, leads, opportunities |
| **Zoho CRM**   | Customer import/export, contacts         |
| **Pipedrive**  | Deal and contact sync                    |

### Features

- Field mapping configuration
- Full sync and incremental sync
- Connection testing
- Sync status tracking
- Error handling and retry

### API Endpoints

```
GET    /tenants/:tenantId/crm-integrations              - List integrations
POST   /tenants/:tenantId/crm-integrations              - Configure integration
GET    /tenants/:tenantId/crm-integrations/:id          - Get integration
PUT    /tenants/:tenantId/crm-integrations/:id          - Update integration
DELETE /tenants/:tenantId/crm-integrations/:id          - Remove integration

# Sync
POST   /tenants/:tenantId/crm-integrations/:id/sync            - Full sync
POST   /tenants/:tenantId/crm-integrations/:id/sync/customers  - Sync customers only

# Testing
POST   /tenants/:tenantId/crm-integrations/:id/test    - Test connection
```

---

## 9. Lead & Pipeline Management

### Lead Management Features

| Feature               | Description                          |
| --------------------- | ------------------------------------ |
| **Lead Creation**     | Capture leads from multiple sources  |
| **Lead Scoring**      | 0-100 score based on criteria        |
| **Lead Status**       | Track through sales process          |
| **Activity Timeline** | Track calls, emails, meetings, notes |
| **Lead Conversion**   | Convert leads to customers           |
| **Bulk Import**       | Import leads from CSV                |

### Lead Status Flow

```
new → contacted → qualified → proposal → negotiation → won
                                                     ↘ lost
```

### Lead Data Model

```typescript
interface Lead {
  id: string;
  tenantId: string;
  pipelineId: string;
  stageId: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source: 'website' | 'referral' | 'cold_call' | 'advertisement' | 'event' | 'other';
  status: 'new' | 'contacted' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
  score: number; // 0-100
  estimatedValue?: number;
  tags: string[];
  lostReason?: string;
  nextFollowUp?: Date;
  convertedCustomerId?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### Pipeline & Stages

```typescript
interface Pipeline {
  id: string;
  tenantId: string;
  name: string;
  isDefault: boolean;
  status: 'active' | 'inactive';
}

interface PipelineStage {
  id: string;
  pipelineId: string;
  name: string;
  order: number;
  color: string;
  winProbability: number; // 0-100
}
```

### API Endpoints

```
# Leads
POST   /tenants/:tenantId/leads                   - Create lead
GET    /tenants/:tenantId/leads                   - List leads
GET    /tenants/:tenantId/leads/:id               - Get lead
PUT    /tenants/:tenantId/leads/:id               - Update lead
DELETE /tenants/:tenantId/leads/:id               - Delete lead

# Lead Actions
PATCH  /tenants/:tenantId/leads/:id/move          - Move to stage
POST   /tenants/:tenantId/leads/:id/convert       - Convert to customer
POST   /tenants/:tenantId/leads/:id/activities    - Add activity

# Statistics
GET    /tenants/:tenantId/leads/stats             - Lead statistics

# Bulk
POST   /tenants/:tenantId/leads/import            - Bulk import
DELETE /tenants/:tenantId/leads/bulk              - Bulk delete

# Pipelines
GET    /tenants/:tenantId/pipelines               - List pipelines
POST   /tenants/:tenantId/pipelines               - Create pipeline
PUT    /tenants/:tenantId/pipelines/:id           - Update pipeline
DELETE /tenants/:tenantId/pipelines/:id           - Delete pipeline

# Pipeline Stages
GET    /tenants/:tenantId/pipelines/:id/stages    - List stages
POST   /tenants/:tenantId/pipelines/:id/stages    - Create stage
PUT    /tenants/:tenantId/pipelines/:id/stages/:stageId - Update stage
```

---

## 10. Customer Segmentation

### Features

| Feature              | Description                            |
| -------------------- | -------------------------------------- |
| **Dynamic Segments** | Rule-based automatic membership        |
| **Static Segments**  | Manually curated customer lists        |
| **Segment Rules**    | JSON-based filter criteria             |
| **Refresh**          | Recalculate dynamic segment membership |
| **Export**           | Export segment members to CSV/JSON     |

### Segment Rules Example

```json
{
  "rules": [
    { "field": "isVip", "operator": "equals", "value": true },
    { "field": "totalBookings", "operator": "greaterThan", "value": 5 },
    { "field": "tags", "operator": "contains", "value": "premium" }
  ],
  "combinator": "and"
}
```

### API Endpoints

```
GET    /tenants/:tenantId/segments                       - List segments
POST   /tenants/:tenantId/segments                       - Create segment
GET    /tenants/:tenantId/segments/:id                   - Get segment
PUT    /tenants/:tenantId/segments/:id                   - Update segment
DELETE /tenants/:tenantId/segments/:id                   - Delete segment

# Membership
POST   /tenants/:tenantId/segments/:id/refresh           - Refresh dynamic segment
GET    /tenants/:tenantId/segments/:id/members           - List members
POST   /tenants/:tenantId/segments/:id/members           - Add members (static)
DELETE /tenants/:tenantId/segments/:id/members           - Remove members

# Export
GET    /tenants/:tenantId/segments/:id/export            - Export members
```

---

## 11. Analytics & Reporting

### Available Analytics

| Category         | Metrics                                                   |
| ---------------- | --------------------------------------------------------- |
| **Calls**        | Total calls, duration, sentiment, intent, escalation rate |
| **Appointments** | Bookings, cancellations, no-shows, completion rate        |
| **Customers**    | Acquisition, retention, lifetime value                    |
| **Revenue**      | Total revenue, by service, by staff, by period            |
| **Costs**        | Vapi costs, cost per call                                 |

### API Endpoints

```
# Call Analytics
GET    /analytics/tenants/:tenantId/calls                - Call metrics

# Appointment Analytics
GET    /analytics/tenants/:tenantId/appointments         - Appointment metrics

# Customer Analytics
GET    /analytics/tenants/:tenantId/customers            - Customer metrics

# Revenue Analytics
GET    /analytics/tenants/:tenantId/revenue              - Revenue summary
GET    /analytics/tenants/:tenantId/revenue/by-period    - Revenue by period
GET    /analytics/tenants/:tenantId/revenue/by-service   - Revenue by service
GET    /analytics/tenants/:tenantId/revenue/by-staff     - Revenue by staff

# Cost Analytics
GET    /analytics/tenants/:tenantId/costs                - Vapi costs

# Dashboard
GET    /analytics/tenants/:tenantId/dashboard            - Quick overview

# Query Parameters (common)
?startDate=2026-01-01
?endDate=2026-01-31
?period=daily|weekly|monthly
```

---

## 12. Webhooks & Integrations

### Inbound Webhooks

| Source     | Endpoint            | Purpose           |
| ---------- | ------------------- | ----------------- |
| **Twilio** | `/twilio/webhook/*` | Voice/SMS events  |
| **Vapi**   | `/vapi/webhook/*`   | AI call events    |
| **n8n**    | `/n8n/webhook/*`    | Workflow triggers |
| **Stripe** | `/billing/webhook`  | Payment events    |

### Outbound Webhook Events

| Event               | Description                |
| ------------------- | -------------------------- |
| `booking.created`   | New appointment booked     |
| `booking.confirmed` | Appointment confirmed      |
| `booking.cancelled` | Appointment cancelled      |
| `booking.completed` | Appointment completed      |
| `booking.no_show`   | Customer no-show           |
| `call.started`      | Call began                 |
| `call.ended`        | Call completed             |
| `customer.created`  | New customer added         |
| `customer.updated`  | Customer modified          |
| `message.sent`      | Message sent               |
| `message.received`  | Message received           |
| `lead.created`      | New lead captured          |
| `lead.converted`    | Lead converted to customer |

### Webhook Configuration

```typescript
interface WebhookConfig {
  id: string;
  tenantId: string;
  url: string;
  secret: string; // For HMAC signature
  events: string[]; // Events to subscribe to
  isActive: boolean;
  retryCount: number; // Max retries on failure
  createdAt: Date;
}
```

### API Endpoints

```
GET    /tenants/:tenantId/webhook-configs         - List webhooks
POST   /tenants/:tenantId/webhook-configs         - Create webhook
GET    /tenants/:tenantId/webhook-configs/:id     - Get webhook
PUT    /tenants/:tenantId/webhook-configs/:id     - Update webhook
DELETE /tenants/:tenantId/webhook-configs/:id     - Delete webhook

# Testing
POST   /tenants/:tenantId/webhook-configs/:id/test - Send test event
```

---

## 13. Knowledge Base

### Features

| Feature                | Description                      |
| ---------------------- | -------------------------------- |
| **Documents**          | Store PDFs, policies, procedures |
| **FAQs**               | Question/answer pairs            |
| **Industry Knowledge** | Industry-specific information    |
| **Vector Search**      | Semantic search with embeddings  |
| **Terminology**        | Business-specific terms          |

### Document Types

- `pdf` - PDF documents
- `faq` - FAQ entries
- `policy` - Business policies
- `procedure` - Standard procedures

### API Endpoints

```
GET    /tenants/:tenantId/knowledge-documents           - List documents
POST   /tenants/:tenantId/knowledge-documents           - Create document
GET    /tenants/:tenantId/knowledge-documents/:id       - Get document
PUT    /tenants/:tenantId/knowledge-documents/:id       - Update document
DELETE /tenants/:tenantId/knowledge-documents/:id       - Delete document

# Search
GET    /tenants/:tenantId/knowledge-documents/search    - Semantic search
```

---

## 14. Real-Time Features

### WebSocket Events

| Event                 | Direction       | Description         |
| --------------------- | --------------- | ------------------- |
| `call.started`        | Server → Client | Call began          |
| `call.updated`        | Server → Client | Call status changed |
| `call.ended`          | Server → Client | Call completed      |
| `message.received`    | Server → Client | New message         |
| `appointment.created` | Server → Client | New booking         |
| `appointment.updated` | Server → Client | Booking changed     |
| `customer.updated`    | Server → Client | Customer modified   |

### Connection

```javascript
import { io } from 'socket.io-client';

const socket = io('wss://api.vecterai.com', {
  auth: { token: 'JWT_TOKEN' },
  query: { tenantId: 'TENANT_ID' },
});

socket.on('call.started', (data) => {
  console.log('Call started:', data);
});
```

---

## 15. File Storage

### Features

| Feature             | Description                   |
| ------------------- | ----------------------------- |
| **S3/MinIO**        | Cloud storage integration     |
| **File Upload**     | Upload documents, images      |
| **Call Recordings** | Store and retrieve recordings |
| **Presigned URLs**  | Secure temporary access       |

### API Endpoints

```
POST   /storage/upload                    - Upload file
GET    /storage/files/:key                - Get file
DELETE /storage/files/:key                - Delete file
GET    /storage/files/:key/presigned-url  - Get presigned URL
```

---

## 16. Customer Context (Unified View)

The platform maintains a **real-time unified context** for each customer across all channels.

### Context Structure

```typescript
interface CustomerContext {
  id: string;
  tenantId: string;
  customerId: string;

  // Current conversation state
  currentState: {
    activeConversation: boolean;
    channel: 'call' | 'whatsapp' | 'sms' | 'email' | null;
    intent: string | null;
    sentiment: 'positive' | 'neutral' | 'negative' | 'frustrated' | null;
    entities: Record<string, unknown>; // Extracted data
    awaitingInput: string | null; // What we're waiting for
  };

  // Aggregated interaction data
  interactionSummary: {
    totalCalls: number;
    totalMessages: number;
    totalBookings: number;
    lastContactAt: Date | null;
    preferredChannel: string | null;
  };

  // Recent conversation history
  conversationHistory: Array<{
    timestamp: Date;
    channel: string;
    intent: string;
    outcome: string;
    summary: string;
  }>;

  // Follow-up flags
  flags: {
    followUpNeeded: boolean;
    followUpReason: string | null;
    followUpDeadline: Date | null;
  };

  cacheVersion: number;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

### API Endpoints

```
GET    /tenants/:tenantId/customers/:customerId/context  - Get customer context
PUT    /tenants/:tenantId/customers/:customerId/context  - Update context
POST   /tenants/:tenantId/customers/:customerId/context/sync - Force sync
```

---

## Database Schema

### Entity Relationship Diagram

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Industry   │────▶│    Tenant    │────▶│   Location   │
└──────────────┘     └──────────────┘     └──────────────┘
                            │                    │
                            │                    ▼
                            │              ┌──────────────┐
                            │              │    Staff     │
                            │              └──────────────┘
                            │                    │
                            ▼                    │
                     ┌──────────────┐            │
                     │   Customer   │◀───────────┘
                     └──────────────┘
                            │
           ┌────────────────┼────────────────┐
           │                │                │
           ▼                ▼                ▼
    ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
    │ Appointment  │ │     Call     │ │   Message    │
    └──────────────┘ └──────────────┘ └──────────────┘
           │
           ▼
    ┌──────────────┐
    │   Service    │
    └──────────────┘
```

### Core Tables

| Table                       | Description                           |
| --------------------------- | ------------------------------------- |
| `Industry`                  | Industry templates and configurations |
| `Tenant`                    | Business accounts (multi-tenant)      |
| `User`                      | User accounts with authentication     |
| `Location`                  | Business locations                    |
| `Staff`                     | Staff members                         |
| `Customer`                  | Customer records                      |
| `CustomerContext`           | Real-time customer context            |
| `Service`                   | Bookable services                     |
| `Appointment`               | Scheduled appointments                |
| `Call`                      | Voice call records                    |
| `VapiCall`                  | Extended Vapi call data               |
| `Message`                   | SMS/WhatsApp messages                 |
| `MessageTemplate`           | Message templates                     |
| `Interaction`               | Unified interaction log               |
| `Pipeline`                  | Sales pipelines                       |
| `PipelineStage`             | Pipeline stages                       |
| `Lead`                      | Sales leads                           |
| `LeadActivity`              | Lead activity log                     |
| `CustomerSegment`           | Customer segments                     |
| `CustomerSegmentMembership` | Segment membership                    |
| `CrmIntegration`            | CRM configurations                    |
| `WebhookConfig`             | Outbound webhooks                     |
| `KnowledgeDocument`         | Knowledge base documents              |
| `IndustryKnowledge`         | Industry-specific knowledge           |
| `AuditLog`                  | Audit trail                           |

---

## API Reference

### Base URL

```
Production: https://api.vecterai.com
Development: http://localhost:3000
```

### Authentication

All API requests (except `/auth/login`, `/auth/register`, `/auth/forgot-password`) require a JWT token:

```
Authorization: Bearer <JWT_TOKEN>
```

### Common Response Format

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100
  }
}
```

### Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [{ "field": "email", "message": "Invalid email format" }]
  }
}
```

### Rate Limits

| Tier       | Limit         |
| ---------- | ------------- |
| Per Second | 10 requests   |
| Per Minute | 100 requests  |
| Per Hour   | 1000 requests |

---

## Getting Started

### Prerequisites

- Node.js 20+
- PostgreSQL 15+
- Redis 7+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/vecterai/platform.git
cd platform

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration

# Set up database
npx prisma migrate dev

# Seed database (optional)
npx prisma db seed

# Start development server
npm run dev
```

### Environment Variables

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/vecterai"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT
JWT_SECRET="your-super-secret-jwt-key-minimum-32-chars"
JWT_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# External Services
VAPI_API_KEY="your-vapi-api-key"
TWILIO_ACCOUNT_SID="your-twilio-sid"
TWILIO_AUTH_TOKEN="your-twilio-token"
STRIPE_SECRET_KEY="your-stripe-secret-key"
STRIPE_WEBHOOK_SECRET="your-stripe-webhook-secret"

# Email
RESEND_API_KEY="your-resend-api-key"

# Storage
MINIO_ENDPOINT="localhost"
MINIO_PORT=9000
MINIO_ACCESS_KEY="minioadmin"
MINIO_SECRET_KEY="minioadmin"
MINIO_BUCKET_UPLOADS="vecterai-uploads"

# Frontend
FRONTEND_URL="http://localhost:4000"
```

### Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- --testPathPattern="auth.service.spec"

# Run with coverage
npm test -- --coverage
```

### Building for Production

```bash
# Build all apps
npm run build

# Build specific app
npx nx build api-gateway
npx nx build business-dashboard
```

---

## Current Status

| Metric                    | Value                    |
| ------------------------- | ------------------------ |
| **Test Coverage**         | 1110 passing, 11 skipped |
| **ESLint Status**         | 0 errors, 111 warnings   |
| **Build Status**          | ✅ Passing               |
| **Database Models**       | 25+ tables               |
| **API Endpoints**         | 100+ endpoints           |
| **External Integrations** | 10+ services             |

---

## Support

For questions or issues:

- GitHub Issues: [github.com/vecterai/platform/issues](https://github.com/vecterai/platform/issues)
- Email: support@vecterai.com

---

_This documentation is auto-generated and reflects the current state of the VECTERAI platform._
