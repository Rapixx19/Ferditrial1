import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import {
  CreateMessageTemplateDto,
  UpdateMessageTemplateDto,
  TemplateCategory,
  TemplateVariableDto,
  MessageTemplateResponse,
  MessageTemplateListResponse,
  TemplatePreviewResponse,
} from './dto/message-template.dto.js';

/**
 * Pre-built template definitions for common scenarios
 */
interface PreBuiltTemplate {
  name: string;
  description: string;
  category: TemplateCategory;
  content: string;
  variables: TemplateVariableDto[];
}

const PRE_BUILT_TEMPLATES: PreBuiltTemplate[] = [
  {
    name: 'Appointment Confirmation',
    description: 'Sent when a customer successfully books an appointment',
    category: TemplateCategory.APPOINTMENT_CONFIRMATION,
    content: `Hi {{customer_name}}!

Your appointment has been confirmed.

📍 {{business_name}}
📅 {{appointment_date}}
⏰ {{appointment_time}}
💼 {{service_name}}

Ref: {{appointment_id}}

Reply CANCEL to cancel or CHANGE to reschedule.`,
    variables: [
      { name: 'customer_name', description: 'Customer first name', required: true },
      { name: 'business_name', description: 'Business/tenant name', required: true },
      { name: 'appointment_date', description: 'Formatted appointment date', required: true },
      { name: 'appointment_time', description: 'Formatted appointment time', required: true },
      { name: 'service_name', description: 'Name of the service booked', required: true },
      { name: 'appointment_id', description: 'Appointment reference ID', required: true },
    ],
  },
  {
    name: 'Appointment Reminder - 24 Hours',
    description: 'Sent 24 hours before an appointment',
    category: TemplateCategory.APPOINTMENT_REMINDER,
    content: `Hi {{customer_name}}, this is a reminder for your appointment tomorrow!

📍 {{business_name}}
📅 {{appointment_date}}
⏰ {{appointment_time}}
💼 {{service_name}}

We look forward to seeing you!

Reply CONFIRM to confirm or CANCEL if you can't make it.`,
    variables: [
      { name: 'customer_name', description: 'Customer first name', required: true },
      { name: 'business_name', description: 'Business/tenant name', required: true },
      { name: 'appointment_date', description: 'Formatted appointment date', required: true },
      { name: 'appointment_time', description: 'Formatted appointment time', required: true },
      { name: 'service_name', description: 'Name of the service booked', required: true },
    ],
  },
  {
    name: 'Appointment Reminder - 1 Hour',
    description: 'Sent 1 hour before an appointment',
    category: TemplateCategory.APPOINTMENT_REMINDER,
    content: `Hi {{customer_name}}, your appointment at {{business_name}} is in 1 hour!

⏰ {{appointment_time}}
💼 {{service_name}}

See you soon!`,
    variables: [
      { name: 'customer_name', description: 'Customer first name', required: true },
      { name: 'business_name', description: 'Business/tenant name', required: true },
      { name: 'appointment_time', description: 'Formatted appointment time', required: true },
      { name: 'service_name', description: 'Name of the service booked', required: true },
    ],
  },
  {
    name: 'Appointment Cancellation',
    description: 'Sent when an appointment is cancelled',
    category: TemplateCategory.APPOINTMENT_CANCELLATION,
    content: `Hi {{customer_name}},

Your appointment at {{business_name}} has been cancelled.

📅 {{appointment_date}} at {{appointment_time}}
💼 {{service_name}}

We're sorry to see you go. Would you like to reschedule? Just reply with a new date and time, or type BOOK to start fresh.`,
    variables: [
      { name: 'customer_name', description: 'Customer first name', required: true },
      { name: 'business_name', description: 'Business/tenant name', required: true },
      { name: 'appointment_date', description: 'Formatted appointment date', required: true },
      { name: 'appointment_time', description: 'Formatted appointment time', required: true },
      { name: 'service_name', description: 'Name of the service booked', required: true },
    ],
  },
  {
    name: 'Appointment Reschedule Confirmation',
    description: 'Sent when an appointment is successfully rescheduled',
    category: TemplateCategory.APPOINTMENT_RESCHEDULE,
    content: `Hi {{customer_name}},

Your appointment has been rescheduled!

📍 {{business_name}}
📅 NEW: {{new_date}} at {{new_time}}
📅 Previous: {{old_date}} at {{old_time}}
💼 {{service_name}}

Ref: {{appointment_id}}

Reply CANCEL to cancel or CHANGE to reschedule again.`,
    variables: [
      { name: 'customer_name', description: 'Customer first name', required: true },
      { name: 'business_name', description: 'Business/tenant name', required: true },
      { name: 'new_date', description: 'New appointment date', required: true },
      { name: 'new_time', description: 'New appointment time', required: true },
      { name: 'old_date', description: 'Previous appointment date', required: true },
      { name: 'old_time', description: 'Previous appointment time', required: true },
      { name: 'service_name', description: 'Name of the service booked', required: true },
      { name: 'appointment_id', description: 'Appointment reference ID', required: true },
    ],
  },
  {
    name: 'Welcome Message',
    description: 'Sent to new customers on first interaction',
    category: TemplateCategory.WELCOME,
    content: `Welcome to {{business_name}}! 👋

Hi {{customer_name}}, thanks for reaching out!

I'm here to help you with:
• 📅 Booking appointments
• ❌ Cancelling or rescheduling
• ℹ️ Hours & location info
• 💰 Pricing information

Just type what you need, or say BOOK to schedule an appointment!`,
    variables: [
      { name: 'customer_name', description: 'Customer first name', required: true },
      { name: 'business_name', description: 'Business/tenant name', required: true },
    ],
  },
  {
    name: 'Follow-Up After Visit',
    description: 'Sent after a customer completes their appointment',
    category: TemplateCategory.FOLLOW_UP,
    content: `Hi {{customer_name}},

Thanks for visiting {{business_name}} today!

We hope you had a great experience with your {{service_name}}.

We'd love to see you again! Reply BOOK to schedule your next appointment.

Have feedback? We'd love to hear it - just reply to this message.`,
    variables: [
      { name: 'customer_name', description: 'Customer first name', required: true },
      { name: 'business_name', description: 'Business/tenant name', required: true },
      { name: 'service_name', description: 'Name of the service received', required: true },
    ],
  },
];

@Injectable()
export class MessageTemplatesService {
  private readonly logger = new Logger(MessageTemplatesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create a new message template
   */
  async create(tenantId: string, dto: CreateMessageTemplateDto): Promise<MessageTemplateResponse> {
    this.logger.log(`Creating template "${dto.name}" for tenant ${tenantId}`);

    // Validate template content has valid variable placeholders
    this.validateTemplateVariables(dto.content, dto.variables || []);

    const template = await this.prisma.messageTemplate.create({
      data: {
        tenantId,
        name: dto.name,
        description: dto.description || null,
        category: dto.category,
        content: dto.content,
        variables: (dto.variables || []) as unknown as Prisma.InputJsonValue,
        active: dto.active ?? true,
        metadata: (dto.metadata || {}) as Prisma.InputJsonValue,
      },
    });

    return this.mapToResponse(template);
  }

  /**
   * Get all templates for a tenant
   */
  async findAll(
    tenantId: string,
    options?: {
      category?: TemplateCategory;
      active?: boolean;
      page?: number;
      limit?: number;
    },
  ): Promise<MessageTemplateListResponse> {
    const page = options?.page || 1;
    const limit = options?.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.MessageTemplateWhereInput = {
      tenantId,
      ...(options?.category && { category: options.category }),
      ...(options?.active !== undefined && { active: options.active }),
    };

    const [templates, total] = await Promise.all([
      this.prisma.messageTemplate.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.messageTemplate.count({ where }),
    ]);

    return {
      data: templates.map((t) => this.mapToResponse(t)),
      total,
      page,
      limit,
    };
  }

  /**
   * Get a single template by ID
   */
  async findOne(tenantId: string, templateId: string): Promise<MessageTemplateResponse> {
    const template = await this.prisma.messageTemplate.findFirst({
      where: {
        id: templateId,
        tenantId,
      },
    });

    if (!template) {
      throw new NotFoundException(`Template not found: ${templateId}`);
    }

    return this.mapToResponse(template);
  }

  /**
   * Get a template by category (returns first active template in category)
   */
  async findByCategory(
    tenantId: string,
    category: TemplateCategory,
  ): Promise<MessageTemplateResponse | null> {
    const template = await this.prisma.messageTemplate.findFirst({
      where: {
        tenantId,
        category,
        active: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return template ? this.mapToResponse(template) : null;
  }

  /**
   * Update a template
   */
  async update(
    tenantId: string,
    templateId: string,
    dto: UpdateMessageTemplateDto,
  ): Promise<MessageTemplateResponse> {
    // Verify template exists and belongs to tenant
    const existing = await this.prisma.messageTemplate.findFirst({
      where: { id: templateId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Template not found: ${templateId}`);
    }

    // If updating content or variables, validate them together
    if (dto.content || dto.variables) {
      const content = dto.content || existing.content;
      const variables =
        dto.variables || (existing.variables as unknown as TemplateVariableDto[]) || [];
      this.validateTemplateVariables(content, variables);
    }

    const template = await this.prisma.messageTemplate.update({
      where: { id: templateId },
      data: {
        ...(dto.name && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.category && { category: dto.category }),
        ...(dto.content && { content: dto.content }),
        ...(dto.variables && { variables: dto.variables as unknown as Prisma.InputJsonValue }),
        ...(dto.active !== undefined && { active: dto.active }),
        ...(dto.metadata && { metadata: dto.metadata as Prisma.InputJsonValue }),
      },
    });

    return this.mapToResponse(template);
  }

  /**
   * Delete a template
   */
  async delete(tenantId: string, templateId: string): Promise<void> {
    const existing = await this.prisma.messageTemplate.findFirst({
      where: { id: templateId, tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Template not found: ${templateId}`);
    }

    await this.prisma.messageTemplate.delete({
      where: { id: templateId },
    });

    this.logger.log(`Deleted template ${templateId} for tenant ${tenantId}`);
  }

  /**
   * Preview a template with variable substitution
   */
  async preview(
    tenantId: string,
    templateId: string,
    variables?: Record<string, string>,
  ): Promise<TemplatePreviewResponse> {
    const template = await this.findOne(tenantId, templateId);

    const { renderedContent, missingVariables, usedVariables } = this.renderTemplate(
      template.content,
      template.variables,
      variables || {},
    );

    return {
      templateId: template.id,
      templateName: template.name,
      originalContent: template.content,
      renderedContent,
      missingVariables,
      usedVariables,
    };
  }

  /**
   * Render a template with variables
   * Returns the rendered content along with missing and used variables
   */
  renderTemplate(
    content: string,
    templateVariables: TemplateVariableDto[],
    providedVariables: Record<string, string>,
  ): {
    renderedContent: string;
    missingVariables: string[];
    usedVariables: string[];
  } {
    const missingVariables: string[] = [];
    const usedVariables: string[] = [];

    // Build a map of variable defaults
    const variableDefaults = new Map<string, string>();
    for (const v of templateVariables) {
      if (v.defaultValue !== undefined) {
        variableDefaults.set(v.name, v.defaultValue);
      }
    }

    // Find all variable placeholders in content
    const variablePattern = /\{\{(\w+)\}\}/g;
    const foundVariables = new Set<string>();

    let match;
    while ((match = variablePattern.exec(content)) !== null) {
      foundVariables.add(match[1]);
    }

    // Render the template
    let renderedContent = content;

    for (const varName of foundVariables) {
      const value = providedVariables[varName] ?? variableDefaults.get(varName);

      if (value !== undefined) {
        // Replace all occurrences of this variable
        const varPattern = new RegExp(`\\{\\{${varName}\\}\\}`, 'g');
        renderedContent = renderedContent.replace(varPattern, value);
        usedVariables.push(varName);
      } else {
        // Variable not provided and no default
        const templateVar = templateVariables.find((v) => v.name === varName);
        if (templateVar?.required !== false) {
          missingVariables.push(varName);
        }
      }
    }

    return {
      renderedContent,
      missingVariables,
      usedVariables,
    };
  }

  /**
   * Render a template by ID with variables
   */
  async renderById(
    tenantId: string,
    templateId: string,
    variables: Record<string, string>,
  ): Promise<{
    template: MessageTemplateResponse;
    renderedContent: string;
    missingVariables: string[];
  }> {
    const template = await this.findOne(tenantId, templateId);

    const { renderedContent, missingVariables } = this.renderTemplate(
      template.content,
      template.variables,
      variables,
    );

    if (missingVariables.length > 0) {
      throw new BadRequestException(`Missing required variables: ${missingVariables.join(', ')}`);
    }

    return {
      template,
      renderedContent,
      missingVariables,
    };
  }

  /**
   * Seed pre-built templates for a tenant
   */
  async seedPreBuiltTemplates(tenantId: string): Promise<MessageTemplateResponse[]> {
    this.logger.log(`Seeding pre-built templates for tenant ${tenantId}`);

    const createdTemplates: MessageTemplateResponse[] = [];

    for (const preBuilt of PRE_BUILT_TEMPLATES) {
      // Check if template with same name exists
      const existing = await this.prisma.messageTemplate.findFirst({
        where: {
          tenantId,
          name: preBuilt.name,
        },
      });

      if (!existing) {
        const template = await this.create(tenantId, {
          name: preBuilt.name,
          description: preBuilt.description,
          category: preBuilt.category,
          content: preBuilt.content,
          variables: preBuilt.variables,
          active: true,
        });
        createdTemplates.push(template);
      }
    }

    this.logger.log(`Seeded ${createdTemplates.length} templates for tenant ${tenantId}`);

    return createdTemplates;
  }

  /**
   * Get list of pre-built template definitions (without creating them)
   */
  getPreBuiltTemplateDefinitions(): PreBuiltTemplate[] {
    return PRE_BUILT_TEMPLATES;
  }

  /**
   * Validate that template content variables match declared variables
   */
  private validateTemplateVariables(content: string, variables: TemplateVariableDto[]): void {
    const variablePattern = /\{\{(\w+)\}\}/g;
    const contentVariables = new Set<string>();

    let match;
    while ((match = variablePattern.exec(content)) !== null) {
      contentVariables.add(match[1]);
    }

    const declaredVariables = new Set(variables.map((v) => v.name));

    // Check for undeclared variables in content
    const undeclaredVariables: string[] = [];
    for (const varName of contentVariables) {
      if (!declaredVariables.has(varName)) {
        undeclaredVariables.push(varName);
      }
    }

    if (undeclaredVariables.length > 0) {
      throw new BadRequestException(
        `Template content contains undeclared variables: ${undeclaredVariables.join(', ')}. ` +
          `Please add these to the variables array or remove them from the content.`,
      );
    }

    // Warn about unused declared variables (just log, don't throw)
    for (const varDef of variables) {
      if (!contentVariables.has(varDef.name)) {
        this.logger.warn(`Variable "${varDef.name}" is declared but not used in template content`);
      }
    }
  }

  /**
   * Map database record to response interface
   */
  private mapToResponse(template: {
    id: string;
    tenantId: string;
    name: string;
    description: string | null;
    category: string;
    content: string;
    variables: Prisma.JsonValue;
    active: boolean;
    metadata: Prisma.JsonValue;
    createdAt: Date;
    updatedAt: Date;
  }): MessageTemplateResponse {
    return {
      id: template.id,
      tenantId: template.tenantId,
      name: template.name,
      description: template.description,
      category: template.category as TemplateCategory,
      content: template.content,
      variables: (template.variables as unknown as TemplateVariableDto[]) || [],
      active: template.active,
      metadata: (template.metadata as Record<string, unknown>) || {},
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }
}
