import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CallResponse,
  CallDetailResponse,
  CallListResponse,
  CallStatsResponse,
  VapiCallDetailResponse,
} from './dto/call.dto.js';

@Injectable()
export class CallsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    page = 1,
    limit = 20,
    customerId?: string,
    direction?: string,
    startDate?: string,
    endDate?: string,
  ): Promise<CallListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.CallWhereInput = {
      tenantId,
      ...(customerId && { customerId }),
      ...(direction && { direction }),
    };

    // Build date filter properly
    if (startDate || endDate) {
      where.createdAt = {
        ...(startDate && { gte: new Date(startDate) }),
        ...(endDate && { lte: new Date(endDate) }),
      };
    }

    const [calls, total] = await Promise.all([
      this.prisma.call.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.call.count({ where }),
    ]);

    return {
      data: calls.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async findOne(id: string, tenantId: string): Promise<CallDetailResponse> {
    const call = await this.prisma.call.findFirst({
      where: { id, tenantId },
      include: {
        vapiDetails: true,
      },
    });

    if (!call) {
      throw new NotFoundException('Call not found');
    }

    return this.mapToDetailResponse(call);
  }

  async findByTwilioSid(twilioCallSid: string): Promise<CallResponse | null> {
    const call = await this.prisma.call.findUnique({
      where: { twilioCallSid },
    });

    return call ? this.mapToResponse(call) : null;
  }

  async findByVapiCallId(vapiCallId: string): Promise<CallResponse | null> {
    const call = await this.prisma.call.findUnique({
      where: { vapiCallId },
    });

    return call ? this.mapToResponse(call) : null;
  }

  async findByCustomer(
    tenantId: string,
    customerId: string,
    page = 1,
    limit = 20,
  ): Promise<CallListResponse> {
    const skip = (page - 1) * limit;

    const where: Prisma.CallWhereInput = {
      tenantId,
      customerId,
    };

    const [calls, total] = await Promise.all([
      this.prisma.call.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.call.count({ where }),
    ]);

    return {
      data: calls.map(this.mapToResponse),
      total,
      page,
      limit,
    };
  }

  async getStats(
    tenantId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<CallStatsResponse> {
    const where: Prisma.CallWhereInput = {
      tenantId,
      ...(startDate || endDate
        ? {
            createdAt: {
              ...(startDate && { gte: new Date(startDate) }),
              ...(endDate && { lte: new Date(endDate) }),
            },
          }
        : {}),
    };

    const [calls, totalCalls] = await Promise.all([
      this.prisma.call.findMany({
        where,
        select: {
          direction: true,
          durationSeconds: true,
          outcome: true,
          intent: true,
          vapiCost: true,
        },
      }),
      this.prisma.call.count({ where }),
    ]);

    const totalDurationSeconds = calls.reduce((sum, call) => sum + (call.durationSeconds || 0), 0);
    const totalCost = calls.reduce(
      (sum, call) => sum + (call.vapiCost ? Number(call.vapiCost) : 0),
      0,
    );

    const callsByDirection = {
      inbound: calls.filter((c) => c.direction === 'inbound').length,
      outbound: calls.filter((c) => c.direction === 'outbound').length,
    };

    const callsByOutcome: Record<string, number> = {};
    const callsByIntent: Record<string, number> = {};

    calls.forEach((call) => {
      if (call.outcome) {
        callsByOutcome[call.outcome] = (callsByOutcome[call.outcome] || 0) + 1;
      }
      if (call.intent) {
        callsByIntent[call.intent] = (callsByIntent[call.intent] || 0) + 1;
      }
    });

    return {
      totalCalls,
      totalDurationSeconds,
      averageDurationSeconds: totalCalls > 0 ? Math.round(totalDurationSeconds / totalCalls) : 0,
      callsByDirection,
      callsByOutcome,
      callsByIntent,
      totalCost: Math.round(totalCost * 100) / 100,
    };
  }

  async getVapiDetails(callId: string, tenantId: string): Promise<VapiCallDetailResponse> {
    // First verify the call belongs to the tenant
    const call = await this.prisma.call.findFirst({
      where: { id: callId, tenantId },
      include: { vapiDetails: true },
    });

    if (!call) {
      throw new NotFoundException('Call not found');
    }

    if (!call.vapiDetails) {
      throw new NotFoundException('Vapi details not found for this call');
    }

    return this.mapToVapiCallDetailResponse(call.vapiDetails);
  }

  async getTranscript(callId: string, tenantId: string): Promise<unknown[]> {
    // First verify the call belongs to the tenant
    const call = await this.prisma.call.findFirst({
      where: { id: callId, tenantId },
      include: { vapiDetails: true },
    });

    if (!call) {
      throw new NotFoundException('Call not found');
    }

    if (!call.vapiDetails) {
      throw new NotFoundException('Vapi details not found for this call');
    }

    return call.vapiDetails.transcript as unknown[];
  }

  async getToolCalls(callId: string, tenantId: string): Promise<unknown[]> {
    // First verify the call belongs to the tenant
    const call = await this.prisma.call.findFirst({
      where: { id: callId, tenantId },
      include: { vapiDetails: true },
    });

    if (!call) {
      throw new NotFoundException('Call not found');
    }

    if (!call.vapiDetails) {
      throw new NotFoundException('Vapi details not found for this call');
    }

    return call.vapiDetails.toolCalls as unknown[];
  }

  async getAnalysis(callId: string, tenantId: string): Promise<Record<string, unknown>> {
    // First verify the call belongs to the tenant
    const call = await this.prisma.call.findFirst({
      where: { id: callId, tenantId },
      include: { vapiDetails: true },
    });

    if (!call) {
      throw new NotFoundException('Call not found');
    }

    if (!call.vapiDetails) {
      throw new NotFoundException('Vapi details not found for this call');
    }

    return call.vapiDetails.analysis as Record<string, unknown>;
  }

  private mapToVapiCallDetailResponse(vapiCall: {
    id: string;
    callId: string;
    vapiCallId: string;
    assistantId: string;
    transcript: unknown;
    messages: unknown;
    toolCalls: unknown;
    analysis: unknown;
    cost: Prisma.Decimal | null;
    endReason: string | null;
    summary: string | null;
    metadata: unknown;
    createdAt: Date;
  }): VapiCallDetailResponse {
    return {
      id: vapiCall.id,
      callId: vapiCall.callId,
      vapiCallId: vapiCall.vapiCallId,
      assistantId: vapiCall.assistantId,
      transcript: vapiCall.transcript as unknown[],
      messages: vapiCall.messages as unknown[],
      toolCalls: vapiCall.toolCalls as unknown[],
      analysis: vapiCall.analysis as Record<string, unknown>,
      cost: vapiCall.cost ? Number(vapiCall.cost) : null,
      endReason: vapiCall.endReason,
      summary: vapiCall.summary,
      metadata: vapiCall.metadata as Record<string, unknown>,
      createdAt: vapiCall.createdAt,
    };
  }

  private mapToResponse(call: {
    id: string;
    tenantId: string;
    customerId: string | null;
    interactionId: string | null;
    twilioCallSid: string | null;
    vapiCallId: string | null;
    phoneNumber: string | null;
    direction: string | null;
    durationSeconds: number | null;
    recordingUrl: string | null;
    transcript: string | null;
    intent: string | null;
    sentiment: string | null;
    confidenceScore: Prisma.Decimal | null;
    outcome: string | null;
    voiceProvider: string | null;
    vapiCost: Prisma.Decimal | null;
    vapiSummary: string | null;
    vapiEndReason: string | null;
    createdAt: Date;
  }): CallResponse {
    return {
      id: call.id,
      tenantId: call.tenantId,
      customerId: call.customerId,
      interactionId: call.interactionId,
      twilioCallSid: call.twilioCallSid,
      vapiCallId: call.vapiCallId,
      phoneNumber: call.phoneNumber,
      direction: call.direction,
      durationSeconds: call.durationSeconds,
      recordingUrl: call.recordingUrl,
      transcript: call.transcript,
      intent: call.intent,
      sentiment: call.sentiment,
      confidenceScore: call.confidenceScore ? Number(call.confidenceScore) : null,
      outcome: call.outcome,
      voiceProvider: call.voiceProvider,
      vapiCost: call.vapiCost ? Number(call.vapiCost) : null,
      vapiSummary: call.vapiSummary,
      vapiEndReason: call.vapiEndReason,
      createdAt: call.createdAt,
    };
  }

  private mapToDetailResponse(call: {
    id: string;
    tenantId: string;
    customerId: string | null;
    interactionId: string | null;
    twilioCallSid: string | null;
    vapiCallId: string | null;
    phoneNumber: string | null;
    direction: string | null;
    durationSeconds: number | null;
    recordingUrl: string | null;
    transcript: string | null;
    intent: string | null;
    sentiment: string | null;
    confidenceScore: Prisma.Decimal | null;
    outcome: string | null;
    voiceProvider: string | null;
    vapiCost: Prisma.Decimal | null;
    vapiSummary: string | null;
    vapiEndReason: string | null;
    createdAt: Date;
    vapiDetails: {
      id: string;
      assistantId: string;
      transcript: unknown;
      messages: unknown;
      toolCalls: unknown;
      analysis: unknown;
      cost: Prisma.Decimal | null;
      endReason: string | null;
      summary: string | null;
    } | null;
  }): CallDetailResponse {
    return {
      ...this.mapToResponse(call),
      vapiDetails: call.vapiDetails
        ? {
            id: call.vapiDetails.id,
            assistantId: call.vapiDetails.assistantId,
            transcript: call.vapiDetails.transcript as unknown[],
            messages: call.vapiDetails.messages as unknown[],
            toolCalls: call.vapiDetails.toolCalls as unknown[],
            analysis: call.vapiDetails.analysis as Record<string, unknown>,
            cost: call.vapiDetails.cost ? Number(call.vapiDetails.cost) : null,
            endReason: call.vapiDetails.endReason,
            summary: call.vapiDetails.summary,
          }
        : null,
    };
  }
}
