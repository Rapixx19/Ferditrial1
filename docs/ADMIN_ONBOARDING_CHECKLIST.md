# Admin Onboarding Checklist

Step-by-step guide for onboarding new clients via the Admin Dashboard.

---

## Before You Start

Gather this information from the client:

- [ ] Business name
- [ ] Owner name
- [ ] Owner email (must not already exist in system)
- [ ] Business address
- [ ] Business phone number (for human transfer)
- [ ] Business hours
- [ ] Industry type (Restaurant, Salon, etc.)
- [ ] Language preference (English, Spanish, German, Italian)
- [ ] Timezone

---

## Step 1: Create the Tenant

**Admin Dashboard → Tenants → New Tenant**

Fill in:
| Field | Value |
|-------|-------|
| Business Name | Client's business name |
| Owner Name | Client's name |
| Owner Email | Client's email |
| Industry | Select from dropdown |
| Phone Number | Leave empty (assign later) or enter Twilio number |
| Subscription Tier | Starter / Professional / Enterprise |

Click **Create Tenant**

**Result**:
- Tenant created in `draft` status
- Owner user created (inactive, temporary password)
- Subdomain generated (e.g., `sunshine-pizza`)

---

## Step 2: Configure the Tenant

**Admin Dashboard → Tenant Detail → Configuration**

Set:
| Setting | Value |
|---------|-------|
| Timezone | Client's timezone (e.g., `Europe/Vienna`) |
| Language | `en`, `es`, `de`, or `it` |
| Tone | `professional`, `friendly`, or `casual` |
| Greeting | Custom greeting or use default |
| Transfer Number | Human fallback number |
| Website | Client's website URL |
| Address | Full business address |
| Business Hours | Set for each day |

Click **Save Configuration**

---

## Step 3: Assign a Phone Number

**Option A: From Pool**
- Admin Dashboard → Phone Numbers → Available
- Select a number → Assign to Tenant

**Option B: Import from Twilio**
- Get Twilio number SID
- Admin Dashboard → Tenant → Assign Phone Number
- Enter the Twilio number

**Result**: Phone number linked to tenant

---

## Step 4: Provision the AI Assistant

**Admin Dashboard → Tenant Detail → AI Assistant → Provision**

This will:
1. Create Vapi assistant with tenant settings
2. Configure greeting, language, tone
3. Import phone number to Vapi
4. Link phone to assistant

**Result**:
- Tenant moves to `qa_ready` status
- `vapiAssistantId` and `vapiPhoneNumberId` stored

---

## Step 5: Add Industry Knowledge (Optional)

**Admin Dashboard → Tenant → The Brain**

Add starter knowledge:
- [ ] Business description
- [ ] Menu items (for restaurants)
- [ ] Services offered
- [ ] Common FAQs
- [ ] Policies (cancellation, parking, etc.)

---

## Step 6: Run QA Simulation (Optional)

**Admin Dashboard → Tenant → QA Testing**

Run test scenarios:
- [ ] New reservation booking
- [ ] Availability check
- [ ] Menu inquiry
- [ ] Business hours question
- [ ] Transfer to human

Review results and fix any issues before going live.

---

## Step 7: Generate Preview (Optional)

**Admin Dashboard → Tenant → Generate Preview**

Share preview link with client for approval before activation.

Preview valid for 72 hours.

---

## Step 8: Activate the Tenant

**Admin Dashboard → Tenant → Activate**

This will:
1. Set tenant to `live` status
2. Activate owner user account
3. Send welcome email with login details

**Result**: Client can now log in!

---

## Step 9: Send Client Onboarding Materials

Send to client:
- [ ] Dashboard URL
- [ ] Login email
- [ ] Temporary password (or password reset link)
- [ ] Getting Started Guide (docs/CLIENT_GETTING_STARTED.md)
- [ ] Phone number for testing

---

## Step 10: Verify with Client

Schedule a call or send instructions to:
- [ ] Log in and change password
- [ ] Review business settings
- [ ] Make a test call
- [ ] Create a test reservation
- [ ] Review The Brain / add knowledge

---

## Quick Reference: API Endpoints

If using the API directly:

```bash
# 1. Create tenant shell
POST /api/admin-onboarding/tenants
{
  "businessName": "Sunshine Pizza",
  "ownerEmail": "owner@sunshinepizza.com",
  "ownerName": "John Doe"
}

# 2. Configure tenant
PUT /api/admin-onboarding/tenants/:id/configure
{
  "timezone": "Europe/Vienna",
  "language": "de",
  "tone": "friendly",
  "greeting": "Danke für Ihren Anruf bei Sunshine Pizza!"
}

# 3. Provision AI
POST /api/admin-onboarding/tenants/:id/provision-ai

# 4. Run QA (optional)
POST /api/admin-onboarding/tenants/:id/qa-simulation
{
  "scenarioIds": ["new-booking", "hours-check"]
}

# 5. Activate
POST /api/admin-onboarding/tenants/:id/activate

# Check status anytime
GET /api/admin-onboarding/tenants/:id/status
```

---

## Deployment Status Flow

```
draft → qa_ready → live
```

| Status | Meaning |
|--------|---------|
| `draft` | Tenant created, not yet configured |
| `qa_ready` | AI provisioned, ready for testing |
| `live` | Tenant activated, client can use |

---

## Troubleshooting

### "VAPI not configured"
- Check `VAPI_API_KEY` is set in environment
- Verify Vapi account is active

### "Phone number already assigned"
- Check if number is already linked to another tenant
- Release the number first if reassigning

### "Owner email already exists"
- User with this email already exists
- Use a different email or link existing user

### "AI assistant not responding"
- Check Vapi dashboard for errors
- Verify webhook URL is correct
- Check Twilio number is imported to Vapi

---

## Post-Onboarding Support

First 7 days:
- [ ] Check call logs for issues
- [ ] Review AI accuracy
- [ ] Help client add knowledge
- [ ] Answer client questions

---

*Keep this checklist handy when onboarding new clients!*
