# VECTERAI API Testing Guide

> **Note:** All endpoints are prefixed with `/api/v1` and most require tenant context via `/tenants/:tenantId/`.

---

## Authentication Testing

### Login Flow
```
POST /api/v1/auth/login
{
  "email": "test@vecterai.com",
  "password": "Test123!@#"
}
```

### Register New User
```
POST /api/v1/auth/register
{
  "email": "newuser@vecterai.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "tenantName": "Test Company"
}
```

### Refresh Token
```
POST /api/v1/auth/refresh
{
  "refreshToken": "your_refresh_token_here"
}
```

### Password Reset Request
```
POST /api/v1/auth/forgot-password
{
  "email": "test@vecterai.com"
}
```

### MFA Setup
```
POST /api/v1/mfa/setup
Headers: Authorization: Bearer {token}
```

### MFA Verify Setup
```
POST /api/v1/mfa/setup/verify
Headers: Authorization: Bearer {token}
{
  "code": "123456"
}
```

### MFA Challenge Verify
```
POST /api/v1/mfa/challenge/verify
{
  "challengeId": "challenge_id_here",
  "code": "123456"
}
```

### MFA Recovery Code
```
POST /api/v1/mfa/challenge/recovery
{
  "challengeId": "challenge_id_here",
  "recoveryCode": "XXXX-XXXX-XXXX"
}
```

---

## User Management Testing

### Get Current User Profile
```
GET /api/v1/auth/me
Headers: Authorization: Bearer {token}
```

### Update Profile
```
PUT /api/v1/tenants/{tenantId}/users/{userId}
Headers: Authorization: Bearer {token}
{
  "firstName": "Updated",
  "lastName": "Name",
  "phone": "+1234567890"
}
```

### List Users (Admin)
```
GET /api/v1/tenants/{tenantId}/users?page=1&limit=20
Headers: Authorization: Bearer {admin_token}
```

### Create User
```
POST /api/v1/tenants/{tenantId}/users
Headers: Authorization: Bearer {admin_token}
{
  "email": "newuser@example.com",
  "role": "AGENT",
  "firstName": "New",
  "lastName": "User",
  "password": "TempPass123!"
}
```

### Get Available Roles
```
GET /api/v1/tenants/{tenantId}/users/roles
Headers: Authorization: Bearer {admin_token}
```

### Deactivate User
```
POST /api/v1/tenants/{tenantId}/users/{userId}/deactivate
Headers: Authorization: Bearer {admin_token}
```

### Change Password
```
POST /api/v1/auth/change-password
Headers: Authorization: Bearer {token}
{
  "currentPassword": "OldPass123!",
  "newPassword": "NewPass456!"
}
```

---

## Customer Context Testing

> **Note:** VECTERAI uses Customer Contexts instead of standalone Conversations.

### List Customer Contexts
```
GET /api/v1/tenants/{tenantId}/customer-contexts?page=1&limit=20
Headers: Authorization: Bearer {token}
```

### Get Customer Context
```
GET /api/v1/tenants/{tenantId}/customer-contexts/{contextId}
Headers: Authorization: Bearer {token}
```

### Get Context by Customer
```
GET /api/v1/tenants/{tenantId}/customer-contexts/customer/{customerId}
Headers: Authorization: Bearer {token}
```

### Update Customer Context
```
PUT /api/v1/tenants/{tenantId}/customer-contexts/{contextId}
Headers: Authorization: Bearer {token}
{
  "activeConversation": true,
  "currentChannel": "WHATSAPP",
  "aiEnabled": true
}
```

### Get Active Contexts
```
GET /api/v1/tenants/{tenantId}/customer-contexts?activeConversation=true
Headers: Authorization: Bearer {token}
```

---

## Customer Testing

### List Customers
```
GET /api/v1/tenants/{tenantId}/customers?page=1&limit=20&search=john
Headers: Authorization: Bearer {token}
```

### Get Customer Details
```
GET /api/v1/tenants/{tenantId}/customers/{customerId}
Headers: Authorization: Bearer {token}
```

### Find Customer by Phone
```
GET /api/v1/tenants/{tenantId}/customers/phone/{phoneNumber}
Headers: Authorization: Bearer {token}
```

### Create Customer
```
POST /api/v1/tenants/{tenantId}/customers
Headers: Authorization: Bearer {token}
{
  "firstName": "Jane",
  "lastName": "Smith",
  "email": "jane@example.com",
  "phone": "+1987654321",
  "metadata": {
    "source": "manual",
    "notes": "VIP customer"
  }
}
```

### Update Customer
```
PUT /api/v1/tenants/{tenantId}/customers/{customerId}
Headers: Authorization: Bearer {token}
{
  "tags": ["vip", "enterprise"],
  "metadata": {
    "company": "Acme Corp"
  }
}
```

### Add Tag to Customer
```
POST /api/v1/tenants/{tenantId}/customers/{customerId}/tags/{tagName}
Headers: Authorization: Bearer {token}
```

### Remove Tag from Customer
```
DELETE /api/v1/tenants/{tenantId}/customers/{customerId}/tags/{tagName}
Headers: Authorization: Bearer {token}
```

### Blacklist Customer
```
POST /api/v1/tenants/{tenantId}/customers/{customerId}/blacklist
Headers: Authorization: Bearer {token}
{
  "reason": "Spam caller"
}
```

### Bulk Create Customers
```
POST /api/v1/tenants/{tenantId}/customers/bulk/create
Headers: Authorization: Bearer {token}
{
  "customers": [
    { "firstName": "John", "lastName": "Doe", "phone": "+1111111111" },
    { "firstName": "Jane", "lastName": "Smith", "phone": "+2222222222" }
  ]
}
```

### Export Customers
```
GET /api/v1/tenants/{tenantId}/customers/export/csv
Headers: Authorization: Bearer {token}
```

### Import Customers (CSV)
```
POST /api/v1/tenants/{tenantId}/customers/import/csv
Headers: Authorization: Bearer {token}
Content-Type: multipart/form-data

file: [CSV file]
```

---

## Knowledge Base Testing

### List Documents
```
GET /api/v1/tenants/{tenantId}/knowledge?page=1&limit=20
Headers: Authorization: Bearer {token}
```

### Upload Document (File)
```
POST /api/v1/tenants/{tenantId}/knowledge/upload
Headers: Authorization: Bearer {token}
Content-Type: multipart/form-data

file: [PDF/DOCX file]
title: "Product Manual"
description: "Complete product documentation"
tags: ["product", "manual"]
```

### Create Document (Text)
```
POST /api/v1/tenants/{tenantId}/knowledge
Headers: Authorization: Bearer {token}
{
  "title": "Company Policies",
  "type": "TEXT",
  "content": "Our company policy states that all returns must be processed within 30 days...",
  "tags": ["policy", "returns"]
}
```

### Semantic Search (Vector)
```
GET /api/v1/tenants/{tenantId}/knowledge/semantic-search?query=What+is+the+return+policy&limit=5
Headers: Authorization: Bearer {token}
```

### Keyword Search
```
GET /api/v1/tenants/{tenantId}/knowledge/search?query=return+policy
Headers: Authorization: Bearer {token}
```

### Get Document
```
GET /api/v1/tenants/{tenantId}/knowledge/{documentId}
Headers: Authorization: Bearer {token}
```

### Download Document
```
GET /api/v1/tenants/{tenantId}/knowledge/{documentId}/download
Headers: Authorization: Bearer {token}
```

### Update Document
```
PUT /api/v1/tenants/{tenantId}/knowledge/{documentId}
Headers: Authorization: Bearer {token}
{
  "title": "Updated Title",
  "tags": ["updated", "policy"]
}
```

### Delete Document
```
DELETE /api/v1/tenants/{tenantId}/knowledge/{documentId}
Headers: Authorization: Bearer {token}
```

### Get Embedding Statistics
```
GET /api/v1/tenants/{tenantId}/knowledge/embeddings/stats
Headers: Authorization: Bearer {token}
```

---

## Billing Testing

### Get Current Subscription
```
GET /api/v1/tenants/{tenantId}/billing/subscription
Headers: Authorization: Bearer {token}
```

### Create Subscription
```
POST /api/v1/tenants/{tenantId}/billing/subscribe
Headers: Authorization: Bearer {token}
{
  "plan": "PROFESSIONAL",
  "billingPeriod": "monthly"
}
```

### Create Checkout Session
```
POST /api/v1/tenants/{tenantId}/billing/checkout
Headers: Authorization: Bearer {token}
{
  "plan": "PROFESSIONAL",
  "billingPeriod": "monthly",
  "successUrl": "https://app.vecterai.com/billing/success",
  "cancelUrl": "https://app.vecterai.com/billing/cancel"
}
```

### Get Billing Portal URL
```
GET /api/v1/tenants/{tenantId}/billing/portal
Headers: Authorization: Bearer {token}
```

### Get Invoices
```
GET /api/v1/tenants/{tenantId}/billing/invoices?page=1&limit=10
Headers: Authorization: Bearer {token}
```

### Get Usage Stats
```
GET /api/v1/tenants/{tenantId}/billing/usage
Headers: Authorization: Bearer {token}
```

### List Payment Methods
```
GET /api/v1/tenants/{tenantId}/billing/payment-methods
Headers: Authorization: Bearer {token}
```

### Remove Payment Method
```
DELETE /api/v1/tenants/{tenantId}/billing/payment-methods/{paymentMethodId}
Headers: Authorization: Bearer {token}
```

### Cancel Subscription
```
DELETE /api/v1/tenants/{tenantId}/billing/subscription
Headers: Authorization: Bearer {token}
```

---

## CRM Integration Testing

### List Integrations
```
GET /api/v1/tenants/{tenantId}/crm-integrations
Headers: Authorization: Bearer {token}
```

### Get Supported Providers
```
GET /api/v1/tenants/{tenantId}/crm-integrations/providers
Headers: Authorization: Bearer {token}
```

### Create Integration (HubSpot API Key)
```
POST /api/v1/tenants/{tenantId}/crm-integrations
Headers: Authorization: Bearer {token}
{
  "provider": "HUBSPOT",
  "name": "Main HubSpot",
  "credentials": {
    "apiKey": "pat-na1-xxxxxxxx"
  },
  "config": {
    "syncContacts": true,
    "syncCompanies": true,
    "syncDeals": true,
    "syncDirection": "BIDIRECTIONAL"
  }
}
```

### Test Connection
```
POST /api/v1/tenants/{tenantId}/crm-integrations/{integrationId}/test-connection
Headers: Authorization: Bearer {token}
```

### Trigger Sync
```
POST /api/v1/tenants/{tenantId}/crm-integrations/{integrationId}/sync
Headers: Authorization: Bearer {token}
```

### Full Sync
```
POST /api/v1/tenants/{tenantId}/crm-integrations/{integrationId}/sync/full
Headers: Authorization: Bearer {token}
```

### Sync Customers from CRM
```
POST /api/v1/tenants/{tenantId}/crm-integrations/{integrationId}/sync/customers
Headers: Authorization: Bearer {token}
```

### Push Customer to CRM
```
POST /api/v1/tenants/{tenantId}/crm-integrations/{integrationId}/push-customer/{customerId}
Headers: Authorization: Bearer {token}
```

### Delete Integration
```
DELETE /api/v1/tenants/{tenantId}/crm-integrations/{integrationId}
Headers: Authorization: Bearer {token}
```

---

## Messaging Testing

### Send SMS
```
POST /api/v1/tenants/{tenantId}/messaging/sms
Headers: Authorization: Bearer {token}
{
  "to": "+1234567890",
  "message": "Hello! How can we help you today?"
}
```

### Send WhatsApp Message
```
POST /api/v1/tenants/{tenantId}/messaging/whatsapp
Headers: Authorization: Bearer {token}
{
  "to": "+1234567890",
  "message": "Hello! How can we help you today?"
}
```

### Send WhatsApp Template
```
POST /api/v1/tenants/{tenantId}/messaging/whatsapp-template
Headers: Authorization: Bearer {token}
{
  "to": "+1234567890",
  "templateName": "order_confirmation",
  "templateParams": {
    "order_id": "ORD-12345",
    "delivery_date": "January 30, 2024"
  }
}
```

### Bulk SMS
```
POST /api/v1/tenants/{tenantId}/messaging/bulk-sms
Headers: Authorization: Bearer {token}
{
  "recipients": ["+1111111111", "+2222222222"],
  "message": "Special promotion!"
}
```

### Get Message Status
```
GET /api/v1/tenants/{tenantId}/messaging/status/{messageSid}
Headers: Authorization: Bearer {token}
```

---

## WhatsApp Takeover (Human Handoff)

### Get Active Takeover Conversations
```
GET /api/v1/tenants/{tenantId}/whatsapp/takeover/active
Headers: Authorization: Bearer {token}
```

### Initiate Human Takeover
```
POST /api/v1/tenants/{tenantId}/whatsapp/takeover/{customerId}
Headers: Authorization: Bearer {token}
{
  "reason": "Customer requested human agent"
}
```

### Send Human Message
```
POST /api/v1/tenants/{tenantId}/whatsapp/takeover/{customerId}/message
Headers: Authorization: Bearer {token}
{
  "message": "Hi, I'm taking over this conversation. How can I help?"
}
```

### Get Conversation History
```
GET /api/v1/tenants/{tenantId}/whatsapp/takeover/{customerId}/messages
Headers: Authorization: Bearer {token}
```

### Release Back to AI
```
DELETE /api/v1/tenants/{tenantId}/whatsapp/takeover/{customerId}
Headers: Authorization: Bearer {token}
```

---

## Voice/Vapi Testing

### Vapi Tool Endpoints (Called by Vapi)

> **Note:** These endpoints are called by Vapi during calls, not directly by users.

#### Check Availability
```
POST /api/v1/webhooks/vapi/tools/check-availability
{
  "date": "2024-01-30",
  "serviceId": "service_123"
}
```

#### Book Appointment
```
POST /api/v1/webhooks/vapi/tools/book-appointment
{
  "customerId": "customer_123",
  "serviceId": "service_123",
  "staffId": "staff_123",
  "date": "2024-01-30",
  "time": "10:00"
}
```

#### Cancel Appointment
```
POST /api/v1/webhooks/vapi/tools/cancel-appointment
{
  "appointmentId": "appointment_123",
  "reason": "Customer requested cancellation"
}
```

#### Reschedule Appointment
```
POST /api/v1/webhooks/vapi/tools/reschedule-appointment
{
  "appointmentId": "appointment_123",
  "newDate": "2024-02-01",
  "newTime": "14:00"
}
```

#### Get Business Hours
```
POST /api/v1/webhooks/vapi/tools/get-business-hours
{
  "locationId": "location_123"
}
```

#### Transfer to Human
```
POST /api/v1/webhooks/vapi/tools/transfer-to-human
{
  "reason": "Customer requested human agent",
  "customerId": "customer_123"
}
```

#### Query Knowledge Base
```
POST /api/v1/webhooks/vapi/tools/query-knowledge
{
  "query": "What are your return policies?",
  "customerId": "customer_123"
}
```

### Call History
```
GET /api/v1/tenants/{tenantId}/calls?page=1&limit=20
Headers: Authorization: Bearer {token}
```

### Get Call Details
```
GET /api/v1/tenants/{tenantId}/calls/{callId}
Headers: Authorization: Bearer {token}
```

---

## Analytics Testing

### Get Dashboard Summary
```
GET /api/v1/analytics/tenants/{tenantId}/dashboard
Headers: Authorization: Bearer {token}
```

### Get Call Analytics
```
GET /api/v1/analytics/tenants/{tenantId}/calls?dateFrom=2024-01-01&dateTo=2024-01-31
Headers: Authorization: Bearer {token}
```

### Get Appointment Analytics
```
GET /api/v1/analytics/tenants/{tenantId}/appointments?dateFrom=2024-01-01&dateTo=2024-01-31
Headers: Authorization: Bearer {token}
```

### Get Customer Analytics
```
GET /api/v1/analytics/tenants/{tenantId}/customers?dateFrom=2024-01-01&dateTo=2024-01-31
Headers: Authorization: Bearer {token}
```

### Get Cost Analytics (Vapi)
```
GET /api/v1/analytics/tenants/{tenantId}/costs?dateFrom=2024-01-01&dateTo=2024-01-31
Headers: Authorization: Bearer {token}
```

### Get Revenue Summary
```
GET /api/v1/analytics/tenants/{tenantId}/revenue
Headers: Authorization: Bearer {token}
```

### Get Revenue by Period
```
GET /api/v1/analytics/tenants/{tenantId}/revenue/by-period?period=daily
Headers: Authorization: Bearer {token}
```

### Get Revenue by Service
```
GET /api/v1/analytics/tenants/{tenantId}/revenue/by-service
Headers: Authorization: Bearer {token}
```

### Get Revenue Trends
```
GET /api/v1/analytics/tenants/{tenantId}/revenue/trends
Headers: Authorization: Bearer {token}
```

---

## System Testing

### Liveness Check
```
GET /api/v1/health
```

### Readiness Check
```
GET /api/v1/health/ready
```

### Get Audit Logs
```
GET /api/v1/audit?page=1&limit=50&action=LOGIN
Headers: Authorization: Bearer {admin_token}
```

### Get Audit Logs for Tenant
```
GET /api/v1/audit/tenant/{tenantId}?page=1&limit=50
Headers: Authorization: Bearer {admin_token}
```

### Get Audit Statistics
```
GET /api/v1/audit/stats
Headers: Authorization: Bearer {admin_token}
```

### Export Audit Logs
```
GET /api/v1/audit/export?format=csv&dateFrom=2024-01-01&dateTo=2024-01-31
Headers: Authorization: Bearer {admin_token}
```

### Get Logs by User
```
GET /api/v1/audit/user/{userId}
Headers: Authorization: Bearer {admin_token}
```

---

## WebSocket Testing

### Connect to WebSocket
```javascript
const socket = io('ws://localhost:3000', {
  auth: {
    token: 'your_jwt_token'
  }
});

// Listen for new messages
socket.on('conversation:message', (data) => {
  console.log('New message:', data);
});

// Listen for conversation updates
socket.on('conversation:updated', (data) => {
  console.log('Conversation updated:', data);
});

// Join a conversation room
socket.emit('conversation:join', { conversationId: 'conv_123' });

// Send typing indicator
socket.emit('conversation:typing', { conversationId: 'conv_123' });
```

---

## Test Scenarios

### Scenario 1: Complete Customer Journey
1. Customer sends WhatsApp message (webhook received)
2. AI responds with knowledge base answer
3. Customer requests human agent
4. Human takeover triggered via `/whatsapp/takeover/{customerId}`
5. Agent responds via `/whatsapp/takeover/{customerId}/message`
6. Agent releases back to AI via DELETE `/whatsapp/takeover/{customerId}`

### Scenario 2: CRM Sync Flow
1. Create CRM integration via POST `/crm-integrations`
2. Test connection via POST `/crm-integrations/{id}/test-connection`
3. Trigger initial sync via POST `/crm-integrations/{id}/sync/full`
4. Verify customers imported via GET `/customers`
5. Push updates back via POST `/crm-integrations/{id}/push-customer/{customerId}`

### Scenario 3: Knowledge Base RAG
1. Upload document via POST `/knowledge/upload`
2. Check processing status via GET `/knowledge/{id}`
3. Wait for embeddings (check `/knowledge/embeddings/stats`)
4. Test semantic search via GET `/knowledge/semantic-search?query=...`
5. Verify AI uses knowledge via Vapi tool `/tools/query-knowledge`

### Scenario 4: Appointment Booking via Voice
1. Customer calls (Vapi webhook received)
2. AI checks availability via `/tools/check-availability`
3. AI books appointment via `/tools/book-appointment`
4. Customer context updated automatically
5. Confirmation sent via WhatsApp template

---

## cURL Examples

### Login and Save Token
```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@vecterai.com","password":"Test123!@#"}' \
  | jq -r '.accessToken')

echo $TOKEN
```

### Use Token in Requests
```bash
curl -X GET "http://localhost:3000/api/v1/tenants/{tenantId}/customers" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"
```

### Upload Knowledge Document
```bash
curl -X POST "http://localhost:3000/api/v1/tenants/{tenantId}/knowledge/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@./manual.pdf" \
  -F "title=Product Manual" \
  -F "tags=product,manual"
```

### Semantic Search
```bash
curl -X GET "http://localhost:3000/api/v1/tenants/{tenantId}/knowledge/semantic-search?query=How+do+I+return+a+damaged+product&limit=5" \
  -H "Authorization: Bearer $TOKEN"
```

### Send WhatsApp Message
```bash
curl -X POST "http://localhost:3000/api/v1/tenants/{tenantId}/messaging/whatsapp" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"to":"+1234567890","message":"Hello from VECTERAI!"}'
```

### Get Dashboard Analytics
```bash
curl -X GET "http://localhost:3000/api/v1/analytics/tenants/{tenantId}/dashboard" \
  -H "Authorization: Bearer $TOKEN"
```

---

## Endpoint Coverage Summary

| Module | Endpoints | Status |
|--------|-----------|--------|
| Auth | 12 | Complete |
| Users | 8 | Complete |
| Customer Contexts | 6 | Complete |
| Customers | 18 | Complete |
| Knowledge | 12 | Complete |
| Billing | 11 | Complete |
| CRM Integrations | 14 | Complete |
| Messaging | 5 | Complete |
| WhatsApp Takeover | 5 | Complete |
| Vapi Tools | 9 | Complete |
| Calls | 2 | Complete |
| Analytics | 11 | Complete |
| System/Health | 2 | Complete |
| Audit | 10 | Complete |

**Total: 125 endpoints implemented**
