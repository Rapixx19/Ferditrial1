import { Injectable, Logger } from '@nestjs/common';
import { AiClientService } from '../ai-client/ai-client.service.js';
import { ConfigService } from '@nestjs/config';
import {
  CreateAiExtractedTaskDto,
  TaskType,
  TaskPriority,
} from './dto/task.dto.js';

/**
 * Extracted action item from AI analysis
 */
export interface ExtractedAction {
  title: string;
  description?: string;
  type: TaskType;
  priority: TaskPriority;
  dueDate?: string;
  assigneeHint?: string;
  confidence: number;
  rawExtraction: Record<string, unknown>;
}

/**
 * Result of action extraction from a call
 */
export interface ActionExtractionResult {
  actions: ExtractedAction[];
  callId: string;
  extractedAt: Date;
  model: string;
  processingTimeMs: number;
  transcriptLength: number;
}

/**
 * System prompt for action extraction
 */
const ACTION_EXTRACTION_PROMPT = `You are an AI assistant specialized in extracting actionable tasks from phone call transcripts.

Identify all commitments, action items, and follow-up tasks mentioned during the conversation.

For each action item, extract:
1. A clear, concise title (max 100 characters)
2. A detailed description if context is needed
3. Type: follow_up, send_document, callback, appointment, action_item, other
4. Priority: low, medium, high, urgent (based on urgency/importance mentioned)
5. Due date/time if mentioned (ISO format)
6. Assignee hint: who should handle this (e.g., "sales team", "manager", "caller")

Guidelines:
- Only extract EXPLICIT commitments and action items
- Be specific about what needs to be done
- Capture any deadlines mentioned
- Callbacks are HIGH priority by default
- Document requests are MEDIUM priority by default
- Provide confidence score (0-1) for each extraction

Return JSON format:
{
  "actions": [
    {
      "title": "string",
      "description": "string",
      "type": "follow_up|send_document|callback|appointment|action_item|other",
      "priority": "low|medium|high|urgent",
      "due_date": "ISO date or null",
      "assignee_hint": "string or null",
      "confidence": 0.0-1.0
    }
  ]
}`;

/**
 * Service for extracting action items from call transcripts using AI
 */
@Injectable()
export class ActionExtractorService {
  private readonly logger = new Logger(ActionExtractorService.name);
  private readonly openAiApiKey: string | undefined;
  private readonly requestTimeoutMs: number;

  constructor(
    private readonly configService: ConfigService,
    // Note: aiClientService is injected but not used yet - available for future enhancements
    _aiClientService: AiClientService,
  ) {
    // Store reference if needed later
    void _aiClientService;
    this.openAiApiKey = this.configService.get<string>('OPENAI_API_KEY');
    this.requestTimeoutMs = this.configService.get<number>('AI_SERVICE_TIMEOUT_MS') || 30000;
  }

  /**
   * Extract action items from a call transcript
   */
  async extractActions(
    transcript: string,
    callId: string,
    _tenantId: string,
  ): Promise<ActionExtractionResult> {
    const startTime = Date.now();

    if (!transcript || transcript.length < 50) {
      return {
        actions: [],
        callId,
        extractedAt: new Date(),
        model: 'none',
        processingTimeMs: Date.now() - startTime,
        transcriptLength: transcript?.length || 0,
      };
    }

    try {
      // Try AI-powered extraction first
      const actions = await this.extractViaOpenAi(transcript);

      return {
        actions,
        callId,
        extractedAt: new Date(),
        model: 'gpt-4o-mini',
        processingTimeMs: Date.now() - startTime,
        transcriptLength: transcript.length,
      };
    } catch (error) {
      this.logger.warn(`AI extraction failed, falling back to rules: ${error}`);

      // Fall back to rule-based extraction
      const actions = this.extractViaRules(transcript);

      return {
        actions,
        callId,
        extractedAt: new Date(),
        model: 'rule-based',
        processingTimeMs: Date.now() - startTime,
        transcriptLength: transcript.length,
      };
    }
  }

  /**
   * Extract actions via OpenAI API
   */
  private async extractViaOpenAi(transcript: string): Promise<ExtractedAction[]> {
    if (!this.openAiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.requestTimeoutMs);

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.openAiApiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: ACTION_EXTRACTION_PROMPT },
            {
              role: 'user',
              content: `Extract all action items from this call transcript:\n\n${transcript}`,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.3,
          max_tokens: 2000,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.status}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };

      const content = data.choices[0]?.message?.content;
      if (!content) {
        return [];
      }

      const parsed = JSON.parse(content) as {
        actions?: Array<{
          title: string;
          description?: string;
          type: string;
          priority: string;
          due_date?: string;
          assignee_hint?: string;
          confidence: number;
        }>;
      };

      return (parsed.actions || []).map((action) => ({
        title: action.title,
        description: action.description,
        type: this.mapTaskType(action.type),
        priority: this.mapTaskPriority(action.priority),
        dueDate: action.due_date || undefined,
        assigneeHint: action.assignee_hint || undefined,
        confidence: action.confidence,
        rawExtraction: action as unknown as Record<string, unknown>,
      }));
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Rule-based action extraction as fallback
   */
  private extractViaRules(transcript: string): ExtractedAction[] {
    const actions: ExtractedAction[] = [];
    const lowerTranscript = transcript.toLowerCase();

    // Callback patterns
    if (/(?:call|ring|phone)\s+(?:me|them|back|you)/i.test(lowerTranscript) ||
        /(?:i'?ll|we'?ll)\s+(?:call|ring|phone)/i.test(lowerTranscript)) {
      actions.push({
        title: 'Callback requested',
        description: 'Customer requested a callback during the call',
        type: TaskType.CALLBACK,
        priority: TaskPriority.HIGH,
        confidence: 0.6,
        rawExtraction: { pattern: 'callback' },
      });
    }

    // Document sending patterns
    if (/(?:send|email|mail)\s+(?:me|them|us)\s+(?:the|a|some)/i.test(lowerTranscript) ||
        /(?:i'?ll|we'?ll)\s+(?:send|email|mail)/i.test(lowerTranscript)) {
      actions.push({
        title: 'Send documentation',
        description: 'Customer requested documents to be sent',
        type: TaskType.SEND_DOCUMENT,
        priority: TaskPriority.MEDIUM,
        confidence: 0.6,
        rawExtraction: { pattern: 'document' },
      });
    }

    // Follow-up patterns
    if (/(?:follow|check)\s+(?:up|in)/i.test(lowerTranscript) ||
        /(?:get\s+back|hear\s+back)/i.test(lowerTranscript)) {
      actions.push({
        title: 'Follow up with customer',
        description: 'Follow-up action mentioned during the call',
        type: TaskType.FOLLOW_UP,
        priority: TaskPriority.MEDIUM,
        confidence: 0.5,
        rawExtraction: { pattern: 'followup' },
      });
    }

    // Appointment patterns
    if (/(?:book|schedule|arrange)\s+(?:an?\s+)?(?:appointment|meeting|visit)/i.test(lowerTranscript)) {
      actions.push({
        title: 'Schedule appointment',
        description: 'Customer mentioned booking an appointment',
        type: TaskType.APPOINTMENT,
        priority: TaskPriority.HIGH,
        confidence: 0.6,
        rawExtraction: { pattern: 'appointment' },
      });
    }

    // Mark all rule-based extractions as requiring review
    return actions.map((a) => ({ ...a, requiresReview: true }));
  }

  /**
   * Convert extracted actions to task DTOs
   */
  actionsToTaskDtos(
    actions: ExtractedAction[],
    callId: string,
    customerId?: string,
  ): CreateAiExtractedTaskDto[] {
    return actions.map((action) => ({
      title: action.title,
      description: action.description,
      type: action.type,
      priority: action.priority,
      dueAt: action.dueDate,
      callId,
      customerId,
      aiConfidence: action.confidence,
      rawExtraction: action.rawExtraction,
      requiresReview: action.confidence < 0.7,
    }));
  }

  /**
   * Map string to TaskType enum
   */
  private mapTaskType(type: string): TaskType {
    const typeMap: Record<string, TaskType> = {
      follow_up: TaskType.FOLLOW_UP,
      followup: TaskType.FOLLOW_UP,
      send_document: TaskType.SEND_DOCUMENT,
      document: TaskType.SEND_DOCUMENT,
      callback: TaskType.CALLBACK,
      call_back: TaskType.CALLBACK,
      appointment: TaskType.APPOINTMENT,
      meeting: TaskType.APPOINTMENT,
      action_item: TaskType.ACTION_ITEM,
      action: TaskType.ACTION_ITEM,
      other: TaskType.OTHER,
    };

    return typeMap[type.toLowerCase()] || TaskType.OTHER;
  }

  /**
   * Map string to TaskPriority enum
   */
  private mapTaskPriority(priority: string): TaskPriority {
    const priorityMap: Record<string, TaskPriority> = {
      low: TaskPriority.LOW,
      medium: TaskPriority.MEDIUM,
      high: TaskPriority.HIGH,
      urgent: TaskPriority.URGENT,
      critical: TaskPriority.URGENT,
    };

    return priorityMap[priority.toLowerCase()] || TaskPriority.MEDIUM;
  }
}
