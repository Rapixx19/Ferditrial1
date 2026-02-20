# API Gateway

The main backend service for VECTERAI - handles all business logic, authentication, and integrations.

## Architecture

```
src/
├── app.module.ts           # Main module - registers all features
├── main.ts                 # Application bootstrap with Swagger
│
├── auth/                   # Authentication & Authorization
│   ├── auth.controller.ts  # Login, register, refresh, password reset
│   ├── auth.service.ts     # Auth business logic
│   ├── jwt.strategy.ts     # JWT validation
│   ├── mfa/                # Multi-factor authentication (TOTP)
│   └── services/           # Token blacklist, account lockout, refresh rotation
│
├── common/                 # Shared utilities
│   ├── decorators/         # @CurrentUser, @Tenant, @Roles
│   ├── guards/             # AuthGuard, RolesGuard, TenantGuard
│   ├── filters/            # Exception filters
│   ├── middleware/         # Soft-delete middleware
│   └── validators/         # Phone, URL, SSRF protection
│
├── database/               # Prisma service
├── redis/                  # Redis caching service
│
├── tenants/                # Multi-tenant management
├── customers/              # Customer CRUD + CSV import
├── appointments/           # Booking system + recurring
├── services/               # Bookable services
├── staff/                  # Staff management
├── locations/              # Location management
│
├── calls/                  # Call history
├── messages/               # WhatsApp/SMS messages
├── interactions/           # All customer interactions
├── customer-contexts/      # Real-time AI context
│
├── vapi/                   # Vapi.ai voice integration
│   ├── vapi.service.ts     # Phone number management
│   ├── vapi-webhook.service.ts  # Webhook handling
│   └── vapi-tools.service.ts    # Function calling tools
│
├── integrations/           # External services
│   ├── twilio.service.ts   # SMS/WhatsApp
│   └── elevenlabs.service.ts
│
├── crm-integrations/       # CRM connectors
│   └── adapters/           # HubSpot, Salesforce, Zoho, Pipedrive
│
├── billing/                # Stripe integration
│   ├── billing.service.ts
│   ├── stripe.service.ts
│   └── webhook.controller.ts
│
├── analytics/              # Reports & metrics
├── leads/                  # Lead management
├── pipelines/              # Sales pipelines
│
├── knowledge-documents/    # Document storage + embeddings
├── industry-knowledge/     # Industry-specific knowledge (CRUD)
├── knowledge/              # AI knowledge retrieval (route: /knowledge-ai)
│
├── notifications/          # Email (Resend, SendGrid, Mailgun)
├── messaging/              # Outbound SMS/WhatsApp + templates
├── webhooks/               # Inbound webhooks
├── webhooks-outbound/      # Outbound webhook delivery
├── webhook-configs/        # Webhook configuration
│
├── realtime/               # WebSocket gateway
├── scheduler/              # Scheduled tasks (reminders)
├── audit/                  # Audit logging
├── storage/                # S3/MinIO file storage
└── health/                 # Health check endpoint
```

## Key Patterns

### Multi-Tenant Data Isolation

Every request includes tenant context via `@CurrentUser()` decorator:

```typescript
@Get()
async findAll(@CurrentUser() user: TokenPayload) {
  return this.service.findAll(user.tenantId);
}
```

### Soft Delete

Entities support soft delete via middleware:

```typescript
// Automatically filters deleted records
await prisma.customer.findMany({ where: { tenantId } });

// Include deleted
await prisma.customer.findMany({
  where: { tenantId },
  include: { _deleted: true },
});

// Restore
await this.service.restore(id);
```

### Role-Based Access

```typescript
@Roles(UserRoles.BUSINESS_OWNER, UserRoles.BUSINESS_STAFF)
@Delete(':id')
async delete(@Param('id') id: string) {}
```

### Webhook Events

Business events automatically fire webhooks:

```typescript
// In service
await this.webhooksOutbound.onCustomerCreated(tenantId, customer);
await this.webhooksOutbound.onAppointmentConfirmed(tenantId, appointment);
```

## API Documentation

Swagger UI available at: `http://localhost:3000/api/docs`

## Environment Variables

See `.env.example` at monorepo root for all required variables.

## Testing

```bash
# Run tests
nx test api-gateway

# Watch mode
nx test api-gateway --watch

# Coverage
nx test api-gateway --coverage
```

## Important Notes

1. **JWT Secret**: Must be set via `JWT_SECRET` env var (32+ chars)
2. **Rate Limiting**: Configured per-route via `@AuthRateLimit()` decorator
3. **SSRF Protection**: All outbound webhook URLs are validated
4. **Timezone**: Appointments stored in UTC, converted on response

## Module Dependencies

```
AppModule
├── AuthModule (JWT, MFA, password reset)
├── DatabaseModule (Prisma)
├── RedisModule (caching)
├── TenantModule
├── CustomerModule → WebhooksOutboundModule
├── AppointmentModule → WebhooksOutboundModule, StaffModule
├── LeadsModule → WebhooksOutboundModule
├── BillingModule → WebhooksOutboundModule
├── VapiModule → KnowledgeModule
├── CrmIntegrationsModule
├── NotificationsModule
├── MessagingModule → MessageTemplatesService
├── AnalyticsModule
└── RealtimeModule (WebSocket)
```
