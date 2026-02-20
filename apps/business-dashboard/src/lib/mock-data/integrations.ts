/**
 * Mock integration data for demo mode
 */

export interface Integration {
  id: string;
  name: string;
  type: string;
  description: string;
  icon: string;
  connected: boolean;
  status: 'active' | 'inactive' | 'error' | 'pending';
  lastSyncAt: string | null;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AvailableIntegration {
  id: string;
  name: string;
  type: string;
  description: string;
  icon: string;
  category: 'calendar' | 'crm' | 'communication' | 'payment' | 'analytics' | 'automation';
  features: string[];
  setupComplexity: 'easy' | 'medium' | 'advanced';
}

export function getMockIntegrations(): Integration[] {
  return [
    {
      id: 'int-1',
      name: 'Google Calendar',
      type: 'calendar',
      description: 'Sync appointments with Google Calendar',
      icon: 'google-calendar',
      connected: true,
      status: 'active',
      lastSyncAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      config: { calendarId: 'primary', autoSync: true },
      createdAt: '2025-06-01T00:00:00Z',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'int-2',
      name: 'Stripe',
      type: 'payment',
      description: 'Process payments via Stripe',
      icon: 'stripe',
      connected: true,
      status: 'active',
      lastSyncAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      config: { liveMode: true, webhookEnabled: true },
      createdAt: '2025-06-15T00:00:00Z',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'int-3',
      name: 'Twilio',
      type: 'communication',
      description: 'SMS and voice communication',
      icon: 'twilio',
      connected: true,
      status: 'active',
      lastSyncAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
      config: { smsEnabled: true, voiceEnabled: true },
      createdAt: '2025-07-01T00:00:00Z',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'int-4',
      name: 'Slack',
      type: 'communication',
      description: 'Team notifications and alerts',
      icon: 'slack',
      connected: false,
      status: 'inactive',
      lastSyncAt: null,
      config: {},
      createdAt: '2025-08-01T00:00:00Z',
      updatedAt: '2025-08-01T00:00:00Z',
    },
    {
      id: 'int-5',
      name: 'Salesforce',
      type: 'crm',
      description: 'CRM integration for customer data',
      icon: 'salesforce',
      connected: true,
      status: 'error',
      lastSyncAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      config: { instanceUrl: 'https://company.salesforce.com' },
      createdAt: '2025-09-01T00:00:00Z',
      updatedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
}

export function getAvailableIntegrations(): AvailableIntegration[] {
  return [
    {
      id: 'avail-1',
      name: 'Google Calendar',
      type: 'calendar',
      description: 'Sync appointments with Google Calendar',
      icon: 'google-calendar',
      category: 'calendar',
      features: ['Two-way sync', 'Automatic updates', 'Multiple calendars'],
      setupComplexity: 'easy',
    },
    {
      id: 'avail-2',
      name: 'Microsoft Outlook',
      type: 'calendar',
      description: 'Sync with Outlook Calendar',
      icon: 'outlook',
      category: 'calendar',
      features: ['Two-way sync', 'Office 365 integration', 'Teams integration'],
      setupComplexity: 'medium',
    },
    {
      id: 'avail-3',
      name: 'Stripe',
      type: 'payment',
      description: 'Accept payments with Stripe',
      icon: 'stripe',
      category: 'payment',
      features: ['Card payments', 'Recurring billing', 'Refunds'],
      setupComplexity: 'easy',
    },
    {
      id: 'avail-4',
      name: 'Square',
      type: 'payment',
      description: 'Process payments with Square',
      icon: 'square',
      category: 'payment',
      features: ['POS integration', 'Invoicing', 'Reporting'],
      setupComplexity: 'easy',
    },
    {
      id: 'avail-5',
      name: 'Twilio',
      type: 'communication',
      description: 'SMS and voice capabilities',
      icon: 'twilio',
      category: 'communication',
      features: ['SMS notifications', 'Voice calls', 'WhatsApp'],
      setupComplexity: 'medium',
    },
    {
      id: 'avail-6',
      name: 'Slack',
      type: 'communication',
      description: 'Team collaboration and notifications',
      icon: 'slack',
      category: 'communication',
      features: ['Channel notifications', 'Direct messages', 'Commands'],
      setupComplexity: 'easy',
    },
    {
      id: 'avail-7',
      name: 'Salesforce',
      type: 'crm',
      description: 'Enterprise CRM integration',
      icon: 'salesforce',
      category: 'crm',
      features: ['Contact sync', 'Lead management', 'Custom objects'],
      setupComplexity: 'advanced',
    },
    {
      id: 'avail-8',
      name: 'HubSpot',
      type: 'crm',
      description: 'Marketing and CRM platform',
      icon: 'hubspot',
      category: 'crm',
      features: ['Contact sync', 'Email marketing', 'Analytics'],
      setupComplexity: 'medium',
    },
    {
      id: 'avail-9',
      name: 'Zapier',
      type: 'automation',
      description: 'Connect with 3000+ apps',
      icon: 'zapier',
      category: 'automation',
      features: ['Custom workflows', 'Triggers', 'Actions'],
      setupComplexity: 'easy',
    },
    {
      id: 'avail-10',
      name: 'Google Analytics',
      type: 'analytics',
      description: 'Website and app analytics',
      icon: 'google-analytics',
      category: 'analytics',
      features: ['Traffic analysis', 'Conversion tracking', 'Custom reports'],
      setupComplexity: 'easy',
    },
  ];
}

export interface Webhook {
  id: string;
  name: string;
  url: string;
  events: string[];
  active: boolean;
  secret: string;
  createdAt: string;
  updatedAt: string;
  lastTriggeredAt: string | null;
  successCount: number;
  failureCount: number;
}

export function getMockWebhooks(): Webhook[] {
  return [
    {
      id: 'webhook-1',
      name: 'New Appointment Notification',
      url: 'https://api.example.com/webhooks/appointments',
      events: ['appointment.created', 'appointment.updated'],
      active: true,
      secret: 'whsec_demo123456789',
      createdAt: '2025-06-01T00:00:00Z',
      updatedAt: new Date().toISOString(),
      lastTriggeredAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      successCount: 245,
      failureCount: 3,
    },
    {
      id: 'webhook-2',
      name: 'Customer CRM Sync',
      url: 'https://crm.example.com/webhooks/customers',
      events: ['customer.created', 'customer.updated'],
      active: true,
      secret: 'whsec_demo987654321',
      createdAt: '2025-07-15T00:00:00Z',
      updatedAt: new Date().toISOString(),
      lastTriggeredAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      successCount: 189,
      failureCount: 0,
    },
    {
      id: 'webhook-3',
      name: 'Lead Score Update',
      url: 'https://marketing.example.com/webhooks/leads',
      events: ['lead.created', 'lead.score_updated'],
      active: false,
      secret: 'whsec_demo456789123',
      createdAt: '2025-09-01T00:00:00Z',
      updatedAt: '2025-11-15T00:00:00Z',
      lastTriggeredAt: '2025-11-15T00:00:00Z',
      successCount: 67,
      failureCount: 12,
    },
  ];
}

export interface IntegrationStats {
  total: number;
  connected: number;
  active: number;
  errored: number;
  webhooksActive: number;
  webhooksTotal: number;
}

export function calculateIntegrationStats(
  integrations: Integration[],
  webhooks: Webhook[]
): IntegrationStats {
  return {
    total: integrations.length,
    connected: integrations.filter((i) => i.connected).length,
    active: integrations.filter((i) => i.status === 'active').length,
    errored: integrations.filter((i) => i.status === 'error').length,
    webhooksActive: webhooks.filter((w) => w.active).length,
    webhooksTotal: webhooks.length,
  };
}
