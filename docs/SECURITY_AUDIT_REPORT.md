# VECTERAI Platform — Security Audit Report

**Date:** 2026-01-26
**Scope:** `apps/api-gateway` (NestJS backend)
**Status:** All identified fixes applied

---

## Executive Summary

A comprehensive security audit was performed on the VECTERAI API Gateway. The audit identified vulnerabilities across authentication, webhook verification, input validation, and prompt injection surfaces. All critical and high-severity findings have been remediated. The platform now enforces signature verification on all VAPI endpoints, rate-limits sensitive auth flows, validates user-supplied inputs rigorously, and sanitizes data injected into AI system prompts.

---

## Findings & Fixes Applied

### 1. VAPI Tool Endpoint Signature Verification — CRITICAL

**File:** `src/vapi/vapi-webhook.controller.ts`

**Issue:** All 9 VAPI tool endpoints (`check-availability`, `book-appointment`, `cancel-appointment`, `get-business-hours`, `transfer-to-human`, `get-customer-info`, `reschedule-appointment`, `get-services`, `query-knowledge`) accepted the `x-vapi-signature` header but never verified it. An attacker could invoke tool endpoints directly with crafted payloads, bypassing VAPI entirely.

**Fix:**
- Added `verifyToolSignature()` private helper that enforces HMAC-SHA256 signature verification in production.
- Updated all 9 tool methods: renamed `_signature` → `signature`, added `@Req() req: RawBodyRequest<Request>` parameter, and called `this.verifyToolSignature(signature, req)` as the first line.
- In non-production environments, verification is skipped to allow local development.

---

### 2. Auth Rate Limiting — HIGH

**File:** `src/auth/auth.controller.ts`

**Issue:** The `POST /auth/refresh` and `POST /auth/change-password` endpoints had no rate limiting, making them vulnerable to brute-force/abuse.

**Fix:**
- `POST /auth/refresh`: Added `@UseGuards(AuthRateLimitGuard)` and `@RateLimit({ limit: 10, ttl: 60 })` (10 requests/minute/IP).
- `POST /auth/change-password`: Added `@UseGuards(AuthRateLimitGuard)` and `@RateLimit({ limit: 3, ttl: 60 })` (3 requests/minute/IP).

---

### 3. Subdomain Validation — HIGH

**Files:** `src/onboarding/dto/onboarding.dto.ts`, `src/onboarding/onboarding.service.ts`

**Issue:** The subdomain field accepted any string matching `^[a-z0-9-]+$` with no minimum length, allowing single-character or empty subdomains and subdomains starting/ending with hyphens (which are invalid in DNS).

**Fix:**
- DTO: Added `@MinLength(3)` validator. Updated regex to `^[a-z0-9]([a-z0-9-]*[a-z0-9])?$` to enforce valid DNS subdomain rules (must start and end with alphanumeric).
- Service: `generateSubdomain()` now pads auto-generated subdomains shorter than 3 characters with random alphanumeric characters.

---

### 4. Prompt Injection Mitigation — HIGH

**File:** `src/vapi/vapi.service.ts`

**Issue:** Tenant names and greeting text were interpolated directly into AI system prompts without sanitization. A malicious tenant name (e.g., containing control characters or prompt override instructions) could manipulate assistant behavior.

**Fix:**
- Added `sanitizePromptInput()` helper that strips control characters, collapses whitespace, trims, and truncates to 200 characters.
- Applied to: assistant name (`buildAssistantConfig`), greeting (`firstMessage`), and tenant name in system prompt (`buildDefaultSystemPrompt`).

---

### 5. Webhook Secret Production Enforcement — MEDIUM

**File:** `src/vapi/vapi.service.ts`

**Issue:** When `VAPI_WEBHOOK_SECRET` was not set, `verifyWebhookSignature()` returned `true` unconditionally, including in production. This silently disabled signature verification.

**Fix:**
- In production (`NODE_ENV=production`): logs a CRITICAL error and returns `false` (all verifications fail until the secret is configured).
- In development: logs a warning and returns `true` (existing behavior preserved for local development).

---

### 6. Website URL Validation — MEDIUM

**File:** `src/onboarding/dto/onboarding.dto.ts`

**Issue:** The `website` field in the onboarding DTO accepted any string up to 500 characters, without validating it as a proper URL.

**Fix:** Added `@IsUrl({ require_protocol: true })` validator requiring a valid URL with protocol (e.g., `https://example.com`).

---

### 7. Tenant Guard Debug Logging — MEDIUM

**File:** `src/common/guards/tenant.guard.ts`

**Issue:** When `TenantGuard` was applied to a route without a `:tenantId` parameter, it silently passed through. This made it difficult to detect misconfigured routes during development.

**Fix:** Added `this.logger.debug()` logging when the guard encounters a route without `:tenantId`, including the HTTP method/URL and a hint about adding the param if the route should be tenant-scoped.

---

### 8. Implicit Type Conversion Warning — LOW

**File:** `src/main.ts`

**Issue:** `enableImplicitConversion: true` in the global `ValidationPipe` can cause unexpected type coercions (e.g., string `"true"` → boolean `true`), potentially bypassing validation logic.

**Fix:** Added a warning comment documenting the risk and recommending migration to explicit `@Type()` decorators.

---

## Files Modified

| File | Changes |
|------|---------|
| `src/vapi/vapi-webhook.controller.ts` | Signature verification helper + all 9 tool endpoints |
| `src/auth/auth.controller.ts` | Rate limiting on `/refresh` and `/change-password` |
| `src/onboarding/dto/onboarding.dto.ts` | `MinLength`, regex fix on subdomain; `@IsUrl` on website |
| `src/onboarding/onboarding.service.ts` | Subdomain generator min-length padding |
| `src/vapi/vapi.service.ts` | Prompt sanitizer, webhook secret production enforcement |
| `src/common/guards/tenant.guard.ts` | Debug logging for missing tenantId routes |
| `src/main.ts` | Warning comment on `enableImplicitConversion` |

---

## Verification Results

| Check | Result |
|-------|--------|
| `npx tsc --noEmit` | 0 errors |
| Jest test suites | 81/82 passed (1 pre-existing failure in `industry-brain/chunking.service.spec.ts`) |
| VAPI tests | All pass |
| Auth tests | All pass |
| Onboarding tests | All pass |

---

## Remaining Architectural Recommendations

These items are not critical vulnerabilities but would improve the security posture long-term:

### 1. Remove `enableImplicitConversion` (Low effort, Medium impact)
Migrate query DTOs to use explicit `@Type(() => Number)` decorators and remove the global `enableImplicitConversion: true` flag to prevent unexpected type coercions.

### 2. CSRF Protection for Cookie-based Auth (Medium effort, Medium impact)
The refresh token is stored in an httpOnly cookie with `sameSite: 'strict'`. Consider adding a CSRF token for additional defense-in-depth, especially if `sameSite` requirements are ever relaxed.

### 3. Webhook Replay Attack Prevention (Medium effort, Medium impact)
The VAPI webhook signature verification does not include timestamp validation. Consider adding a check that the request timestamp is within an acceptable window (e.g., 5 minutes) to prevent replay attacks.

### 4. Rate Limiting Infrastructure (Medium effort, High impact)
The current `AuthRateLimitGuard` uses an in-memory store. For multi-instance deployments, migrate to a Redis-backed rate limiter to share state across instances.

### 5. Secret Rotation Strategy (Low effort, Medium impact)
Document a runbook for rotating `JWT_SECRET`, `VAPI_WEBHOOK_SECRET`, `CRM_ENCRYPTION_KEY`, and `STRIPE_WEBHOOK_SECRET` without downtime.

### 6. Input Length Limits on AI-facing Fields (Low effort, Low impact)
While prompt inputs are now sanitized and truncated to 200 chars, consider adding explicit `@MaxLength()` validators on all fields that flow into AI prompts (business name, greeting, tone) at the DTO level.

---

## Security Posture Summary

| Category | Status |
|----------|--------|
| Authentication & Authorization | Strong — JWT + httpOnly cookies, MFA support, rate limiting on all auth endpoints |
| Webhook Security | Strong — HMAC-SHA256 verification on all VAPI endpoints, Stripe signature guard, Twilio signature guard |
| Input Validation | Strong — class-validator with whitelist, URL validation, subdomain regex, prompt sanitization |
| API Security | Strong — Helmet headers, strict CORS, global prefix, Swagger disabled in production |
| Secrets Management | Good — Environment validation at startup, production enforcement for critical secrets |
| Rate Limiting | Good — Applied to login, register, forgot-password, reset-password, refresh, change-password |
| Audit Logging | Good — Audit interceptor for sensitive operations |
| Data Protection | Good — CRM credential encryption, password hashing with bcrypt |

**Overall Assessment: The VECTERAI API Gateway has a solid security foundation with all critical and high-severity issues remediated.**
