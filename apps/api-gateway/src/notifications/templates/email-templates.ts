import { EmailTemplateType } from '../dto/email.dto.js';
import { passwordResetHtml, passwordResetText } from './password-reset.template.js';
import { emailVerificationHtml, emailVerificationText } from './email-verification.template.js';

/**
 * Email template configuration
 */
export interface EmailTemplate {
  type: EmailTemplateType;
  defaultSubject: string;
  htmlTemplate: string;
  textTemplate: string;
  requiredVariables: string[];
  defaultVariables: Record<string, unknown>;
}

/**
 * Base HTML email wrapper with consistent styling
 */
const baseHtmlWrapper = (content: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{subject}}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333333;
      margin: 0;
      padding: 0;
      background-color: #f5f5f5;
    }
    .email-container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }
    .email-header {
      background-color: #2563eb;
      color: #ffffff;
      padding: 24px;
      text-align: center;
    }
    .email-header h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 600;
    }
    .email-body {
      padding: 32px 24px;
    }
    .email-footer {
      background-color: #f9fafb;
      padding: 24px;
      text-align: center;
      font-size: 14px;
      color: #6b7280;
      border-top: 1px solid #e5e7eb;
    }
    .button {
      display: inline-block;
      padding: 12px 24px;
      background-color: #2563eb;
      color: #ffffff;
      text-decoration: none;
      border-radius: 6px;
      font-weight: 500;
      margin: 16px 0;
    }
    .button:hover {
      background-color: #1d4ed8;
    }
    .info-box {
      background-color: #f3f4f6;
      border-radius: 6px;
      padding: 16px;
      margin: 16px 0;
    }
    .info-row {
      display: flex;
      padding: 8px 0;
      border-bottom: 1px solid #e5e7eb;
    }
    .info-row:last-child {
      border-bottom: none;
    }
    .info-label {
      font-weight: 500;
      color: #6b7280;
      width: 120px;
    }
    .info-value {
      color: #111827;
    }
    @media only screen and (max-width: 600px) {
      .email-body {
        padding: 24px 16px;
      }
    }
  </style>
</head>
<body>
  <div style="padding: 20px;">
    <div class="email-container">
      ${content}
      <div class="email-footer">
        <p>{{companyName}}</p>
        <p style="margin: 8px 0 0 0; font-size: 12px;">
          This email was sent to {{recipientEmail}}
        </p>
      </div>
    </div>
  </div>
</body>
</html>
`;

/**
 * Appointment Confirmation Template
 */
const appointmentConfirmationHtml = baseHtmlWrapper(`
  <div class="email-header">
    <h1>Appointment Confirmed</h1>
  </div>
  <div class="email-body">
    <p>Hello {{customerName}},</p>
    <p>Your appointment has been confirmed. Here are the details:</p>

    <div class="info-box">
      <div class="info-row">
        <span class="info-label">Service:</span>
        <span class="info-value">{{serviceName}}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Date:</span>
        <span class="info-value">{{appointmentDate}}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Time:</span>
        <span class="info-value">{{appointmentTime}}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Duration:</span>
        <span class="info-value">{{duration}}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Location:</span>
        <span class="info-value">{{locationName}}<br>{{locationAddress}}</span>
      </div>
      {{#if staffName}}
      <div class="info-row">
        <span class="info-label">With:</span>
        <span class="info-value">{{staffName}}</span>
      </div>
      {{/if}}
    </div>

    {{#if confirmationLink}}
    <p style="text-align: center;">
      <a href="{{confirmationLink}}" class="button">View Appointment</a>
    </p>
    {{/if}}

    <p>If you need to reschedule or cancel, please contact us at least 24 hours in advance.</p>
    <p>We look forward to seeing you!</p>
  </div>
`);

const appointmentConfirmationText = `
Hello {{customerName}},

Your appointment has been confirmed.

APPOINTMENT DETAILS
-------------------
Service: {{serviceName}}
Date: {{appointmentDate}}
Time: {{appointmentTime}}
Duration: {{duration}}
Location: {{locationName}}, {{locationAddress}}
{{#if staffName}}With: {{staffName}}{{/if}}

{{#if confirmationLink}}
View your appointment: {{confirmationLink}}
{{/if}}

If you need to reschedule or cancel, please contact us at least 24 hours in advance.

We look forward to seeing you!

{{companyName}}
`;

/**
 * Appointment Reminder Template
 */
const appointmentReminderHtml = baseHtmlWrapper(`
  <div class="email-header">
    <h1>Appointment Reminder</h1>
  </div>
  <div class="email-body">
    <p>Hello {{customerName}},</p>
    <p>This is a friendly reminder about your upcoming appointment {{reminderTimeframe}}.</p>

    <div class="info-box">
      <div class="info-row">
        <span class="info-label">Service:</span>
        <span class="info-value">{{serviceName}}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Date:</span>
        <span class="info-value">{{appointmentDate}}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Time:</span>
        <span class="info-value">{{appointmentTime}}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Location:</span>
        <span class="info-value">{{locationName}}<br>{{locationAddress}}</span>
      </div>
    </div>

    {{#if specialInstructions}}
    <p><strong>Special Instructions:</strong> {{specialInstructions}}</p>
    {{/if}}

    <p>If you need to reschedule or cancel, please let us know as soon as possible.</p>
    <p>See you soon!</p>
  </div>
`);

const appointmentReminderText = `
Hello {{customerName}},

This is a friendly reminder about your upcoming appointment {{reminderTimeframe}}.

APPOINTMENT DETAILS
-------------------
Service: {{serviceName}}
Date: {{appointmentDate}}
Time: {{appointmentTime}}
Location: {{locationName}}, {{locationAddress}}

{{#if specialInstructions}}
Special Instructions: {{specialInstructions}}
{{/if}}

If you need to reschedule or cancel, please let us know as soon as possible.

See you soon!

{{companyName}}
`;

/**
 * Welcome Email Template
 */
const welcomeHtml = baseHtmlWrapper(`
  <div class="email-header">
    <h1>Welcome to {{companyName}}!</h1>
  </div>
  <div class="email-body">
    <p>Hello {{userName}},</p>
    <p>Welcome aboard! We're thrilled to have you join us.</p>

    <p>Your account has been successfully created. Here's what you can do next:</p>

    <ul style="padding-left: 20px;">
      <li>Complete your profile</li>
      <li>Browse our services</li>
      <li>Book your first appointment</li>
    </ul>

    {{#if dashboardLink}}
    <p style="text-align: center;">
      <a href="{{dashboardLink}}" class="button">Go to Dashboard</a>
    </p>
    {{/if}}

    <p>If you have any questions, our support team is here to help. Just reply to this email or contact us at {{supportEmail}}.</p>

    <p>Best regards,<br>The {{companyName}} Team</p>
  </div>
`);

const welcomeText = `
Hello {{userName}},

Welcome to {{companyName}}! We're thrilled to have you join us.

Your account has been successfully created. Here's what you can do next:
- Complete your profile
- Browse our services
- Book your first appointment

{{#if dashboardLink}}
Get started: {{dashboardLink}}
{{/if}}

If you have any questions, our support team is here to help. Just reply to this email or contact us at {{supportEmail}}.

Best regards,
The {{companyName}} Team
`;

/**
 * Map of all available email templates
 */
export const EMAIL_TEMPLATES: Map<EmailTemplateType, EmailTemplate> = new Map([
  [
    EmailTemplateType.APPOINTMENT_CONFIRMATION,
    {
      type: EmailTemplateType.APPOINTMENT_CONFIRMATION,
      defaultSubject: 'Your Appointment is Confirmed',
      htmlTemplate: appointmentConfirmationHtml,
      textTemplate: appointmentConfirmationText,
      requiredVariables: [
        'customerName',
        'serviceName',
        'appointmentDate',
        'appointmentTime',
        'duration',
        'locationName',
        'locationAddress',
      ],
      defaultVariables: {
        companyName: 'Our Company',
      },
    },
  ],
  [
    EmailTemplateType.APPOINTMENT_REMINDER,
    {
      type: EmailTemplateType.APPOINTMENT_REMINDER,
      defaultSubject: 'Reminder: Your Appointment is Coming Up',
      htmlTemplate: appointmentReminderHtml,
      textTemplate: appointmentReminderText,
      requiredVariables: [
        'customerName',
        'serviceName',
        'appointmentDate',
        'appointmentTime',
        'locationName',
        'locationAddress',
        'reminderTimeframe',
      ],
      defaultVariables: {
        companyName: 'Our Company',
        reminderTimeframe: 'tomorrow',
      },
    },
  ],
  [
    EmailTemplateType.PASSWORD_RESET,
    {
      type: EmailTemplateType.PASSWORD_RESET,
      defaultSubject: 'Reset Your Password',
      htmlTemplate: passwordResetHtml,
      textTemplate: passwordResetText,
      requiredVariables: ['userName', 'resetLink'],
      defaultVariables: {
        companyName: 'Our Company',
        expirationTime: '1 hour',
      },
    },
  ],
  [
    EmailTemplateType.EMAIL_VERIFICATION,
    {
      type: EmailTemplateType.EMAIL_VERIFICATION,
      defaultSubject: 'Verify Your Email Address',
      htmlTemplate: emailVerificationHtml,
      textTemplate: emailVerificationText,
      requiredVariables: ['userName', 'verificationLink'],
      defaultVariables: {
        companyName: 'VECTERAI',
        expirationTime: '24 hours',
      },
    },
  ],
  [
    EmailTemplateType.WELCOME,
    {
      type: EmailTemplateType.WELCOME,
      defaultSubject: 'Welcome to {{companyName}}!',
      htmlTemplate: welcomeHtml,
      textTemplate: welcomeText,
      requiredVariables: ['userName'],
      defaultVariables: {
        companyName: 'Our Company',
        supportEmail: 'support@example.com',
      },
    },
  ],
]);

/**
 * Get a template by type
 */
export function getEmailTemplate(type: EmailTemplateType): EmailTemplate | undefined {
  return EMAIL_TEMPLATES.get(type);
}

/**
 * Render a template with provided variables
 * Simple mustache-style variable replacement
 */
export function renderTemplate(template: string, variables: Record<string, unknown>): string {
  let rendered = template;

  // Handle simple variable replacement {{variable}}
  rendered = rendered.replace(/\{\{(\w+)\}\}/g, (_match, key) => {
    const value = variables[key];
    return value !== undefined ? String(value) : '';
  });

  // Handle conditional blocks {{#if variable}}...{{/if}}
  rendered = rendered.replace(
    /\{\{#if\s+(\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_match, key, content) => {
      const value = variables[key];
      return value ? content : '';
    },
  );

  return rendered;
}
