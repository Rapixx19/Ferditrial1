import 'reflect-metadata';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  TwilioVoiceWebhookDto,
  TwilioSmsWebhookDto,
  TwilioCallStatusDto,
  TwilioMessageStatusDto,
} from './dto/twilio.dto.js';
import { CustomersService } from '../customers/customers.service.js';
import { AiClientService } from '../ai-client/ai-client.service.js';
import { TwilioService } from '../integrations/twilio.service.js';
import { LanguageService } from '../common/language/language.service.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';
import { ElevenLabsService } from '../integrations/elevenlabs.service.js';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  private readonly useElevenLabs: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly customersService: CustomersService,
    private readonly aiClient: AiClientService,
    private readonly twilioService: TwilioService,
    private readonly languageService: LanguageService,
    private readonly elevenLabsService: ElevenLabsService,
    @Optional() private readonly industryBrainService?: IndustryBrainService,
  ) {
    this.useElevenLabs = this.elevenLabsService.isConfigured();
    if (this.useElevenLabs) {
      this.logger.log('ElevenLabs voice synthesis enabled');
    }
  }

  // ============================================================================
  // VOICE CALL HANDLING
  // ============================================================================

  async handleInboundCall(dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`Inbound call received - Full DTO: ${JSON.stringify(dto)}`);
    this.logger.log(`Inbound call from ${dto.From} to ${dto.To} (CallSid: ${dto.CallSid})`);

    // Find tenant by phone number
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [{ phoneNumber: dto.To }, { phoneNumber: dto.To.replace('+', '') }],
        active: true,
      },
      include: {
        industry: true,
      },
    });

    if (!tenant) {
      this.logger.warn(`No tenant found for phone number: ${dto.To}`);
      return this.generateTwiml(this.languageService.getVoicePrompt(null, 'errorNotConfigured'), {
        hangup: true,
      });
    }

    // Find or create customer
    const customer = await this.customersService.findOrCreateByPhone(
      tenant.id,
      dto.From,
      dto.CallerName,
    );

    // Get customer's language preference
    const lang = customer.languagePreference;
    const voiceConfig = this.languageService.getVoiceConfig(lang);
    const langConfig = this.languageService.getConfig(lang);

    // Create or get existing call record (handle Twilio retries)
    let call = await this.prisma.call.findFirst({
      where: { twilioCallSid: dto.CallSid },
    });

    if (!call) {
      call = await this.prisma.call.create({
        data: {
          tenantId: tenant.id,
          customerId: customer.id,
          twilioCallSid: dto.CallSid,
          phoneNumber: dto.From,
          direction: 'inbound',
        },
      });
    }

    // Create interaction record (deduplicated by callSid to handle Twilio retries)
    const existingInteraction = await this.prisma.interaction.findFirst({
      where: {
        tenantId: tenant.id,
        type: 'call',
        metadata: {
          path: ['callSid'],
          equals: dto.CallSid,
        },
      },
    });

    if (!existingInteraction) {
      await this.prisma.interaction.create({
        data: {
          tenantId: tenant.id,
          customerId: customer.id,
          type: 'call',
          direction: 'inbound',
          status: 'in_progress',
          metadata: {
            callSid: dto.CallSid,
            callId: call.id,
            fromCity: dto.FromCity,
            fromState: dto.FromState,
            fromCountry: dto.FromCountry,
          } as Prisma.InputJsonValue,
        },
      });
    }

    this.logger.log(`Call record created: ${call.id} for tenant: ${tenant.name}`);

    // Get greeting from tenant settings or language-specific default
    const greeting = this.getGreeting(tenant, lang);

    // Get language-specific speech hints
    const translations = this.languageService.getTranslations(lang);
    const speechHints = translations.voice.speechHints;

    // Generate TwiML with the greeting
    return this.generateTwiml(greeting, {
      gather: {
        input: 'speech dtmf',
        timeout: 5,
        speechTimeout: 'auto',
        language: langConfig.twilio,
        hints: speechHints,
        action: `/webhooks/voice/gather?callSid=${dto.CallSid}`,
      },
      voice: voiceConfig.twilio.voice,
    });
  }

  async handleVoiceGather(dto: TwilioVoiceWebhookDto): Promise<string> {
    this.logger.log(`Voice gather for CallSid: ${dto.CallSid}`);

    // Find the call record with tenant and customer first to get language
    const call = await this.prisma.call.findUnique({
      where: { twilioCallSid: dto.CallSid },
      include: {
        tenant: {
          include: { industry: true },
        },
        customer: {
          include: { context: true },
        },
      },
    });

    // Get customer's language preference
    const lang = call?.customer?.languagePreference || null;
    const voiceConfig = this.languageService.getVoiceConfig(lang);
    const langConfig = this.languageService.getConfig(lang);

    const userInput = dto.SpeechResult || dto.Digits;

    if (!userInput) {
      return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'noInput'), {
        gather: {
          input: 'speech dtmf',
          timeout: 5,
          speechTimeout: 'auto',
          language: langConfig.twilio,
          action: `/webhooks/voice/gather?callSid=${dto.CallSid}`,
        },
        voice: voiceConfig.twilio.voice,
      });
    }

    if (!call || !call.tenant) {
      return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'errorCallNotFound'), {
        hangup: true,
        voice: voiceConfig.twilio.voice,
      });
    }

    // Look up industry brain for RAG-enhanced responses
    let industryBrainId: string | undefined;
    if (this.industryBrainService && call.tenant?.industryId) {
      try {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(call.tenantId);
        industryBrainId = brain?.id;
        if (industryBrainId) {
          this.logger.debug(`Using industry brain ${industryBrainId} for voice gather`);
        }
      } catch (err) {
        this.logger.warn(`Failed to fetch industry brain: ${err}`);
      }
    }

    // Use AI service for full analysis
    const analysis = await this.aiClient.fullAnalysis(
      userInput,
      call.tenantId,
      {
        channel: 'voice',
        callSid: dto.CallSid,
        customerName: call.customer?.name,
        previousInteractions: call.customer?.context?.totalCalls || 0,
        language: lang,
      },
      true, // Generate response
      industryBrainId,
    );

    this.logger.log(
      `AI Analysis - Intent: ${analysis.intent.intent}, Sentiment: ${analysis.sentiment.sentiment}, Confidence: ${analysis.intent.confidence}`,
    );

    // Update call with intent and sentiment
    await this.prisma.call.update({
      where: { id: call.id },
      data: {
        intent: analysis.intent.intent,
        sentiment: analysis.sentiment.sentiment,
        confidenceScore: analysis.intent.confidence,
      },
    });

    // Check for escalation triggers
    if (analysis.intent.requiresHuman || analysis.sentiment.escalationRisk) {
      return this.handleEscalation(call, analysis.intent.intent, lang);
    }

    // Generate response based on intent
    return this.generateIntentResponse(
      analysis.intent.intent,
      analysis.intent.category,
      call,
      userInput,
      analysis.suggestedResponse?.response,
      analysis.entities.rawEntities,
      lang,
    );
  }

  async handleCallStatus(dto: TwilioCallStatusDto): Promise<void> {
    this.logger.log(`Call status update: ${dto.CallSid} -> ${dto.CallStatus}`);

    const call = await this.prisma.call.findUnique({
      where: { twilioCallSid: dto.CallSid },
    });

    if (!call) {
      this.logger.warn(`Call not found for status update: ${dto.CallSid}`);
      return;
    }

    // Update call record
    await this.prisma.call.update({
      where: { id: call.id },
      data: {
        durationSeconds: dto.CallDuration ? parseInt(dto.CallDuration, 10) : null,
        recordingUrl: dto.RecordingUrl || null,
        outcome: this.mapCallStatusToOutcome(dto.CallStatus),
      },
    });

    // Update interaction status
    const interaction = await this.prisma.interaction.findFirst({
      where: {
        tenantId: call.tenantId,
        metadata: {
          path: ['callSid'],
          equals: dto.CallSid,
        },
      },
    });

    if (interaction) {
      await this.prisma.interaction.update({
        where: { id: interaction.id },
        data: {
          status: dto.CallStatus === 'completed' ? 'completed' : 'ended',
          completedAt: new Date(),
        },
      });
    }

    // Update customer context
    if (call.customerId) {
      await this.prisma.customerContext.upsert({
        where: { customerId: call.customerId },
        update: {
          totalCalls: { increment: 1 },
          lastContactAt: new Date(),
          activeConversation: false,
        },
        create: {
          tenantId: call.tenantId,
          customerId: call.customerId,
          totalCalls: 1,
          lastContactAt: new Date(),
        },
      });
    }
  }

  // ============================================================================
  // MESSAGE STATUS HANDLING (Delivery Status Callbacks)
  // ============================================================================

  /**
   * Handle message delivery status update from Twilio
   * Updates the message record with the new status
   */
  async handleMessageStatusUpdate(
    dto: TwilioMessageStatusDto,
    channel: 'sms' | 'whatsapp',
  ): Promise<void> {
    this.logger.log(
      `Message status update: ${dto.MessageSid} -> ${dto.MessageStatus} (${channel})`,
    );

    // Find the message by external message ID (Twilio MessageSid)
    const message = await this.prisma.message.findFirst({
      where: {
        externalMessageId: dto.MessageSid,
      },
      include: {
        customer: true,
      },
    });

    if (!message) {
      this.logger.warn(`Message not found for status update: ${dto.MessageSid}`);
      return;
    }

    // Map Twilio status to our internal status
    const newStatus = this.mapMessageStatusToInternal(dto.MessageStatus);

    // Prepare metadata update with status history
    const currentMetadata = (message.metadata || {}) as Record<string, unknown>;
    const statusHistory = (currentMetadata.statusHistory || []) as Array<{
      status: string;
      timestamp: string;
      errorCode?: string;
      errorMessage?: string;
    }>;

    // Add new status to history
    statusHistory.push({
      status: dto.MessageStatus,
      timestamp: new Date().toISOString(),
      ...(dto.ErrorCode && { errorCode: dto.ErrorCode }),
      ...(dto.ErrorMessage && { errorMessage: dto.ErrorMessage }),
    });

    // Update the message record
    await this.prisma.message.update({
      where: { id: message.id },
      data: {
        status: newStatus,
        metadata: {
          ...currentMetadata,
          statusHistory,
          lastStatusUpdate: new Date().toISOString(),
          ...(dto.ErrorCode && { errorCode: dto.ErrorCode }),
          ...(dto.ErrorMessage && { errorMessage: dto.ErrorMessage }),
          deliveredAt:
            dto.MessageStatus === 'delivered'
              ? new Date().toISOString()
              : currentMetadata.deliveredAt,
          readAt: dto.MessageStatus === 'read' ? new Date().toISOString() : currentMetadata.readAt,
          failedAt:
            dto.MessageStatus === 'failed' || dto.MessageStatus === 'undelivered'
              ? new Date().toISOString()
              : currentMetadata.failedAt,
        } as Prisma.InputJsonValue,
      },
    });

    this.logger.log(`Message ${message.id} status updated to: ${newStatus}`);

    // Update related interaction if it exists
    if (message.interactionId) {
      const interaction = await this.prisma.interaction.findUnique({
        where: { id: message.interactionId },
      });

      if (interaction) {
        // If message failed, update interaction status
        if (newStatus === 'failed') {
          await this.prisma.interaction.update({
            where: { id: interaction.id },
            data: {
              status: 'failed',
              metadata: {
                ...(interaction.metadata as Record<string, unknown>),
                lastMessageStatus: newStatus,
                errorCode: dto.ErrorCode,
                errorMessage: dto.ErrorMessage,
              } as Prisma.InputJsonValue,
            },
          });
        } else if (newStatus === 'delivered' || newStatus === 'read') {
          // Update interaction with successful delivery
          await this.prisma.interaction.update({
            where: { id: interaction.id },
            data: {
              status: 'completed',
              completedAt: new Date(),
              metadata: {
                ...(interaction.metadata as Record<string, unknown>),
                lastMessageStatus: newStatus,
              } as Prisma.InputJsonValue,
            },
          });
        }
      }
    }

    // Update customer context if customer exists
    if (message.customerId) {
      await this.prisma.customerContext.upsert({
        where: { customerId: message.customerId },
        update: {
          totalMessages: { increment: 0 }, // Don't increment, just update last contact
          lastContactAt: new Date(),
        },
        create: {
          tenantId: message.tenantId,
          customerId: message.customerId,
          totalMessages: 1,
          lastContactAt: new Date(),
        },
      });
    }

    // Log delivery failure for monitoring/alerting
    if (dto.MessageStatus === 'failed' || dto.MessageStatus === 'undelivered') {
      this.logger.error(
        `Message delivery failed: ${dto.MessageSid} - Error ${dto.ErrorCode}: ${dto.ErrorMessage}`,
      );
    }
  }

  /**
   * Map Twilio message status to internal status
   */
  private mapMessageStatusToInternal(twilioStatus: string): string {
    switch (twilioStatus.toLowerCase()) {
      case 'queued':
        return 'queued';
      case 'sending':
        return 'sending';
      case 'sent':
        return 'sent';
      case 'delivered':
        return 'delivered';
      case 'read':
        return 'read';
      case 'undelivered':
        return 'undelivered';
      case 'failed':
        return 'failed';
      default:
        return twilioStatus;
    }
  }

  // ============================================================================
  // BOOKING HANDLERS
  // ============================================================================

  async handleBookingFlow(dto: TwilioVoiceWebhookDto): Promise<string> {
    const userInput = dto.SpeechResult || dto.Digits;
    this.logger.log(`[BOOKING] User input: "${userInput}" (SpeechResult: ${dto.SpeechResult}, Digits: ${dto.Digits})`);

    const call = await this.prisma.call.findUnique({
      where: { twilioCallSid: dto.CallSid },
      include: {
        tenant: true,
        customer: true,
      },
    });

    if (!call || !call.tenant) {
      this.logger.warn(`[BOOKING] Call not found for CallSid: ${dto.CallSid}`);
      return this.generateTwiml('Sorry, something went wrong. Please call back.', { hangup: true });
    }

    this.logger.log(`[BOOKING] Processing for tenant: ${call.tenant.name}`);

    // Extract date/time entities - use local extraction as fallback
    const { date: dateEntity, time: timeEntity } = this.extractDateTimeFromText(userInput || '');
    this.logger.log(`[BOOKING] Extracted - Date: ${dateEntity}, Time: ${timeEntity}`);

    // If we have both date and time, check availability
    if (dateEntity && timeEntity) {
      // Get available services
      const services = await this.prisma.service.findMany({
        where: { tenantId: call.tenantId, active: true },
        take: 5,
      });
      this.logger.log(`[BOOKING] Found ${services.length} active services for tenant`);

      if (services.length > 0) {
        const serviceList = services.map((s, i) => `Press ${i + 1} for ${s.name}`).join('. ');

        return this.generateTwiml(
          `Great! I have ${dateEntity} at ${timeEntity} available. Which service would you like to book? ${serviceList}`,
          {
            gather: {
              input: 'speech dtmf',
              timeout: 5,
              numDigits: 1,
              action: `/webhooks/voice/booking/confirm?callSid=${dto.CallSid}&date=${encodeURIComponent(dateEntity)}&time=${encodeURIComponent(timeEntity)}`,
            },
          },
        );
      }
    }

    // Need more info - ask for date preference
    return this.generateTwiml(
      "What day and time would work best for you? For example, you can say 'tomorrow at 2 PM' or 'next Monday morning'.",
      {
        gather: {
          input: 'speech',
          timeout: 5,
          speechTimeout: 'auto',
          hints:
            'today, tomorrow, monday, tuesday, wednesday, thursday, friday, morning, afternoon, evening, 9 AM, 10 AM, 11 AM, 1 PM, 2 PM, 3 PM, 4 PM',
          action: `/webhooks/voice/booking?callSid=${dto.CallSid}`,
        },
      },
    );
  }

  async handleBookingConfirmation(
    dto: TwilioVoiceWebhookDto,
    date: string,
    time: string,
  ): Promise<string> {
    const call = await this.prisma.call.findUnique({
      where: { twilioCallSid: dto.CallSid },
      include: {
        tenant: true,
        customer: true,
      },
    });

    if (!call || !call.tenant || !call.customer) {
      return this.generateTwiml('Sorry, something went wrong.', { hangup: true });
    }

    // Get services to match user selection
    const services = await this.prisma.service.findMany({
      where: { tenantId: call.tenantId, active: true },
      take: 5,
    });

    let selectedService = services[0]; // Default to first service

    // If user pressed a digit, use that to select service
    if (dto.Digits && services[parseInt(dto.Digits, 10) - 1]) {
      selectedService = services[parseInt(dto.Digits, 10) - 1];
    }

    // Parse the date and time
    const appointmentDate = this.parseDateTime(date, time);

    if (!appointmentDate) {
      return this.generateTwiml(
        "I'm sorry, I couldn't understand that date and time. Could you please try again?",
        {
          gather: {
            input: 'speech',
            timeout: 5,
            action: `/webhooks/voice/booking?callSid=${dto.CallSid}`,
          },
        },
      );
    }

    // Create the appointment
    const appointment = await this.prisma.appointment.create({
      data: {
        tenantId: call.tenantId,
        customerId: call.customer.id,
        serviceId: selectedService.id,
        startTime: appointmentDate,
        endTime: new Date(appointmentDate.getTime() + selectedService.durationMinutes * 60000),
        status: 'scheduled',
        confirmationStatus: 'pending',
        notes: `Booked via phone call (CallSid: ${dto.CallSid})`,
      },
    });

    this.logger.log(`Appointment created: ${appointment.id}`);

    // Format confirmation message
    const formattedDate = appointmentDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
    const formattedTime = appointmentDate.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    // Send SMS confirmation asynchronously (don't block voice response)
    if (call.customer.phone) {
      this.sendAppointmentConfirmationSms(
        call.customer.phone,
        call.tenant.name,
        selectedService.name,
        formattedDate,
        formattedTime,
        appointment.id,
      ).catch((err) => this.logger.error(`Failed to send confirmation SMS: ${err}`));
    }

    return this.generateTwiml(
      `I've booked your ${selectedService.name} appointment for ${formattedDate} at ${formattedTime}. ` +
        `You'll receive a confirmation text message shortly. Is there anything else I can help you with?`,
      {
        gather: {
          input: 'speech',
          timeout: 3,
          speechTimeout: 'auto',
          action: `/webhooks/voice/gather?callSid=${dto.CallSid}`,
        },
      },
    );
  }

  /**
   * Send appointment confirmation SMS
   */
  private async sendAppointmentConfirmationSms(
    customerPhone: string,
    tenantName: string,
    serviceName: string,
    formattedDate: string,
    formattedTime: string,
    appointmentId: string,
  ): Promise<void> {
    const message =
      `${tenantName}: Your ${serviceName} appointment is confirmed for ${formattedDate} at ${formattedTime}. ` +
      `Reply CONFIRM to confirm or CANCEL to cancel. Ref: ${appointmentId.slice(-8).toUpperCase()}`;

    const messageSid = await this.twilioService.sendSms(customerPhone, message);

    if (messageSid) {
      this.logger.log(`Confirmation SMS sent to ${customerPhone}: ${messageSid}`);
    }
  }

  // ============================================================================
  // SMS HANDLING
  // ============================================================================

  async handleInboundSms(dto: TwilioSmsWebhookDto): Promise<string> {
    this.logger.log(`Inbound SMS from ${dto.From} to ${dto.To}: ${dto.Body.substring(0, 50)}...`);

    // Find tenant by phone number
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [
          { phoneNumber: dto.To },
          { whatsappNumber: dto.To },
          { phoneNumber: dto.To.replace('+', '') },
          { whatsappNumber: dto.To.replace('+', '') },
        ],
        active: true,
      },
    });

    if (!tenant) {
      this.logger.warn(`No tenant found for SMS to: ${dto.To}`);
      return '';
    }

    // Find or create customer
    const customer = await this.customersService.findOrCreateByPhone(tenant.id, dto.From);

    // Create message record
    const message = await this.prisma.message.create({
      data: {
        tenantId: tenant.id,
        customerId: customer.id,
        channel: dto.To.includes('whatsapp') ? 'whatsapp' : 'sms',
        direction: 'inbound',
        content: dto.Body,
        status: 'received',
        externalMessageId: dto.MessageSid,
        metadata: {
          fromCity: dto.FromCity,
          fromState: dto.FromState,
          fromCountry: dto.FromCountry,
          numMedia: dto.NumMedia,
        } as Prisma.InputJsonValue,
      },
    });

    // Create interaction record (deduplicated by messageSid to handle Twilio retries)
    const existingSmsInteraction = await this.prisma.interaction.findFirst({
      where: {
        tenantId: tenant.id,
        metadata: {
          path: ['messageSid'],
          equals: dto.MessageSid,
        },
      },
    });

    if (!existingSmsInteraction) {
      await this.prisma.interaction.create({
        data: {
          tenantId: tenant.id,
          customerId: customer.id,
          type: dto.To.includes('whatsapp') ? 'whatsapp' : 'sms',
          direction: 'inbound',
          status: 'received',
          metadata: {
            messageSid: dto.MessageSid,
            messageId: message.id,
          } as Prisma.InputJsonValue,
        },
      });
    }

    // Look up industry brain for RAG-enhanced responses
    let industryBrainId: string | undefined;
    if (this.industryBrainService) {
      try {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(tenant.id);
        industryBrainId = brain?.id;
        if (industryBrainId) {
          this.logger.debug(`Using industry brain ${industryBrainId} for SMS`);
        }
      } catch (err) {
        this.logger.warn(`Failed to fetch industry brain: ${err}`);
      }
    }

    // Use AI for intent classification
    const analysis = await this.aiClient.fullAnalysis(
      dto.Body,
      tenant.id,
      { channel: 'sms' },
      true,
      industryBrainId,
    );

    this.logger.log(`SMS Intent: ${analysis.intent.intent}`);

    // Generate response based on AI analysis
    const responseText =
      analysis.suggestedResponse?.response ||
      this.generateSmsResponse(analysis.intent.intent, tenant.name);

    return responseText;
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  /**
   * Extract date and time from natural language text
   * Local fallback when AI service is unavailable
   */
  private extractDateTimeFromText(text: string): { date: string | null; time: string | null } {
    const lowerText = text.toLowerCase();
    let date: string | null = null;
    let time: string | null = null;

    // Date extraction
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

    if (lowerText.includes('today')) {
      date = 'today';
    } else if (lowerText.includes('tomorrow')) {
      date = 'tomorrow';
    } else if (lowerText.includes('next week')) {
      date = 'next week';
    } else {
      for (const day of days) {
        if (lowerText.includes(day)) {
          date = day.charAt(0).toUpperCase() + day.slice(1);
          break;
        }
      }
    }

    // Time extraction
    const timePatterns = [
      /(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)/i,
      /(\d{1,2}):(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?/i,
      /(\d{1,2})\s*o'?clock/i,
    ];

    for (const pattern of timePatterns) {
      const match = text.match(pattern);
      if (match) {
        const hour = parseInt(match[1], 10);
        const meridiem = match[2] || match[3] || (hour < 8 ? 'PM' : 'AM');
        time = `${hour}:00 ${meridiem.toUpperCase().replace('.', '')}`;
        break;
      }
    }

    // Time of day extraction
    if (!time) {
      if (lowerText.includes('morning')) {
        time = '10:00 AM';
      } else if (lowerText.includes('afternoon')) {
        time = '2:00 PM';
      } else if (lowerText.includes('evening')) {
        time = '5:00 PM';
      }
    }

    this.logger.log(`[DATETIME] Input: "${text}" -> Date: ${date}, Time: ${time}`);
    return { date, time };
  }

  private getGreeting(
    tenant: {
      name: string;
      settings: unknown;
      industry?: { callFlowConfig: unknown } | null;
    },
    lang: string | null,
  ): string {
    // Check tenant settings for custom greeting
    const settings = tenant.settings as Record<string, unknown> | null;
    const voiceSettings = settings?.voiceSettings as Record<string, unknown> | undefined;
    if (voiceSettings?.greeting && typeof voiceSettings.greeting === 'string') {
      return voiceSettings.greeting.replace('{business_name}', tenant.name);
    }

    // Check industry config for default greeting
    if (tenant.industry?.callFlowConfig) {
      const config = tenant.industry.callFlowConfig as Record<string, unknown>;
      if (config.greeting && typeof config.greeting === 'string') {
        return config.greeting.replace('{business_name}', tenant.name);
      }
    }

    // Default language-aware greeting
    const timeOfDay = this.languageService.getCurrentTimeOfDay(lang);
    return this.languageService.getVoicePrompt(lang, 'greeting', {
      timeOfDay,
      business: tenant.name,
    });
  }

  private handleEscalation(
    call: { tenant: { name: string; settings: unknown } | null; tenantId: string },
    intent: string,
    lang: string | null,
  ): string {
    const voiceConfig = this.languageService.getVoiceConfig(lang);

    // Get transfer number from tenant settings
    let transferNumber = '+1234567890'; // Default fallback
    if (call.tenant?.settings) {
      const settings = call.tenant.settings as Record<string, unknown> | null;
      if (settings?.transferNumber && typeof settings.transferNumber === 'string') {
        transferNumber = settings.transferNumber;
      }
    }

    if (intent === 'escalation.emergency') {
      return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'transferring'), {
        dial: transferNumber,
        voice: voiceConfig.twilio.voice,
      });
    }

    return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'transferring'), {
      pause: 1,
      dial: transferNumber,
      voice: voiceConfig.twilio.voice,
    });
  }

  private generateIntentResponse(
    intent: string,
    category: string,
    call: { tenant: { name: string; settings: unknown } | null; tenantId: string },
    userInput: string,
    aiResponse?: string,
    _entities?: Record<string, string>,
    lang?: string | null,
  ): string {
    const tenantName = call.tenant?.name || 'our business';
    const voiceConfig = this.languageService.getVoiceConfig(lang);
    const langConfig = this.languageService.getConfig(lang);
    const translations = this.languageService.getTranslations(lang);
    const bookingHints = translations.voice.bookingHints;

    // Use AI-generated response if available and confident
    if (aiResponse && aiResponse.length > 10) {
      // Add appropriate follow-up based on category
      if (category === 'booking') {
        return this.generateTwiml(aiResponse, {
          gather: {
            input: 'speech',
            timeout: 5,
            speechTimeout: 'auto',
            language: langConfig.twilio,
            hints: bookingHints,
            action: `/webhooks/voice/booking?callSid=${call.tenantId}`,
          },
          voice: voiceConfig.twilio.voice,
        });
      }

      return this.generateTwiml(aiResponse, {
        gather: {
          input: 'speech',
          timeout: 3,
          speechTimeout: 'auto',
          language: langConfig.twilio,
          action: `/webhooks/voice/gather`,
        },
        voice: voiceConfig.twilio.voice,
      });
    }

    // Fallback responses by intent using language service
    switch (intent) {
      case 'booking.new':
        return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'bookingHelp'), {
          gather: {
            input: 'speech',
            timeout: 5,
            speechTimeout: 'auto',
            language: langConfig.twilio,
            hints: bookingHints,
            action: `/webhooks/voice/booking`,
          },
          voice: voiceConfig.twilio.voice,
        });

      case 'booking.cancel':
        return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'cancellationHelp'), {
          gather: {
            input: 'speech',
            timeout: 5,
            speechTimeout: 'auto',
            language: langConfig.twilio,
            action: `/webhooks/voice/cancellation`,
          },
          voice: voiceConfig.twilio.voice,
        });

      case 'booking.reschedule':
        return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'rescheduleHelp'), {
          gather: {
            input: 'speech',
            timeout: 5,
            speechTimeout: 'auto',
            language: langConfig.twilio,
            action: `/webhooks/voice/reschedule`,
          },
          voice: voiceConfig.twilio.voice,
        });

      case 'info.hours':
        return this.generateTwiml(
          this.languageService.getVoicePrompt(lang, 'businessHours', { business: tenantName }),
          {
            gather: {
              input: 'speech',
              timeout: 3,
              speechTimeout: 'auto',
              language: langConfig.twilio,
              action: `/webhooks/voice/gather`,
            },
            voice: voiceConfig.twilio.voice,
          },
        );

      case 'info.location':
        return this.generateTwiml(
          this.languageService.getVoicePrompt(lang, 'locationInfo', {
            business: tenantName,
            address: '123 Main Street', // Fallback address
          }),
          {
            gather: {
              input: 'speech',
              timeout: 3,
              speechTimeout: 'auto',
              language: langConfig.twilio,
              action: `/webhooks/voice/gather`,
            },
            voice: voiceConfig.twilio.voice,
          },
        );

      case 'info.pricing':
        return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'pricingHelp'), {
          gather: {
            input: 'speech',
            timeout: 5,
            speechTimeout: 'auto',
            language: langConfig.twilio,
            action: `/webhooks/voice/pricing`,
          },
          voice: voiceConfig.twilio.voice,
        });

      case 'greeting':
        return this.generateTwiml(this.languageService.getVoicePrompt(lang, 'generalHelp'), {
          gather: {
            input: 'speech',
            timeout: 5,
            speechTimeout: 'auto',
            language: langConfig.twilio,
            action: `/webhooks/voice/gather`,
          },
          voice: voiceConfig.twilio.voice,
        });

      default:
        return this.generateTwiml(
          this.languageService.getVoicePrompt(lang, 'defaultResponse', { input: userInput }),
          {
            gather: {
              input: 'speech',
              timeout: 5,
              speechTimeout: 'auto',
              language: langConfig.twilio,
              action: `/webhooks/voice/gather`,
            },
            voice: voiceConfig.twilio.voice,
          },
        );
    }
  }

  private generateSmsResponse(intent: string, tenantName: string): string {
    switch (intent) {
      case 'booking.new':
        return `Thanks for reaching out to ${tenantName}! To book an appointment, please reply with your preferred date and time, or call us directly.`;
      case 'booking.cancel':
        return `We understand you'd like to cancel. Please reply with your appointment date or confirmation number, and we'll process your cancellation.`;
      case 'booking.reschedule':
        return `To reschedule your appointment, please reply with your current appointment date and your preferred new time.`;
      case 'info.hours':
        return `${tenantName} is open Monday-Friday, 8 AM - 5 PM (Friday until 3 PM). Is there anything else we can help with?`;
      case 'booking.check_status':
        return `Thank you for confirming! We look forward to seeing you at your scheduled appointment.`;
      default:
        return `Thanks for contacting ${tenantName}! How can we assist you today? Reply with BOOK for appointments, HOURS for business hours, or HELP for more options.`;
    }
  }

  private generateTwiml(
    message: string,
    options: {
      gather?: {
        input?: string;
        timeout?: number;
        speechTimeout?: string;
        language?: string;
        hints?: string;
        action?: string;
        numDigits?: number;
      };
      hangup?: boolean;
      pause?: number;
      dial?: string;
      voice?: string; // Polly voice name
    } = {},
  ): string {
    let twiml = '<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n';

    // Using Amazon Polly Neural voice as fallback
    const voice = options.voice || 'Polly.Joanna-Neural';

    // Get no input message based on language
    const noInputMessage = this.languageService.getVoicePrompt(null, 'noInputGoodbye');

    // Helper to generate voice output - always use Polly for instant, smooth voice
    // Note: ElevenLabs via <Play> causes 1.5-2.5s latency per response due to
    // synchronous on-demand audio generation. For ElevenLabs quality with smooth
    // experience, use VAPI.ai integration instead (handles audio internally).
    const voiceOutput = (text: string): string => {
      return `    <Say voice="${voice}">${this.escapeXml(text)}</Say>\n`;
    };

    if (options.gather) {
      const attrs = [
        `input="${options.gather.input || 'speech'}"`,
        `timeout="${options.gather.timeout || 5}"`,
        options.gather.speechTimeout ? `speechTimeout="${options.gather.speechTimeout}"` : '',
        options.gather.language ? `language="${options.gather.language}"` : 'language="en-US"',
        options.gather.hints ? `hints="${options.gather.hints}"` : '',
        options.gather.action ? `action="${options.gather.action}"` : '',
        options.gather.numDigits ? `numDigits="${options.gather.numDigits}"` : '',
        'method="POST"',
      ]
        .filter(Boolean)
        .join(' ');

      twiml += `  <Gather ${attrs}>\n`;
      twiml += voiceOutput(message);
      twiml += '  </Gather>\n';
      twiml += voiceOutput(noInputMessage);
    } else {
      twiml += voiceOutput(message);
    }

    if (options.pause) {
      twiml += `  <Pause length="${options.pause}"/>\n`;
    }

    if (options.dial) {
      twiml += `  <Dial timeout="30">${options.dial}</Dial>\n`;
    }

    if (options.hangup) {
      twiml += '  <Hangup/>\n';
    }

    twiml += '</Response>';
    return twiml;
  }

  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  private parseDateTime(dateStr: string, timeStr: string): Date | null {
    try {
      const now = new Date();
      const lowerDate = dateStr.toLowerCase();
      const lowerTime = timeStr.toLowerCase();

      let targetDate = new Date(now);

      // Parse date
      if (lowerDate.includes('today')) {
        // Already today
      } else if (lowerDate.includes('tomorrow')) {
        targetDate.setDate(targetDate.getDate() + 1);
      } else if (lowerDate.includes('monday')) {
        targetDate = this.getNextWeekday(0);
      } else if (lowerDate.includes('tuesday')) {
        targetDate = this.getNextWeekday(1);
      } else if (lowerDate.includes('wednesday')) {
        targetDate = this.getNextWeekday(2);
      } else if (lowerDate.includes('thursday')) {
        targetDate = this.getNextWeekday(3);
      } else if (lowerDate.includes('friday')) {
        targetDate = this.getNextWeekday(4);
      } else if (lowerDate.includes('saturday')) {
        targetDate = this.getNextWeekday(5);
      } else if (lowerDate.includes('sunday')) {
        targetDate = this.getNextWeekday(6);
      }

      // Parse time
      let hours = 9; // Default to 9 AM
      let minutes = 0;

      if (lowerTime.includes('morning')) {
        hours = 9;
      } else if (lowerTime.includes('afternoon')) {
        hours = 14;
      } else if (lowerTime.includes('evening')) {
        hours = 17;
      } else {
        // Try to parse specific time like "2 PM" or "14:00"
        const timeMatch = lowerTime.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
        if (timeMatch) {
          hours = parseInt(timeMatch[1], 10);
          minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
          if (timeMatch[3]?.toLowerCase() === 'pm' && hours < 12) {
            hours += 12;
          } else if (timeMatch[3]?.toLowerCase() === 'am' && hours === 12) {
            hours = 0;
          }
        }
      }

      targetDate.setHours(hours, minutes, 0, 0);
      return targetDate;
    } catch {
      this.logger.error(`Failed to parse date/time: ${dateStr} ${timeStr}`);
      return null;
    }
  }

  private getNextWeekday(dayIndex: number): Date {
    const now = new Date();
    const currentDay = now.getDay();
    const jsDay = (dayIndex + 1) % 7;
    let daysUntil = jsDay - currentDay;
    if (daysUntil <= 0) {
      daysUntil += 7;
    }
    const result = new Date(now);
    result.setDate(result.getDate() + daysUntil);
    return result;
  }

  private mapCallStatusToOutcome(status: string): string {
    switch (status) {
      case 'completed':
        return 'completed';
      case 'busy':
        return 'busy';
      case 'no-answer':
        return 'no_answer';
      case 'canceled':
        return 'canceled';
      case 'failed':
        return 'failed';
      default:
        return 'unknown';
    }
  }
}
