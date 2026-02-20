// Module
export { MessagingModule } from './messaging.module.js';

// Services
export { MessagingService } from './messaging.service.js';
export { MessageTemplatesService } from './message-templates.service.js';

// Controller
export { MessagingController } from './messaging.controller.js';
export { MessageTemplatesController } from './message-templates.controller.js';

// DTOs
export {
  TemplateCategory,
  TemplateVariableDto,
  CreateMessageTemplateDto,
  UpdateMessageTemplateDto,
  SendWhatsAppTemplateDto,
  PreviewTemplateDto,
  type MessageTemplateResponse,
  type MessageTemplateListResponse,
  type TemplatePreviewResponse,
  type SendTemplateResult,
} from './dto/index.js';
