export interface MessageResponse {
  id: string;
  tenantId: string;
  customerId: string | null;
  interactionId: string | null;
  channel: string | null;
  direction: string | null;
  content: string | null;
  status: string | null;
  externalMessageId: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface MessageListResponse {
  data: MessageResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface MessageStatsResponse {
  totalMessages: number;
  messagesByChannel: {
    whatsapp: number;
    sms: number;
    email: number;
  };
  messagesByDirection: {
    inbound: number;
    outbound: number;
  };
  messagesByStatus: Record<string, number>;
}
