/**
 * PII (Personally Identifiable Information) masking utilities.
 *
 * These functions mask sensitive data for safe logging while
 * preserving enough information for debugging purposes.
 */

/**
 * Masks an email address for safe logging.
 * Preserves first 2 characters of local part and first 2 characters of domain.
 *
 * @example
 * maskEmail("john.doe@example.com") // "jo***@ex***.com"
 * maskEmail("ab@cd.io") // "ab***@cd***.io"
 * maskEmail("a@b.co") // "a***@b***.co"
 *
 * @param email - The email address to mask
 * @returns The masked email address, or "[invalid-email]" if format is invalid
 */
export function maskEmail(email: string): string {
  if (!email || typeof email !== 'string') {
    return '[no-email]';
  }

  const atIndex = email.indexOf('@');
  if (atIndex === -1) {
    return '[invalid-email]';
  }

  const localPart = email.substring(0, atIndex);
  const domainPart = email.substring(atIndex + 1);

  // Get the domain name and TLD
  const lastDotIndex = domainPart.lastIndexOf('.');
  if (lastDotIndex === -1) {
    return '[invalid-email]';
  }

  const domainName = domainPart.substring(0, lastDotIndex);
  const tld = domainPart.substring(lastDotIndex);

  // Mask local part: show first 2 chars (or all if shorter)
  const maskedLocal = localPart.length > 2
    ? localPart.substring(0, 2) + '***'
    : localPart + '***';

  // Mask domain name: show first 2 chars (or all if shorter)
  const maskedDomain = domainName.length > 2
    ? domainName.substring(0, 2) + '***'
    : domainName + '***';

  return `${maskedLocal}@${maskedDomain}${tld}`;
}

/**
 * Masks a phone number for safe logging.
 * Preserves country code (if present) and last 4 digits.
 *
 * @example
 * maskPhone("+1234567890") // "+1***7890"
 * maskPhone("1234567890") // "***7890"
 * maskPhone("+44 123 456 7890") // "+44***7890"
 *
 * @param phone - The phone number to mask
 * @returns The masked phone number, or "[invalid-phone]" if too short
 */
export function maskPhone(phone: string): string {
  if (!phone || typeof phone !== 'string') {
    return '[no-phone]';
  }

  // Remove all non-digit characters except leading +
  const hasPlus = phone.startsWith('+');
  const digits = phone.replace(/\D/g, '');

  if (digits.length < 4) {
    return '[invalid-phone]';
  }

  // Get last 4 digits
  const lastFour = digits.substring(digits.length - 4);

  // For international numbers, try to preserve country code
  if (hasPlus && digits.length >= 7) {
    // Assume first 1-3 digits are country code
    const countryCodeLength = digits.length >= 11 ? 2 : 1;
    const countryCode = digits.substring(0, countryCodeLength);
    return `+${countryCode}***${lastFour}`;
  }

  return `***${lastFour}`;
}

/**
 * Masks a name for safe logging.
 * Shows first initial and last name initial.
 *
 * @example
 * maskName("John Doe") // "J*** D***"
 * maskName("Jane Smith-Jones") // "J*** S***"
 *
 * @param name - The name to mask
 * @returns The masked name
 */
export function maskName(name: string): string {
  if (!name || typeof name !== 'string') {
    return '[no-name]';
  }

  const parts = name.trim().split(/\s+/);

  return parts
    .map((part) => (part.length > 0 ? part[0] + '***' : ''))
    .join(' ');
}

/**
 * Masks an IP address for safe logging.
 * Preserves first octet for IPv4, first segment for IPv6.
 *
 * @example
 * maskIp("192.168.1.100") // "192.*.*.*"
 * maskIp("2001:0db8:85a3:0000:0000:8a2e:0370:7334") // "2001:****:****:****:****:****:****:****"
 *
 * @param ip - The IP address to mask
 * @returns The masked IP address
 */
export function maskIp(ip: string): string {
  if (!ip || typeof ip !== 'string') {
    return '[no-ip]';
  }

  // IPv6
  if (ip.includes(':')) {
    const segments = ip.split(':');
    if (segments.length > 1) {
      return segments[0] + ':****:****:****:****:****:****:****';
    }
    return '[invalid-ip]';
  }

  // IPv4
  if (ip.includes('.')) {
    const octets = ip.split('.');
    if (octets.length === 4) {
      return octets[0] + '.*.*.*';
    }
  }

  return '[invalid-ip]';
}
