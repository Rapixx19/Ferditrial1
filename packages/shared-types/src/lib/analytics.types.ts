// =============================================================================
// STATISTICS & ANALYTICS
// =============================================================================

export interface CallStats {
  totalCalls: number;
  totalDurationSeconds: number;
  averageDurationSeconds: number;
  callsByDirection: {
    inbound: number;
    outbound: number;
  };
  callsByOutcome: Record<string, number>;
  callsByIntent: Record<string, number>;
  totalCost: number;
}

export interface MessageStats {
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

export interface LeadStats {
  total: number;
  byStatus: Record<string, number>;
  byStage: Array<{
    stageId: string;
    stageName: string;
    count: number;
    value: number;
  }>;
  bySource: Record<string, number>;
  avgScore: number;
  totalValue: number;
  wonValue: number;
  lostValue: number;
  conversionRate: number;
}

export interface DashboardStats {
  customers: {
    total: number;
    newThisMonth: number;
    vipCount: number;
  };
  appointments: {
    total: number;
    todayCount: number;
    upcomingCount: number;
    completedThisMonth: number;
  };
  calls: CallStats;
  messages: MessageStats;
  leads: LeadStats;
}
