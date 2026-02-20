import { Injectable, Logger, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { CustomersService } from '../customers/customers.service.js';
import { AiClientService } from '../ai-client/ai-client.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { WhatsAppConversationService, ConversationState } from './whatsapp-conversation.service.js';
import { LanguageService } from '../common/language/language.service.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';

// Note: Service provides IWhatsAppService contract via symbol-based DI
// but uses local types for implementation flexibility

export interface WhatsAppInboundMessage {
  From: string;
  To: string;
  Body: string;
  MessageSid: string;
  NumMedia?: string;
  ProfileName?: string;
  FromCity?: string;
  FromState?: string;
  FromCountry?: string;
}

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly customersService: CustomersService,
    private readonly aiClient: AiClientService,
    private readonly conversationService: WhatsAppConversationService,
    private readonly realtimeService: RealtimeService,
    private readonly languageService: LanguageService,
    @Optional() private readonly industryBrainService?: IndustryBrainService,
  ) {}

  /**
   * Handle incoming WhatsApp message with full conversation flow
   */
  async handleInboundMessage(dto: WhatsAppInboundMessage): Promise<string> {
    this.logger.log(`WhatsApp message from ${dto.From}: ${dto.Body.substring(0, 50)}...`);

    // Normalize WhatsApp number format (whatsapp:+1234567890 -> +1234567890)
    const customerPhone = dto.From.replace('whatsapp:', '');
    const businessPhone = dto.To.replace('whatsapp:', '');

    // Find tenant by WhatsApp number
    const tenant = await this.findTenantByPhone(businessPhone);
    if (!tenant) {
      this.logger.warn(`No tenant found for WhatsApp number: ${businessPhone}`);
      return this.languageService.getMessage(null, 'errorNotConfigured');
    }

    // Find or create customer
    const customer = await this.customersService.findOrCreateByPhone(
      tenant.id,
      customerPhone,
      dto.ProfileName,
    );

    // Get customer's language preference
    const lang = customer.languagePreference;

    // Load or create conversation state
    let conversationState = await this.conversationService.loadConversation(customer.id);
    if (!conversationState) {
      conversationState = this.conversationService.getConversation(customer.id);
    }

    // Create message record
    const message = await this.prisma.message.create({
      data: {
        tenantId: tenant.id,
        customerId: customer.id,
        channel: 'whatsapp',
        direction: 'inbound',
        content: dto.Body,
        status: 'received',
        externalMessageId: dto.MessageSid,
        metadata: {
          profileName: dto.ProfileName,
          fromCity: dto.FromCity,
          fromState: dto.FromState,
          fromCountry: dto.FromCountry,
          numMedia: dto.NumMedia,
        } as Prisma.InputJsonValue,
      },
    });

    // Create interaction record
    await this.prisma.interaction.create({
      data: {
        tenantId: tenant.id,
        customerId: customer.id,
        type: 'whatsapp',
        direction: 'inbound',
        status: 'in_progress',
        metadata: {
          messageSid: dto.MessageSid,
          messageId: message.id,
        } as Prisma.InputJsonValue,
      },
    });

    // Check if customer is in human takeover mode
    const customerContext = await this.prisma.customerContext.findUnique({
      where: { customerId: customer.id },
      select: { humanMode: true, humanAgentName: true },
    });
    if (customerContext?.humanMode) {
      this.logger.log(
        `Customer ${customer.id} is in human takeover mode (agent: ${customerContext.humanAgentName}). Skipping AI processing.`,
      );

      // Emit real-time event for inbound message during human mode
      this.realtimeService.emitHumanMessageReceived(tenant.id, {
        customerId: customer.id,
        customerName: customer.name,
        message: dto.Body,
        direction: 'inbound',
        channel: 'whatsapp',
        timestamp: new Date().toISOString(),
        messageId: dto.MessageSid,
      });

      // Return empty string - no AI response needed, human agent will respond manually
      return '';
    }

    // Look up industry brain for RAG context
    let industryBrainId: string | undefined;
    if (this.industryBrainService) {
      try {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(tenant.id);
        industryBrainId = brain?.id;
        if (industryBrainId) {
          this.logger.debug(`Using industry brain ${industryBrainId} for tenant ${tenant.id}`);
        }
      } catch (error) {
        this.logger.warn(`Failed to fetch industry brain for tenant ${tenant.id}: ${error}`);
      }
    }

    // Process message based on conversation state and intent
    const response = await this.processMessage(
      dto.Body,
      tenant,
      customer,
      conversationState,
      lang,
      industryBrainId,
    );

    // Persist updated conversation state
    await this.conversationService.persistConversation(tenant.id, customer.id, conversationState);

    // Store outbound message
    await this.prisma.message.create({
      data: {
        tenantId: tenant.id,
        customerId: customer.id,
        channel: 'whatsapp',
        direction: 'outbound',
        content: response,
        status: 'sent',
        metadata: {
          inReplyTo: dto.MessageSid,
        } as Prisma.InputJsonValue,
      },
    });

    return response;
  }

  /**
   * Process message and generate response based on conversation state
   */
  private async processMessage(
    messageText: string,
    tenant: { id: string; name: string; settings: Prisma.JsonValue },
    customer: { id: string; name: string | null; phone: string | null },
    state: ConversationState,
    lang: string | null,
    industryBrainId?: string,
  ): Promise<string> {
    const lowerText = messageText.toLowerCase().trim();

    // Check for quick commands using language-aware matching
    if (this.languageService.matchesCommand(lowerText, lang, 'confirm')) {
      return this.handleConfirmation(tenant, customer, state, lang);
    }

    if (this.languageService.matchesCommand(lowerText, lang, 'cancel')) {
      return this.handleCancellation(tenant, customer, state, lang);
    }

    if (this.languageService.matchesCommand(lowerText, lang, 'help')) {
      return this.languageService.getMessage(lang, 'help', { business: tenant.name });
    }

    // Use AI to analyze intent and entities
    const analysis = await this.aiClient.fullAnalysis(
      messageText,
      tenant.id,
      {
        channel: 'whatsapp',
        customerName: customer.name,
        conversationStage: state.stage,
        collectedData: state.collectedData,
        language: lang,
      },
      true,
      industryBrainId,
    );

    this.logger.log(
      `AI Analysis - Intent: ${analysis.intent.intent}, Confidence: ${analysis.intent.confidence}`,
    );

    // Update state with detected intent
    if (!state.intent && analysis.intent.confidence > 0.7) {
      state.intent = analysis.intent.intent;
    }

    // Check for escalation
    if (analysis.intent.requiresHuman || analysis.sentiment.escalationRisk) {
      state.stage = 'escalated';
      this.conversationService.updateConversation(customer.id, state);
      return this.languageService.getMessage(lang, 'escalation');
    }

    // Route based on intent category
    switch (analysis.intent.category) {
      case 'booking':
        return this.handleBookingIntent(analysis, tenant, customer, state, messageText, lang);

      case 'info':
        return this.handleInfoIntent(analysis, tenant, lang);

      case 'greeting':
        state.stage = 'greeting';
        this.conversationService.updateConversation(customer.id, state);
        return this.getGreetingMessage(tenant.name, customer.name, lang);

      default:
        // Use AI-generated response if available
        if (analysis.suggestedResponse?.response) {
          return analysis.suggestedResponse.response;
        }
        return this.languageService.getMessage(lang, 'defaultResponse');
    }
  }

  /**
   * Handle booking-related intents
   */
  private async handleBookingIntent(
    analysis: Awaited<ReturnType<AiClientService['fullAnalysis']>>,
    tenant: { id: string; name: string; settings: Prisma.JsonValue },
    customer: { id: string; name: string | null; phone: string | null },
    state: ConversationState,
    originalText: string,
    lang: string | null,
  ): Promise<string> {
    const intent = analysis.intent.intent;

    // Handle cancel intent
    if (intent === 'booking.cancel') {
      return this.handleCancellationRequest(tenant, customer, lang);
    }

    // Handle reschedule intent
    if (intent === 'booking.reschedule') {
      return this.handleRescheduleRequest(tenant, customer, state, lang);
    }

    // Handle check status intent
    if (intent === 'booking.check_status') {
      return this.getUpcomingAppointments(tenant.id, customer.id, tenant.name, lang);
    }

    // Handle new booking or continue booking flow
    state.stage = 'collecting_info';
    state.intent = 'booking.new';

    // Extract date/time from entities
    const rawEntities = analysis.entities.rawEntities;

    if (rawEntities['date']) {
      state.collectedData.date = rawEntities['date'];
    } else {
      // Try to parse date from original text (language-aware)
      const parsedDate = this.conversationService.parseDate(originalText, lang);
      if (parsedDate) {
        state.collectedData.date = parsedDate;
      }
    }

    if (rawEntities['time']) {
      state.collectedData.time = rawEntities['time'];
    } else {
      // Try to parse time from original text (language-aware)
      const parsedTime = this.conversationService.parseTime(originalText, lang);
      if (parsedTime) {
        state.collectedData.time = parsedTime;
      }
    }

    if (rawEntities['service']) {
      state.collectedData.service = rawEntities['service'];
    }

    // Update state
    this.conversationService.updateConversation(customer.id, state);

    // Check if we have all required data
    if (this.conversationService.hasRequiredBookingData(state)) {
      return this.confirmBookingDetails(tenant, customer, state, lang);
    }

    // Ask for missing data (language-aware)
    const nextQuestion = this.conversationService.getNextBookingQuestion(state, lang);
    if (nextQuestion) {
      state.pendingQuestion = nextQuestion;
      this.conversationService.updateConversation(customer.id, state);
      return nextQuestion;
    }

    // Shouldn't reach here, but fallback
    return this.languageService.getMessage(lang, 'askDate');
  }

  /**
   * Confirm booking details before creating appointment
   */
  private async confirmBookingDetails(
    tenant: { id: string; name: string; settings: Prisma.JsonValue },
    customer: { id: string; name: string | null },
    state: ConversationState,
    lang: string | null,
  ): Promise<string> {
    state.stage = 'confirming';
    this.conversationService.updateConversation(customer.id, state);

    // Get first available service
    const service = await this.prisma.service.findFirst({
      where: { tenantId: tenant.id, active: true },
      orderBy: { price: 'asc' },
    });

    const serviceName = state.collectedData.service || service?.name || 'service';
    const dateStr = state.collectedData.date!;
    const timeStr = state.collectedData.time!;

    const dateObj = new Date(`${dateStr}T${timeStr}`);
    const formattedDate = this.languageService.formatDate(dateObj, lang);
    const formattedTime = this.languageService.formatTime(dateObj, lang);

    return this.languageService.getMessage(lang, 'confirmBooking', {
      business: tenant.name,
      date: formattedDate,
      time: formattedTime,
      service: serviceName,
    });
  }

  /**
   * Handle confirmation of pending booking
   */
  private async handleConfirmation(
    tenant: { id: string; name: string },
    customer: { id: string },
    state: ConversationState,
    lang: string | null,
  ): Promise<string> {
    if (state.stage !== 'confirming' || !this.conversationService.hasRequiredBookingData(state)) {
      return this.languageService.getMessage(lang, 'noPendingBooking');
    }

    try {
      // Get service
      const service = await this.prisma.service.findFirst({
        where: { tenantId: tenant.id, active: true },
        orderBy: { price: 'asc' },
      });

      if (!service) {
        return this.languageService.getMessage(lang, 'errorNoServices');
      }

      // Parse date and time
      const dateStr = state.collectedData.date!;
      const timeStr = state.collectedData.time!;
      const appointmentDate = new Date(`${dateStr}T${timeStr}`);

      // Create appointment
      const appointment = await this.prisma.appointment.create({
        data: {
          tenantId: tenant.id,
          customerId: customer.id,
          serviceId: service.id,
          startTime: appointmentDate,
          endTime: new Date(appointmentDate.getTime() + service.durationMinutes * 60000),
          status: 'scheduled',
          confirmationStatus: 'confirmed',
          notes: 'Booked via WhatsApp',
        },
      });

      // Clear conversation state
      state.stage = 'completed';
      this.conversationService.updateConversation(customer.id, state);
      this.conversationService.clearConversation(customer.id);

      // Return formatted confirmation using language service
      const formattedDate = this.languageService.formatDate(appointmentDate, lang);
      const formattedTime = this.languageService.formatTime(appointmentDate, lang);

      return this.languageService.getMessage(lang, 'bookingConfirmed', {
        business: tenant.name,
        date: formattedDate,
        time: formattedTime,
        service: service.name,
        ref: appointment.id.substring(0, 8).toUpperCase(),
      });
    } catch (error) {
      this.logger.error(`Failed to create appointment: ${error}`);
      return this.languageService.getMessage(lang, 'errorBookingFailed');
    }
  }

  /**
   * Handle cancellation command
   */
  private async handleCancellation(
    tenant: { id: string; name: string },
    customer: { id: string },
    state: ConversationState,
    lang: string | null,
  ): Promise<string> {
    // If in confirming stage, cancel the pending booking
    if (state.stage === 'confirming') {
      this.conversationService.clearConversation(customer.id);
      return this.languageService.getMessage(lang, 'bookingCancelled');
    }

    // Otherwise, cancel an existing appointment
    return this.handleCancellationRequest(tenant, customer, lang);
  }

  /**
   * Handle cancellation request for existing appointments
   */
  private async handleCancellationRequest(
    tenant: { id: string; name: string },
    customer: { id: string },
    lang: string | null,
  ): Promise<string> {
    // Find upcoming appointments
    const upcoming = await this.prisma.appointment.findMany({
      where: {
        tenantId: tenant.id,
        customerId: customer.id,
        startTime: { gte: new Date() },
        status: { in: ['scheduled', 'confirmed'] },
      },
      include: { service: true },
      orderBy: { startTime: 'asc' },
      take: 1,
    });

    if (upcoming.length === 0) {
      return this.languageService.getMessage(lang, 'noAppointmentsToCancel');
    }

    const apt = upcoming[0];

    // Cancel the appointment
    await this.prisma.appointment.update({
      where: { id: apt.id },
      data: { status: 'cancelled' },
    });

    const formattedDate = this.languageService.formatDate(apt.startTime, lang);

    return this.languageService.getMessage(lang, 'cancelledAppointment', {
      date: formattedDate,
      service: apt.service?.name || 'Service',
    });
  }

  /**
   * Handle reschedule request
   */
  private async handleRescheduleRequest(
    tenant: { id: string; name: string },
    customer: { id: string },
    state: ConversationState,
    lang: string | null,
  ): Promise<string> {
    // Find upcoming appointments
    const upcoming = await this.prisma.appointment.findFirst({
      where: {
        tenantId: tenant.id,
        customerId: customer.id,
        startTime: { gte: new Date() },
        status: { in: ['scheduled', 'confirmed'] },
      },
      include: { service: true },
      orderBy: { startTime: 'asc' },
    });

    if (!upcoming) {
      return this.languageService.getMessage(lang, 'noAppointmentsToReschedule');
    }

    // Start new booking flow (will replace existing appointment)
    state.stage = 'collecting_info';
    state.intent = 'booking.new';
    state.collectedData = {
      service: upcoming.service?.name,
      serviceId: upcoming.serviceId || undefined,
    };
    this.conversationService.updateConversation(customer.id, state);

    return this.languageService.getMessage(lang, 'reschedulePrompt');
  }

  /**
   * Get upcoming appointments for customer
   */
  private async getUpcomingAppointments(
    tenantId: string,
    customerId: string,
    tenantName: string,
    lang: string | null,
  ): Promise<string> {
    const appointments = await this.prisma.appointment.findMany({
      where: {
        tenantId,
        customerId,
        startTime: { gte: new Date() },
        status: { in: ['scheduled', 'confirmed'] },
      },
      include: { service: true },
      orderBy: { startTime: 'asc' },
      take: 3,
    });

    if (appointments.length === 0) {
      return this.languageService.getMessage(lang, 'noUpcomingAppointments');
    }

    let response =
      this.languageService.getMessage(lang, 'appointmentsList', { business: tenantName }) + '\n\n';

    for (const apt of appointments) {
      const formattedDate = this.languageService.formatDateShort(apt.startTime, lang);
      const formattedTime = this.languageService.formatTime(apt.startTime, lang);
      response +=
        this.languageService.getMessage(lang, 'appointmentsListItem', {
          date: formattedDate,
          time: formattedTime,
          service: apt.service?.name || 'Service',
        }) + '\n';
    }

    response += '\n' + this.languageService.getMessage(lang, 'appointmentsListFooter');
    return response;
  }

  /**
   * Handle info-related intents
   */
  private async handleInfoIntent(
    analysis: Awaited<ReturnType<AiClientService['fullAnalysis']>>,
    tenant: { id: string; name: string; settings: Prisma.JsonValue },
    lang: string | null,
  ): Promise<string> {
    const intent = analysis.intent.intent;

    // Use AI response if available
    if (analysis.suggestedResponse?.response) {
      return analysis.suggestedResponse.response;
    }

    // Fallback responses
    switch (intent) {
      case 'info.hours':
        return this.getBusinessHours(tenant, lang);

      case 'info.location':
        return this.getLocation(tenant, lang);

      case 'info.pricing':
        return this.getPricing(tenant.id, tenant.name, lang);

      default:
        return this.languageService.getMessage(lang, 'defaultResponse');
    }
  }

  /**
   * Get business hours from tenant settings
   */
  private getBusinessHours(
    tenant: { name: string; settings: Prisma.JsonValue },
    lang: string | null,
  ): string {
    const settings = tenant.settings as Record<string, unknown> | null;
    const businessHours = settings?.businessHours as Record<
      string,
      { open: string; close: string } | null
    > | null;

    if (!businessHours) {
      return this.languageService.getMessage(lang, 'businessHoursHeader', {
        business: tenant.name,
      });
    }

    let response =
      this.languageService.getMessage(lang, 'businessHoursHeader', { business: tenant.name }) +
      '\n\n';
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const dayNamesShort = this.languageService.getDays(lang).weekdaysShort;

    for (let i = 0; i < days.length; i++) {
      const hours = businessHours[days[i]];
      // Map: monday=1, tuesday=2, ... sunday=0 in our translations
      const dayIndex = i === 6 ? 0 : i + 1; // Convert to sunday-first index
      if (hours) {
        response += `${dayNamesShort[dayIndex]}: ${hours.open} - ${hours.close}\n`;
      } else {
        response += `${dayNamesShort[dayIndex]}: ${this.languageService.getMessage(lang, 'businessHoursClosed')}\n`;
      }
    }

    return response;
  }

  /**
   * Get location from tenant settings
   */
  private getLocation(
    tenant: { name: string; settings: Prisma.JsonValue },
    lang: string | null,
  ): string {
    const settings = tenant.settings as Record<string, unknown> | null;
    const address = settings?.address as string | null;

    if (address) {
      return this.languageService.getMessage(lang, 'locationInfo', {
        business: tenant.name,
        address,
      });
    }

    return this.languageService.getMessage(lang, 'locationFallback', { business: tenant.name });
  }

  /**
   * Get pricing information
   */
  private async getPricing(
    tenantId: string,
    tenantName: string,
    lang: string | null,
  ): Promise<string> {
    const services = await this.prisma.service.findMany({
      where: { tenantId, active: true },
      orderBy: { price: 'asc' },
      take: 10,
    });

    if (services.length === 0) {
      return this.languageService.getMessage(lang, 'pricingFallback', { business: tenantName });
    }

    let response =
      this.languageService.getMessage(lang, 'pricingHeader', { business: tenantName }) + '\n\n';

    for (const service of services) {
      const price = service.price ? service.price.toNumber() : 'Contact us';
      response += `• ${service.name}: $${price}\n`;
    }

    response += '\n' + this.languageService.getMessage(lang, 'bookingFollowUp');
    return response;
  }

  // ============================================================================
  // HELPER METHODS
  // ============================================================================

  private async findTenantByPhone(phone: string) {
    return this.prisma.tenant.findFirst({
      where: {
        OR: [
          { whatsappNumber: phone },
          { whatsappNumber: `+${phone.replace('+', '')}` },
          { phoneNumber: phone },
          { phoneNumber: `+${phone.replace('+', '')}` },
        ],
        active: true,
      },
    });
  }

  private getGreetingMessage(
    tenantName: string,
    customerName: string | null,
    lang: string | null,
  ): string {
    if (customerName) {
      return this.languageService.getMessage(lang, 'greetingWithName', {
        name: customerName.split(' ')[0],
        business: tenantName,
      });
    }
    return this.languageService.getMessage(lang, 'greeting', { business: tenantName });
  }
}
