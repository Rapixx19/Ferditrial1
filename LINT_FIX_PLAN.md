# Lint Issues Fix Plan

**Total Issues:** 53 errors, 7 warnings across 16 files
**Estimated Effort:** 2-3 hours

---

## Issue Summary

| Error Type | Count | Priority | Auto-fixable |
|------------|-------|----------|--------------|
| `@typescript-eslint/no-explicit-any` | ~45 | HIGH | No |
| Unused eslint-disable directives | 7 | LOW | Yes (`--fix`) |
| `@typescript-eslint/no-unused-vars` | 2 | MEDIUM | No |
| `@typescript-eslint/no-empty-function` | 1 | LOW | No |
| `@typescript-eslint/no-namespace` | 1 | LOW | No |
| `no-control-regex` | 1 | LOW | No |

---

## Phase 1: Auto-fixable Issues (5 minutes)

Run the auto-fix command to resolve 7 warnings:

```bash
cd apps/api-gateway && npx eslint . --fix
```

This will remove unused eslint-disable directives.

---

## Phase 2: High-Priority Fixes - `no-explicit-any` (1-2 hours)

### Files to Fix (by priority)

#### Group A: Core Services (High Impact)
| File | Errors | Complexity |
|------|--------|------------|
| `ai-client/ai-client.service.ts` | 4 | Medium |
| `ai-client/multi-agent.service.ts` | 21 | High |
| `webhooks/webhooks.service.ts` | 6 | Medium |
| `integrations/n8n.service.ts` | 6 | Medium |

#### Group B: Integration Services (Medium Impact)
| File | Errors | Complexity |
|------|--------|------------|
| `calendar-sync/calendar-sync.service.ts` | 4 | Medium |
| `calendar-sync/adapters/google-calendar.adapter.ts` | 1 | Low |
| `calendar-sync/calendar-sync.controller.ts` | 1 | Low |
| `integrations/elevenlabs.service.ts` | 2 | Low |

#### Group C: Other Services (Lower Impact)
| File | Errors | Complexity |
|------|--------|------------|
| `token-governance/token-governance.service.ts` | 2 | Low |
| `users/users.service.ts` | 2 | Low |
| `webhook-configs/webhook-configs.service.ts` | 2 | Low |
| `realtime/realtime.gateway.ts` | 1 | Low |

---

## Phase 3: Other Fixes (30 minutes)

### 3.1 Fix `no-unused-vars`
**File:** `industry-brain/document-processor.service.ts:431`
```typescript
// Change from:
} catch (error) {
// To:
} catch (_error) {
```

### 3.2 Fix `no-empty-function`
**File:** `common/language-detection/runner/evaluation-runner.ts:85`
```typescript
// Add a comment or noop implementation
() => { /* intentionally empty */ }
```

### 3.3 Fix `no-namespace`
**File:** `common/logger/request-id.middleware.ts:7`
```typescript
// Convert namespace to module syntax
// Change from:
declare namespace Express {
  interface Request { ... }
}
// To:
declare module 'express' {
  interface Request { ... }
}
```

### 3.4 Fix `no-control-regex`
**File:** `industry-brain/document-processor.service.ts:417`
```typescript
// Escape or use Unicode escapes for control characters
```

---

## Implementation Strategy

### Option A: Fix All Now (Comprehensive)
Fix all 53 errors in one session. Best for complete cleanup.

### Option B: Fix by Priority (Incremental)
1. Run `--fix` for auto-fixable (Phase 1)
2. Fix Group A files first (most impactful)
3. Fix remaining groups in subsequent PRs

### Option C: Suppress Non-Critical (Quick)
Add eslint-disable comments for non-critical `any` usages where proper typing is complex (e.g., external API responses).

---

## Type Definitions Needed

For `no-explicit-any` fixes, we'll need to create/use proper types:

```typescript
// Common types to create in shared-types package:

// For AI/LLM responses
interface LLMResponse {
  content: string;
  usage?: { tokens: number };
  // ...
}

// For webhook payloads
interface WebhookPayload {
  event: string;
  data: Record<string, unknown>;
  timestamp: string;
}

// For N8N responses
interface N8NWorkflowResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

// For Google Calendar API
interface GoogleCalendarEvent {
  id: string;
  summary: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  // ...
}
```

---

## Recommended Approach

**For Production Deployment:**
- Phase 1 (auto-fix) - Do immediately
- Phase 3 (quick fixes) - Do immediately
- Phase 2 Group A - Fix within 1 week
- Phase 2 Groups B & C - Fix within 2 weeks

**For Immediate Full Fix:**
Run all phases sequentially, taking ~2-3 hours.

---

## Commands

```bash
# Phase 1: Auto-fix
cd apps/api-gateway && npx eslint . --fix

# Check remaining issues
npx nx lint api-gateway

# Fix specific file
npx eslint src/path/to/file.ts --fix
```

---

## Post-Fix Verification

After fixing:
1. Run `npm run build` - ensure no TypeScript errors
2. Run `npm run lint` - ensure 0 errors
3. Run `npm run test` - ensure no regressions
