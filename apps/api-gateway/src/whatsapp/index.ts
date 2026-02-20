// Module
export { WhatsAppModule } from './whatsapp.module.js';

// Services
export { WhatsAppService, type WhatsAppInboundMessage } from './whatsapp.service.js';
export { WhatsAppConversationService, type ConversationState } from './whatsapp-conversation.service.js';

// Takeover submodule
export {
  TakeoverService,
  TakeoverController,
  InitiateTakeoverDto,
  SendHumanMessageDto,
  type TakeoverResponse,
  type ActiveTakeoverListResponse,
  type MessageSentResponse,
  type MessageHistoryItem,
  type MessageHistoryResponse,
} from './takeover/index.js';
