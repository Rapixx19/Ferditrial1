import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { LanguageService } from '../common/language/language.service.js';

// Conversation state for multi-turn WhatsApp interactions
export interface ConversationState {
  stage: 'greeting' | 'collecting_info' | 'confirming' | 'completed' | 'escalated';
  intent?: string;
  collectedData: {
    date?: string;
    time?: string;
    service?: string;
    serviceId?: string;
    notes?: string;
  };
  pendingQuestion?: string;
  lastInteractionAt: Date;
  messageCount: number;
}

// Default conversation timeout (30 minutes)
const CONVERSATION_TIMEOUT_MS = 30 * 60 * 1000;

@Injectable()
export class WhatsAppConversationService {
  private readonly logger = new Logger(WhatsAppConversationService.name);

  // In-memory conversation state (for speed)
  // In production, consider Redis for persistence across instances
  private conversations = new Map<string, ConversationState>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly languageService: LanguageService,
  ) {}

  /**
   * Get or create conversation state for a customer
   */
  getConversation(customerId: string): ConversationState {
    const existing = this.conversations.get(customerId);

    // Check if conversation is still valid (not timed out)
    if (existing) {
      const elapsed = Date.now() - existing.lastInteractionAt.getTime();
      if (elapsed < CONVERSATION_TIMEOUT_MS) {
        return existing;
      }
      // Conversation timed out, start fresh
      this.conversations.delete(customerId);
    }

    // Create new conversation
    const newConversation: ConversationState = {
      stage: 'greeting',
      collectedData: {},
      lastInteractionAt: new Date(),
      messageCount: 0,
    };
    this.conversations.set(customerId, newConversation);
    return newConversation;
  }

  /**
   * Update conversation state
   */
  updateConversation(customerId: string, updates: Partial<ConversationState>): ConversationState {
    const current = this.getConversation(customerId);
    const updated: ConversationState = {
      ...current,
      ...updates,
      lastInteractionAt: new Date(),
      messageCount: current.messageCount + 1,
    };
    this.conversations.set(customerId, updated);
    return updated;
  }

  /**
   * Clear conversation state (after completion or error)
   */
  clearConversation(customerId: string): void {
    this.conversations.delete(customerId);
  }

  /**
   * Check if a booking conversation has all required data
   */
  hasRequiredBookingData(state: ConversationState): boolean {
    return !!(state.collectedData.date && state.collectedData.time);
  }

  /**
   * Get the next question to ask in booking flow
   */
  getNextBookingQuestion(state: ConversationState, lang?: string | null): string | null {
    if (!state.collectedData.date) {
      return this.languageService.getMessage(lang, 'askDate');
    }
    if (!state.collectedData.time) {
      return this.languageService.getMessage(lang, 'askTime');
    }
    if (!state.collectedData.service) {
      return null; // Service is optional, we can ask or use default
    }
    return null;
  }

  /**
   * Parse date from user input (language-aware)
   */
  parseDate(input: string, lang?: string | null): string | null {
    const lower = input.toLowerCase().trim();
    const now = new Date();

    // Get localized day keywords
    const daysConfig = this.languageService.getDays(lang);

    // Check for "today" in user's language
    if (lower.includes(daysConfig.today.toLowerCase())) {
      return now.toISOString().split('T')[0];
    }

    // Check for "tomorrow" in user's language
    if (lower.includes(daysConfig.tomorrow.toLowerCase())) {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow.toISOString().split('T')[0];
    }

    // Check for day names in user's language
    const weekdays = daysConfig.weekdays;
    for (let i = 0; i < weekdays.length; i++) {
      if (lower.includes(weekdays[i].toLowerCase())) {
        const targetDay = i; // 0 = Sunday, 1 = Monday, etc.
        const currentDay = now.getDay();
        let daysUntil = targetDay - currentDay;
        if (daysUntil <= 0) daysUntil += 7;
        const result = new Date(now);
        result.setDate(result.getDate() + daysUntil);
        return result.toISOString().split('T')[0];
      }
    }

    // Get localized month names
    const monthNames = this.languageService.getMonths(lang);

    // Build month mapping from localized names
    const months: Record<string, number> = {};
    monthNames.forEach((month, index) => {
      months[month.toLowerCase()] = index;
      // Also add short versions (first 3 chars)
      if (month.length > 3) {
        months[month.substring(0, 3).toLowerCase()] = index;
      }
    });

    // Also add English month names as fallback
    const englishMonths: Record<string, number> = {
      jan: 0,
      january: 0,
      feb: 1,
      february: 1,
      mar: 2,
      march: 2,
      apr: 3,
      april: 3,
      may: 4,
      jun: 5,
      june: 5,
      jul: 6,
      july: 6,
      aug: 7,
      august: 7,
      sep: 8,
      september: 8,
      oct: 9,
      october: 9,
      nov: 10,
      november: 10,
      dec: 11,
      december: 11,
    };
    Object.assign(months, englishMonths);

    // Try to parse specific date formats
    const dateMatch = lower.match(
      /(\d{1,2})(?:st|nd|rd|th)?(?:\s+(?:of\s+)?)?(\w+)?(?:\s+(\d{4}))?/,
    );
    if (dateMatch) {
      const day = parseInt(dateMatch[1], 10);
      const monthStr = dateMatch[2];
      const year = dateMatch[3] ? parseInt(dateMatch[3], 10) : now.getFullYear();

      if (monthStr && months[monthStr.toLowerCase()] !== undefined) {
        const month = months[monthStr.toLowerCase()];
        const result = new Date(year, month, day);
        return result.toISOString().split('T')[0];
      }
    }

    return null;
  }

  /**
   * Parse time from user input (language-aware)
   */
  parseTime(input: string, lang?: string | null): string | null {
    const lower = input.toLowerCase().trim();

    // Get localized time keywords
    const timeKeywords = this.languageService.getTimeKeywords(lang);

    // Check for time-of-day keywords in user's language
    if (lower.includes(timeKeywords.morning.toLowerCase())) return '09:00';
    if (lower.includes(timeKeywords.afternoon.toLowerCase())) return '14:00';
    if (lower.includes(timeKeywords.evening.toLowerCase())) return '17:00';

    // Also check English keywords as fallback
    if (lower.includes('morning')) return '09:00';
    if (lower.includes('afternoon')) return '14:00';
    if (lower.includes('evening')) return '17:00';

    // Try to parse specific times like "2 PM", "14:00", "2:30pm"
    const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (timeMatch) {
      let hours = parseInt(timeMatch[1], 10);
      const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const ampm = timeMatch[3]?.toLowerCase();

      if (ampm === 'pm' && hours < 12) hours += 12;
      if (ampm === 'am' && hours === 12) hours = 0;

      // Format as HH:mm
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
    }

    return null;
  }

  /**
   * Store conversation state to database for persistence
   * Uses currentEntities JSON field to store the conversation state
   */
  async persistConversation(
    tenantId: string,
    customerId: string,
    state: ConversationState,
  ): Promise<void> {
    try {
      await this.prisma.customerContext.upsert({
        where: { customerId },
        update: {
          activeConversation: state.stage !== 'completed',
          currentChannel: 'whatsapp',
          currentIntent: state.intent || null,
          awaitingInput: state.pendingQuestion || null,
          // Store full state in currentEntities JSON field
          currentEntities: {
            conversationState: state,
          } as unknown as Prisma.InputJsonValue,
        },
        create: {
          tenantId,
          customerId,
          activeConversation: state.stage !== 'completed',
          currentChannel: 'whatsapp',
          currentIntent: state.intent || null,
          awaitingInput: state.pendingQuestion || null,
          currentEntities: {
            conversationState: state,
          } as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      this.logger.error(`Failed to persist conversation state: ${error}`);
    }
  }

  /**
   * Load conversation state from database
   */
  async loadConversation(customerId: string): Promise<ConversationState | null> {
    try {
      const context = await this.prisma.customerContext.findUnique({
        where: { customerId },
      });

      if (context?.activeConversation) {
        const entities = context.currentEntities as Record<string, unknown> | null;
        const storedState = entities?.conversationState as ConversationState | undefined;

        if (storedState) {
          // Check timeout
          const elapsed = Date.now() - new Date(storedState.lastInteractionAt).getTime();
          if (elapsed < CONVERSATION_TIMEOUT_MS) {
            this.conversations.set(customerId, storedState);
            return storedState;
          }
        }
      }
    } catch (error) {
      this.logger.error(`Failed to load conversation state: ${error}`);
    }
    return null;
  }
}
