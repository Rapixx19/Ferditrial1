import 'reflect-metadata';
import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Header,
  HttpCode,
  HttpStatus,
  Logger,
  UseGuards,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { WebhooksService } from './webhooks.service.js';
import { WhatsAppService } from '../whatsapp/whatsapp.service.js';
import { ElevenLabsService } from '../integrations/elevenlabs.service.js';
import {
  TwilioVoiceWebhookDto,
  TwilioSmsWebhookDto,
  TwilioCallStatusDto,
  TwilioMessageStatusDto,
} from './dto/twilio.dto.js';
import { TwilioSignatureGuard } from '../common/guards/twilio-signature.guard.js';
import { AuthRateLimitGuard } from '../auth/guards/auth-rate-limit.guard.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { RateLimit } from '../auth/decorators/rate-limit.decorator.js';

@ApiTags('Webhooks')
@Controller('webhooks')
@Public()
@UseGuards(TwilioSignatureGuard, AuthRateLimitGuard)
@RateLimit({ limit: 100, ttl: 60 }) // 100 requests per minute
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly webhooksService: WebhooksService,
    private readonly whatsAppService: WhatsAppService,
    private readonly elevenLabsService: ElevenLabsService,
  ) {}

  // ============================================================================
  // VOICE WEBHOOKS
  // ============================================================================

  @Post('voice/inbound')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleInboundCall(@Body() dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`[WEBHOOK] Raw body received: ${JSON.stringify(dto)}`);
    this.logger.log(`Inbound call webhook received from ${dto.From} to ${dto.To}`);
    return this.webhooksService.handleInboundCall(dto);
  }

  @Post('voice/gather')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleVoiceGather(@Body() dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`Voice gather webhook received`);
    return this.webhooksService.handleVoiceGather(dto);
  }

  @Post('voice/booking')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleBookingFlow(@Body() dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`Booking flow webhook received`);
    return this.webhooksService.handleBookingFlow(dto);
  }

  @Post('voice/booking/confirm')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleBookingConfirmation(
    @Body() dto: TwilioVoiceWebhookDto,
    @Query('date') date: string,
    @Query('time') time: string,
  ): Promise<string> {
    this.logger.log(`Booking confirmation webhook received`);
    return this.webhooksService.handleBookingConfirmation(dto, date, time);
  }

  @Post('voice/cancellation')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleCancellationFlow(@Body() dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`Cancellation flow webhook received`);
    return this.webhooksService.handleVoiceGather(dto);
  }

  @Post('voice/reschedule')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleRescheduleFlow(@Body() dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`Reschedule flow webhook received`);
    return this.webhooksService.handleVoiceGather(dto);
  }

  @Post('voice/pricing')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handlePricingFlow(@Body() dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`Pricing flow webhook received`);
    return this.webhooksService.handleVoiceGather(dto);
  }

  @Post('voice/status')
  @HttpCode(HttpStatus.OK)
  async handleCallStatus(@Body() dto: TwilioCallStatusDto): Promise<void> {
    this.logger.log(`Call status webhook: ${dto.CallSid} -> ${dto.CallStatus}`);
    await this.webhooksService.handleCallStatus(dto);
  }

  /**
   * Generate and serve ElevenLabs audio for TwiML <Play>
   * GET /webhooks/voice/audio?text=Hello&voice=rachel
   */
  @Get('voice/audio')
  async getVoiceAudio(
    @Query('text') text: string,
    @Query('voice') voice: string,
    @Res() res: Response,
  ): Promise<void> {
    this.logger.log(`[AUDIO] Generating ElevenLabs audio for: "${text?.substring(0, 50)}..."`);

    if (!text) {
      res.status(400).send('Missing text parameter');
      return;
    }

    // Check if ElevenLabs is configured
    if (!this.elevenLabsService.isConfigured()) {
      this.logger.warn('[AUDIO] ElevenLabs not configured, returning empty');
      res.status(503).send('ElevenLabs not configured');
      return;
    }

    try {
      const audioBuffer = await this.elevenLabsService.textToSpeech({
        text: decodeURIComponent(text),
        voiceId: voice || undefined,
      });

      if (!audioBuffer) {
        res.status(500).send('Failed to generate audio');
        return;
      }

      res.set({
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.length,
        'Cache-Control': 'public, max-age=3600',
      });
      res.send(audioBuffer);
    } catch (error) {
      this.logger.error(`[AUDIO] ElevenLabs error: ${error}`);
      res.status(500).send('Audio generation failed');
    }
  }

  // ============================================================================
  // SMS WEBHOOKS
  // ============================================================================

  @Post('sms/inbound')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleInboundSms(@Body() dto: TwilioSmsWebhookDto): Promise<string> {
    this.logger.log(`Inbound SMS webhook received from ${dto.From}`);
    const response = await this.webhooksService.handleInboundSms(dto);

    // Return TwiML response for SMS
    if (response) {
      return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${response}</Message>
</Response>`;
    }

    return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
  }

  // ============================================================================
  // WHATSAPP WEBHOOKS
  // ============================================================================

  @Post('whatsapp/inbound')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/xml')
  async handleInboundWhatsapp(@Body() dto: TwilioSmsWebhookDto): Promise<string> {
    this.logger.log(`Inbound WhatsApp webhook received from ${dto.From}`);

    // Use dedicated WhatsApp service for full conversation flow
    const response = await this.whatsAppService.handleInboundMessage({
      From: dto.From,
      To: dto.To,
      Body: dto.Body,
      MessageSid: dto.MessageSid,
      NumMedia: dto.NumMedia,
      ProfileName: dto.ProfileName,
      FromCity: dto.FromCity,
      FromState: dto.FromState,
      FromCountry: dto.FromCountry,
    });

    if (response) {
      return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${this.escapeXml(response)}</Message>
</Response>`;
    }

    return '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';
  }

  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  // ============================================================================
  // MESSAGE STATUS WEBHOOKS (Delivery Status Callbacks)
  // ============================================================================

  /**
   * Handle SMS delivery status callback from Twilio
   * POST /webhooks/sms/status
   *
   * This endpoint receives status updates for outbound SMS messages:
   * - queued: Message is queued for delivery
   * - sent: Message has been sent to carrier
   * - delivered: Message was delivered to recipient
   * - undelivered: Message could not be delivered
   * - failed: Message failed to send
   */
  @Post('sms/status')
  @HttpCode(HttpStatus.OK)
  async handleSmsStatus(@Body() dto: TwilioMessageStatusDto): Promise<void> {
    this.logger.log(
      `SMS status webhook: ${dto.MessageSid} -> ${dto.MessageStatus}${dto.ErrorCode ? ` (Error: ${dto.ErrorCode})` : ''}`,
    );
    await this.webhooksService.handleMessageStatusUpdate(dto, 'sms');
  }

  /**
   * Handle WhatsApp delivery status callback from Twilio
   * POST /webhooks/whatsapp/status
   *
   * This endpoint receives status updates for outbound WhatsApp messages:
   * - queued: Message is queued for delivery
   * - sent: Message has been sent
   * - delivered: Message was delivered to recipient
   * - read: Message was read by recipient (WhatsApp only)
   * - undelivered: Message could not be delivered
   * - failed: Message failed to send
   */
  @Post('whatsapp/status')
  @HttpCode(HttpStatus.OK)
  async handleWhatsappStatus(@Body() dto: TwilioMessageStatusDto): Promise<void> {
    this.logger.log(
      `WhatsApp status webhook: ${dto.MessageSid} -> ${dto.MessageStatus}${dto.ErrorCode ? ` (Error: ${dto.ErrorCode})` : ''}`,
    );
    await this.webhooksService.handleMessageStatusUpdate(dto, 'whatsapp');
  }
}
