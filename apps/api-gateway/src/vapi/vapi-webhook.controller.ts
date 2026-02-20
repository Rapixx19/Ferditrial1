import {
  Controller,
  Post,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  BadRequestException,
  Req,
  Get,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { VapiWebhookService } from './vapi-webhook.service.js';
import { VapiToolsService } from './vapi-tools.service.js';
import { VapiService } from './vapi.service.js';
import { VapiServerEventDto } from './dto/vapi-event.dto.js';
import {
  VapiToolCallRequestDto,
  VapiToolResponse,
  extractToolParams,
  extractCallId,
} from './dto/vapi-tool-call.dto.js';
import { VapiServerResponse } from './interfaces/vapi.interface.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { AuthRateLimitGuard } from '../auth/guards/auth-rate-limit.guard.js';
import { RateLimit } from '../auth/decorators/rate-limit.decorator.js';

/**
 * Error context for logging tool endpoint errors
 */
interface ToolErrorContext {
  endpoint: string;
  callId?: string;
  toolName: string;
  timestamp: string;
  processingTimeMs: number;
}

@ApiTags('Vapi Webhooks')
@Controller('webhooks/vapi')
@Public()
@UseGuards(AuthRateLimitGuard)
@RateLimit({ limit: 200, ttl: 60 }) // 200 requests per minute
export class VapiWebhookController {
  private readonly logger = new Logger(VapiWebhookController.name);

  /**
   * Whether webhook signature verification is enabled.
   * Defaults to true. Can only be disabled in non-production environments.
   */
  private readonly verificationEnabled: boolean;

  /**
   * Whether running in production environment
   */
  private readonly isProduction: boolean;

  /**
   * Metrics tracking for tool endpoints
   */
  private readonly toolMetrics: Map<string, {
    totalCalls: number;
    successCount: number;
    failureCount: number;
    totalProcessingTimeMs: number;
  }> = new Map();

  constructor(
    private readonly webhookService: VapiWebhookService,
    private readonly toolsService: VapiToolsService,
    private readonly vapiService: VapiService,
  ) {
    this.isProduction = process.env['NODE_ENV'] === 'production';

    // SECURITY: Use per-service flag for VAPI webhook verification
    // Defaults to enabled. Can only disable in non-production environments.
    const verificationFlag = process.env['VAPI_WEBHOOK_VERIFICATION_ENABLED'];

    // In production, ALWAYS enforce verification regardless of flag
    if (this.isProduction) {
      this.verificationEnabled = true;
      if (verificationFlag === 'false') {
        this.logger.warn(
          'SECURITY: VAPI_WEBHOOK_VERIFICATION_ENABLED=false is ignored in production. ' +
          'Webhook verification is always enforced in production environments.',
        );
      }
    } else {
      this.verificationEnabled = verificationFlag !== 'false';
    }

    if (!this.verificationEnabled) {
      this.logger.warn(
        'SECURITY WARNING: VAPI webhook signature verification is DISABLED. ' +
        'This should only be used for local testing. ' +
        'Set VAPI_WEBHOOK_VERIFICATION_ENABLED=true for staging/production.',
      );
    }
  }

  /**
   * Verify webhook signature for tool endpoints
   */
  private verifyToolSignature(
    signature: string | undefined,
    req: RawBodyRequest<Request>,
    endpoint: string,
  ): void {
    // SECURITY: In production, verification is always required
    // Only skip validation in non-production if explicitly disabled via env var
    if (!this.verificationEnabled && !this.isProduction) {
      this.logger.debug(`VAPI signature validation disabled for ${endpoint}`);
      return;
    }
    if (!signature) {
      this.logger.warn('Missing Vapi tool signature', {
        endpoint,
        timestamp: new Date().toISOString(),
      });
      throw new BadRequestException('Missing signature');
    }
    const rawBody = req.rawBody?.toString() || JSON.stringify(req.body);
    if (!this.vapiService.verifyWebhookSignature(rawBody, signature)) {
      this.logger.warn('Invalid Vapi tool signature', {
        endpoint,
        timestamp: new Date().toISOString(),
      });
      throw new BadRequestException('Invalid signature');
    }
  }

  /**
   * Record metrics for a tool endpoint call
   */
  private recordToolMetrics(toolName: string, success: boolean, processingTimeMs: number): void {
    let metrics = this.toolMetrics.get(toolName);
    if (!metrics) {
      metrics = {
        totalCalls: 0,
        successCount: 0,
        failureCount: 0,
        totalProcessingTimeMs: 0,
      };
      this.toolMetrics.set(toolName, metrics);
    }

    metrics.totalCalls++;
    metrics.totalProcessingTimeMs += processingTimeMs;

    if (success) {
      metrics.successCount++;
    } else {
      metrics.failureCount++;
    }

    // Log metrics every 50 calls
    if (metrics.totalCalls % 50 === 0) {
      const avgTime = metrics.totalProcessingTimeMs / metrics.totalCalls;
      this.logger.log(`Tool metrics for ${toolName}`, {
        toolName,
        totalCalls: metrics.totalCalls,
        successCount: metrics.successCount,
        failureCount: metrics.failureCount,
        avgProcessingTimeMs: avgTime.toFixed(2),
        successRate: ((metrics.successCount / metrics.totalCalls) * 100).toFixed(2) + '%',
      });
    }
  }

  /**
   * Log tool endpoint error with context
   */
  private logToolError(error: unknown, context: ToolErrorContext): void {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    this.logger.error(`Tool endpoint error: ${context.toolName}`, {
      error: errorMessage,
      stack: errorStack,
      ...context,
    });
  }

  /**
   * Create a safe error response for tool endpoints
   */
  private createToolErrorResponse(toolName: string, error: unknown): VapiToolResponse {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      result: JSON.stringify({
        success: false,
        error: `Failed to execute ${toolName}`,
        details: process.env.NODE_ENV !== 'production' ? errorMessage : undefined,
      }),
    };
  }

  // ============================================================================
  // MAIN SERVER URL ENDPOINT
  // ============================================================================

  /**
   * Main Vapi server URL endpoint
   * Receives all Vapi events: assistant-request, function-call, status-update, etc.
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Handle Vapi server events' })
  @ApiResponse({ status: 200, description: 'Event processed successfully' })
  async handleServerEvent(
    @Body() event: VapiServerEventDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiServerResponse> {
    const startTime = Date.now();
    const eventType = event.message?.type || 'unknown';
    const callId = event.message?.call?.id;

    this.logger.log(`Vapi webhook received`, {
      eventType,
      callId,
      timestamp: new Date().toISOString(),
    });

    // SECURITY: Verify webhook signature
    // In production, verification is always required
    // Only skip validation in non-production if explicitly disabled via env var
    if (this.verificationEnabled || this.isProduction) {
      if (!signature) {
        this.logger.warn('Missing Vapi webhook signature', {
          eventType,
          callId,
        });
        throw new BadRequestException('Missing signature');
      }
      const rawBody = req.rawBody?.toString() || JSON.stringify(req.body);
      if (!this.vapiService.verifyWebhookSignature(rawBody, signature)) {
        this.logger.warn('Invalid Vapi webhook signature', {
          eventType,
          callId,
        });
        throw new BadRequestException('Invalid signature');
      }
    } else {
      this.logger.debug('VAPI webhook signature validation disabled (non-production only)');
    }

    try {
      const response = await this.webhookService.handleServerEvent(event);
      const processingTime = Date.now() - startTime;

      this.logger.debug(`Webhook processed successfully`, {
        eventType,
        callId,
        processingTimeMs: processingTime,
      });

      return response;
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logger.error(`Webhook processing error`, {
        eventType,
        callId,
        processingTimeMs: processingTime,
        error: error instanceof Error ? error.message : String(error),
      });

      // Return a safe response that does not break the Vapi integration
      // The service already handles this, but we add an extra safety net
      return {
        error: 'Internal server error processing webhook',
      };
    }
  }

  /**
   * Get event metrics for monitoring
   */
  @Get('metrics')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get Vapi webhook processing metrics' })
  @ApiResponse({ status: 200, description: 'Metrics retrieved successfully' })
  getMetrics(): {
    eventMetrics: Record<string, unknown>;
    toolMetrics: Record<string, unknown>;
  } {
    const toolMetricsObj: Record<string, unknown> = {};
    this.toolMetrics.forEach((value, key) => {
      toolMetricsObj[key] = { ...value };
    });

    return {
      eventMetrics: this.webhookService.getEventMetrics(),
      toolMetrics: toolMetricsObj,
    };
  }

  // ============================================================================
  // TOOL ENDPOINTS
  // ============================================================================

  /**
   * Check availability tool endpoint
   */
  @Post('tools/check-availability')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check availability for appointments' })
  async checkAvailability(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'check-availability';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const params = extractToolParams<{ date?: string; service?: string }>(body);

      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      if (!params.date) {
        this.logger.warn(`Invalid request: missing date`, { toolName, callId });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Date is required' }) };
      }

      const result = await this.toolsService.checkAvailability(callId, params.date, params.service);

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/check-availability',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  /**
   * Book appointment tool endpoint
   */
  @Post('tools/book-appointment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Book an appointment' })
  async bookAppointment(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'book-appointment';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const params = extractToolParams<{
        date?: string;
        time?: string;
        service?: string;
        customer_name?: string;
        notes?: string;
      }>(body);

      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      if (!params.date || !params.time || !params.service) {
        this.logger.warn(`Invalid request: missing required params`, {
          toolName,
          callId,
          hasDate: !!params.date,
          hasTime: !!params.time,
          hasService: !!params.service,
        });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Date, time, and service are required' }) };
      }

      const result = await this.toolsService.bookAppointment(callId, {
        date: params.date,
        time: params.time,
        service: params.service,
        customerName: params.customer_name,
        notes: params.notes,
      });

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/book-appointment',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  /**
   * Cancel appointment tool endpoint
   */
  @Post('tools/cancel-appointment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an appointment' })
  async cancelAppointment(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'cancel-appointment';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const params = extractToolParams<{
        appointment_id?: string;
        reason?: string;
      }>(body);

      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      const result = await this.toolsService.cancelAppointment(
        callId,
        params.appointment_id,
        params.reason,
      );

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/cancel-appointment',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  /**
   * Get business hours tool endpoint
   */
  @Post('tools/get-business-hours')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get business hours' })
  async getBusinessHours(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'get-business-hours';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      const result = await this.toolsService.getBusinessHours(callId);

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/get-business-hours',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  /**
   * Transfer to human tool endpoint
   */
  @Post('tools/transfer-to-human')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Transfer call to a human agent' })
  async transferToHuman(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'transfer-to-human';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const params = extractToolParams<{
        reason?: string;
        urgency?: 'low' | 'medium' | 'high';
      }>(body);

      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      const result = await this.toolsService.initiateTransfer(
        callId,
        params.reason,
        params.urgency || 'medium',
      );

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
        urgency: params.urgency || 'medium',
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/transfer-to-human',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  /**
   * Get customer info tool endpoint
   */
  @Post('tools/get-customer-info')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get customer information' })
  async getCustomerInfo(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'get-customer-info';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const params = extractToolParams<{ phone_number?: string }>(body);

      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      const phoneNumber = params.phone_number || body.message.call.customer?.number;

      if (!phoneNumber) {
        this.logger.warn(`Invalid request: missing phone number`, { toolName, callId });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Phone number required' }) };
      }

      const result = await this.toolsService.getCustomerInfo(callId, phoneNumber);

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/get-customer-info',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  // ============================================================================
  // RESCHEDULE APPOINTMENT TOOL
  // ============================================================================

  /**
   * Reschedule appointment tool endpoint
   */
  @Post('tools/reschedule-appointment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reschedule an appointment' })
  async rescheduleAppointment(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'reschedule-appointment';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const params = extractToolParams<{
        appointment_id?: string;
        new_date?: string;
        new_time?: string;
      }>(body);

      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      const result = await this.toolsService.rescheduleAppointment(
        callId,
        params.appointment_id,
        params.new_date,
        params.new_time,
      );

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/reschedule-appointment',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  // ============================================================================
  // GET SERVICES TOOL
  // ============================================================================

  /**
   * Get available services tool endpoint
   */
  @Post('tools/get-services')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get available services' })
  async getServices(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'get-services';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      const result = await this.toolsService.getServices(callId);

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/get-services',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }

  // ============================================================================
  // KNOWLEDGE QUERY TOOL (RAG)
  // ============================================================================

  /**
   * Query knowledge base tool endpoint
   * Uses Industry Brain RAG to find relevant information
   */
  @Post('tools/query-knowledge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Query knowledge base (RAG)' })
  async queryKnowledge(
    @Body() body: VapiToolCallRequestDto,
    @Headers('x-vapi-signature') signature: string,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<VapiToolResponse> {
    const startTime = Date.now();
    const toolName = 'query-knowledge';
    const callId = extractCallId(body);

    this.verifyToolSignature(signature, req, toolName);
    this.logger.log(`Tool called: ${toolName}`, {
      toolName,
      callId,
      timestamp: new Date().toISOString(),
    });

    try {
      const params = extractToolParams<{ query?: string }>(body);

      if (!callId) {
        this.logger.warn(`Invalid request: missing callId`, { toolName });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return { result: JSON.stringify({ error: 'Invalid request: missing call ID' }) };
      }

      if (!params.query) {
        this.logger.warn(`Invalid request: missing query`, { toolName, callId });
        this.recordToolMetrics(toolName, false, Date.now() - startTime);
        return {
          result: JSON.stringify({
            success: false,
            message: 'Please tell me what information you are looking for.',
          }),
        };
      }

      const result = await this.toolsService.queryKnowledge(callId, params.query);

      this.recordToolMetrics(toolName, true, Date.now() - startTime);
      this.logger.debug(`Tool completed successfully: ${toolName}`, {
        toolName,
        callId,
        processingTimeMs: Date.now() - startTime,
        queryLength: params.query.length,
      });

      return { result: JSON.stringify(result) };
    } catch (error) {
      const processingTime = Date.now() - startTime;
      this.logToolError(error, {
        endpoint: 'tools/query-knowledge',
        callId,
        toolName,
        timestamp: new Date().toISOString(),
        processingTimeMs: processingTime,
      });
      this.recordToolMetrics(toolName, false, processingTime);
      return this.createToolErrorResponse(toolName, error);
    }
  }
}
