import { Module } from '@nestjs/common';
import { EmailService } from './email.service.js';
import { ResendAdapter } from './adapters/resend.adapter.js';
import { SendGridAdapter } from './adapters/sendgrid.adapter.js';
import { MailgunAdapter } from './adapters/mailgun.adapter.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationsController } from './notifications.controller.js';

/**
 * Notifications Module
 *
 * Provides email notification services for the VECTERAI api-gateway.
 * Supports multiple email providers with automatic failover.
 *
 * Features:
 * - Multiple provider support (Resend, SendGrid, Mailgun)
 * - Template-based emails for common use cases
 * - Automatic retry with exponential backoff
 * - Provider failover on failure
 * - Comprehensive logging
 * - Real-time WebSocket notifications via Socket.io
 *
 * Environment Variables:
 * - RESEND_API_KEY: Resend API key (primary provider)
 * - SENDGRID_API_KEY: SendGrid API key (fallback)
 * - MAILGUN_API_KEY: Mailgun API key (fallback)
 * - MAILGUN_DOMAIN: Mailgun sending domain
 * - MAILGUN_REGION: Mailgun region ('eu' for EU, default US)
 * - EMAIL_DEFAULT_FROM: Default sender email address
 * - EMAIL_MAX_RETRIES: Maximum retry attempts (default: 3)
 * - EMAIL_RETRY_DELAY_MS: Initial retry delay in ms (default: 1000)
 * - EMAIL_BACKOFF_MULTIPLIER: Exponential backoff multiplier (default: 2)
 * - EMAIL_MAX_DELAY_MS: Maximum retry delay in ms (default: 30000)
 *
 * Usage:
 * Import this module in any module that needs to send emails:
 *
 * @example
 * // In your module
 * import { NotificationsModule } from '../notifications/notifications.module.js';
 *
 * @Module({
 *   imports: [NotificationsModule],
 *   // ...
 * })
 * export class YourModule {}
 *
 * // In your service
 * constructor(private readonly emailService: EmailService) {}
 *
 * async sendNotification() {
 *   await this.emailService.sendEmail({
 *     to: ['user@example.com'],
 *     from: 'noreply@company.com',
 *     subject: 'Hello',
 *     html: '<p>Hello World</p>',
 *   });
 * }
 *
 * // Or use convenience methods for templates
 * async sendReminder() {
 *   await this.emailService.sendAppointmentReminder('user@example.com', {
 *     customerName: 'John',
 *     serviceName: 'Haircut',
 *     appointmentDate: 'January 15, 2024',
 *     appointmentTime: '2:00 PM',
 *     locationName: 'Main Office',
 *     locationAddress: '123 Main St',
 *     reminderTimeframe: 'tomorrow',
 *   });
 * }
 *
 * // Using NotificationsService for real-time WebSocket notifications
 * constructor(private readonly notificationsService: NotificationsService) {}
 *
 * async handleNewConversation(tenantId: string, customer: Customer) {
 *   this.notificationsService.notifyNewConversation(tenantId, {
 *     customerId: customer.id,
 *     customerPhone: customer.phone,
 *     channel: 'whatsapp',
 *   });
 * }
 */
@Module({
  controllers: [NotificationsController],
  providers: [
    // Email provider adapters
    ResendAdapter,
    SendGridAdapter,
    MailgunAdapter,
    // Main email service
    EmailService,
    // WebSocket gateway and service
    NotificationsGateway,
    NotificationsService,
  ],
  exports: [
    // Export EmailService for use in other modules
    EmailService,
    // Also export adapters for direct use if needed
    ResendAdapter,
    SendGridAdapter,
    MailgunAdapter,
    // Export NotificationsService for real-time notifications
    NotificationsService,
  ],
})
export class NotificationsModule {}
