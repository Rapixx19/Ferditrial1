import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { validateUrlForSSRF } from '../common/validators/ssrf-protection.validator.js';
import { fetchWithRetry } from '../common/utils/retry.js';

interface WebhookPayload {
  event: string;
  tenantId: string;
  data: Record<string, unknown>;
  timestamp: string;
}

@Injectable()
export class N8nService {
  private readonly logger = new Logger(N8nService.name);
  private readonly n8nBaseUrl: string;
  private readonly n8nApiKey: string | undefined;

  // Event types that can trigger n8n workflows
  static readonly EVENTS = {
    // Call events
    CALL_STARTED: 'call.started',
    CALL_ENDED: 'call.ended',
    CALL_TRANSFERRED: 'call.transferred',

    // Vapi-specific call events
    VAPI_CALL_STARTED: 'vapi.call.started',
    VAPI_CALL_ENDED: 'vapi.call.ended',
    VAPI_TOOL_CALLED: 'vapi.tool.called',
    VAPI_TRANSFER_INITIATED: 'vapi.transfer.initiated',

    // Booking events
    APPOINTMENT_CREATED: 'appointment.created',
    APPOINTMENT_UPDATED: 'appointment.updated',
    APPOINTMENT_CANCELLED: 'appointment.cancelled',
    APPOINTMENT_REMINDER: 'appointment.reminder',

    // Customer events
    CUSTOMER_CREATED: 'customer.created',
    CUSTOMER_UPDATED: 'customer.updated',

    // Message events
    SMS_RECEIVED: 'sms.received',
    WHATSAPP_RECEIVED: 'whatsapp.received',

    // AI events
    ESCALATION_REQUIRED: 'escalation.required',
    FOLLOW_UP_NEEDED: 'followup.needed',

    // Tenant events
    TENANT_CREATED: 'tenant.created',
  };

  constructor(private readonly configService: ConfigService) {
    const configuredN8nUrl = this.configService.get<string>('N8N_BASE_URL');
    if (!configuredN8nUrl) {
      this.logger.warn('N8N_BASE_URL not configured — n8n integrations will be disabled');
    }
    this.n8nBaseUrl = configuredN8nUrl || '';
    this.n8nApiKey = this.configService.get<string>('N8N_API_KEY');
  }

  /**
   * Check if n8n service is configured
   */
  isConfigured(): boolean {
    return !!this.n8nBaseUrl;
  }

  /**
   * Trigger an n8n webhook workflow
   */
  async triggerWebhook(webhookUrl: string, payload: WebhookPayload): Promise<boolean> {
    // Skip if n8n is not configured
    if (!this.isConfigured()) {
      this.logger.debug('N8n not configured, skipping webhook trigger');
      return false;
    }

    // SSRF Protection: Validate URL before making request
    const allowHttp = process.env.NODE_ENV !== 'production';
    const ssrfValidation = validateUrlForSSRF(webhookUrl, allowHttp);
    if (!ssrfValidation.isValid) {
      this.logger.error(
        `SSRF protection blocked n8n webhook to ${webhookUrl}: ${ssrfValidation.error}`,
      );
      return false;
    }

    try {
      const response = await fetchWithRetry(
        webhookUrl,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(this.n8nApiKey && { 'X-N8N-API-KEY': this.n8nApiKey }),
          },
          body: JSON.stringify(payload),
          // SECURITY: 15 second timeout for webhook calls to prevent hanging
          signal: AbortSignal.timeout(15000),
        },
        {
          maxRetries: 3,
          initialDelayMs: 1000,
          logger: this.logger,
          operationName: `n8n webhook (${payload.event})`,
        },
      );

      if (response.ok) {
        this.logger.log(`n8n webhook triggered: ${payload.event}`);
        return true;
      } else {
        this.logger.warn(`n8n webhook failed: ${response.status}`);
        return false;
      }
    } catch (error) {
      this.logger.error(`n8n webhook error: ${error}`);
      return false;
    }
  }

  /**
   * Trigger event to all registered webhooks for a tenant
   */
  async triggerEvent(
    event: string,
    tenantId: string,
    data: Record<string, unknown>,
    webhookUrls: string[],
  ): Promise<void> {
    const payload: WebhookPayload = {
      event,
      tenantId,
      data,
      timestamp: new Date().toISOString(),
    };

    // Trigger all webhooks in parallel
    await Promise.allSettled(webhookUrls.map((url) => this.triggerWebhook(url, payload)));
  }

  /**
   * Create appointment reminder workflow trigger
   */
  async triggerAppointmentReminder(
    tenantId: string,
    appointment: {
      id: string;
      customerName: string;
      customerPhone: string;
      serviceName: string;
      startTime: Date;
      reminderType?: string;
      partySize?: number;
      tablePreference?: string;
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.APPOINTMENT_REMINDER,
      tenantId,
      data: {
        appointmentId: appointment.id,
        customerName: appointment.customerName,
        customerPhone: appointment.customerPhone,
        serviceName: appointment.serviceName,
        startTime: appointment.startTime.toISOString(),
        ...(appointment.reminderType && { reminderType: appointment.reminderType }),
        ...(appointment.partySize && { partySize: appointment.partySize }),
        ...(appointment.tablePreference && { tablePreference: appointment.tablePreference }),
      },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Trigger escalation workflow (customer needs human help)
   */
  async triggerEscalation(
    tenantId: string,
    escalationData: {
      customerId: string;
      customerPhone: string;
      reason: string;
      sentiment: string;
      conversationSummary: string;
      callSid?: string;
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.ESCALATION_REQUIRED,
      tenantId,
      data: escalationData,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Trigger follow-up workflow
   */
  async triggerFollowUp(
    tenantId: string,
    followUpData: {
      customerId: string;
      customerPhone: string;
      reason: string;
      deadline?: Date;
      actionItems: string[];
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.FOLLOW_UP_NEEDED,
      tenantId,
      data: {
        ...followUpData,
        deadline: followUpData.deadline?.toISOString(),
      },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Trigger call ended workflow (for analytics, CRM sync, etc.)
   */
  async triggerCallEnded(
    tenantId: string,
    callData: {
      callSid: string;
      customerId?: string;
      customerPhone: string;
      duration: number;
      intent: string;
      sentiment: string;
      outcome: string;
      transcript?: string;
      summary?: string;
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.CALL_ENDED,
      tenantId,
      data: callData,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Get n8n workflow execution status
   */
  async getExecutionStatus(executionId: string): Promise<Record<string, unknown> | null> {
    if (!this.isConfigured()) {
      this.logger.debug('N8n not configured, cannot get execution status');
      return null;
    }

    if (!this.n8nApiKey) {
      this.logger.warn('n8n API key not configured');
      return null;
    }

    try {
      const response = await fetchWithRetry(
        `${this.n8nBaseUrl}/api/v1/executions/${executionId}`,
        {
          headers: {
            'X-N8N-API-KEY': this.n8nApiKey,
          },
          // SECURITY: 10 second timeout for status checks
          signal: AbortSignal.timeout(10000),
        },
        {
          maxRetries: 2,
          initialDelayMs: 500,
          logger: this.logger,
          operationName: 'n8n execution status',
        },
      );

      if (response.ok) {
        return (await response.json()) as Record<string, unknown>;
      }
      return null;
    } catch (error) {
      this.logger.error(`Failed to get execution status: ${error}`);
      return null;
    }
  }

  // ============================================================================
  // VAPI-SPECIFIC METHODS
  // ============================================================================

  /**
   * Trigger Vapi call started workflow
   */
  async triggerVapiCallStarted(
    tenantId: string,
    callData: {
      vapiCallId: string;
      callId: string;
      customerPhone: string;
      customerId?: string | null;
      direction: string;
      assistantId?: string;
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.VAPI_CALL_STARTED,
      tenantId,
      data: {
        ...callData,
        provider: 'vapi',
      },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Trigger Vapi call ended workflow with full call details
   */
  async triggerVapiCallEnded(
    tenantId: string,
    callData: {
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
      toolCalls?: Array<{
        functionName: string;
        parameters: Record<string, unknown>;
        result?: string;
      }>;
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.VAPI_CALL_ENDED,
      tenantId,
      data: {
        ...callData,
        provider: 'vapi',
      },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Trigger Vapi tool called workflow (for analytics/tracking)
   */
  async triggerVapiToolCalled(
    tenantId: string,
    toolData: {
      vapiCallId: string;
      functionName: string;
      parameters: Record<string, unknown>;
      result: string;
      success: boolean;
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.VAPI_TOOL_CALLED,
      tenantId,
      data: {
        ...toolData,
        provider: 'vapi',
      },
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Trigger Vapi transfer initiated workflow
   */
  async triggerVapiTransfer(
    tenantId: string,
    transferData: {
      vapiCallId: string;
      customerPhone: string;
      customerId?: string | null;
      transferNumber: string;
      reason: string;
      urgency: string;
    },
    webhookUrl: string,
  ): Promise<boolean> {
    return this.triggerWebhook(webhookUrl, {
      event: N8nService.EVENTS.VAPI_TRANSFER_INITIATED,
      tenantId,
      data: {
        ...transferData,
        provider: 'vapi',
      },
      timestamp: new Date().toISOString(),
    });
  }
}
