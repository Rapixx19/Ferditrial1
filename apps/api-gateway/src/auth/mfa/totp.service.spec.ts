import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { TotpService } from './totp.service.js';
import * as QRCode from 'qrcode';

// Mock QRCode only - leave OTPAuth unmocked to test real behavior
jest.mock('qrcode', () => ({
  toDataURL: jest.fn(),
}));

describe('TotpService', () => {
  let service: TotpService;
  let mockConfigService: { get: jest.Mock };

  const mockEmail = 'test@example.com';
  const mockIssuer = 'VECTERAI';
  const mockQrCodeDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEAAQMAAABmvDolAAAAA...';
  const mockJwtSecret = 'super-secret-jwt-key-for-testing-32chars';

  beforeEach(async () => {
    mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const config: Record<string, string> = {
          MFA_TOTP_ISSUER: mockIssuer,
          JWT_SECRET: mockJwtSecret,
        };
        return config[key] || defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [TotpService, { provide: ConfigService, useValue: mockConfigService }],
    }).compile();

    service = module.get<TotpService>(TotpService);

    jest.clearAllMocks();
  });

  describe('generateTotpSecret', () => {
    it('should generate a TOTP secret and otpauth URL', async () => {
      const result = await service.generateTotpSecret(mockEmail);

      expect(result).toHaveProperty('secret');
      expect(result).toHaveProperty('otpauthUrl');
      expect(result.secret).toBeDefined();
      expect(result.secret.length).toBeGreaterThan(0);
      expect(result.otpauthUrl).toContain('otpauth://totp/');
      // Email is URL-encoded in the otpauth URL (@ becomes %40)
      expect(result.otpauthUrl).toContain('test%40example.com');
    });

    it('should include the issuer in the otpauth URL', async () => {
      const result = await service.generateTotpSecret(mockEmail);

      expect(result.otpauthUrl).toContain(mockIssuer);
    });

    it('should generate unique secrets for different calls', async () => {
      const result1 = await service.generateTotpSecret('user1@example.com');
      const result2 = await service.generateTotpSecret('user2@example.com');

      expect(result1.secret).not.toBe(result2.secret);
    });
  });

  describe('generateQRCode', () => {
    it('should generate a QR code data URL', async () => {
      (QRCode.toDataURL as jest.Mock).mockResolvedValue(mockQrCodeDataUrl);

      const otpauthUrl = 'otpauth://totp/Test:user@example.com?secret=ABC123';
      const result = await service.generateQRCode(otpauthUrl);

      expect(result).toBe(mockQrCodeDataUrl);
      expect(QRCode.toDataURL).toHaveBeenCalledWith(otpauthUrl, {
        errorCorrectionLevel: 'M',
        type: 'image/png',
        margin: 2,
        width: 256,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      });
    });

    it('should throw error when QR code generation fails', async () => {
      (QRCode.toDataURL as jest.Mock).mockRejectedValue(new Error('QR generation failed'));

      await expect(service.generateQRCode('otpauth://test')).rejects.toThrow(
        'Failed to generate QR code for MFA setup',
      );
    });
  });

  describe('verifyToken', () => {
    it('should verify a valid TOTP token', async () => {
      // Generate a real secret and token
      const { secret } = await service.generateTotpSecret(mockEmail);
      const token = await service.generateToken(secret);

      const result = await service.verifyToken(token, secret);

      expect(result).toBe(true);
    });

    it('should return false for invalid TOTP code', async () => {
      const { secret } = await service.generateTotpSecret(mockEmail);

      const result = await service.verifyToken('000000', secret);

      expect(result).toBe(false);
    });

    it('should sanitize token by removing whitespace', async () => {
      const { secret } = await service.generateTotpSecret(mockEmail);
      const token = await service.generateToken(secret);

      // Add spaces to the token
      const tokenWithSpaces = token.slice(0, 3) + ' ' + token.slice(3);
      const result = await service.verifyToken(tokenWithSpaces, secret);

      expect(result).toBe(true);
    });
  });

  describe('generateToken', () => {
    it('should generate a 6-digit TOTP token', async () => {
      const { secret } = await service.generateTotpSecret(mockEmail);

      const token = await service.generateToken(secret);

      expect(token).toMatch(/^\d{6}$/);
    });
  });

  describe('encryptSecret', () => {
    it('should encrypt a secret and return formatted string', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const result = service.encryptSecret(secret);

      // Result should be in format: iv:authTag:encrypted
      expect(result).toMatch(/^[a-f0-9]+:[a-f0-9]+:[a-f0-9]+$/);

      const parts = result.split(':');
      expect(parts).toHaveLength(3);
      expect(parts[0]).toHaveLength(32); // IV is 16 bytes = 32 hex chars
      expect(parts[1]).toHaveLength(32); // Auth tag is 16 bytes = 32 hex chars
      expect(parts[2].length).toBeGreaterThan(0); // Encrypted data
    });

    it('should produce different ciphertexts for the same secret (due to random IV)', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const result1 = service.encryptSecret(secret);
      const result2 = service.encryptSecret(secret);

      expect(result1).not.toBe(result2);
    });

    it('should encrypt different secrets to different ciphertexts', () => {
      const result1 = service.encryptSecret('SECRET1');
      const result2 = service.encryptSecret('SECRET2');

      const encrypted1 = result1.split(':')[2];
      const encrypted2 = result2.split(':')[2];

      expect(encrypted1).not.toBe(encrypted2);
    });

    it('should handle empty string', () => {
      const result = service.encryptSecret('');

      expect(result).toMatch(/^[a-f0-9]+:[a-f0-9]+:[a-f0-9]*$/);
    });

    it('should handle long secrets', () => {
      const longSecret = 'A'.repeat(1000);
      const result = service.encryptSecret(longSecret);

      expect(result).toMatch(/^[a-f0-9]+:[a-f0-9]+:[a-f0-9]+$/);
    });

    it('should handle special characters in secret', () => {
      const specialSecret = 'ABC+/=!@#$%^&*()';
      const result = service.encryptSecret(specialSecret);

      expect(result).toMatch(/^[a-f0-9]+:[a-f0-9]+:[a-f0-9]+$/);
    });
  });

  describe('decryptSecret', () => {
    it('should decrypt an encrypted secret correctly', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = service.encryptSecret(secret);
      const decrypted = service.decryptSecret(encrypted);

      expect(decrypted).toBe(secret);
    });

    it('should correctly round-trip encrypt and decrypt', () => {
      const secrets = [
        'JBSWY3DPEHPK3PXP',
        'ABCDEFGHIJKLMNOP',
        '12345678901234567890',
        'A',
      ];

      for (const secret of secrets) {
        const encrypted = service.encryptSecret(secret);
        const decrypted = service.decryptSecret(encrypted);
        expect(decrypted).toBe(secret);
      }
    });

    it('should throw error for invalid encrypted format', () => {
      expect(() => service.decryptSecret('invalid-format')).toThrow(
        'Invalid encrypted secret format',
      );
    });

    it('should throw error for missing IV', () => {
      expect(() => service.decryptSecret(':authTag:encrypted')).toThrow(
        'Invalid encrypted secret format',
      );
    });

    it('should throw error for missing auth tag', () => {
      expect(() => service.decryptSecret('iv::encrypted')).toThrow(
        'Invalid encrypted secret format',
      );
    });

    it('should throw error for missing encrypted data', () => {
      expect(() => service.decryptSecret('iv:authTag:')).toThrow('Invalid encrypted secret format');
    });

    it('should throw error for tampered ciphertext', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = service.encryptSecret(secret);
      const parts = encrypted.split(':');

      const encryptedBuffer = Buffer.from(parts[2], 'hex');
      encryptedBuffer[0] = encryptedBuffer[0] ^ 0xff;
      const tamperedEncrypted = `${parts[0]}:${parts[1]}:${encryptedBuffer.toString('hex')}`;

      expect(() => service.decryptSecret(tamperedEncrypted)).toThrow();
    });

    it('should throw error for tampered auth tag', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = service.encryptSecret(secret);
      const parts = encrypted.split(':');
      const authTagBuffer = Buffer.from(parts[1], 'hex');
      authTagBuffer[0] = authTagBuffer[0] ^ 0xff;
      const tamperedEncrypted = `${parts[0]}:${authTagBuffer.toString('hex')}:${parts[2]}`;

      expect(() => service.decryptSecret(tamperedEncrypted)).toThrow();
    });
  });

  describe('encryption key derivation', () => {
    it('should use JWT_SECRET from config for key derivation', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = service.encryptSecret(secret);
      const decrypted = service.decryptSecret(encrypted);

      expect(decrypted).toBe(secret);
    });

    it('should fail decryption with different JWT_SECRET', async () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = service.encryptSecret(secret);

      const differentConfigService = {
        get: jest.fn((key: string, defaultValue?: string) => {
          if (key === 'JWT_SECRET') return 'different-secret-key-for-testing-32chars';
          return defaultValue;
        }),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [TotpService, { provide: ConfigService, useValue: differentConfigService }],
      }).compile();

      const differentService = module.get<TotpService>(TotpService);

      expect(() => differentService.decryptSecret(encrypted)).toThrow();
    });
  });

  describe('integration scenarios', () => {
    it('should support full TOTP setup flow', async () => {
      (QRCode.toDataURL as jest.Mock).mockResolvedValue(mockQrCodeDataUrl);

      // Step 1: Generate secret
      const { secret, otpauthUrl } = await service.generateTotpSecret(mockEmail);
      expect(secret).toBeDefined();
      expect(otpauthUrl).toBeDefined();

      // Step 2: Generate QR code
      const qrCode = await service.generateQRCode(otpauthUrl);
      expect(qrCode).toBe(mockQrCodeDataUrl);

      // Step 3: Encrypt secret for storage
      const encryptedSecret = service.encryptSecret(secret);
      expect(encryptedSecret).toMatch(/^[a-f0-9]+:[a-f0-9]+:[a-f0-9]+$/);

      // Step 4: Verify can decrypt stored secret
      const decryptedSecret = service.decryptSecret(encryptedSecret);
      expect(decryptedSecret).toBe(secret);

      // Step 5: Generate and verify token
      const token = await service.generateToken(decryptedSecret);
      const isValid = await service.verifyToken(token, decryptedSecret);
      expect(isValid).toBe(true);
    });
  });

  describe('security considerations', () => {
    it('should use AES-256-GCM encryption', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = service.encryptSecret(secret);
      const parts = encrypted.split(':');

      // IV should be 16 bytes (32 hex chars) for AES-GCM
      expect(parts[0]).toHaveLength(32);
      // Auth tag should be 16 bytes (32 hex chars)
      expect(parts[1]).toHaveLength(32);
    });

    it('should generate cryptographically secure IVs', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const ivs = new Set<string>();

      for (let i = 0; i < 100; i++) {
        const encrypted = service.encryptSecret(secret);
        const iv = encrypted.split(':')[0];
        ivs.add(iv);
      }

      expect(ivs.size).toBe(100);
    });

    it('should detect tampering via auth tag verification', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = service.encryptSecret(secret);

      const parts = encrypted.split(':');
      const encryptedBuffer = Buffer.from(parts[2], 'hex');
      encryptedBuffer[0] = encryptedBuffer[0] ^ 0x01;
      const tampered = `${parts[0]}:${parts[1]}:${encryptedBuffer.toString('hex')}`;

      expect(() => service.decryptSecret(tampered)).toThrow();
    });
  });
});
