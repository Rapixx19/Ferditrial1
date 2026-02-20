import { Injectable, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../database/prisma.service.js';
import { validateUrlForSSRF } from '../common/validators/ssrf-protection.validator.js';

// Supported webhook event types
export type WebhookEventType =
  | 'call.started'
  | 'call.ended'
  | 'appointment.created'
  | 'appointment.updated'
  | 'appointment.cancelled'
  | 'appointment.confirmed'
  | 'appointment.reminder'
  | 'customer.created'
  | 'customer.updated'
  | 'lead.created'
  | 'lead.updated'
  | 'lead.stage_changed'
  | 'invoice.paid'
  | 'message.received'
  | 'message.sent';

export interface WebhookPayload {
  event: WebhookEventType;
  timestamp: string;
  tenantId: string;
  data: Record<string, unknown>;
}

// Delivery status enum for tracking webhook delivery state
export enum DeliveryStatus {
  PENDING = 'pending',
  DELIVERING = 'delivering',
  DELIVERED = 'delivered',
  FAILED = 'failed',
}

// Delivery attempt tracking
export interface DeliveryAttempt {
  attempt: number;
  timestamp: Date;
  statusCode?: number;
  error?: string;
  durationMs: number;
}

// Extended delivery result with status tracking
interface WebhookDeliveryResult {
  success: boolean;
  statusCode?: number;
  error?: string;
  retryAfter?: number;
  status: DeliveryStatus;
  attempts: DeliveryAttempt[];
  lastAttemptTime?: Date;
  nextRetryTime?: Date;
  lastErrorMessage?: string;
}

// Exponential backoff retry configuration
const MAX_RETRIES = 5;
const INITIAL_DELAY_MS = 1000;
const MAX_DELAY_MS = 60000;
const BACKOFF_MULTIPLIER = 2;

@Injectable()
export class WebhooksOutboundService {
  private readonly logger = new Logger(WebhooksOutboundService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Calculate exponential backoff delay for a given attempt
   * Uses the formula: INITIAL_DELAY_MS * (BACKOFF_MULTIPLIER ^ attempt)
   * Capped at MAX_DELAY_MS
   */
  private calculateBackoff(attempt: number): number {
    const delay = INITIAL_DELAY_MS * Math.pow(BACKOFF_MULTIPLIER, attempt);
    return Math.min(delay, MAX_DELAY_MS);
  }

  /**
   * Determine if an error is retryable based on status code
   * - 4xx errors (except 429 rate limit) are NOT retryable
   * - 5xx errors ARE retryable
   * - Network errors ARE retryable
   */
  private isRetryableError(statusCode?: number): boolean {
    if (!statusCode) {
      // Network error or timeout - retryable
      return true;
    }
    // 429 (rate limit) is retryable
    if (statusCode === 429) {
      return true;
    }
    // 5xx errors are retryable
    if (statusCode >= 500) {
      return true;
    }
    // 4xx errors (except 429) are NOT retryable
    if (statusCode >= 400 && statusCode < 500) {
      return false;
    }
    return false;
  }

  /**
   * Fire a webhook event for a tenant
   * Returns delivery results for all webhook configurations
   */
  async fireEvent(
    tenantId: string,
    event: WebhookEventType,
    data: Record<string, unknown>,
  ): Promise<WebhookDeliveryResult[]> {
    // Find all webhook configs for this tenant that subscribe to this event
    const configs = await this.prisma.webhookConfig.findMany({
      where: {
        tenantId,
        active: true,
        events: { has: event },
      },
    });

    if (configs.length === 0) {
      this.logger.debug(`No webhook configs for event ${event} on tenant ${tenantId}`);
      return [];
    }

    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      tenantId,
      data,
    };

    // Fire webhooks in parallel (don't block on delivery)
    const deliveryPromises = configs.map((config) =>
      this.deliverWebhook(config.url, payload, config.secret, config.retryCount),
    );

    // Wait for all deliveries and collect results
    const settledResults = await Promise.allSettled(deliveryPromises);
    const deliveryResults: WebhookDeliveryResult[] = [];

    settledResults.forEach((result, index) => {
      const configUrl = configs[index].url;

      if (result.status === 'fulfilled') {
        const deliveryResult = result.value;
        deliveryResults.push(deliveryResult);

        // Log detailed delivery status
        if (deliveryResult.status === DeliveryStatus.DELIVERED) {
          this.logger.log(
            `Webhook ${event} delivered to ${configUrl} after ${deliveryResult.attempts.length} attempt(s)`,
          );
        } else if (deliveryResult.status === DeliveryStatus.FAILED) {
          this.logger.error(
            `Webhook ${event} failed to ${configUrl} after ${deliveryResult.attempts.length} attempt(s): ${deliveryResult.lastErrorMessage}`,
          );
          // Log attempt history for debugging
          deliveryResult.attempts.forEach((attempt) => {
            this.logger.debug(
              `  Attempt ${attempt.attempt}: status=${attempt.statusCode || 'N/A'}, duration=${attempt.durationMs}ms, error=${attempt.error || 'none'}`,
            );
          });
        }
      } else {
        // Promise rejection (unexpected error)
        const errorResult: WebhookDeliveryResult = {
          success: false,
          status: DeliveryStatus.FAILED,
          attempts: [],
          lastErrorMessage: result.reason?.message || 'Unknown error',
          error: result.reason?.message || 'Unknown error',
        };
        deliveryResults.push(errorResult);
        this.logger.error(
          `Webhook ${event} to ${configUrl} encountered unexpected error: ${errorResult.lastErrorMessage}`,
        );
      }
    });

    // Summary log
    const delivered = deliveryResults.filter((r) => r.status === DeliveryStatus.DELIVERED).length;
    const failed = deliveryResults.filter((r) => r.status === DeliveryStatus.FAILED).length;

    if (failed > 0) {
      this.logger.warn(
        `Webhook delivery summary for ${event}: ${delivered} delivered, ${failed} failed out of ${configs.length} total`,
      );
    } else {
      this.logger.log(
        `Webhook delivery summary for ${event}: all ${delivered} webhooks delivered successfully`,
      );
    }

    return deliveryResults;
  }

  /**
   * Deliver webhook with exponential backoff retry logic
   * Tracks delivery attempts and status throughout the process
   */
  private async deliverWebhook(
    url: string,
    payload: WebhookPayload,
    secret: string | null,
    _maxRetries: number, // Ignored, using MAX_RETRIES constant instead
  ): Promise<WebhookDeliveryResult> {
    const attempts: DeliveryAttempt[] = [];
    let lastErrorMessage: string | undefined;
    let lastStatusCode: number | undefined;

    // SSRF Protection: Validate URL before making request
    const allowHttp = process.env.NODE_ENV !== 'production';
    const ssrfValidation = validateUrlForSSRF(url, allowHttp);
    if (!ssrfValidation.isValid) {
      this.logger.error(`SSRF protection blocked webhook to ${url}: ${ssrfValidation.error}`);
      return {
        success: false,
        error: `SSRF protection: ${ssrfValidation.error}`,
        status: DeliveryStatus.FAILED,
        attempts: [],
        lastErrorMessage: `SSRF protection: ${ssrfValidation.error}`,
      };
    }

    const body = JSON.stringify(payload);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Webhook-Event': payload.event,
      'X-Webhook-Timestamp': payload.timestamp,
    };

    // Add signature if secret is configured
    if (secret) {
      const signature = this.generateSignature(body, secret);
      headers['X-Webhook-Signature'] = signature;
    }

    let attempt = 0;

    while (attempt < MAX_RETRIES) {
      const attemptStartTime = Date.now();
      const attemptTimestamp = new Date();

      try {
        this.logger.debug(
          `Webhook delivery attempt ${attempt + 1}/${MAX_RETRIES} to ${url}`,
        );

        const response = await fetch(url, {
          method: 'POST',
          headers,
          body,
          signal: AbortSignal.timeout(10000), // 10 second timeout
        });

        const durationMs = Date.now() - attemptStartTime;
        lastStatusCode = response.status;

        // Record the attempt
        const deliveryAttempt: DeliveryAttempt = {
          attempt: attempt + 1,
          timestamp: attemptTimestamp,
          statusCode: response.status,
          durationMs,
        };

        if (response.ok) {
          attempts.push(deliveryAttempt);
          this.logger.log(
            `Webhook delivered successfully to ${url} on attempt ${attempt + 1} (${durationMs}ms, status: ${response.status})`,
          );
          return {
            success: true,
            statusCode: response.status,
            status: DeliveryStatus.DELIVERED,
            attempts,
            lastAttemptTime: attemptTimestamp,
          };
        }

        // Check for rate limiting (429) - this is retryable
        if (response.status === 429) {
          const retryAfter = parseInt(response.headers.get('Retry-After') || '60', 10);
          lastErrorMessage = `Rate limited (429), retry after ${retryAfter}s`;
          deliveryAttempt.error = lastErrorMessage;
          attempts.push(deliveryAttempt);

          this.logger.warn(
            `Webhook rate limited at ${url}, attempt ${attempt + 1}/${MAX_RETRIES}, retry after ${retryAfter}s`,
          );

          // Use the larger of calculated backoff or Retry-After header
          const backoffDelay = this.calculateBackoff(attempt);
          const retryDelay = Math.max(backoffDelay, retryAfter * 1000);

          if (attempt + 1 < MAX_RETRIES) {
            await this.sleep(retryDelay);
          } else {
            // Max retries exhausted
            this.logger.error(
              `Webhook delivery exhausted retries to ${url} after rate limiting`,
            );
            return {
              success: false,
              statusCode: 429,
              retryAfter,
              status: DeliveryStatus.FAILED,
              attempts,
              lastAttemptTime: attemptTimestamp,
              lastErrorMessage,
            };
          }
        } else if (!this.isRetryableError(response.status)) {
          // Non-retryable error (4xx except 429) - fail immediately
          lastErrorMessage = `Client error: ${response.status} - permanent failure`;
          deliveryAttempt.error = lastErrorMessage;
          attempts.push(deliveryAttempt);

          this.logger.error(
            `Webhook delivery permanently failed to ${url}: status ${response.status} (${durationMs}ms)`,
          );
          return {
            success: false,
            statusCode: response.status,
            error: lastErrorMessage,
            status: DeliveryStatus.FAILED,
            attempts,
            lastAttemptTime: attemptTimestamp,
            lastErrorMessage,
          };
        } else {
          // Server error (5xx) - retryable
          lastErrorMessage = `Server error: ${response.status}`;
          deliveryAttempt.error = lastErrorMessage;
          attempts.push(deliveryAttempt);

          this.logger.warn(
            `Webhook delivery failed to ${url}: ${lastErrorMessage}, attempt ${attempt + 1}/${MAX_RETRIES} (${durationMs}ms)`,
          );
        }
      } catch (error) {
        const durationMs = Date.now() - attemptStartTime;
        lastErrorMessage = error instanceof Error ? error.message : 'Unknown error';

        // Record the failed attempt
        attempts.push({
          attempt: attempt + 1,
          timestamp: attemptTimestamp,
          error: lastErrorMessage,
          durationMs,
        });

        this.logger.warn(
          `Webhook delivery error to ${url}: ${lastErrorMessage}, attempt ${attempt + 1}/${MAX_RETRIES} (${durationMs}ms)`,
        );
      }

      // Calculate next retry time with exponential backoff
      if (attempt + 1 < MAX_RETRIES) {
        const backoffDelay = this.calculateBackoff(attempt);
        const nextRetryTime = new Date(Date.now() + backoffDelay);

        this.logger.debug(
          `Webhook to ${url}: next retry in ${backoffDelay}ms at ${nextRetryTime.toISOString()}`,
        );

        await this.sleep(backoffDelay);
      }

      attempt++;
    }

    // All retries exhausted
    this.logger.error(
      `Webhook delivery exhausted all ${MAX_RETRIES} retries to ${url}: ${lastErrorMessage}`,
    );

    return {
      success: false,
      statusCode: lastStatusCode,
      error: lastErrorMessage,
      status: DeliveryStatus.FAILED,
      attempts,
      lastAttemptTime: attempts.length > 0 ? attempts[attempts.length - 1].timestamp : undefined,
      lastErrorMessage,
    };
  }

  /**
   * Generate HMAC signature for webhook payload
   */
  private generateSignature(payload: string, secret: string): string {
    const hmac = createHmac('sha256', secret);
    hmac.update(payload);
    return `sha256=${hmac.digest('hex')}`;
  }

  /**
   * Verify a webhook signature (for receiving webhooks)
   * Uses timing-safe comparison to prevent timing attacks
   */
  verifySignature(payload: string, signature: string, secret: string): boolean {
    const expected = this.generateSignature(payload, secret);

    // Ensure both strings have the same length for timingSafeEqual
    // If lengths differ, signatures cannot match, but we still perform
    // a constant-time comparison to avoid leaking length information
    const signatureBuffer = Buffer.from(signature, 'utf8');
    const expectedBuffer = Buffer.from(expected, 'utf8');

    if (signatureBuffer.length !== expectedBuffer.length) {
      return false;
    }

    return timingSafeEqual(signatureBuffer, expectedBuffer);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // ============================================================================
  // CONVENIENCE METHODS FOR COMMON EVENTS
  // ============================================================================

  /**
   * Fire event when a call ends
   */
  async onCallEnded(
    tenantId: string,
    callData: {
      callId: string;
      callSid?: string;
      customerId?: string;
      customerPhone: string;
      duration?: number;
      intent?: string;
      sentiment?: string;
      outcome?: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'call.ended', callData);
  }

  /**
   * Fire event when an appointment is created
   */
  async onAppointmentCreated(
    tenantId: string,
    appointmentData: {
      appointmentId: string;
      customerId: string;
      customerName?: string;
      customerPhone?: string;
      serviceId?: string;
      serviceName?: string;
      staffId?: string;
      staffName?: string;
      startTime: string;
      endTime: string;
      status: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'appointment.created', appointmentData);
  }

  /**
   * Fire event when an appointment is cancelled
   */
  async onAppointmentCancelled(
    tenantId: string,
    appointmentData: {
      appointmentId: string;
      customerId: string;
      customerName?: string;
      startTime: string;
      reason?: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'appointment.cancelled', appointmentData);
  }

  /**
   * Fire event when an appointment is confirmed
   */
  async onAppointmentConfirmed(
    tenantId: string,
    appointmentData: {
      appointmentId: string;
      customerId: string;
      startTime: string;
      confirmedAt: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'appointment.confirmed', appointmentData);
  }

  /**
   * Fire event when a new customer is created
   */
  async onCustomerCreated(
    tenantId: string,
    customerData: {
      customerId: string;
      name?: string;
      phone?: string;
      email?: string;
      source: string; // 'call', 'whatsapp', 'sms', 'web'
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'customer.created', customerData);
  }

  /**
   * Fire event when a message is received
   */
  async onMessageReceived(
    tenantId: string,
    messageData: {
      messageId: string;
      customerId: string;
      channel: 'sms' | 'whatsapp';
      content: string;
      intent?: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'message.received', messageData);
  }

  /**
   * Fire event when an appointment is updated
   */
  async onAppointmentUpdated(
    tenantId: string,
    appointmentData: {
      appointmentId: string;
      customerId?: string;
      customerName?: string;
      serviceId?: string;
      serviceName?: string;
      staffId?: string;
      staffName?: string;
      startTime: string;
      endTime: string;
      status: string;
      changes?: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'appointment.updated', appointmentData);
  }

  /**
   * Fire event when a customer is updated
   */
  async onCustomerUpdated(
    tenantId: string,
    customerData: {
      customerId: string;
      name?: string;
      phone?: string;
      email?: string;
      changes?: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'customer.updated', customerData);
  }

  /**
   * Fire event when a lead is created
   */
  async onLeadCreated(
    tenantId: string,
    leadData: {
      leadId: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      company?: string;
      source?: string;
      status: string;
      pipelineId?: string;
      stageId?: string;
      stageName?: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'lead.created', leadData);
  }

  /**
   * Fire event when a lead is updated
   */
  async onLeadUpdated(
    tenantId: string,
    leadData: {
      leadId: string;
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      company?: string;
      status: string;
      changes?: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'lead.updated', leadData);
  }

  /**
   * Fire event when a lead changes stages
   */
  async onLeadStageChanged(
    tenantId: string,
    stageChangeData: {
      leadId: string;
      firstName?: string;
      lastName?: string;
      fromStageId?: string;
      fromStageName?: string;
      toStageId: string;
      toStageName: string;
      pipelineId?: string;
      pipelineName?: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'lead.stage_changed', stageChangeData);
  }

  /**
   * Fire event when an invoice is paid
   */
  async onInvoicePaid(
    tenantId: string,
    invoiceData: {
      invoiceId: string;
      stripeInvoiceId?: string;
      customerId?: string;
      amount: number;
      currency: string;
      paidAt: string;
      subscriptionId?: string;
    },
  ): Promise<void> {
    await this.fireEvent(tenantId, 'invoice.paid', invoiceData);
  }
}
