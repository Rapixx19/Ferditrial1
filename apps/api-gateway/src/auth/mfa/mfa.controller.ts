import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { MfaService } from './mfa.service.js';
import { JwtAuthGuard } from '../guards/jwt-auth.guard.js';
import { AuthRateLimitGuard } from '../guards/auth-rate-limit.guard.js';
import { RateLimit } from '../decorators/rate-limit.decorator.js';
import { Public } from '../decorators/public.decorator.js';
import {
  VerifyMfaSetupDto,
  VerifyMfaChallengeDto,
  UseRecoveryCodeDto,
  DisableMfaDto,
  RegenerateRecoveryCodesDto,
  MfaSetupResponse,
  MfaSetupVerifyResponse,
  MfaChallengeResponse,
  MfaStatusResponse,
  RecoveryCodesResponse,
} from './dto/mfa.dto.js';

/**
 * Request interface with authenticated user.
 */
interface AuthenticatedRequest {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    tenantId: string | null;
  };
}

/**
 * Controller for MFA (Multi-Factor Authentication) operations.
 *
 * Endpoints:
 * - GET  /mfa/status              - Get MFA status for current user
 * - POST /mfa/setup               - Initiate MFA setup (generate secret + QR code)
 * - POST /mfa/setup/verify        - Verify TOTP code and enable MFA
 * - POST /mfa/disable             - Disable MFA for current user
 * - POST /mfa/recovery-codes      - Regenerate recovery codes
 * - POST /mfa/challenge/verify    - Verify TOTP code for login challenge
 * - POST /mfa/challenge/recovery  - Use recovery code for login challenge
 */
@ApiTags('MFA')
@Controller('mfa')
export class MfaController {
  private readonly logger = new Logger(MfaController.name);

  constructor(private readonly mfaService: MfaService) {}

  /**
   * Gets MFA status for the authenticated user.
   * Returns whether MFA is enabled and number of remaining recovery codes.
   */
  @Get('status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get MFA status',
    description: 'Returns MFA status for the authenticated user',
  })
  @ApiResponse({ status: 200, description: 'MFA status returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMfaStatus(@Request() req: AuthenticatedRequest): Promise<MfaStatusResponse> {
    return this.mfaService.getMfaStatus(req.user.id);
  }

  /**
   * Initiates MFA setup for the authenticated user.
   * Generates a TOTP secret and QR code for authenticator app.
   */
  @Post('setup')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Initiate MFA setup',
    description: 'Generates TOTP secret and QR code for authenticator app',
  })
  @ApiResponse({ status: 200, description: 'MFA setup initiated, QR code returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async initiateSetup(@Request() req: AuthenticatedRequest): Promise<MfaSetupResponse> {
    this.logger.log(`MFA setup initiated by user: ${req.user.email}`);
    return this.mfaService.initiateSetup(req.user.id, req.user.email);
  }

  /**
   * Verifies TOTP code and completes MFA setup.
   * Returns recovery codes upon successful verification.
   */
  @Post('setup/verify')
  @UseGuards(JwtAuthGuard)
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 5, ttl: 60 }) // 5 attempts per minute
  @HttpCode(HttpStatus.OK)
  async verifySetup(
    @Request() req: AuthenticatedRequest,
    @Body() dto: VerifyMfaSetupDto,
  ): Promise<MfaSetupVerifyResponse> {
    this.logger.log(`MFA setup verification for user: ${req.user.email}`);
    return this.mfaService.verifySetup(req.user.id, dto.totpCode);
  }

  /**
   * Disables MFA for the authenticated user.
   * Requires TOTP code or recovery code for verification.
   */
  @Post('disable')
  @UseGuards(JwtAuthGuard)
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 5, ttl: 60 }) // 5 attempts per minute
  @HttpCode(HttpStatus.OK)
  async disableMfa(
    @Request() req: AuthenticatedRequest,
    @Body() dto: DisableMfaDto,
  ): Promise<{ message: string }> {
    this.logger.log(`MFA disable requested by user: ${req.user.email}`);

    const recoveryCode = dto.useRecoveryCode ? dto.recoveryCode : undefined;
    const totpCode = dto.useRecoveryCode ? undefined : dto.totpCode;

    return this.mfaService.disableMfa(req.user.id, totpCode, recoveryCode);
  }

  /**
   * Regenerates recovery codes for the authenticated user.
   * Requires TOTP code verification.
   * Old codes are invalidated upon regeneration.
   */
  @Post('recovery-codes')
  @UseGuards(JwtAuthGuard)
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 3, ttl: 60 }) // 3 attempts per minute
  @HttpCode(HttpStatus.OK)
  async regenerateRecoveryCodes(
    @Request() req: AuthenticatedRequest,
    @Body() dto: RegenerateRecoveryCodesDto,
  ): Promise<RecoveryCodesResponse> {
    this.logger.log(`Recovery codes regeneration for user: ${req.user.email}`);
    return this.mfaService.regenerateRecoveryCodes(req.user.id, dto.totpCode);
  }

  /**
   * Verifies TOTP code for MFA login challenge.
   * Called after user credentials are validated but MFA is required.
   * Returns authentication tokens upon successful verification.
   */
  @Post('challenge/verify')
  @Public()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 5, ttl: 300 }) // 5 attempts per 5 minutes (stricter to prevent brute force)
  @HttpCode(HttpStatus.OK)
  async verifyMfaChallenge(@Body() dto: VerifyMfaChallengeDto): Promise<MfaChallengeResponse> {
    this.logger.debug(`MFA challenge verification attempt`);
    return this.mfaService.verifyMfaChallenge(dto.challengeToken, dto.totpCode);
  }

  /**
   * Uses a recovery code for MFA login challenge.
   * Called when user cannot access their authenticator app.
   * Returns authentication tokens upon successful verification.
   */
  @Post('challenge/recovery')
  @Public()
  @UseGuards(AuthRateLimitGuard)
  @RateLimit({ limit: 5, ttl: 300 }) // 5 attempts per 5 minutes (stricter for recovery codes)
  @HttpCode(HttpStatus.OK)
  async useRecoveryCode(@Body() dto: UseRecoveryCodeDto): Promise<MfaChallengeResponse> {
    this.logger.debug(`MFA recovery code verification attempt`);
    return this.mfaService.verifyMfaChallengeWithRecoveryCode(dto.challengeToken, dto.recoveryCode);
  }
}
