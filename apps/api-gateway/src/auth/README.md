# Authentication Module Architecture

This document explains the architecture and design patterns used in the VECTERAI authentication module.

## Overview

The authentication module provides:
- JWT-based authentication with access and refresh tokens
- Multi-factor authentication (MFA) using TOTP
- Account lockout protection
- Password reset functionality
- Refresh token rotation for security

## Module Structure

```
auth/
├── auth.module.ts          # Module definition and dependency injection
├── auth.service.ts         # Core authentication logic
├── auth.controller.ts      # HTTP endpoints
├── jwt.strategy.ts         # Passport JWT strategy
├── decorators/             # Custom decorators
│   ├── current-user.decorator.ts
│   ├── rate-limit.decorator.ts
│   └── roles.decorator.ts
├── guards/                 # Route guards
│   ├── auth-rate-limit.guard.ts
│   └── index.ts
├── dto/                    # Data transfer objects
│   ├── auth.dto.ts
│   └── index.ts
├── mfa/                    # Multi-factor authentication
│   ├── mfa.controller.ts
│   ├── mfa.service.ts
│   ├── totp.service.ts
│   ├── recovery-codes.service.ts
│   └── dto/
└── services/               # Supporting services
    ├── account-lockout.service.ts
    ├── password-reset.service.ts
    ├── refresh-token.service.ts
    └── token-blacklist.service.ts
```

## Design Patterns

### 1. MFA Challenge Creator Callback Pattern

**Problem:** During login, `AuthService` needs to delegate to `MfaService` to create an MFA challenge when MFA is enabled. However, having `AuthService` directly depend on `MfaService` creates tight coupling and potential circular dependency issues.

**Solution:** Runtime setter callback pattern

```typescript
// auth.service.ts
export type MfaChallengeCreator = (userId: string, email: string) => Promise<MfaRequiredResponse>;

@Injectable()
export class AuthService {
  private mfaChallengeCreator?: MfaChallengeCreator;

  /**
   * Sets the MFA challenge creator callback.
   * Called by AuthModule during initialization to avoid circular dependency.
   */
  setMfaChallengeCreator(creator: MfaChallengeCreator): void {
    this.mfaChallengeCreator = creator;
  }

  async login(dto: LoginDto): Promise<LoginWithMfaResponse> {
    // ... authentication logic ...

    // Check if MFA is enabled for this user
    if (mfaSettings.enabled && this.mfaChallengeCreator) {
      return this.mfaChallengeCreator(user.id, user.email);
    }

    return this.generateTokens(user);
  }
}

// auth.module.ts
@Module({ /* ... */ })
export class AuthModule implements OnModuleInit {
  constructor(private readonly moduleRef: ModuleRef) {}

  onModuleInit(): void {
    const authService = this.moduleRef.get(AuthService, { strict: false });
    const mfaService = this.moduleRef.get(MfaService, { strict: false });

    // Wire up the callback at runtime
    authService.setMfaChallengeCreator(async (userId, email) =>
      mfaService.createMfaChallenge(userId, email)
    );
  }
}
```

**Benefits:**
- **Type-safe:** The `MfaChallengeCreator` type ensures correct parameters
- **Clear intent:** The relationship between services is explicitly documented
- **Testable:** Tests can inject mock callbacks for isolated testing
- **No circular imports:** The import graph remains acyclic
- **NestJS lifecycle compatible:** Uses `OnModuleInit` for proper initialization order

**Alternatives considered:**
1. **`forwardRef()`:** Works but hides the dependency relationship
2. **Event-based:** Too loosely coupled for a synchronous operation
3. **Direct injection:** Creates tight coupling and import cycles

### 2. Refresh Token Rotation

Implements secure token rotation to detect token theft:

```
Login → Token Family A created
  └── Refresh → New token in Family A, old token invalidated
        └── Refresh → New token in Family A, old token invalidated
              └── Reuse detected → ENTIRE Family A invalidated (theft protection)
```

### 3. Account Lockout Protection

Progressive lockout after failed login attempts:
- Tracks failed attempts per email
- Locks account after threshold (default: 5 attempts)
- Auto-unlocks after cooldown period (default: 15 minutes)
- Prevents user enumeration by treating non-existent users the same

## Security Features

1. **JWT Secret Validation:** Requires minimum 32-character secret, rejects placeholders
2. **Password Hashing:** bcrypt with cost factor 12
3. **Rate Limiting:** Configurable limits on authentication endpoints
4. **MFA Support:** TOTP-based with recovery codes
5. **Token Blacklisting:** Invalidated tokens are tracked to prevent reuse

## Testing

```bash
# Run auth module tests
npx nx test api-gateway --testPathPattern=auth

# Run specific test file
npx nx test api-gateway --testPathPattern=auth.service.spec
```

## Configuration

Environment variables:
- `JWT_SECRET` - Secret key for signing JWTs (required, min 32 chars)
- `JWT_EXPIRES_IN` - Access token expiry (default: 15m)
- `JWT_REFRESH_EXPIRES_IN` - Refresh token expiry (default: 7d)

## Related Modules

- **CacheModule:** Used for storing lockout state and token metadata
- **NotificationsModule:** Used for password reset emails
- **PrismaService:** Database access for user records
