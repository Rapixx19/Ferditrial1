import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';
import { Logger } from '@nestjs/common';

const logger = new Logger('SSRFProtection');

/**
 * Private/reserved IP address ranges (CIDR notation)
 */
const PRIVATE_IP_RANGES = [
  // IPv4 private ranges
  { start: '10.0.0.0', end: '10.255.255.255', name: 'Class A Private' },
  { start: '172.16.0.0', end: '172.31.255.255', name: 'Class B Private' },
  { start: '192.168.0.0', end: '192.168.255.255', name: 'Class C Private' },
  // Loopback
  { start: '127.0.0.0', end: '127.255.255.255', name: 'Loopback' },
  // Link-local
  { start: '169.254.0.0', end: '169.254.255.255', name: 'Link-local (AWS Metadata)' },
  // Multicast
  { start: '224.0.0.0', end: '239.255.255.255', name: 'Multicast' },
  // Reserved
  { start: '0.0.0.0', end: '0.255.255.255', name: 'Reserved' },
  { start: '100.64.0.0', end: '100.127.255.255', name: 'Carrier-grade NAT' },
  { start: '192.0.0.0', end: '192.0.0.255', name: 'IETF Protocol' },
  { start: '192.0.2.0', end: '192.0.2.255', name: 'Documentation' },
  { start: '198.51.100.0', end: '198.51.100.255', name: 'Documentation' },
  { start: '203.0.113.0', end: '203.0.113.255', name: 'Documentation' },
  { start: '240.0.0.0', end: '255.255.255.255', name: 'Reserved' },
];

/**
 * Blocked hostnames that could be used for SSRF attacks
 */
const BLOCKED_HOSTNAMES = [
  'localhost',
  'localhost.localdomain',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '::',
  // AWS metadata service
  '169.254.169.254',
  'metadata.google.internal',
  'metadata.gke.internal',
  // Azure metadata
  '169.254.169.254',
  // Common internal hostnames
  'internal',
  'intranet',
  'corp',
  'private',
];

/**
 * Blocked ports commonly used for internal services
 */
const BLOCKED_PORTS = [
  22, // SSH
  25, // SMTP
  53, // DNS
  110, // POP3
  143, // IMAP
  445, // SMB
  3306, // MySQL
  5432, // PostgreSQL
  6379, // Redis
  27017, // MongoDB
  9200, // Elasticsearch
  11211, // Memcached
];

/**
 * Check if a string looks like an IPv4 address
 */
function isIPv4Format(str: string): boolean {
  const parts = str.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    const num = parseInt(part, 10);
    return !isNaN(num) && num >= 0 && num <= 255 && String(num) === part;
  });
}

/**
 * Convert IP address string to numeric value for range comparison
 */
function ipToNumber(ip: string): number {
  const parts = ip.split('.').map(Number);
  return (parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3];
}

/**
 * Check if an IP address is in a private/reserved range
 */
export function isPrivateIP(ip: string): { isPrivate: boolean; range?: string } {
  // Check for IPv6 loopback and private ranges
  if (
    ip === '::1' ||
    ip === '::' ||
    ip.startsWith('fe80:') ||
    ip.startsWith('fc') ||
    ip.startsWith('fd')
  ) {
    return { isPrivate: true, range: 'IPv6 Private/Loopback' };
  }

  // Only check IPv4 if it looks like an IP address
  if (!isIPv4Format(ip)) {
    return { isPrivate: false };
  }

  // Parse IPv4
  const ipNum = ipToNumber(ip);

  for (const range of PRIVATE_IP_RANGES) {
    const startNum = ipToNumber(range.start);
    const endNum = ipToNumber(range.end);
    if (ipNum >= startNum && ipNum <= endNum) {
      return { isPrivate: true, range: range.name };
    }
  }

  return { isPrivate: false };
}

/**
 * Check if a hostname is blocked
 */
export function isBlockedHostname(hostname: string): boolean {
  const lowerHostname = hostname.toLowerCase();

  // Direct match
  if (BLOCKED_HOSTNAMES.includes(lowerHostname)) {
    return true;
  }

  // Subdomain match (e.g., 'api.localhost' or 'internal.corp')
  for (const blocked of BLOCKED_HOSTNAMES) {
    if (lowerHostname.endsWith(`.${blocked}`)) {
      return true;
    }
  }

  // IP address in hostname
  const ipMatch = isPrivateIP(hostname);
  if (ipMatch.isPrivate) {
    return true;
  }

  return false;
}

/**
 * Check if a port is blocked
 */
export function isBlockedPort(port: number): boolean {
  return BLOCKED_PORTS.includes(port);
}

/**
 * Comprehensive URL validation result
 */
export interface SSRFValidationResult {
  isValid: boolean;
  error?: string;
  hostname?: string;
  port?: number;
  protocol?: string;
}

/**
 * Validate a URL for SSRF vulnerabilities
 */
export function validateUrlForSSRF(urlString: string, allowHttp = false): SSRFValidationResult {
  try {
    const url = new URL(urlString);

    // Protocol validation
    const validProtocols = allowHttp ? ['http:', 'https:'] : ['https:'];
    if (!validProtocols.includes(url.protocol)) {
      return {
        isValid: false,
        error: `Protocol ${url.protocol} is not allowed. Only ${validProtocols.join(' or ')} permitted.`,
      };
    }

    // Hostname validation
    if (isBlockedHostname(url.hostname)) {
      return {
        isValid: false,
        error: `Hostname ${url.hostname} is blocked for security reasons (private/internal address).`,
        hostname: url.hostname,
      };
    }

    // Port validation (if explicitly specified)
    const port = url.port ? parseInt(url.port, 10) : url.protocol === 'https:' ? 443 : 80;
    if (url.port && isBlockedPort(port)) {
      return {
        isValid: false,
        error: `Port ${port} is blocked for security reasons (commonly used for internal services).`,
        port,
      };
    }

    // Check for URL-encoded bypass attempts
    const decodedHostname = decodeURIComponent(url.hostname);
    if (decodedHostname !== url.hostname && isBlockedHostname(decodedHostname)) {
      return {
        isValid: false,
        error: `URL-encoded hostname ${url.hostname} resolves to blocked address.`,
        hostname: decodedHostname,
      };
    }

    // Check for userinfo-based bypasses (e.g., http://attacker.com@internal-server)
    if (url.username || url.password) {
      return {
        isValid: false,
        error: 'URLs with embedded credentials are not allowed.',
      };
    }

    return {
      isValid: true,
      hostname: url.hostname,
      port,
      protocol: url.protocol,
    };
  } catch (error) {
    return {
      isValid: false,
      error: `Invalid URL: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Custom decorator for SSRF-safe URL validation.
 * Blocks private IPs, metadata service endpoints, and dangerous ports.
 *
 * @example
 * ```typescript
 * class WebhookDto {
 *   @IsSSRFSafeUrl({ allowHttp: false })
 *   url: string;
 * }
 * ```
 */
export function IsSSRFSafeUrl(options?: { allowHttp?: boolean } & ValidationOptions) {
  const allowHttp = options?.allowHttp ?? process.env.NODE_ENV !== 'production';

  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSSRFSafeUrl',
      target: object.constructor,
      propertyName: propertyName,
      options: {
        message: `${propertyName} contains a potentially dangerous URL (private IP, metadata service, or blocked port)`,
        ...options,
      },
      validator: {
        validate(value: unknown, _args: ValidationArguments): boolean {
          if (value === null || value === undefined || value === '') {
            return true; // Allow empty values (use @IsNotEmpty separately if required)
          }
          if (typeof value !== 'string') {
            return false;
          }

          const result = validateUrlForSSRF(value, allowHttp);

          if (!result.isValid) {
            logger.warn(`SSRF validation failed for URL: ${result.error}`);
          }

          return result.isValid;
        },
      },
    });
  };
}

/**
 * Runtime URL validation for use before making HTTP requests.
 * Call this immediately before fetch() to prevent SSRF attacks.
 *
 * @param url - The URL to validate
 * @param allowHttp - Whether to allow HTTP (default: false in production)
 * @throws Error if URL is not safe
 */
export function assertSSRFSafeUrl(url: string, allowHttp = false): void {
  const result = validateUrlForSSRF(url, allowHttp);
  if (!result.isValid) {
    logger.error(`SSRF blocked: ${result.error} - URL: ${url}`);
    throw new Error(`SSRF protection: ${result.error}`);
  }
}
