# VECTERAI - Complete System Summary

> **Document Version:** 1.0  
> **Last Updated:** January 28, 2026  
> **System Status:** Production-Ready

---

## Executive Summary

**VECTERAI** is an **AI-powered Voice Receptionist SaaS Platform** that enables businesses to automate customer interactions through intelligent voice AI, while providing comprehensive business management tools. The platform is designed as a **white-label solution** that can be deployed for multiple industries.

### One-Line Description
> A multi-tenant AI receptionist platform that answers calls, books appointments, manages customers, and integrates with business tools - all powered by conversational AI.

---

## What VECTERAI Does

### Core Value Proposition

| For Businesses | What They Get |
|----------------|---------------|
| **Never miss a call** | AI receptionist answers 24/7, handles inquiries, books appointments |
| **Save staff time** | Automate repetitive phone tasks, let humans handle complex issues |
| **Unified customer view** | All interactions (calls, SMS, WhatsApp) in one place |
| **Industry-specific AI** | Pre-trained knowledge for dental, medical, legal, restaurants, etc. |
| **Scale without hiring** | Handle 10x more calls without additional staff |

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           END USERS                                      │
│   Customers (Phone/WhatsApp/SMS)    Business Staff (Dashboard)          │
└─────────────────────────────────────────────────────────────────────────┘
                    │                              │
                    ▼                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      FRONTEND LAYER                                      │
├─────────────────────────────────────────────────────────────────────────┤
│  Business Dashboard (Next.js)        │  Admin Dashboard (Next.js)       │
│  • Customer management               │  • Platform management            │
│  • Appointment scheduling            │  • Tenant management              │
│  • Call logs & analytics             │  • User management                │
│  • Billing & settings                │  • System monitoring              │
└─────────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      API GATEWAY (NestJS)                                │
│                        44+ Modules                                       │
├─────────────────────────────────────────────────────────────────────────┤
│ Auth │ Tenants │ Customers │ Appointments │ Calls │ Messages │ Leads   │
│ Pipelines │ Segments │ Analytics │ Billing │ Webhooks │ CRM │ Knowledge│
│ Vapi │ WhatsApp │ Notifications │ Audit │ Token Governance │ Orders   │
└─────────────────────────────────────────────────────────────────────────┘
         │                │                │                │
         ▼                ▼                ▼                ▼
┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐
│ PostgreSQL  │  │   Redis     │  │   MinIO     │  │  External Services  │
│ + pgvector  │  │   Cache     │  │   Storage   │  │  Vapi, Twilio,      │
│ Database    │  │   Queue     │  │   Files     │  │  Stripe, OpenAI,    │
│ 35+ tables  │  │             │  │             │  │  CRMs, Resend       │
└─────────────┘  └─────────────┘  └─────────────┘  └─────────────────────┘
```

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Frontend** | Next.js 14, React, TypeScript, Tailwind CSS | Business & Admin dashboards |
| **Backend** | NestJS, Node.js, TypeScript | API Gateway, business logic |
| **Database** | PostgreSQL + pgvector | Data storage, vector search |
| **ORM** | Prisma | Database access layer |
| **Cache** | Redis / In-memory | Session, caching, queues |
| **Auth** | JWT, bcrypt, TOTP | Authentication, MFA |
| **Real-time** | Socket.io | Live updates, notifications |
| **Storage** | MinIO / S3 | File uploads, recordings |
| **Voice AI** | Vapi.ai | Conversational AI engine |
| **Telephony** | Twilio | Voice calls, SMS, WhatsApp |
| **Payments** | Stripe | Subscriptions, billing |
| **Email** | Resend / SendGrid | Transactional emails |
| **AI/NLP** | OpenAI GPT-4 | Language understanding |
| **Voice** | ElevenLabs | Voice synthesis |
| **Workflow** | n8n | Process orchestration |
| **Monitoring** | Prometheus, Grafana, Sentry | Observability |

---

## Core Features

### 1. AI Voice Receptionist (Vapi.ai Integration)

The heart of VECTERAI - an AI that answers phone calls like a human receptionist.

**Capabilities:**
- Answers inbound calls with natural conversation
- Books, reschedules, and cancels appointments
- Answers FAQs from knowledge base
- Detects customer intent and sentiment
- Escalates to humans when needed
- Makes outbound reminder calls
- Full call transcription and recording
- Multi-language support (English, German, Spanish, French, etc.)

**Detected Intents:**
| Intent | Example |
|--------|---------|
| `booking_new` | "I'd like to book an appointment" |
| `booking_reschedule` | "Can I change my appointment?" |
| `booking_cancel` | "I need to cancel" |
| `inquiry_hours` | "What time do you open?" |
| `inquiry_services` | "What services do you offer?" |
| `inquiry_pricing` | "How much does it cost?" |
| `complaint` | "I'm not happy with..." |
| `escalation_request` | "I want to speak to a person" |

### 2. Multi-Tenant Architecture

Every business (tenant) is completely isolated with their own:
- Customers, appointments, calls
- Staff and locations
- Settings and branding
- Phone numbers
- Knowledge base
- Billing/subscription

**Hierarchy:**
```
Industry Template → Tenant (Business) → Locations → Staff → Customers
```

### 3. Customer Management

- Create, update, soft-delete customers
- CSV bulk import with validation
- Export to CSV/JSON
- Tagging system
- VIP flagging
- Blacklist management
- Phone deduplication per tenant
- Unified customer context across all channels

### 4. Appointment Scheduling

- Book appointments with service/staff/time
- Check availability automatically
- Recurring appointments (weekly, monthly)
- Status tracking: scheduled → confirmed → completed
- Double-booking prevention
- SMS/Email reminders
- Calendar sync (Google, Outlook)

### 5. Multi-Channel Communications

| Channel | Provider | Capabilities |
|---------|----------|--------------|
| **Voice** | Twilio + Vapi | Inbound/outbound calls, AI conversation |
| **SMS** | Twilio | Individual and bulk messaging |
| **WhatsApp** | Twilio | Business messaging with templates |
| **Email** | Resend/SendGrid | Transactional emails |

**Message Templates:**
```
"Hi {{customerName}}, your appointment at {{businessName}} 
is confirmed for {{appointmentDate}} at {{appointmentTime}}. 
Reply YES to confirm or NO to cancel."
```

### 6. Knowledge Base & RAG

VECTERAI includes a full Retrieval-Augmented Generation (RAG) system:

- **Document Upload**: PDFs, policies, procedures, FAQs
- **Vector Search**: pgvector embeddings for semantic search
- **Hybrid Search**: Combines vector + keyword search
- **Reranking**: Improves result relevance
- **HyDE**: Hypothetical Document Embedding for better queries
- **Industry Knowledge**: Pre-loaded knowledge per industry
- **Source Citations**: Tracks which document answered the question

This allows the AI to answer business-specific questions accurately.

### 7. Lead & Pipeline Management

**Lead Features:**
- Capture leads from calls, web, referrals
- Lead scoring (0-100)
- Assign to staff
- Track activities (calls, emails, notes)
- Convert to customer

**Pipeline:**
```
New → Contacted → Qualified → Proposal → Negotiation → Won/Lost
```

### 8. Customer Segmentation

- **Dynamic Segments**: Rule-based automatic membership
- **Static Segments**: Manual customer lists
- **Rules**: Filter by VIP, tags, booking count, etc.
- **Use Cases**: Targeted marketing, VIP treatment

### 9. CRM Integrations

| Provider | Sync Direction |
|----------|----------------|
| HubSpot | Bidirectional |
| Salesforce | Bidirectional |
| Zoho CRM | Bidirectional |
| Pipedrive | Bidirectional |

Features:
- Field mapping configuration
- Full and incremental sync
- Connection testing
- Automatic sync on customer changes

### 10. Billing & Subscriptions (Stripe)

- Subscription management (starter/professional/enterprise)
- Checkout sessions
- Payment method management
- Invoice generation
- Usage tracking (voice minutes, SMS)
- Self-service billing portal

### 11. Analytics & Reporting

| Category | Metrics |
|----------|---------|
| **Calls** | Total, duration, sentiment, intent, escalation rate |
| **Appointments** | Bookings, cancellations, no-shows, completion rate |
| **Customers** | Acquisition, retention, lifetime value |
| **Revenue** | By period, service, staff |
| **AI Costs** | Vapi cost per call, monthly usage |

### 12. Real-Time Features

WebSocket-based live updates:
- New calls and messages
- Appointment changes
- Customer updates
- Dashboard notifications

### 13. Security Features

| Feature | Implementation |
|---------|----------------|
| **Authentication** | JWT with refresh token rotation |
| **MFA** | TOTP with recovery codes |
| **Account Lockout** | 5 failed attempts → 15 min lockout |
| **Password Reset** | Secure email-based flow |
| **Role-Based Access** | platform_admin, business_owner, business_staff |
| **Rate Limiting** | 10/sec, 100/min, 1000/hour |
| **Audit Logging** | All actions logged with IP, user, timestamp |
| **Data Encryption** | CRM credentials encrypted at rest |
| **Webhook Security** | HMAC signature verification |

### 14. Token Governance

Controls AI usage per tenant:
- Monthly token limits
- Per-interaction caps
- Allowed models configuration
- Usage alerts (80%, 90%, 95%)
- Pause AI capability
- Bonus tokens

### 15. Orders & Delivery (Industry-Specific)

For restaurants/delivery businesses:
- Menu item management
- Order taking via AI
- Order status tracking
- Delivery/pickup workflow
- Kitchen notifications

---

## Database Schema Overview

**35+ Tables** organized into domains:

| Domain | Tables |
|--------|--------|
| **Core** | Industry, Tenant, Location, User, Staff |
| **Customers** | Customer, CustomerContext, CustomerSegment |
| **Communications** | Interaction, Call, VapiCall, Message, MessageTemplate |
| **Scheduling** | Service, Appointment |
| **Sales** | Pipeline, PipelineStage, Lead, LeadActivity |
| **Knowledge** | KnowledgeDocument, KnowledgeChunk, IndustryBrain |
| **Integrations** | CrmIntegration, WebhookConfig, CalendarIntegration |
| **Billing** | Subscription, Invoice, PaymentMethod |
| **Governance** | TokenTier, TenantTokenConfig, TokenUsageRecord |
| **Audit** | AuditLog, ArchivedConversation |
| **Delivery** | MenuItem, Order, OrderItem |

---

## API Overview

**100+ REST Endpoints** covering:

```
/auth/*              - Authentication & MFA
/tenants/*           - Multi-tenant management
/customers/*         - Customer CRUD & bulk ops
/appointments/*      - Scheduling & availability
/calls/*             - Call records & analytics
/messages/*          - SMS/WhatsApp messaging
/leads/*             - Lead management
/pipelines/*         - Sales pipelines
/segments/*          - Customer segmentation
/analytics/*         - Reporting & dashboards
/billing/*           - Stripe integration
/crm-integrations/*  - CRM sync
/knowledge/*         - Knowledge base
/vapi/*              - Voice AI webhooks
/webhooks/*          - Outbound webhooks
```

---

## Deployment Architecture

| Component | Hosting | Purpose |
|-----------|---------|---------|
| API Gateway | Railway | Backend services |
| Business Dashboard | Vercel | Customer-facing UI |
| Admin Dashboard | Vercel | Platform admin UI |
| Database | Supabase | PostgreSQL + pgvector |
| Cache | Upstash | Redis |
| Storage | AWS S3 / MinIO | Files & recordings |

**CI/CD:**
- GitHub Actions for automated testing & deployment
- Staging → Production workflow
- Health checks & smoke tests
- Automatic rollback on failure

---

## Pricing Model

| Tier | Monthly Price | Target Customer |
|------|---------------|-----------------|
| **Starter** | €699 | Solo practitioners |
| **Professional** | €2,500 | Growing businesses |
| **Business** | €7,000 | Multi-location |
| **Enterprise** | €14,000 | Large organizations |

**One-Time Implementation:**
- Starter: €1,000
- Professional: €2,000
- Business: €3,500
- Enterprise: €5,000

---

## Test Coverage

- **88 unit test files** in API Gateway
- **1,110+ passing tests**
- Key services fully tested:
  - Authentication (28 test cases)
  - All CRM adapters
  - Billing & Stripe
  - Customer management
  - Appointments

---

## What Makes VECTERAI Unique

1. **Multi-Tenant from Day 1** - Every query filters by tenant
2. **Industry-Specific AI** - Pre-trained for dental, medical, legal, etc.
3. **Unified Customer Context** - Single view across all channels
4. **Full RAG System** - Business-specific knowledge answering
5. **Safety-First AI** - Escalates rather than guesses
6. **White-Label Ready** - Full branding customization
7. **Complete Platform** - Not just AI, but full business management

---

## Summary

VECTERAI is a **production-ready AI receptionist platform** that:

✅ Answers calls with conversational AI  
✅ Books and manages appointments  
✅ Handles SMS, WhatsApp, and email  
✅ Manages customers and leads  
✅ Integrates with CRMs and calendars  
✅ Provides comprehensive analytics  
✅ Supports multiple industries  
✅ Scales for multi-location businesses  
✅ Includes full billing system  
✅ Has robust security and audit trails

**Target Market:** Service businesses (dental, medical, legal, salons, restaurants) that want to automate receptionist tasks while maintaining quality customer experience.

**Competitive Advantage:** Unlike point solutions, VECTERAI is a complete platform - voice AI + scheduling + CRM + billing in one integrated system, with industry-specific AI knowledge out of the box.

---

*This document provides a comprehensive overview of the VECTERAI platform. For technical implementation details, see PLATFORM_DOCUMENTATION.md.*
