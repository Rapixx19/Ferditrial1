import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { AppointmentsService } from '../../appointments/appointments.service.js';
import { AvailabilitySlot } from '../../appointments/dto/appointment.dto.js';
import { N8nService } from '../../integrations/n8n.service.js';
import { VapiToolsCommonService, ToolResult } from './vapi-tools-common.service.js';

export interface AvailabilityResult extends ToolResult {
  available?: boolean;
  slots?: string[];
  services?: Array<{ id: string; name: string; duration: number; price?: number }>;
}

export interface BookingResult extends ToolResult {
  appointmentId?: string;
  confirmationNumber?: string;
  appointmentDetails?: {
    date: string;
    time: string;
    service: string;
    endTime: string;
  };
}

@Injectable()
export class VapiAppointmentToolsService {
  private readonly logger = new Logger(VapiAppointmentToolsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly appointmentsService: AppointmentsService,
    private readonly n8nService: N8nService,
    private readonly commonService: VapiToolsCommonService,
  ) {}

  /**
   * Check appointment availability for a specific date
   */
  async checkAvailability(
    vapiCallId: string,
    dateInput: string,
    serviceFilter?: string,
  ): Promise<AvailabilityResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord) {
        return { success: false, message: 'Could not identify your account.' };
      }

      const targetDate = this.commonService.parseDate(dateInput);
      if (!targetDate) {
        return {
          success: false,
          message: `I couldn't understand the date "${dateInput}". Could you please say it differently, like "tomorrow" or "next Monday"?`,
        };
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (targetDate < today) {
        return {
          success: false,
          message:
            "I can't book appointments in the past. Would you like to check availability for an upcoming date?",
        };
      }

      const services = await this.prisma.service.findMany({
        where: {
          tenantId: callRecord.tenantId,
          active: true,
          ...(serviceFilter && {
            name: { contains: serviceFilter, mode: 'insensitive' },
          }),
        },
        take: 10,
      });

      if (services.length === 0) {
        return {
          success: false,
          message: 'No services are currently available. Would you like to speak with someone?',
        };
      }

      const dateString = targetDate.toISOString().split('T')[0];
      const availability = await this.appointmentsService.getAvailability(
        callRecord.tenantId,
        dateString,
        services[0]?.id,
        undefined,
      );

      const formattedDate = targetDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      });

      if (availability.length === 0) {
        return {
          success: true,
          available: false,
          slots: [],
          message: `I'm sorry, we don't have any availability on ${formattedDate}. Would you like me to check another date?`,
          data: { date: formattedDate },
        };
      }

      const sampleSlots = availability
        .slice(0, 4)
        .map((slot: AvailabilitySlot) =>
          slot.startTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        );

      return {
        success: true,
        available: true,
        slots: availability.map((slot: AvailabilitySlot) =>
          slot.startTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        ),
        services: services.map((s) => ({
          id: s.id,
          name: s.name,
          duration: s.durationMinutes,
          price: s.price ? Number(s.price) : undefined,
        })),
        message: `We have availability on ${formattedDate}. I can see openings at ${sampleSlots.join(', ')}${availability.length > 4 ? ' and more' : ''}. What time works best for you?`,
        data: { date: formattedDate, availableSlots: sampleSlots },
      };
    } catch (error) {
      this.logger.error(`Check availability error: ${error}`);
      return {
        success: false,
        message: "I'm having trouble checking availability right now. Would you like to try again?",
      };
    }
  }

  /**
   * Book an appointment
   */
  async bookAppointment(
    vapiCallId: string,
    data: {
      date: string;
      time: string;
      service: string;
      customerName?: string;
      notes?: string;
    },
  ): Promise<BookingResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord || !callRecord.customer) {
        return { success: false, message: 'Could not identify your account.' };
      }

      const appointmentDate = this.commonService.parseDateTime(data.date, data.time);
      if (!appointmentDate) {
        return {
          success: false,
          message: `I couldn't understand that date and time. Could you please say it again?`,
        };
      }

      const service = await this.prisma.service.findFirst({
        where: {
          tenantId: callRecord.tenantId,
          active: true,
          OR: [
            { name: { contains: data.service, mode: 'insensitive' } },
            { category: { contains: data.service, mode: 'insensitive' } },
          ],
        },
      });

      if (!service) {
        return {
          success: false,
          message: `I couldn't find a service matching "${data.service}". Would you like me to list our available services?`,
        };
      }

      const endTime = new Date(appointmentDate.getTime() + service.durationMinutes * 60000);

      if (data.customerName && callRecord.customer) {
        await this.prisma.customer.update({
          where: { id: callRecord.customer.id },
          data: { name: data.customerName },
        });
      }

      const appointment = await this.prisma.appointment.create({
        data: {
          tenantId: callRecord.tenantId,
          customerId: callRecord.customer.id,
          serviceId: service.id,
          startTime: appointmentDate,
          endTime,
          status: 'scheduled',
          confirmationStatus: 'pending',
          notes: data.notes || `Booked via Vapi AI call (${vapiCallId})`,
        },
      });

      this.logger.log(`Appointment created: ${appointment.id}`);

      const formattedDate = appointmentDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      });
      const formattedTime = appointmentDate.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });
      const formattedEndTime = endTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });

      const confirmationNumber = appointment.id.slice(-8).toUpperCase();

      if (callRecord.customer.phone && callRecord.tenant) {
        this.commonService.sendBookingConfirmationSms(
          callRecord.customer.phone,
          callRecord.tenant.name,
          service.name,
          formattedDate,
          formattedTime,
          confirmationNumber,
        ).catch((err) => this.logger.error(`Failed to send confirmation SMS: ${err}`));
      }

      this.n8nService.triggerEvent(
        N8nService.EVENTS.APPOINTMENT_CREATED,
        callRecord.tenantId,
        {
          appointmentId: appointment.id,
          confirmationNumber,
          customerPhone: callRecord.customer.phone,
          customerName: data.customerName || callRecord.customer.name,
          serviceName: service.name,
          date: formattedDate,
          time: formattedTime,
          bookedVia: 'vapi',
        },
        [`${process.env.N8N_WEBHOOK_URL}/webhook/appointment-created`],
      );

      return {
        success: true,
        appointmentId: appointment.id,
        confirmationNumber,
        appointmentDetails: {
          date: formattedDate,
          time: formattedTime,
          service: service.name,
          endTime: formattedEndTime,
        },
        message: `I've booked your ${service.name} appointment for ${formattedDate} at ${formattedTime}. Your confirmation number is ${confirmationNumber}. You'll receive a text message confirmation shortly.`,
      };
    } catch (error) {
      this.logger.error(`Book appointment error: ${error}`);
      return {
        success: false,
        message:
          "I'm having trouble booking that appointment. Would you like me to try again or connect you with someone?",
      };
    }
  }

  /**
   * Cancel an appointment
   */
  async cancelAppointment(
    vapiCallId: string,
    appointmentIdOrRef?: string,
    reason?: string,
  ): Promise<ToolResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord || !callRecord.customer) {
        return { success: false, message: 'Could not identify your account.' };
      }

      let appointment;

      if (appointmentIdOrRef) {
        const appointments = await this.prisma.appointment.findMany({
          where: {
            tenantId: callRecord.tenantId,
            customerId: callRecord.customer.id,
            status: { in: ['scheduled', 'confirmed'] },
          },
          include: { service: true },
        });

        appointment = appointments.find(
          (apt) =>
            apt.id === appointmentIdOrRef ||
            apt.id.slice(-8).toUpperCase() === appointmentIdOrRef.toUpperCase(),
        );
      } else {
        appointment = await this.prisma.appointment.findFirst({
          where: {
            tenantId: callRecord.tenantId,
            customerId: callRecord.customer.id,
            startTime: { gte: new Date() },
            status: { in: ['scheduled', 'confirmed'] },
          },
          orderBy: { startTime: 'asc' },
          include: { service: true },
        });
      }

      if (!appointment) {
        return {
          success: false,
          message:
            "I couldn't find an upcoming appointment to cancel. Would you like me to check your appointment history?",
        };
      }

      await this.prisma.appointment.update({
        where: { id: appointment.id },
        data: {
          status: 'cancelled',
          notes: appointment.notes
            ? `${appointment.notes}\n\nCancelled via Vapi: ${reason || 'No reason provided'}`
            : `Cancelled via Vapi: ${reason || 'No reason provided'}`,
        },
      });

      const formattedDate = appointment.startTime.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      });
      const formattedTime = appointment.startTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });

      this.n8nService.triggerEvent(
        N8nService.EVENTS.APPOINTMENT_CANCELLED,
        callRecord.tenantId,
        {
          appointmentId: appointment.id,
          customerPhone: callRecord.customer.phone,
          serviceName: appointment.service?.name,
          date: formattedDate,
          time: formattedTime,
          reason,
          cancelledVia: 'vapi',
        },
        [`${process.env.N8N_WEBHOOK_URL}/webhook/appointment-cancelled`],
      );

      return {
        success: true,
        message: `I've cancelled your ${appointment.service?.name || 'appointment'} on ${formattedDate} at ${formattedTime}. Is there anything else I can help you with?`,
      };
    } catch (error) {
      this.logger.error(`Cancel appointment error: ${error}`);
      return {
        success: false,
        message:
          "I'm having trouble cancelling that appointment. Would you like me to connect you with someone?",
      };
    }
  }

  /**
   * Reschedule an appointment
   */
  async rescheduleAppointment(
    vapiCallId: string,
    appointmentIdOrRef?: string,
    newDate?: string,
    newTime?: string,
  ): Promise<ToolResult> {
    try {
      const callRecord = await this.commonService.getCallRecord(vapiCallId);
      if (!callRecord || !callRecord.customer) {
        return { success: false, message: 'Could not identify your account.' };
      }

      let appointment;

      if (appointmentIdOrRef) {
        const appointments = await this.prisma.appointment.findMany({
          where: {
            tenantId: callRecord.tenantId,
            customerId: callRecord.customer.id,
            status: { in: ['scheduled', 'confirmed'] },
          },
          include: { service: true },
        });

        appointment = appointments.find(
          (apt) =>
            apt.id === appointmentIdOrRef ||
            apt.id.slice(-8).toUpperCase() === appointmentIdOrRef.toUpperCase(),
        );
      } else {
        appointment = await this.prisma.appointment.findFirst({
          where: {
            tenantId: callRecord.tenantId,
            customerId: callRecord.customer.id,
            startTime: { gte: new Date() },
            status: { in: ['scheduled', 'confirmed'] },
          },
          orderBy: { startTime: 'asc' },
          include: { service: true },
        });
      }

      if (!appointment) {
        return {
          success: false,
          message: "I couldn't find an upcoming appointment to reschedule.",
        };
      }

      if (!newDate || !newTime) {
        const currentDate = appointment.startTime.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
        });
        const currentTime = appointment.startTime.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        });

        return {
          success: false,
          message: `I found your ${appointment.service?.name} appointment on ${currentDate} at ${currentTime}. What new date and time would you prefer?`,
          data: { appointmentId: appointment.id },
        };
      }

      const newDateTime = this.commonService.parseDateTime(newDate, newTime);
      if (!newDateTime) {
        return {
          success: false,
          message: "I couldn't understand that date and time. Could you please say it again?",
        };
      }

      const duration = appointment.service?.durationMinutes || 30;
      const newEndTime = new Date(newDateTime.getTime() + duration * 60000);

      await this.prisma.appointment.update({
        where: { id: appointment.id },
        data: {
          startTime: newDateTime,
          endTime: newEndTime,
          notes: appointment.notes
            ? `${appointment.notes}\n\nRescheduled via Vapi from ${appointment.startTime.toISOString()}`
            : `Rescheduled via Vapi`,
        },
      });

      const formattedDate = newDateTime.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      });
      const formattedTime = newDateTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });

      return {
        success: true,
        message: `I've rescheduled your ${appointment.service?.name} appointment to ${formattedDate} at ${formattedTime}. Is there anything else I can help you with?`,
      };
    } catch (error) {
      this.logger.error(`Reschedule appointment error: ${error}`);
      return {
        success: false,
        message: "I'm having trouble rescheduling. Would you like me to connect you with someone?",
      };
    }
  }
}
