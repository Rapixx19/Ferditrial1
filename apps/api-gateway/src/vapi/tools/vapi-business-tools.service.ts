import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { N8nService } from '../../integrations/n8n.service.js';
import { VapiToolsCommonService, ToolResult, TenantSettings } from './vapi-tools-common.service.js';

export interface CustomerInfoResult extends ToolResult {
  customer?: {
    name: string;
    phone: string;
    email?: string;
    totalBookings: number;
    lastVisit?: string;
    upcomingAppointments: Array<{
      id: string;
      date: string;
      time: string;
      service: string;
      status: string;
    }>;
  };
}

@Injectable()
export class VapiBusinessToolsService {
  private readonly logger = new Logger(VapiBusinessToolsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly n8nService: N8nService,
    private readonly commonService: VapiToolsCommonService,
  ) {}

  /**
   * Get business operating hours
   */
  async getBusinessHours(vapiCallId: string): Promise<ToolResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord || !callRecord.tenant) {
        return { success: false, message: 'Could not identify the business.' };
      }

      const tenantSettings = callRecord.tenant.settings as TenantSettings | null;
      const businessHours = tenantSettings?.businessHours;

      if (businessHours) {
        return {
          success: true,
          message: businessHours,
          data: { hours: businessHours },
        };
      }

      const defaultHours =
        "We're open Monday through Friday from 9 AM to 5 PM. We're closed on weekends.";

      return {
        success: true,
        message: defaultHours,
        data: {
          hours: {
            monday: '9:00 AM - 5:00 PM',
            tuesday: '9:00 AM - 5:00 PM',
            wednesday: '9:00 AM - 5:00 PM',
            thursday: '9:00 AM - 5:00 PM',
            friday: '9:00 AM - 5:00 PM',
            saturday: 'Closed',
            sunday: 'Closed',
          },
        },
      };
    } catch (error) {
      this.logger.error(`Get business hours error: ${error}`);
      return {
        success: false,
        message: "I'm having trouble getting the business hours right now.",
      };
    }
  }

  /**
   * Initiate transfer to human agent
   */
  async initiateTransfer(
    vapiCallId: string,
    reason?: string,
    urgency: 'low' | 'medium' | 'high' = 'medium',
  ): Promise<ToolResult & { transferNumber?: string }> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord || !callRecord.tenant) {
        return { success: false, message: 'Could not identify the business.' };
      }

      const tenantSettings = callRecord.tenant.settings as TenantSettings | null;
      const transferNumber = tenantSettings?.transferNumber;

      if (!transferNumber) {
        return {
          success: false,
          message:
            "I'm sorry, but I'm unable to transfer you at this time. Is there anything else I can help you with?",
        };
      }

      await this.n8nService.triggerEscalation(
        callRecord.tenantId,
        {
          customerId: callRecord.customerId || 'unknown',
          customerPhone: callRecord.phoneNumber || 'unknown',
          reason: reason || 'Customer requested transfer',
          sentiment: urgency === 'high' ? 'frustrated' : 'neutral',
          conversationSummary: `Transfer requested via Vapi. Urgency: ${urgency}`,
          callSid: vapiCallId,
        },
        `${process.env.N8N_WEBHOOK_URL}/webhook/escalation-alert`,
      );

      return {
        success: true,
        transferNumber,
        message: "I'll transfer you to a team member now. Please hold.",
        data: { transferNumber, reason, urgency },
      };
    } catch (error) {
      this.logger.error(`Transfer error: ${error}`);
      return {
        success: false,
        message: "I'm having trouble connecting you. Please try calling back.",
      };
    }
  }

  /**
   * Get customer information by phone number
   */
  async getCustomerInfo(vapiCallId: string, phoneNumber: string): Promise<CustomerInfoResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord) {
        return { success: false, message: 'Could not identify the business.' };
      }

      const customer = await this.prisma.customer.findFirst({
        where: {
          tenantId: callRecord.tenantId,
          phone: { contains: phoneNumber.replace(/\D/g, '') },
        },
        include: {
          context: true,
          appointments: {
            where: {
              startTime: { gte: new Date() },
              status: { in: ['scheduled', 'confirmed'] },
            },
            orderBy: { startTime: 'asc' },
            take: 3,
            include: { service: true },
          },
        },
      });

      if (!customer) {
        return {
          success: true,
          message:
            "I don't have any records for that phone number. Is this your first time calling us?",
          customer: undefined,
        };
      }

      const upcomingAppointments = customer.appointments.map((apt) => ({
        id: apt.id.slice(-8).toUpperCase(),
        date: apt.startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        }),
        time: apt.startTime.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        }),
        service: apt.service?.name || 'Appointment',
        status: apt.status,
      }));

      let message = customer.name
        ? `I found your account, ${customer.name}.`
        : 'I found your account.';

      if (upcomingAppointments.length > 0) {
        const next = upcomingAppointments[0];
        message += ` You have an upcoming ${next.service} on ${next.date} at ${next.time}.`;
      }

      return {
        success: true,
        message,
        customer: {
          name: customer.name || 'Customer',
          phone: customer.phone || phoneNumber,
          email: customer.email || undefined,
          totalBookings: customer.context?.totalBookings || 0,
          lastVisit: customer.context?.lastContactAt?.toISOString(),
          upcomingAppointments,
        },
      };
    } catch (error) {
      this.logger.error(`Get customer info error: ${error}`);
      return {
        success: false,
        message: "I'm having trouble looking up your information.",
      };
    }
  }

  /**
   * Get available services for the business
   */
  async getServices(vapiCallId: string): Promise<ToolResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord) {
        return { success: false, message: 'Could not identify the business.' };
      }

      const services = await this.prisma.service.findMany({
        where: {
          tenantId: callRecord.tenantId,
          active: true,
        },
        orderBy: { name: 'asc' },
      });

      if (services.length === 0) {
        return {
          success: true,
          message:
            'We currently have no services listed. Would you like to speak with someone about our offerings?',
          data: { services: [] },
        };
      }

      const serviceList = services.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        duration: s.durationMinutes,
        price: s.price ? Number(s.price) : undefined,
        category: s.category,
      }));

      const serviceDescriptions = services.map((s) => {
        const price = s.price ? `$${Number(s.price).toFixed(0)}` : 'price varies';
        return `${s.name} for ${price}`;
      });

      let serviceMessage: string;
      if (serviceDescriptions.length === 1) {
        serviceMessage = serviceDescriptions[0];
      } else if (serviceDescriptions.length === 2) {
        serviceMessage = serviceDescriptions.join(' and ');
      } else {
        const lastService = serviceDescriptions.pop();
        serviceMessage = `${serviceDescriptions.join(', ')}, and ${lastService}`;
      }

      return {
        success: true,
        message: `We offer the following services: ${serviceMessage}. Which one are you interested in?`,
        data: { services: serviceList },
      };
    } catch (error) {
      this.logger.error(`Get services error: ${error}`);
      return {
        success: false,
        message: "I'm having trouble getting our service list right now.",
      };
    }
  }
}
