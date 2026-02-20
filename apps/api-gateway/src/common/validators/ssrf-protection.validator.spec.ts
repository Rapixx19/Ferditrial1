import {
  isPrivateIP,
  isBlockedHostname,
  isBlockedPort,
  validateUrlForSSRF,
  assertSSRFSafeUrl,
} from './ssrf-protection.validator.js';

describe('SSRF Protection Validator', () => {
  describe('isPrivateIP', () => {
    it('should detect Class A private IPs (10.x.x.x)', () => {
      expect(isPrivateIP('10.0.0.1').isPrivate).toBe(true);
      expect(isPrivateIP('10.255.255.255').isPrivate).toBe(true);
      expect(isPrivateIP('10.128.64.32').isPrivate).toBe(true);
    });

    it('should detect Class B private IPs (172.16-31.x.x)', () => {
      expect(isPrivateIP('172.16.0.1').isPrivate).toBe(true);
      expect(isPrivateIP('172.31.255.255').isPrivate).toBe(true);
      expect(isPrivateIP('172.20.10.5').isPrivate).toBe(true);
    });

    it('should detect Class C private IPs (192.168.x.x)', () => {
      expect(isPrivateIP('192.168.0.1').isPrivate).toBe(true);
      expect(isPrivateIP('192.168.255.255').isPrivate).toBe(true);
      expect(isPrivateIP('192.168.1.100').isPrivate).toBe(true);
    });

    it('should detect loopback IPs (127.x.x.x)', () => {
      expect(isPrivateIP('127.0.0.1').isPrivate).toBe(true);
      expect(isPrivateIP('127.255.255.255').isPrivate).toBe(true);
    });

    it('should detect AWS/cloud metadata IPs (169.254.x.x)', () => {
      expect(isPrivateIP('169.254.169.254').isPrivate).toBe(true);
      expect(isPrivateIP('169.254.0.1').isPrivate).toBe(true);
    });

    it('should detect IPv6 loopback and private', () => {
      expect(isPrivateIP('::1').isPrivate).toBe(true);
      expect(isPrivateIP('::').isPrivate).toBe(true);
      expect(isPrivateIP('fe80::1').isPrivate).toBe(true);
      expect(isPrivateIP('fc00::1').isPrivate).toBe(true);
      expect(isPrivateIP('fd00::1').isPrivate).toBe(true);
    });

    it('should allow public IPs', () => {
      expect(isPrivateIP('8.8.8.8').isPrivate).toBe(false);
      expect(isPrivateIP('1.1.1.1').isPrivate).toBe(false);
      expect(isPrivateIP('54.239.28.85').isPrivate).toBe(false);
      expect(isPrivateIP('172.217.14.110').isPrivate).toBe(false); // Not in 172.16-31 range
    });

    it('should detect reserved ranges', () => {
      expect(isPrivateIP('0.0.0.0').isPrivate).toBe(true);
      expect(isPrivateIP('240.0.0.1').isPrivate).toBe(true);
      expect(isPrivateIP('100.64.0.1').isPrivate).toBe(true); // Carrier-grade NAT
    });
  });

  describe('isBlockedHostname', () => {
    it('should block localhost variants', () => {
      expect(isBlockedHostname('localhost')).toBe(true);
      expect(isBlockedHostname('LOCALHOST')).toBe(true);
      expect(isBlockedHostname('localhost.localdomain')).toBe(true);
      expect(isBlockedHostname('api.localhost')).toBe(true);
    });

    it('should block IP addresses', () => {
      expect(isBlockedHostname('127.0.0.1')).toBe(true);
      expect(isBlockedHostname('0.0.0.0')).toBe(true);
      expect(isBlockedHostname('::1')).toBe(true);
    });

    it('should block cloud metadata endpoints', () => {
      expect(isBlockedHostname('169.254.169.254')).toBe(true);
      expect(isBlockedHostname('metadata.google.internal')).toBe(true);
    });

    it('should block internal hostname patterns', () => {
      expect(isBlockedHostname('internal')).toBe(true);
      expect(isBlockedHostname('api.internal')).toBe(true);
      expect(isBlockedHostname('db.corp')).toBe(true);
    });

    it('should allow public hostnames', () => {
      expect(isBlockedHostname('example.com')).toBe(false);
      expect(isBlockedHostname('api.github.com')).toBe(false);
      expect(isBlockedHostname('webhook.site')).toBe(false);
      expect(isBlockedHostname('n8n.cloud')).toBe(false);
    });
  });

  describe('isBlockedPort', () => {
    it('should block database ports', () => {
      expect(isBlockedPort(3306)).toBe(true); // MySQL
      expect(isBlockedPort(5432)).toBe(true); // PostgreSQL
      expect(isBlockedPort(6379)).toBe(true); // Redis
      expect(isBlockedPort(27017)).toBe(true); // MongoDB
    });

    it('should block other internal service ports', () => {
      expect(isBlockedPort(22)).toBe(true); // SSH
      expect(isBlockedPort(25)).toBe(true); // SMTP
      expect(isBlockedPort(9200)).toBe(true); // Elasticsearch
      expect(isBlockedPort(11211)).toBe(true); // Memcached
    });

    it('should allow standard web ports', () => {
      expect(isBlockedPort(80)).toBe(false);
      expect(isBlockedPort(443)).toBe(false);
      expect(isBlockedPort(8080)).toBe(false);
      expect(isBlockedPort(3000)).toBe(false);
    });
  });

  describe('validateUrlForSSRF', () => {
    it('should allow valid HTTPS URLs', () => {
      const result = validateUrlForSSRF('https://webhook.example.com/callback');
      expect(result.isValid).toBe(true);
      expect(result.hostname).toBe('webhook.example.com');
      expect(result.protocol).toBe('https:');
    });

    it('should reject HTTP URLs in production mode', () => {
      const result = validateUrlForSSRF('http://webhook.example.com/callback', false);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Protocol http: is not allowed');
    });

    it('should allow HTTP URLs when explicitly enabled', () => {
      const result = validateUrlForSSRF('http://webhook.example.com/callback', true);
      expect(result.isValid).toBe(true);
    });

    it('should reject private IP URLs', () => {
      const testCases = [
        'https://192.168.1.1/webhook',
        'https://10.0.0.5:8080/api',
        'https://172.16.0.1/callback',
        'https://127.0.0.1/internal',
      ];

      for (const url of testCases) {
        const result = validateUrlForSSRF(url);
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('blocked for security reasons');
      }
    });

    it('should reject metadata service URLs', () => {
      const result = validateUrlForSSRF('http://169.254.169.254/latest/meta-data/', true);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('blocked for security reasons');
    });

    it('should reject localhost URLs', () => {
      const testCases = [
        'https://localhost/webhook',
        'https://localhost:3000/api',
        'https://127.0.0.1/callback',
      ];

      for (const url of testCases) {
        const result = validateUrlForSSRF(url);
        expect(result.isValid).toBe(false);
      }
    });

    it('should reject blocked ports', () => {
      const result = validateUrlForSSRF('https://example.com:6379/webhook');
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Port 6379 is blocked');
    });

    it('should reject URLs with embedded credentials', () => {
      const testCases = [
        'https://user:pass@example.com/webhook',
        'https://admin@example.com/callback',
      ];

      for (const url of testCases) {
        const result = validateUrlForSSRF(url);
        expect(result.isValid).toBe(false);
        expect(result.error).toContain('embedded credentials');
      }
    });

    it('should reject invalid URLs', () => {
      const testCases = [
        'not-a-url',
        'ftp://example.com/file',
        'file:///etc/passwd',
        'javascript:alert(1)',
      ];

      for (const url of testCases) {
        const result = validateUrlForSSRF(url);
        expect(result.isValid).toBe(false);
      }
    });

    it('should handle URL-encoded bypass attempts', () => {
      // These might try to encode localhost or private IPs
      const result = validateUrlForSSRF('https://127%2E0%2E0%2E1/webhook');
      // Note: URL constructor handles decoding, so this should still be caught
      expect(result.isValid).toBe(false);
    });
  });

  describe('assertSSRFSafeUrl', () => {
    it('should not throw for valid URLs', () => {
      expect(() => assertSSRFSafeUrl('https://webhook.example.com/callback')).not.toThrow();
    });

    it('should throw for private IP URLs', () => {
      expect(() => assertSSRFSafeUrl('https://192.168.1.1/webhook')).toThrow('SSRF protection');
    });

    it('should throw for localhost URLs', () => {
      expect(() => assertSSRFSafeUrl('https://localhost/webhook')).toThrow('SSRF protection');
    });

    it('should throw for metadata service URLs', () => {
      expect(() => assertSSRFSafeUrl('http://169.254.169.254/latest/meta-data/', true)).toThrow(
        'SSRF protection',
      );
    });
  });

  describe('parallel validation (multi-agent simulation)', () => {
    it('should validate multiple URLs in parallel', async () => {
      const urls = [
        'https://webhook1.example.com/callback',
        'https://webhook2.example.com/callback',
        'https://192.168.1.1/internal', // Should fail
        'https://api.stripe.com/webhook',
        'https://localhost/malicious', // Should fail
        'https://hooks.slack.com/services/xxx',
        'https://169.254.169.254/metadata', // Should fail
        'https://webhook.site/test',
      ];

      const results = await Promise.all(
        urls.map((url) => Promise.resolve(validateUrlForSSRF(url))),
      );

      // Count valid and invalid
      const valid = results.filter((r) => r.isValid);
      const invalid = results.filter((r) => !r.isValid);

      expect(valid.length).toBe(5);
      expect(invalid.length).toBe(3);

      // Verify specific failures
      expect(results[2].isValid).toBe(false); // 192.168.1.1
      expect(results[4].isValid).toBe(false); // localhost
      expect(results[6].isValid).toBe(false); // 169.254.169.254
    });

    it('should maintain accuracy across 100 parallel validations', async () => {
      const generateTestUrl = (i: number) => {
        if (i % 5 === 0) return `https://192.168.1.${i % 256}/bad`;
        if (i % 7 === 0) return 'https://localhost/bad';
        return `https://webhook${i}.example.com/callback`;
      };

      const urls = Array.from({ length: 100 }, (_, i) => generateTestUrl(i));
      const results = await Promise.all(
        urls.map((url) => Promise.resolve(validateUrlForSSRF(url))),
      );

      // All private IP and localhost URLs should be blocked
      const invalidCount = results.filter((r) => !r.isValid).length;
      const expectedInvalidCount = urls.filter(
        (u) => u.includes('192.168') || u.includes('localhost'),
      ).length;

      expect(invalidCount).toBe(expectedInvalidCount);
    });
  });
});
