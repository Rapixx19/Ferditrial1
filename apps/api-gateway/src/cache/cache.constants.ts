/**
 * Cache key generators for different data types.
 * Each function returns a properly namespaced key for cache storage.
 */
export const CACHE_KEYS = {
  /**
   * Key for storing blacklisted JWT tokens.
   * @param tokenHash - SHA256 hash of the JWT token
   */
  TOKEN_BLACKLIST: (tokenHash: string) => `auth:blacklist:${tokenHash}`,

  /**
   * Key for storing password reset tokens.
   * @param token - The password reset token
   */
  RESET_TOKEN: (token: string) => `auth:reset:${token}`,

  /**
   * Key for storing email verification tokens.
   * @param token - The verification token
   */
  VERIFICATION_TOKEN: (token: string) => `auth:verify:${token}`,

  /**
   * Key for rate limiting requests.
   * @param ip - Client IP address
   * @param method - HTTP method
   * @param path - Request path
   */
  RATE_LIMIT: (ip: string, method: string, path: string) => `rate:${ip}:${method}:${path}`,

  /**
   * Key for storing MFA challenge data.
   * @param challengeToken - Challenge token (not user ID, for security)
   */
  MFA_CHALLENGE: (challengeToken: string) => `mfa:challenge:${challengeToken}`,

  /**
   * Key for storing temporary MFA setup data.
   * @param userId - User ID
   */
  MFA_SETUP: (userId: string) => `mfa:setup:${userId}`,

  /**
   * Key for storing account lockout status.
   * @param identifier - User ID or email
   */
  ACCOUNT_LOCKOUT: (identifier: string) => `auth:lockout:${identifier}`,

  /**
   * Key for tracking failed login attempts.
   * @param identifier - User ID or email
   */
  LOGIN_ATTEMPTS: (identifier: string) => `auth:attempts:${identifier}`,

  /**
   * Key for storing refresh token data (hash -> family, user, etc.).
   * @param tokenHash - SHA256 hash of the refresh token
   */
  REFRESH_TOKEN: (tokenHash: string) => `auth:refresh:${tokenHash}`,

  /**
   * Key for storing all refresh tokens in a family (for invalidation on theft detection).
   * Stores a set of token hashes belonging to this family.
   * @param familyId - The token family ID (UUID)
   */
  REFRESH_TOKEN_FAMILY: (familyId: string) => `auth:refresh:family:${familyId}`,

  /**
   * Key for tracking used (rotated) refresh tokens.
   * When a token is used, it's added here. If seen again, it's a reuse attack.
   * @param tokenHash - SHA256 hash of the refresh token
   */
  REFRESH_TOKEN_USED: (tokenHash: string) => `auth:refresh:used:${tokenHash}`,

  // ==========================================================================
  // Token Governance
  // ==========================================================================

  /**
   * Real-time token usage counter per tenant per month.
   * Uses atomic increment for fast tracking.
   * @param tenantId - Tenant ID
   * @param yearMonth - Period in YYYY-MM format
   */
  TOKEN_USAGE: (tenantId: string, yearMonth: string) => `tokens:usage:${tenantId}:${yearMonth}`,

  /**
   * Cached tenant token config (tier + overrides).
   * @param tenantId - Tenant ID
   */
  TOKEN_CONFIG: (tenantId: string) => `tokens:config:${tenantId}`,

  /**
   * Set of fired alert thresholds for deduplication.
   * @param tenantId - Tenant ID
   * @param yearMonth - Period in YYYY-MM format
   */
  TOKEN_ALERTS: (tenantId: string, yearMonth: string) => `tokens:alerts:${tenantId}:${yearMonth}`,

  /**
   * AI pause status flag for a tenant.
   * @param tenantId - Tenant ID
   */
  TOKEN_PAUSED: (tenantId: string) => `tokens:paused:${tenantId}`,

  // ==========================================================================
  // RAG / Industry Brain
  // ==========================================================================

  /**
   * Cached embedding vector for a query text.
   * @param queryHash - SHA256 hash of the query text
   */
  RAG_EMBEDDING: (queryHash: string) => `rag:embedding:${queryHash}`,

  /**
   * Cached search results for a query + brain + tenant combination.
   * @param queryHash - Hash of {query, industryBrainId, tenantId}
   */
  RAG_SEARCH_RESULTS: (queryHash: string) => `rag:search:${queryHash}`,

  /**
   * Cached initial knowledge context for auto-RAG injection per tenant.
   * @param tenantId - Tenant ID
   * @param brainId - Industry brain ID
   */
  RAG_INITIAL_CONTEXT: (tenantId: string, brainId: string) => `rag:initial:${tenantId}:${brainId}`,
};

/**
 * Default TTL (Time To Live) values in seconds for different data types.
 */
export const CACHE_TTL = {
  /** Token blacklist entries expire after 24 hours */
  TOKEN_BLACKLIST: 24 * 60 * 60, // 24 hours

  /** Password reset tokens expire after 1 hour */
  RESET_TOKEN: 60 * 60, // 1 hour

  /** Email verification tokens expire after 24 hours */
  VERIFICATION_TOKEN: 24 * 60 * 60, // 24 hours

  /** Rate limit windows expire after 1 minute */
  RATE_LIMIT: 60, // 1 minute

  /** MFA challenges expire after 5 minutes */
  MFA_CHALLENGE: 5 * 60, // 5 minutes

  /** MFA setup data expires after 10 minutes */
  MFA_SETUP: 10 * 60, // 10 minutes

  /** Account lockout duration (15 minutes) */
  ACCOUNT_LOCKOUT: 15 * 60, // 15 minutes

  /** Failed login attempts window (15 minutes) */
  LOGIN_ATTEMPTS: 15 * 60, // 15 minutes

  /** Refresh token TTL (7 days) - matches JWT_REFRESH_EXPIRES_IN default */
  REFRESH_TOKEN: 7 * 24 * 60 * 60, // 7 days

  /** Refresh token family TTL (7 days) - same as refresh token */
  REFRESH_TOKEN_FAMILY: 7 * 24 * 60 * 60, // 7 days

  /** Used refresh token tracking TTL (7 days) - to detect reuse within token lifetime */
  REFRESH_TOKEN_USED: 7 * 24 * 60 * 60, // 7 days

  // Token Governance
  /** Token usage counter TTL (35 days - covers full billing period + buffer) */
  TOKEN_USAGE: 35 * 24 * 60 * 60, // 35 days

  /** Cached token config TTL (5 minutes) */
  TOKEN_CONFIG: 5 * 60, // 5 minutes

  /** Token alert dedup set TTL (35 days) */
  TOKEN_ALERTS: 35 * 24 * 60 * 60, // 35 days

  /** AI pause status flag TTL (1 hour, refreshed on check) */
  TOKEN_PAUSED: 60 * 60, // 1 hour

  // RAG / Industry Brain
  /** Embedding vector cache TTL (1 hour — same query text always produces the same vector) */
  RAG_EMBEDDING: 60 * 60, // 1 hour

  /** Search results cache TTL (5 minutes — documents can be updated) */
  RAG_SEARCH_RESULTS: 5 * 60, // 5 minutes

  /** Auto-RAG initial context TTL (10 minutes — invalidated on document upload) */
  RAG_INITIAL_CONTEXT: 10 * 60, // 10 minutes
};
