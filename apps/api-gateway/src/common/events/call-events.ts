/**
 * Event names for call-related events
 */
export const CallEvents = {
  STARTED: 'call.started',
  ENDED: 'call.ended',
  TRANSCRIPT_UPDATED: 'call.transcript.updated',
  TRANSFERRED: 'call.transferred',
} as const;

/**
 * Base class for call events
 */
export abstract class BaseCallEvent {
  constructor(
    public readonly tenantId: string,
    public readonly callId: string,
    public readonly timestamp: Date = new Date(),
  ) {}
}

/**
 * Event emitted when a call starts
 */
export class CallStartedEvent extends BaseCallEvent {
  constructor(
    tenantId: string,
    callId: string,
    public readonly vapiCallId: string,
    public readonly customerPhone: string,
    public readonly customerId?: string,
    public readonly direction: 'inbound' | 'outbound' = 'inbound',
  ) {
    super(tenantId, callId);
  }
}

/**
 * Event emitted when a call ends
 */
export class CallEndedEvent extends BaseCallEvent {
  constructor(
    tenantId: string,
    callId: string,
    public readonly vapiCallId: string,
    public readonly transcript: string,
    public readonly durationSeconds: number,
    public readonly customerId?: string,
    public readonly outcome?: string,
    public readonly summary?: string,
  ) {
    super(tenantId, callId);
  }
}

/**
 * Event emitted when a call transcript is updated (real-time)
 */
export class CallTranscriptUpdatedEvent extends BaseCallEvent {
  constructor(
    tenantId: string,
    callId: string,
    public readonly transcript: string,
    public readonly role: 'assistant' | 'user',
    public readonly isFinal: boolean,
  ) {
    super(tenantId, callId);
  }
}

/**
 * Event emitted when a call is transferred
 */
export class CallTransferredEvent extends BaseCallEvent {
  constructor(
    tenantId: string,
    callId: string,
    public readonly transferNumber: string,
    public readonly reason?: string,
    public readonly customerId?: string,
  ) {
    super(tenantId, callId);
  }
}
