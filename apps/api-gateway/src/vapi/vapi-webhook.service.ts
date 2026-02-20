import { Injectable, Logger, Optional, InternalServerErrorException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { CustomersService } from '../customers/customers.service.js';
import { N8nService } from '../integrations/n8n.service.js';
import { KnowledgeService } from '../knowledge/knowledge.service.js';
import { VapiService } from './vapi.service.js';
import { VapiServerEventDto, VapiServerMessageDto, VapiCallDto } from './dto/vapi-event.dto.js';
import { VapiServerResponse, VapiServerEventType } from './interfaces/vapi.interface.js';
import { IndustryBrainService } from '../industry-brain/industry-brain.service.js';
import { AutoRagInjectionService } from '../industry-brain/auto-rag-injection.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { PostCallProcessorService } from '../tasks/post-call-processor.service.js';

/**
 * Interface for tenant voice settings stored in tenant.settings JSON field
 */
interface TenantVoiceSettings {
  systemPrompt?: string;
  greeting?: string;
  voiceId?: string;
}

/**
 * Interface for tenant settings stored in tenant.settings JSON field
 */
interface TenantSettings {
  voiceSettings?: TenantVoiceSettings;
  transferNumber?: string;
  businessHours?: string;
}

/**
 * Interface for industry brain personality traits
 */
interface BrainPersonality {
  traits?: string[];
}

/**
 * Event handler function type
 */
type EventHandler = (message: VapiServerMessageDto) => Promise<VapiServerResponse>;

/**
 * Metrics for event processing
 */
interface EventMetrics {
  totalProcessed: number;
  successCount: number;
  failureCount: number;
  totalProcessingTimeMs: number;
  lastProcessedAt?: Date;
}

/**
 * Context for error logging
 */
interface EventErrorContext {
  eventType: string;
  callId?: string;
  tenantId?: string;
  vapiCallId?: string;
  timestamp: string;
  processingTimeMs: number;
}

@Injectable()
export class VapiWebhookService {
  private readonly logger = new Logger(VapiWebhookService.name);

  /**
   * Metrics tracking for each event type
   */
  private readonly eventMetrics: Map<string, EventMetrics> = new Map();

  /**
   * Known Vapi event types that we handle
   */
  private readonly knownEventTypes: Set<VapiServerEventType> = new Set([
    'assistant-request',
    'function-call',
    'tool-calls',
    'status-update',
    'end-of-call-report',
    'transcript',
    'hang',
    'transfer-destination-request',
    'speech-update',
    'conversation-update',
  ]);

  /**
   * Event handlers mapped by event type
   */
  private readonly eventHandlers: Map<string, EventHandler>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly customersService: CustomersService,
    private readonly vapiService: VapiService,
    private readonly n8nService: N8nService,
    private readonly knowledgeService: KnowledgeService,
    private readonly realtimeService: RealtimeService,
    @Optional() private readonly industryBrainService?: IndustryBrainService,
    @Optional() private readonly autoRagInjectionService?: AutoRagInjectionService,
    @Optional() private readonly postCallProcessor?: PostCallProcessorService,
  ) {
    // Initialize event handlers map
    this.eventHandlers = new Map<string, EventHandler>([
      ['assistant-request', this.handleAssistantRequest.bind(this)],
      ['function-call', this.handleFunctionCall.bind(this)],
      ['tool-calls', this.handleToolCalls.bind(this)],
      ['status-update', this.handleStatusUpdateWrapper.bind(this)],
      ['end-of-call-report', this.handleEndOfCallReportWrapper.bind(this)],
      ['transcript', this.handleTranscriptWrapper.bind(this)],
      ['hang', this.handleHangWrapper.bind(this)],
      ['transfer-destination-request', this.handleTransferDestinationRequest.bind(this)],
      ['speech-update', this.handleSpeechUpdate.bind(this)],
      ['conversation-update', this.handleConversationUpdate.bind(this)],
    ]);
  }

  // ============================================================================
  // MAIN EVENT HANDLER
  // ============================================================================

  /**
   * Handle all Vapi server URL events with structured error handling and metrics
   */
  async handleServerEvent(event: VapiServerEventDto): Promise<VapiServerResponse> {
    const { message } = event;
    const eventType = message.type;
    const startTime = Date.now();

    // Extract context for logging
    const callId = message.call?.id;
    const vapiCallId = callId;

    this.logger.log(`Received Vapi event: ${eventType}`, {
      eventType,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const response = await this.handleEventType(message);

      // Record success metrics
      this.recordEventMetrics(eventType, true, Date.now() - startTime);

      return response;
    } catch (error) {
      const processingTimeMs = Date.now() - startTime;

      // Try to get tenant context for error logging
      let tenantId: string | undefined;
      if (callId) {
        try {
          const callRecord = await this.prisma.call.findFirst({
            where: { vapiCallId: callId },
            select: { tenantId: true },
          });
          tenantId = callRecord?.tenantId;
        } catch {
          // Ignore errors when fetching tenant context
        }
      }

      // Create detailed error context
      const errorContext: EventErrorContext = {
        eventType,
        callId,
        tenantId,
        vapiCallId,
        timestamp: new Date().toISOString(),
        processingTimeMs,
      };

      // Log detailed error with context
      this.logEventError(error, errorContext);

      // Record failure metrics
      this.recordEventMetrics(eventType, false, processingTimeMs);

      // Return a safe error response that does not break the Vapi integration
      return this.createSafeErrorResponse(eventType, error);
    }
  }

  /**
   * Handle event by type using the event handlers map
   */
  private async handleEventType(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    const eventType = message.type;
    const handler = this.eventHandlers.get(eventType);

    if (!handler) {
      // Check if this is a known event type we just do not handle yet
      if (this.knownEventTypes.has(eventType as VapiServerEventType)) {
        this.logger.debug(`Known but unimplemented event type: ${eventType}`);
        return {};
      }

      // Unknown event type - log warning
      this.logger.warn(`Unknown Vapi event type received`, {
        eventType,
        callId: message.call?.id,
        timestamp: new Date().toISOString(),
        messageKeys: Object.keys(message),
      });
      return {};
    }

    return await handler(message);
  }

  /**
   * Record metrics for event processing
   */
  private recordEventMetrics(eventType: string, success: boolean, processingTimeMs: number): void {
    let metrics = this.eventMetrics.get(eventType);

    if (!metrics) {
      metrics = {
        totalProcessed: 0,
        successCount: 0,
        failureCount: 0,
        totalProcessingTimeMs: 0,
      };
      this.eventMetrics.set(eventType, metrics);
    }

    metrics.totalProcessed++;
    metrics.totalProcessingTimeMs += processingTimeMs;
    metrics.lastProcessedAt = new Date();

    if (success) {
      metrics.successCount++;
    } else {
      metrics.failureCount++;
    }

    // Log metrics periodically (every 100 events of this type)
    if (metrics.totalProcessed % 100 === 0) {
      const avgProcessingTime = metrics.totalProcessingTimeMs / metrics.totalProcessed;
      const successRate = (metrics.successCount / metrics.totalProcessed * 100).toFixed(2);

      this.logger.log(`Event metrics for ${eventType}`, {
        eventType,
        totalProcessed: metrics.totalProcessed,
        successCount: metrics.successCount,
        failureCount: metrics.failureCount,
        avgProcessingTimeMs: avgProcessingTime.toFixed(2),
        successRate: `${successRate}%`,
      });
    }
  }

  /**
   * Log detailed error with context
   */
  private logEventError(error: unknown, context: EventErrorContext): void {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    this.logger.error(`Failed to handle Vapi event: ${context.eventType}`, {
      error: errorMessage,
      stack: errorStack,
      ...context,
    });
  }

  /**
   * Create a safe error response that does not break the Vapi integration
   */
  private createSafeErrorResponse(eventType: string, error: unknown): VapiServerResponse {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // For certain event types, we need to return specific responses
    switch (eventType) {
      case 'assistant-request':
        // Return a fallback assistant for assistant-request errors
        return {
          assistant: {
            name: 'Fallback Assistant',
            firstMessage: 'I apologize, but I am experiencing technical difficulties. Please try again later or call back.',
            model: {
              provider: 'openai',
              model: 'gpt-4-turbo',
              messages: [
                {
                  role: 'system',
                  content: 'Politely inform the caller that there are technical difficulties and offer to have someone call them back.',
                },
              ],
            },
            voice: {
              provider: 'elevenlabs',
              voiceId: 'XrExE9yKIg1WjnnlVkGX',
            },
          },
        };

      case 'function-call':
      case 'tool-calls':
        // Return error result for function/tool calls
        return {
          result: JSON.stringify({
            success: false,
            error: 'An error occurred while processing your request. Please try again.',
            details: process.env.NODE_ENV !== 'production' ? errorMessage : undefined,
          }),
        };

      case 'transfer-destination-request':
        // Return a message that transfer is not available
        return {
          destination: {
            type: 'number',
            message: 'I apologize, but I am unable to transfer you at this time. Is there anything else I can help you with?',
          },
        };

      default:
        // For other events, return empty response (they typically do not need a response body)
        return {};
    }
  }

  /**
   * Get current event metrics (useful for monitoring endpoints)
   */
  getEventMetrics(): Record<string, EventMetrics> {
    const result: Record<string, EventMetrics> = {};
    this.eventMetrics.forEach((value, key) => {
      result[key] = { ...value };
    });
    return result;
  }

  /**
   * Wrapper for status-update that returns VapiServerResponse
   */
  private async handleStatusUpdateWrapper(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    await this.handleStatusUpdate(message);
    return {};
  }

  /**
   * Wrapper for end-of-call-report that returns VapiServerResponse
   */
  private async handleEndOfCallReportWrapper(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    await this.handleEndOfCallReport(message);
    return {};
  }

  /**
   * Wrapper for transcript that returns VapiServerResponse
   */
  private async handleTranscriptWrapper(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    await this.handleTranscript(message);
    return {};
  }

  /**
   * Wrapper for hang that returns VapiServerResponse
   */
  private async handleHangWrapper(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    await this.handleHang(message);
    return {};
  }

  /**
   * Handle speech-update event
   */
  private async handleSpeechUpdate(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    // Speech update events indicate when the assistant starts/stops speaking
    if (message.speechStatus && message.call) {
      this.logger.debug(`Speech status update: ${message.speechStatus} for call ${message.call.id}`);
    }
    return {};
  }

  /**
   * Handle conversation-update event
   */
  private async handleConversationUpdate(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    // Conversation updates provide the latest messages in the conversation
    if (message.call) {
      this.logger.debug(`Conversation update received for call ${message.call.id}`);
    }
    return {};
  }

  // ============================================================================
  // ASSISTANT REQUEST HANDLER
  // ============================================================================

  /**
   * Handle assistant-request event
   * Returns the assistant configuration for the call
   */
  private async handleAssistantRequest(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    const call = message.call;
    if (!call) {
      this.logger.error('No call data in assistant-request', {
        eventType: 'assistant-request',
        timestamp: new Date().toISOString(),
      });
      throw new Error('No call data provided in assistant-request event');
    }

    this.logger.log(`Processing assistant-request for call: ${call.id}`, {
      eventType: 'assistant-request',
      callId: call.id,
      phoneNumberId: call.phoneNumberId,
      customerPhone: call.customer?.number,
    });

    // Find tenant by Vapi phone number ID
    let tenant;
    try {
      tenant = await this.prisma.tenant.findFirst({
        where: {
          vapiPhoneNumberId: call.phoneNumberId,
          active: true,
        },
        include: {
          industry: true,
        },
      });
    } catch (error) {
      this.logger.error('Database error finding tenant for assistant-request', {
        eventType: 'assistant-request',
        callId: call.id,
        phoneNumberId: call.phoneNumberId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    if (!tenant) {
      this.logger.warn(`No tenant found for Vapi phone number`, {
        eventType: 'assistant-request',
        callId: call.id,
        phoneNumberId: call.phoneNumberId,
      });
      // Return a default error assistant
      return {
        assistant: {
          name: 'Error Assistant',
          firstMessage:
            'We apologize, but this number is not currently configured. Please try again later.',
          model: {
            provider: 'openai',
            model: 'gpt-4-turbo',
            messages: [
              {
                role: 'system',
                content: 'Politely tell the caller this number is not configured and hang up.',
              },
            ],
          },
          voice: {
            provider: 'elevenlabs',
            voiceId: 'XrExE9yKIg1WjnnlVkGX',
          },
        },
      };
    }

    // Find or create customer from caller phone
    const customerPhone = call.customer?.number;
    let customer = null;
    if (customerPhone) {
      try {
        customer = await this.customersService.findOrCreateByPhone(
          tenant.id,
          customerPhone,
          call.customer?.name,
        );
      } catch (error) {
        this.logger.warn(`Failed to find/create customer, continuing without customer context`, {
          eventType: 'assistant-request',
          callId: call.id,
          tenantId: tenant.id,
          customerPhone,
          error: error instanceof Error ? error.message : String(error),
        });
        // Continue without customer - do not fail the whole request
      }
    }

    // Create call record
    let callRecord;
    try {
      callRecord = await this.prisma.call.create({
        data: {
          tenantId: tenant.id,
          customerId: customer?.id,
          vapiCallId: call.id,
          phoneNumber: customerPhone,
          direction: call.type === 'inboundPhoneCall' ? 'inbound' : 'outbound',
          voiceProvider: 'vapi',
        },
      });
    } catch (error) {
      this.logger.error(`Failed to create call record`, {
        eventType: 'assistant-request',
        callId: call.id,
        tenantId: tenant.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    // Create interaction record (non-blocking)
    try {
      await this.prisma.interaction.create({
        data: {
          tenantId: tenant.id,
          customerId: customer?.id,
          type: 'call',
          direction: call.type === 'inboundPhoneCall' ? 'inbound' : 'outbound',
          status: 'in_progress',
          metadata: {
            vapiCallId: call.id,
            callId: callRecord.id,
            phoneNumberId: call.phoneNumberId,
            customerPhone,
          } as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      this.logger.warn(`Failed to create interaction record, continuing`, {
        eventType: 'assistant-request',
        callId: call.id,
        tenantId: tenant.id,
        error: error instanceof Error ? error.message : String(error),
      });
      // Non-critical - continue without interaction record
    }

    this.logger.log(`Call record created: ${callRecord.id} for tenant: ${tenant.name}`, {
      eventType: 'assistant-request',
      callId: call.id,
      callRecordId: callRecord.id,
      tenantId: tenant.id,
      tenantName: tenant.name,
      customerId: customer?.id,
    });

    // Trigger n8n workflow for call started
    await this.triggerN8nCallStarted(tenant.id, {
      vapiCallId: call.id,
      callId: callRecord.id,
      customerPhone: customerPhone || 'unknown',
      customerId: customer?.id,
      direction: call.type === 'inboundPhoneCall' ? 'inbound' : 'outbound',
    });

    // Build assistant configuration
    const tenantSettings = tenant.settings as TenantSettings | null;

    // Get server URL with production safety check
    const apiBaseUrl = process.env['API_BASE_URL'];
    const isProduction = process.env['NODE_ENV'] === 'production';

    if (!apiBaseUrl && isProduction) {
      this.logger.error('CRITICAL: API_BASE_URL not configured in production');
      throw new InternalServerErrorException('Server configuration error');
    }

    const serverUrl = `${apiBaseUrl || 'http://localhost:3000'}/webhooks/vapi`;

    // If tenant has a pre-configured assistant, use that
    if (tenant.vapiAssistantId) {
      return {}; // Empty response = use the assistant assigned to the phone number
    }

    // Build base system prompt
    let systemPrompt = tenantSettings?.voiceSettings?.systemPrompt || '';

    // Enhance system prompt with Industry Brain if available
    let industryBrainId: string | undefined;
    if (this.industryBrainService) {
      try {
        const brain = await this.industryBrainService.getIndustryBrainForTenant(tenant.id);
        if (brain?.isActive) {
          industryBrainId = brain.id;
          // Use Industry Brain's system prompt as base if tenant doesn't have custom one
          if (!systemPrompt && brain.systemPrompt) {
            systemPrompt = brain.systemPrompt;
            this.logger.log(
              `Using Industry Brain system prompt for tenant ${tenant.name}`,
            );
          } else if (brain.systemPrompt) {
            // Append Industry Brain context to tenant's custom prompt
            systemPrompt = `${systemPrompt}\n\n[Industry Knowledge Context]\n${brain.systemPrompt}`;
            this.logger.log(
              `Enhanced system prompt with Industry Brain context for tenant ${tenant.name}`,
            );
          }

          // Add personality traits if defined
          const personality = brain.personality as BrainPersonality | null;
          if (personality?.traits) {
            systemPrompt += `\n\nPersonality: ${personality.traits.join(', ')}`;
          }
        }
      } catch (error) {
        this.logger.warn(`Failed to fetch Industry Brain for tenant ${tenant.id}: ${error}`);
      }
    }

    // Fallback to legacy industry knowledge if no brain available
    if (!industryBrainId && tenant.industryId) {
      systemPrompt = await this.knowledgeService.buildIndustryPrompt(
        tenant.industryId,
        systemPrompt,
      );
      this.logger.log(
        `Enhanced system prompt with industry knowledge for: ${tenant.industry?.name}`,
      );
    }

    // AUTO RAG INJECTION: Pre-load relevant knowledge from documents
    if (this.autoRagInjectionService) {
      try {
        const knowledgeContext = await this.autoRagInjectionService.getInitialKnowledgeContext(
          tenant.id,
          industryBrainId,
        );

        if (knowledgeContext.context) {
          systemPrompt = this.autoRagInjectionService.enhanceSystemPromptWithKnowledge(
            systemPrompt,
            knowledgeContext,
          );
          this.logger.log(
            `Auto-injected ${knowledgeContext.sourcesCount} knowledge sources for tenant ${tenant.name} (topics: ${knowledgeContext.topics.join(', ')})`,
          );
        }
      } catch (error) {
        this.logger.warn(`Failed to auto-inject RAG context: ${error}`);
        // Continue without auto-injected context
      }
    }

    // Build assistant configuration with enhanced prompt
    const assistantConfig = await this.vapiService.buildAssistantConfig(
      tenant.name,
      {
        greeting: tenantSettings?.voiceSettings?.greeting,
        systemPrompt: systemPrompt,
        voiceId: tenantSettings?.voiceSettings?.voiceId,
        transferNumber: tenantSettings?.transferNumber,
        businessHours: tenantSettings?.businessHours,
      },
      serverUrl,
      undefined, // lang
      tenant.id, // tenantId for additional brain context
    );

    // Store Industry Brain ID in VapiCall metadata for RAG queries during the call
    if (industryBrainId && call.id) {
      // Create or update VapiCall record with industryBrainId in metadata
      await this.prisma.vapiCall.upsert({
        where: { vapiCallId: call.id },
        update: {
          metadata: {
            industryBrainId,
          } as Prisma.InputJsonValue,
        },
        create: {
          callId: callRecord.id,
          vapiCallId: call.id,
          assistantId: 'dynamic',
          metadata: {
            industryBrainId,
          } as Prisma.InputJsonValue,
        },
      });
    }

    // Check customer context for returning customers
    if (customer?.id) {
      const customerContext = await this.prisma.customerContext.findUnique({
        where: { customerId: customer.id },
      });

      if (customerContext && customerContext.totalBookings > 0) {
        // Modify first message for returning customers
        assistantConfig.firstMessage = `Welcome back to ${tenant.name}! I'm Lucie. How can I help you today?`;
      }
    }

    return { assistant: assistantConfig };
  }

  // ============================================================================
  // FUNCTION/TOOL CALL HANDLERS
  // ============================================================================

  /**
   * Handle legacy function-call event
   */
  private async handleFunctionCall(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    const functionCall = message.functionCall;
    const call = message.call;

    if (!functionCall || !call) {
      this.logger.error('Missing function call or call data', {
        eventType: 'function-call',
        hasFunctionCall: !!functionCall,
        hasCall: !!call,
      });
      throw new Error('Missing function call or call data');
    }

    this.logger.log(`Processing function-call: ${functionCall.name}`, {
      eventType: 'function-call',
      callId: call.id,
      functionName: functionCall.name,
      functionId: functionCall.id,
    });

    try {
      const result = await this.executeToolFunction(call, functionCall.name, functionCall.parameters);
      return { result };
    } catch (error) {
      this.logger.error(`Error executing function: ${functionCall.name}`, {
        eventType: 'function-call',
        callId: call.id,
        functionName: functionCall.name,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Handle tool-calls event (Vapi v2)
   */
  private async handleToolCalls(message: VapiServerMessageDto): Promise<VapiServerResponse> {
    const toolCalls = message.toolCalls;
    const call = message.call;

    if (!toolCalls || !call) {
      this.logger.error('Missing tool calls or call data', {
        eventType: 'tool-calls',
        hasToolCalls: !!toolCalls,
        hasCall: !!call,
      });
      throw new Error('Missing tool calls or call data');
    }

    this.logger.log(`Processing ${toolCalls.length} tool calls`, {
      eventType: 'tool-calls',
      callId: call.id,
      toolCallCount: toolCalls.length,
      toolNames: toolCalls.map(tc => tc.function.name),
    });

    const results = await Promise.all(
      toolCalls.map(async (toolCall) => {
        try {
          const result = await this.executeToolFunction(
            call,
            toolCall.function.name,
            toolCall.function.arguments,
          );

          return {
            toolCallId: toolCall.id,
            result,
          };
        } catch (error) {
          this.logger.error(`Error executing tool: ${toolCall.function.name}`, {
            eventType: 'tool-calls',
            callId: call.id,
            toolCallId: toolCall.id,
            functionName: toolCall.function.name,
            error: error instanceof Error ? error.message : String(error),
          });

          // Return error result for this specific tool call
          return {
            toolCallId: toolCall.id,
            result: JSON.stringify({
              success: false,
              error: `Failed to execute ${toolCall.function.name}`,
            }),
          };
        }
      }),
    );

    return { results };
  }

  /**
   * Execute a tool function and return the result
   */
  private async executeToolFunction(
    call: VapiCallDto,
    functionName: string,
    parameters: Record<string, unknown>,
  ): Promise<string> {
    this.logger.log(`Executing tool function: ${functionName}`);

    // Find the call record to get tenant context
    const callRecord = await this.prisma.call.findFirst({
      where: { vapiCallId: call.id },
      include: {
        tenant: true,
        customer: true,
      },
    });

    if (!callRecord || !callRecord.tenant) {
      return JSON.stringify({ error: 'Call record not found' });
    }

    // Store tool call in VapiCall details
    await this.updateToolCalls(call.id, {
      functionName,
      parameters,
      timestamp: new Date().toISOString(),
    });

    // Note: Actual tool execution is handled by VapiToolsService via dedicated endpoints.
    // If we reach here, it means the function call was routed to the webhook instead of
    // the tool-specific endpoint, which is unexpected.
    this.logger.warn(
      `Unexpected function call '${functionName}' received via webhook instead of tool endpoint for call ${call.id}`,
    );
    return JSON.stringify({
      error: `Function '${functionName}' is not handled by the webhook endpoint. It should be routed to the dedicated tool endpoint.`,
    });
  }

  // ============================================================================
  // STATUS UPDATE HANDLER
  // ============================================================================

  /**
   * Handle status-update event
   */
  private async handleStatusUpdate(message: VapiServerMessageDto): Promise<void> {
    const call = message.call;
    const status = message.status;

    if (!call) {
      this.logger.warn('No call data in status-update event', {
        eventType: 'status-update',
        status,
      });
      return;
    }

    this.logger.log(`Processing status-update for call: ${call.id}`, {
      eventType: 'status-update',
      callId: call.id,
      status,
      endedReason: message.endedReason,
    });

    // Find the call record
    let callRecord;
    try {
      callRecord = await this.prisma.call.findFirst({
        where: { vapiCallId: call.id },
        include: { customer: true },
      });
    } catch (error) {
      this.logger.error('Database error finding call record for status-update', {
        eventType: 'status-update',
        callId: call.id,
        status,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    // Update call record
    try {
      await this.prisma.call.updateMany({
        where: { vapiCallId: call.id },
        data: {
          // Map Vapi status to our outcome field if call ended
          outcome: status === 'ended' ? this.mapVapiEndReason(message.endedReason) : undefined,
        },
      });
    } catch (error) {
      this.logger.error('Failed to update call record for status-update', {
        eventType: 'status-update',
        callId: call.id,
        status,
        error: error instanceof Error ? error.message : String(error),
      });
      // Continue to emit realtime events even if DB update fails
    }

    // Emit realtime events for dashboard updates
    if (callRecord) {
      try {
        if (status === 'in-progress') {
          this.realtimeService.emitCallStarted(callRecord.tenantId, {
            id: callRecord.id,
            tenantId: callRecord.tenantId,
            customerId: callRecord.customerId,
            interactionId: callRecord.interactionId,
            direction: callRecord.direction,
            status: 'in-progress',
            phoneNumber: callRecord.phoneNumber,
            externalCallId: callRecord.vapiCallId,
          });
          this.logger.debug(`Emitted call started event`, {
            eventType: 'status-update',
            callId: call.id,
            callRecordId: callRecord.id,
            tenantId: callRecord.tenantId,
          });
        } else if (status === 'ended') {
          this.realtimeService.emitCallEnded(
            callRecord.tenantId,
            {
              id: callRecord.id,
              tenantId: callRecord.tenantId,
              customerId: callRecord.customerId,
              interactionId: callRecord.interactionId,
              direction: callRecord.direction,
              status: 'ended',
              phoneNumber: callRecord.phoneNumber,
              externalCallId: callRecord.vapiCallId,
              durationSeconds: callRecord.durationSeconds || 0,
            },
            message.endedReason,
          );
          this.logger.debug(`Emitted call ended event`, {
            eventType: 'status-update',
            callId: call.id,
            callRecordId: callRecord.id,
            tenantId: callRecord.tenantId,
            endedReason: message.endedReason,
          });
        }
      } catch (error) {
        this.logger.warn('Failed to emit realtime event for status-update', {
          eventType: 'status-update',
          callId: call.id,
          status,
          error: error instanceof Error ? error.message : String(error),
        });
        // Non-critical - do not throw
      }
    }
  }

  // ============================================================================
  // END OF CALL REPORT HANDLER
  // ============================================================================

  /**
   * Handle end-of-call-report event
   */
  private async handleEndOfCallReport(message: VapiServerMessageDto): Promise<void> {
    const call = message.call;

    if (!call) {
      this.logger.warn('No call data in end-of-call-report', {
        eventType: 'end-of-call-report',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    this.logger.log(`Processing end-of-call report`, {
      eventType: 'end-of-call-report',
      callId: call.id,
      endedReason: message.endedReason || call.endedReason,
      cost: message.cost || call.cost,
    });

    // Find and update the call record
    let callRecord;
    try {
      callRecord = await this.prisma.call.findFirst({
        where: { vapiCallId: call.id },
        include: { tenant: true, customer: true },
      });
    } catch (error) {
      this.logger.error('Database error finding call record for end-of-call-report', {
        eventType: 'end-of-call-report',
        callId: call.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    if (!callRecord) {
      this.logger.warn(`Call record not found for end-of-call-report`, {
        eventType: 'end-of-call-report',
        vapiCallId: call.id,
      });
      return;
    }

    // Calculate duration
    let durationSeconds: number | null = null;
    if (call.startedAt && call.endedAt) {
      const start = new Date(call.startedAt).getTime();
      const end = new Date(call.endedAt).getTime();
      durationSeconds = Math.round((end - start) / 1000);
    }

    // Update call record with final data
    try {
      await this.prisma.call.update({
        where: { id: callRecord.id },
        data: {
          durationSeconds,
          recordingUrl: message.recordingUrl || call.recordingUrl,
          transcript: message.transcript || call.transcript,
          outcome: this.mapVapiEndReason(message.endedReason || call.endedReason),
          vapiCost: message.cost || call.cost,
          vapiSummary: message.summary || call.summary,
          vapiEndReason: message.endedReason || call.endedReason,
        },
      });
    } catch (error) {
      this.logger.error('Failed to update call record with end-of-call data', {
        eventType: 'end-of-call-report',
        callId: call.id,
        callRecordId: callRecord.id,
        tenantId: callRecord.tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    // Create or update VapiCall details
    try {
      await this.prisma.vapiCall.upsert({
        where: { vapiCallId: call.id },
        update: {
          transcript: message.messages || message.artifact?.messages || [],
          messages: message.artifact?.messagesOpenAIFormatted || [],
          analysis: (message.analysis || {}) as Prisma.InputJsonValue,
          cost: message.cost || call.cost,
          endReason: message.endedReason || call.endedReason,
          summary: message.summary || call.summary,
          metadata: {
            costBreakdown: message.costBreakdown || call.costBreakdown,
            recordingUrl: message.recordingUrl || call.recordingUrl,
            stereoRecordingUrl: message.stereoRecordingUrl,
          } as Prisma.InputJsonValue,
        },
        create: {
          callId: callRecord.id,
          vapiCallId: call.id,
          assistantId: call.assistantId || 'dynamic',
          transcript: message.messages || message.artifact?.messages || [],
          messages: message.artifact?.messagesOpenAIFormatted || [],
          analysis: (message.analysis || {}) as Prisma.InputJsonValue,
          cost: message.cost || call.cost,
          endReason: message.endedReason || call.endedReason,
          summary: message.summary || call.summary,
          metadata: {
            costBreakdown: message.costBreakdown || call.costBreakdown,
            recordingUrl: message.recordingUrl || call.recordingUrl,
            stereoRecordingUrl: message.stereoRecordingUrl,
          } as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      this.logger.warn('Failed to upsert VapiCall details, continuing', {
        eventType: 'end-of-call-report',
        callId: call.id,
        tenantId: callRecord.tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      // Non-critical - continue processing
    }

    // Update interaction status
    try {
      await this.prisma.interaction.updateMany({
        where: {
          tenantId: callRecord.tenantId,
          metadata: {
            path: ['vapiCallId'],
            equals: call.id,
          },
        },
        data: {
          status: 'completed',
          completedAt: new Date(),
          summary: message.summary || call.summary,
        },
      });
    } catch (error) {
      this.logger.warn('Failed to update interaction status, continuing', {
        eventType: 'end-of-call-report',
        callId: call.id,
        tenantId: callRecord.tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      // Non-critical - continue processing
    }

    // Update customer context
    if (callRecord.customerId) {
      try {
        await this.prisma.customerContext.upsert({
          where: { customerId: callRecord.customerId },
          update: {
            totalCalls: { increment: 1 },
            lastContactAt: new Date(),
            activeConversation: false,
            currentChannel: null,
          },
          create: {
            tenantId: callRecord.tenantId,
            customerId: callRecord.customerId,
            totalCalls: 1,
            lastContactAt: new Date(),
          },
        });
      } catch (error) {
        this.logger.warn('Failed to update customer context, continuing', {
          eventType: 'end-of-call-report',
          callId: call.id,
          customerId: callRecord.customerId,
          tenantId: callRecord.tenantId,
          error: error instanceof Error ? error.message : String(error),
        });
        // Non-critical - continue processing
      }
    }

    // Trigger n8n workflow for call ended (non-blocking)
    try {
      await this.triggerN8nCallEnded(callRecord.tenantId, {
        vapiCallId: call.id,
        callId: callRecord.id,
        customerPhone: callRecord.phoneNumber || 'unknown',
        customerId: callRecord.customerId,
        duration: durationSeconds || 0,
        transcript: message.transcript || call.transcript || '',
        summary: message.summary || call.summary || '',
        cost: message.cost || call.cost || 0,
        endReason: message.endedReason || call.endedReason || 'unknown',
        analysis: message.analysis,
      });
    } catch (error) {
      this.logger.warn('Failed to trigger n8n call ended workflow', {
        eventType: 'end-of-call-report',
        callId: call.id,
        tenantId: callRecord.tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      // Non-critical - do not fail the webhook response
    }

    // Process post-call tasks: extract actions, create tasks, assign, and set reminders
    const transcriptText = message.transcript || call.transcript;
    if (this.postCallProcessor && transcriptText && transcriptText.length > 50) {
      try {
        const processingResult = await this.postCallProcessor.processCompletedCall(
          callRecord.tenantId,
          callRecord.id,
          transcriptText,
          callRecord.customerId || undefined,
        );

        if (processingResult.tasksCreated > 0) {
          this.logger.log(`Post-call processing completed`, {
            eventType: 'end-of-call-report',
            callId: call.id,
            callRecordId: callRecord.id,
            tenantId: callRecord.tenantId,
            actionsExtracted: processingResult.extractedActions,
            tasksCreated: processingResult.tasksCreated,
            tasksAssigned: processingResult.tasksAssigned,
            remindersCreated: processingResult.remindersCreated,
            processingTimeMs: processingResult.processingTimeMs,
          });
        }
      } catch (error) {
        this.logger.warn('Failed to process post-call tasks', {
          eventType: 'end-of-call-report',
          callId: call.id,
          tenantId: callRecord.tenantId,
          error: error instanceof Error ? error.message : String(error),
        });
        // Non-critical - do not fail the webhook response
      }
    }

    this.logger.log(`End-of-call report processed successfully`, {
      eventType: 'end-of-call-report',
      callId: call.id,
      callRecordId: callRecord.id,
      tenantId: callRecord.tenantId,
      durationSeconds,
      cost: message.cost || call.cost,
    });
  }

  // ============================================================================
  // TRANSCRIPT HANDLER
  // ============================================================================

  /**
   * Handle real-time transcript events
   */
  private async handleTranscript(message: VapiServerMessageDto): Promise<void> {
    // Real-time transcript handling - useful for live monitoring
    // For now, we just log it. Could be extended to update a live view.
    if (message.transcriptType === 'final' && message.call) {
      this.logger.debug(`Transcript received`, {
        eventType: 'transcript',
        callId: message.call.id,
        role: message.role,
        transcriptType: message.transcriptType,
        transcriptLength: message.transcript?.length || 0,
        transcriptPreview: message.transcript?.substring(0, 100),
      });
    }
  }

  // ============================================================================
  // HANG HANDLER
  // ============================================================================

  /**
   * Handle hang event (call ended abruptly)
   */
  private async handleHang(message: VapiServerMessageDto): Promise<void> {
    const call = message.call;
    if (!call) {
      this.logger.warn('No call data in hang event', {
        eventType: 'hang',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    this.logger.log(`Processing hang event`, {
      eventType: 'hang',
      callId: call.id,
    });

    // Update call record
    try {
      await this.prisma.call.updateMany({
        where: { vapiCallId: call.id },
        data: {
          outcome: 'ended',
          vapiEndReason: 'customer-ended-call',
        },
      });
      this.logger.debug(`Call record updated for hang event`, {
        eventType: 'hang',
        callId: call.id,
      });
    } catch (error) {
      this.logger.error('Failed to update call record for hang event', {
        eventType: 'hang',
        callId: call.id,
        error: error instanceof Error ? error.message : String(error),
      });
      // Non-critical - do not throw
    }
  }

  // ============================================================================
  // TRANSFER DESTINATION REQUEST HANDLER
  // ============================================================================

  /**
   * Handle transfer-destination-request event
   */
  private async handleTransferDestinationRequest(
    message: VapiServerMessageDto,
  ): Promise<VapiServerResponse> {
    const call = message.call;
    if (!call) {
      this.logger.error('No call data in transfer-destination-request', {
        eventType: 'transfer-destination-request',
        timestamp: new Date().toISOString(),
      });
      throw new Error('No call data provided in transfer-destination-request');
    }

    this.logger.log(`Processing transfer-destination-request`, {
      eventType: 'transfer-destination-request',
      callId: call.id,
    });

    // Find the call record to get tenant's transfer number
    let callRecord;
    try {
      callRecord = await this.prisma.call.findFirst({
        where: { vapiCallId: call.id },
        include: { tenant: true },
      });
    } catch (error) {
      this.logger.error('Database error finding call record for transfer', {
        eventType: 'transfer-destination-request',
        callId: call.id,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }

    if (!callRecord || !callRecord.tenant) {
      this.logger.warn('Call record not found for transfer-destination-request', {
        eventType: 'transfer-destination-request',
        callId: call.id,
      });
      return {
        destination: {
          type: 'number',
          message: "I'm sorry, but I'm unable to transfer you at this time. Is there anything else I can help you with?",
        },
      };
    }

    const tenantSettings = callRecord.tenant.settings as TenantSettings | null;
    const transferNumber = tenantSettings?.transferNumber;

    if (!transferNumber) {
      this.logger.warn('No transfer number configured for tenant', {
        eventType: 'transfer-destination-request',
        callId: call.id,
        tenantId: callRecord.tenantId,
      });
      return {
        destination: {
          type: 'number',
          message:
            "I'm sorry, but I'm unable to transfer you at this time. Is there anything else I can help you with?",
        },
      };
    }

    // Trigger n8n escalation workflow (non-blocking)
    try {
      await this.n8nService.triggerEscalation(
        callRecord.tenantId,
        {
          customerId: callRecord.customerId || 'unknown',
          customerPhone: callRecord.phoneNumber || 'unknown',
          reason: 'Customer requested transfer',
          sentiment: 'neutral',
          conversationSummary: 'Transfer requested during Vapi call',
          callSid: call.id,
        },
        `${process.env.N8N_WEBHOOK_URL}/webhook/escalation-alert`,
      );
    } catch (error) {
      this.logger.warn('Failed to trigger n8n escalation workflow', {
        eventType: 'transfer-destination-request',
        callId: call.id,
        tenantId: callRecord.tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      // Non-critical - continue with transfer
    }

    this.logger.log(`Transfer destination resolved`, {
      eventType: 'transfer-destination-request',
      callId: call.id,
      tenantId: callRecord.tenantId,
      hasTransferNumber: true,
    });

    return {
      destination: {
        type: 'number',
        number: transferNumber,
        message: "I'm transferring you to a team member now. Please hold.",
      },
    };
  }

  // ============================================================================
  // N8N INTEGRATION HELPERS
  // ============================================================================

  /**
   * Trigger n8n workflow when call starts
   */
  private async triggerN8nCallStarted(
    tenantId: string,
    data: {
      vapiCallId: string;
      callId: string;
      customerPhone: string;
      customerId?: string | null;
      direction: string;
    },
  ): Promise<void> {
    try {
      // Get tenant's webhook configs
      const webhookConfigs = await this.prisma.webhookConfig.findMany({
        where: {
          tenantId,
          active: true,
          events: { has: 'call.started' },
        },
      });

      // Use n8n cloud webhook URL if no tenant-specific webhooks
      const webhookUrls =
        webhookConfigs.length > 0
          ? webhookConfigs.map((c) => c.url)
          : [`${process.env.N8N_WEBHOOK_URL}/webhook/inbound-call`];

      await this.n8nService.triggerEvent(
        'vapi.call.started',
        tenantId,
        {
          ...data,
          provider: 'vapi',
          timestamp: new Date().toISOString(),
        },
        webhookUrls,
      );
    } catch (error) {
      this.logger.error(`Failed to trigger n8n call started: ${error}`);
    }
  }

  /**
   * Trigger n8n workflow when call ends
   */
  private async triggerN8nCallEnded(
    tenantId: string,
    data: {
      vapiCallId: string;
      callId: string;
      customerPhone: string;
      customerId?: string | null;
      duration: number;
      transcript: string;
      summary: string;
      cost: number;
      endReason: string;
      analysis?: Record<string, unknown>;
    },
  ): Promise<void> {
    try {
      // Get tenant's webhook configs
      const webhookConfigs = await this.prisma.webhookConfig.findMany({
        where: {
          tenantId,
          active: true,
          events: { has: 'call.ended' },
        },
      });

      // Use n8n cloud webhook URL if no tenant-specific webhooks
      const webhookUrls =
        webhookConfigs.length > 0
          ? webhookConfigs.map((c) => c.url)
          : [`${process.env.N8N_WEBHOOK_URL}/webhook/call-ended`];

      await this.n8nService.triggerEvent(
        'vapi.call.ended',
        tenantId,
        {
          ...data,
          provider: 'vapi',
          timestamp: new Date().toISOString(),
        },
        webhookUrls,
      );
    } catch (error) {
      this.logger.error(`Failed to trigger n8n call ended: ${error}`);
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  /**
   * Update tool calls in VapiCall record
   */
  private async updateToolCalls(
    vapiCallId: string,
    toolCall: {
      functionName: string;
      parameters: Record<string, unknown>;
      timestamp: string;
    },
  ): Promise<void> {
    const vapiCall = await this.prisma.vapiCall.findUnique({
      where: { vapiCallId },
    });

    if (vapiCall) {
      const existingToolCalls = (vapiCall.toolCalls as Array<Record<string, unknown>>) || [];
      await this.prisma.vapiCall.update({
        where: { vapiCallId },
        data: {
          toolCalls: [...existingToolCalls, toolCall] as Prisma.InputJsonValue,
        },
      });
    }
  }

  /**
   * Map Vapi end reason to our outcome format
   */
  private mapVapiEndReason(endReason?: string): string {
    if (!endReason) return 'unknown';

    const mapping: Record<string, string> = {
      'customer-ended-call': 'completed',
      'assistant-ended-call': 'completed',
      'assistant-said-end-call-phrase': 'completed',
      'assistant-forwarded-call': 'transferred',
      'exceeded-max-duration': 'timeout',
      'silence-timed-out': 'no_answer',
      'customer-busy': 'busy',
      'customer-did-not-answer': 'no_answer',
      voicemail: 'voicemail',
      'manually-canceled': 'canceled',
    };

    return mapping[endReason] || 'failed';
  }
}
