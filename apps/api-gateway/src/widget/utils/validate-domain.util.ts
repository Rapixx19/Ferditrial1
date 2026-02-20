/**
 * apps/api-gateway/src/widget/utils/validate-domain.util.ts
 *
 * Purpose: Domain validation utilities for widget security
 * Responsibilities:
 *   - Parse and validate origin URLs safely
 *   - Check origin against allowed domains list
 *   - Support subdomain matching
 *   - Prevent domain spoofing attacks
 */

/**
 * Result of domain validation
 */
export interface DomainValidationResult {
  /** Whether the origin is allowed */
  valid: boolean;
  /** Parsed hostname if valid */
  hostname?: string;
  /** Error message if invalid */
  error?: string;
}

/**
 * Safely parses a URL and extracts the hostname.
 * Returns null if the URL is invalid or malformed.
 *
 * @param urlString - The URL string to parse
 * @returns Parsed URL object or null if invalid
 */
function safeParseUrl(urlString: string): URL | null {
  if (!urlString || typeof urlString !== 'string') {
    return null;
  }

  // Trim whitespace and check for common attacks
  const trimmed = urlString.trim();

  // Reject URLs with javascript:, data:, or other dangerous schemes
  const dangerousSchemes = ['javascript:', 'data:', 'vbscript:', 'file:'];
  const lowerUrl = trimmed.toLowerCase();
  if (dangerousSchemes.some((scheme) => lowerUrl.startsWith(scheme))) {
    return null;
  }

  try {
    const url = new URL(trimmed);

    // Only allow http and https schemes
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }

    // Reject URLs with credentials (user:pass@domain)
    if (url.username || url.password) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

/**
 * Normalizes a domain string for comparison.
 * Removes protocol, trailing slashes, and converts to lowercase.
 *
 * @param domain - The domain string to normalize
 * @returns Normalized domain or null if invalid
 */
function normalizeDomain(domain: string): string | null {
  if (!domain || typeof domain !== 'string') {
    return null;
  }

  let normalized = domain.trim().toLowerCase();

  // If it looks like a full URL, parse it
  if (normalized.startsWith('http://') || normalized.startsWith('https://')) {
    const parsed = safeParseUrl(normalized);
    return parsed?.hostname || null;
  }

  // Remove any trailing slashes or paths
  normalized = normalized.replace(/\/.*$/, '');

  // Remove any port numbers
  normalized = normalized.replace(/:\d+$/, '');

  // Basic hostname validation
  // Hostnames can contain alphanumeric, dots, and hyphens
  const hostnameRegex = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;
  if (!hostnameRegex.test(normalized)) {
    return null;
  }

  return normalized;
}

/**
 * Checks if a hostname matches an allowed domain pattern.
 * Supports exact matches and wildcard subdomain patterns.
 *
 * Patterns:
 * - "example.com" matches only "example.com"
 * - "*.example.com" matches any subdomain of example.com
 * - ".example.com" also matches any subdomain (alternative syntax)
 *
 * @param hostname - The hostname to check
 * @param allowedDomain - The allowed domain pattern
 * @returns True if hostname matches the pattern
 */
function matchesDomain(hostname: string, allowedDomain: string): boolean {
  const normalizedHostname = hostname.toLowerCase();
  const normalizedAllowed = allowedDomain.toLowerCase();

  // Exact match
  if (normalizedHostname === normalizedAllowed) {
    return true;
  }

  // Wildcard subdomain pattern: *.example.com
  if (normalizedAllowed.startsWith('*.')) {
    const baseDomain = normalizedAllowed.slice(2);

    // Check if hostname ends with .baseDomain
    if (normalizedHostname.endsWith(`.${baseDomain}`)) {
      return true;
    }

    // Also match the base domain itself (*.example.com should match example.com)
    if (normalizedHostname === baseDomain) {
      return true;
    }
  }

  // Alternative subdomain pattern: .example.com (matches any subdomain)
  if (normalizedAllowed.startsWith('.')) {
    const baseDomain = normalizedAllowed.slice(1);

    if (normalizedHostname.endsWith(normalizedAllowed)) {
      return true;
    }

    if (normalizedHostname === baseDomain) {
      return true;
    }
  }

  return false;
}

/**
 * Validates whether an origin is allowed based on the allowed domains list.
 *
 * Security considerations:
 * - Always parses URLs safely to prevent injection attacks
 * - Rejects credentials in URLs
 * - Only allows http/https protocols
 * - Normalizes all comparisons to lowercase
 * - Supports subdomain wildcards
 *
 * @param origin - The Origin header value from the request
 * @param allowedDomains - List of allowed domain patterns
 * @returns Validation result with details
 */
export function isAllowedDomain(
  origin: string | undefined | null,
  allowedDomains: string[],
): DomainValidationResult {
  // No origin provided
  if (!origin) {
    return {
      valid: false,
      error: 'Origin header is missing',
    };
  }

  // Parse the origin URL
  const parsedOrigin = safeParseUrl(origin);
  if (!parsedOrigin) {
    return {
      valid: false,
      error: 'Invalid origin URL format',
    };
  }

  const hostname = parsedOrigin.hostname;

  // No allowed domains configured - reject all
  if (!allowedDomains || allowedDomains.length === 0) {
    return {
      valid: false,
      hostname,
      error: 'No allowed domains configured',
    };
  }

  // Check against each allowed domain
  for (const allowedDomain of allowedDomains) {
    const normalized = normalizeDomain(allowedDomain);
    if (!normalized) {
      // Skip invalid patterns
      continue;
    }

    // Handle wildcard patterns
    if (allowedDomain.startsWith('*.') || allowedDomain.startsWith('.')) {
      if (matchesDomain(hostname, allowedDomain)) {
        return {
          valid: true,
          hostname,
        };
      }
    } else if (hostname === normalized) {
      // Exact match
      return {
        valid: true,
        hostname,
      };
    }
  }

  return {
    valid: false,
    hostname,
    error: `Domain '${hostname}' is not in the allowed list`,
  };
}

/**
 * Validates a list of domain patterns.
 * Returns an array of invalid domains with error messages.
 *
 * @param domains - List of domain patterns to validate
 * @returns Array of validation errors (empty if all valid)
 */
export function validateDomainList(domains: string[]): { domain: string; error: string }[] {
  const errors: { domain: string; error: string }[] = [];

  for (const domain of domains) {
    // Skip wildcard prefixes for normalization
    let toValidate = domain;
    if (domain.startsWith('*.')) {
      toValidate = domain.slice(2);
    } else if (domain.startsWith('.')) {
      toValidate = domain.slice(1);
    }

    const normalized = normalizeDomain(toValidate);
    if (!normalized) {
      errors.push({
        domain,
        error: 'Invalid domain format',
      });
    }
  }

  return errors;
}
