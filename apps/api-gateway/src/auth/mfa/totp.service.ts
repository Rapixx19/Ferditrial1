import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as OTPAuth from 'otpauth';
import * as QRCode from 'qrcode';
import * as crypto from 'crypto';

/**
 * Interface for TOTP secret generation result.
 */
export interface TotpSecretResult {
  /** Base32-encoded secret */
  secret: string;
  /** otpauth:// URI for authenticator apps */
  otpauthUrl: string;
}

/**
 * Service for TOTP (Time-based One-Time Password) operations.
 * Provides Google Authenticator compatible 2FA functionality using otplib.
 *
 * TOTP uses a shared secret and the current time to generate 6-digit codes
 * that change every 30 seconds. This is compatible with:
 * - Google Authenticator
 * - Microsoft Authenticator
 * - Authy
 * - 1Password
 * - And other TOTP-compatible apps
 */
@Injectable()
export class TotpService {
  private readonly logger = new Logger(TotpService.name);
  private readonly issuer: string;

  constructor(private readonly configService: ConfigService) {
    this.issuer = this.configService.get<string>('MFA_TOTP_ISSUER', 'VECTERAI');
  }

  /**
   * Generates a new TOTP secret for a user.
   * @param userEmail - User's email address (used in authenticator app display)
   * @returns TOTP secret and otpauth URL
   */
  async generateTotpSecret(userEmail: string): Promise<TotpSecretResult> {
    // Generate a random secret
    const secret = new OTPAuth.Secret({ size: 20 });

    // Create a TOTP instance
    const totp = new OTPAuth.TOTP({
      issuer: this.issuer,
      label: userEmail,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: secret,
    });

    const otpauthUrl = totp.toString();

    this.logger.debug(`Generated TOTP secret for user: ${userEmail}`);

    return {
      secret: secret.base32,
      otpauthUrl,
    };
  }

  /**
   * Generates a QR code data URL for the TOTP secret.
   * This can be displayed directly in an img src attribute.
   * @param otpauthUrl - The otpauth:// URL to encode
   * @returns QR code as a data URL (image/png base64)
   */
  async generateQRCode(otpauthUrl: string): Promise<string> {
    try {
      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
        errorCorrectionLevel: 'M',
        type: 'image/png',
        margin: 2,
        width: 256,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      });

      this.logger.debug('Generated QR code for TOTP setup');
      return qrCodeDataUrl;
    } catch (error) {
      this.logger.error(`Failed to generate QR code: ${(error as Error).message}`);
      throw new Error('Failed to generate QR code for MFA setup');
    }
  }

  /**
   * Verifies a TOTP code against a secret.
   * Allows for a window of +/- 1 time step (30 seconds) to account for clock drift.
   * @param token - The 6-digit TOTP code to verify
   * @param secret - The user's TOTP secret (base32 encoded)
   * @returns true if the code is valid, false otherwise
   */
  async verifyToken(token: string, secret: string): Promise<boolean> {
    try {
      // Sanitize input - remove any whitespace
      const sanitizedToken = token.replace(/\s/g, '');

      // Create a TOTP instance with the secret
      const totp = new OTPAuth.TOTP({
        issuer: this.issuer,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        secret: OTPAuth.Secret.fromBase32(secret),
      });

      // Verify with a window of 1 (allows +/- 1 time step)
      const delta = totp.validate({ token: sanitizedToken, window: 1 });

      if (delta !== null) {
        this.logger.debug('TOTP verification successful');
        return true;
      } else {
        this.logger.debug('TOTP verification failed - invalid code');
        return false;
      }
    } catch (error) {
      this.logger.error(`TOTP verification error: ${(error as Error).message}`);
      return false;
    }
  }

  /**
   * Generates a TOTP code for a given secret (for testing purposes).
   * @param secret - The TOTP secret (base32 encoded)
   * @returns The current 6-digit TOTP code
   */
  async generateToken(secret: string): Promise<string> {
    const totp = new OTPAuth.TOTP({
      issuer: this.issuer,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secret),
    });

    return totp.generate();
  }

  /**
   * Encrypts a TOTP secret for secure database storage.
   * Uses AES-256-GCM encryption with a server-side key.
   * @param secret - The plaintext TOTP secret
   * @returns Encrypted secret as a hex string (iv:authTag:encrypted)
   */
  encryptSecret(secret: string): string {
    const encryptionKey = this.getEncryptionKey();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv);

    let encrypted = cipher.update(secret, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    // Format: iv:authTag:encrypted
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  /**
   * Decrypts a TOTP secret from database storage.
   * @param encryptedSecret - The encrypted secret string (iv:authTag:encrypted)
   * @returns The plaintext TOTP secret
   */
  decryptSecret(encryptedSecret: string): string {
    const encryptionKey = this.getEncryptionKey();
    const [ivHex, authTagHex, encrypted] = encryptedSecret.split(':');

    if (!ivHex || !authTagHex || !encrypted) {
      throw new Error('Invalid encrypted secret format');
    }

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  /**
   * Gets the encryption key for TOTP secrets.
   * Derives a 32-byte key from the JWT_SECRET using HKDF.
   * @returns 32-byte encryption key
   * @throws Error if JWT_SECRET is not set or is invalid
   */
  private getEncryptionKey(): Buffer {
    const jwtSecret = this.configService.get<string>('JWT_SECRET');

    if (!jwtSecret) {
      throw new Error(
        'SECURITY ERROR: JWT_SECRET environment variable is not set. ' +
          'Cannot encrypt/decrypt TOTP secrets without a valid JWT_SECRET.',
      );
    }

    // Use HKDF to derive a proper encryption key from the JWT secret
    const salt = 'vecterai-mfa-totp-encryption';
    const info = 'totp-secret-encryption-key';

    return Buffer.from(crypto.hkdfSync('sha256', jwtSecret, salt, info, 32));
  }
}
