import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { TwilioService } from '../../integrations/twilio.service.js';

/**
 * Common result interface for all Vapi tools
 */
export interface ToolResult {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
}

/**
 * Interface for tenant settings stored in tenant.settings JSON field
 */
export interface TenantSettings {
  businessHours?: string;
  transferNumber?: string;
}

/**
 * Call record with tenant and customer relations
 */
export type CallRecord = Awaited<ReturnType<VapiToolsCommonService['getCallRecord']>>;

@Injectable()
export class VapiToolsCommonService {
  private readonly logger = new Logger(VapiToolsCommonService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly twilioService: TwilioService,
  ) {}

  /**
   * Get call record with tenant and customer relations
   */
  async getCallRecord(vapiCallId: string) {
    return this.prisma.call.findFirst({
      where: { vapiCallId },
      include: {
        tenant: true,
        customer: {
          include: { context: true },
        },
      },
    });
  }

  /**
   * Parse date from natural language or formatted string
   */
  parseDate(input: string): Date | null {
    try {
      const now = new Date();
      const lower = input.toLowerCase().trim();

      // Handle natural language
      if (lower === 'today') {
        return new Date(now.setHours(0, 0, 0, 0));
      }
      if (lower === 'tomorrow') {
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        return tomorrow;
      }

      // Handle "next [day]"
      const daysOfWeek = [
        'sunday',
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
      ];
      for (let i = 0; i < daysOfWeek.length; i++) {
        if (lower.includes(daysOfWeek[i])) {
          const targetDay = i;
          const currentDay = now.getDay();
          let daysUntil = targetDay - currentDay;
          if (daysUntil <= 0) daysUntil += 7;
          if (lower.includes('next')) daysUntil += 7;

          const result = new Date(now);
          result.setDate(result.getDate() + daysUntil);
          result.setHours(0, 0, 0, 0);
          return result;
        }
      }

      // Try standard date parsing
      const parsed = new Date(input);
      if (!isNaN(parsed.getTime())) {
        return parsed;
      }

      return null;
    } catch {
      return null;
    }
  }

  /**
   * Parse date and time from separate inputs
   */
  parseDateTime(dateInput: string, timeInput: string): Date | null {
    try {
      const date = this.parseDate(dateInput);
      if (!date) return null;

      const lower = timeInput.toLowerCase().trim();
      let hours = 9;
      let minutes = 0;

      // Handle natural language times
      if (lower.includes('morning')) {
        hours = 9;
      } else if (lower.includes('afternoon')) {
        hours = 14;
      } else if (lower.includes('evening')) {
        hours = 17;
      } else {
        // Parse specific time
        const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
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

      date.setHours(hours, minutes, 0, 0);
      return date;
    } catch {
      return null;
    }
  }

  /**
   * Send booking confirmation SMS
   */
  async sendBookingConfirmationSms(
    customerPhone: string,
    tenantName: string,
    serviceName: string,
    date: string,
    time: string,
    confirmationNumber: string,
  ): Promise<void> {
    const message =
      `${tenantName}: Your ${serviceName} appointment is confirmed for ${date} at ${time}. ` +
      `Confirmation: ${confirmationNumber}. Reply CANCEL to cancel.`;

    await this.twilioService.sendSms(customerPhone, message);
    this.logger.log(`Confirmation SMS sent to ${customerPhone}`);
  }

  /**
   * Send order confirmation SMS
   */
  async sendOrderConfirmationSms(
    customerPhone: string,
    businessName: string,
    orderNumber: string,
    totalAmount: number,
    orderType: 'delivery' | 'pickup',
    estimatedTime: string,
  ): Promise<void> {
    const typeText = orderType === 'delivery' ? 'delivered' : 'ready for pickup';
    const message =
      `${businessName}: Your order ${orderNumber} is confirmed! ` +
      `Total: $${totalAmount.toFixed(2)}. ` +
      `Expected to be ${typeText} in ${estimatedTime}. ` +
      `Reply HELP for assistance.`;

    await this.twilioService.sendSms(customerPhone, message);
    this.logger.log(`Order confirmation SMS sent to ${customerPhone}`);
  }
}
