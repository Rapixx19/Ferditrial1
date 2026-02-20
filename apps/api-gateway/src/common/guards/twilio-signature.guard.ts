import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio from 'twilio';
import { Request } from 'express';

@Injectable()
export class TwilioSignatureGuard implements CanActivate {
  private readonly logger = new Logger(TwilioSignatureGuard.name);
  private readonly authToken: string | undefined;
  private readonly webhookBaseUrl: string | undefined;
  private readonly verificationEnabled: boolean;
  private readonly isProduction: boolean;

  constructor(private readonly configService: ConfigService) {
    this.authToken = this.configService.get<string>('TWILIO_AUTH_TOKEN');
    this.webhookBaseUrl = this.configService.get<string>('WEBHOOK_BASE_URL');
    this.isProduction = this.configService.get<string>('NODE_ENV') === 'production';

    // SECURITY: Use per-service flag for Twilio webhook verification
    // Defaults to enabled. Can only disable in non-production environments.
    const verificationFlag = this.configService.get<string>('TWILIO_WEBHOOK_VERIFICATION_ENABLED');

    // In production, ALWAYS enforce verification regardless of flag
    if (this.isProduction) {
      this.verificationEnabled = true;
      if (verificationFlag === 'false') {
        this.logger.warn(
          'SECURITY: TWILIO_WEBHOOK_VERIFICATION_ENABLED=false is ignored in production. ' +
          'Webhook verification is always enforced in production environments.',
        );
      }
    } else {
      this.verificationEnabled = verificationFlag !== 'false';
    }

    if (!this.verificationEnabled) {
      this.logger.warn(
        'SECURITY WARNING: Twilio webhook signature verification is DISABLED. ' +
        'This should only be used for local testing. ' +
        'Set TWILIO_WEBHOOK_VERIFICATION_ENABLED=true for staging/production.',
      );
    }
  }

  canActivate(context: ExecutionContext): boolean {
    // SECURITY: In production, verification is always required
    // Only skip validation in non-production if explicitly disabled via env var
    if (!this.verificationEnabled && !this.isProduction) {
      this.logger.debug('Twilio signature validation disabled via TWILIO_WEBHOOK_VERIFICATION_ENABLED=false');
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();

    // Get the X-Twilio-Signature header
    const twilioSignature = request.headers['x-twilio-signature'] as string;
    if (!twilioSignature) {
      this.logger.warn('Missing X-Twilio-Signature header');
      throw new UnauthorizedException('Missing Twilio signature');
    }

    // Check if auth token is configured
    if (!this.authToken) {
      this.logger.error('TWILIO_AUTH_TOKEN not configured');
      throw new UnauthorizedException('Twilio authentication not configured');
    }

    // Construct the full URL
    const fullUrl = this.constructFullUrl(request);

    // Get the request body params (Twilio sends form-urlencoded data)
    const params = this.extractParams(request);

    // Validate the signature
    const isValid = twilio.validateRequest(this.authToken, twilioSignature, fullUrl, params);

    if (!isValid) {
      this.logger.warn(`Invalid Twilio signature for URL: ${fullUrl}`);
      throw new UnauthorizedException('Invalid Twilio signature');
    }

    this.logger.debug('Twilio signature validated successfully');
    return true;
  }

  /**
   * Construct the full URL from the request
   * Uses WEBHOOK_BASE_URL if configured, otherwise constructs from request
   */
  private constructFullUrl(request: Request): string {
    if (this.webhookBaseUrl) {
      // Use configured base URL + request path + query string
      const url = `${this.webhookBaseUrl}${request.originalUrl}`;
      return url;
    }

    // Fallback: construct from request headers
    const protocol = request.headers['x-forwarded-proto'] || request.protocol;
    const host = request.headers['x-forwarded-host'] || request.headers.host;
    const url = `${protocol}://${host}${request.originalUrl}`;

    return url;
  }

  /**
   * Extract params from the request body
   * Twilio sends data as application/x-www-form-urlencoded
   */
  private extractParams(request: Request): Record<string, string> {
    const body = request.body;
    if (!body || typeof body !== 'object') {
      return {};
    }

    // Convert all values to strings (Twilio validation expects string values)
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined && value !== null) {
        params[key] = String(value);
      }
    }

    return params;
  }
}
