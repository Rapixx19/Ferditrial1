/**
 * Mock customer data for demo mode
 */

import type { Customer, CustomerContext } from '@/types';

export interface MockCustomerWithDetails extends Customer {
  displayName: string;
  lastContactDate: Date | null;
  daysSinceLastContact: number | null;
}

export function getMockCustomers(): MockCustomerWithDetails[] {
  return [
    {
      id: 'cust-1',
      tenantId: 'tenant-1',
      phone: '+1 (555) 123-4567',
      email: 'sarah.johnson@example.com',
      name: 'Sarah Johnson',
      languagePreference: 'en',
      preferences: {},
      tags: ['Premium', 'Loyal'],
      vip: true,
      blacklisted: false,
      createdAt: '2025-06-15T08:00:00Z',
      updatedAt: '2026-01-19T10:30:00Z',
      displayName: 'Sarah Johnson',
      lastContactDate: new Date('2026-01-19T10:30:00Z'),
      daysSinceLastContact: 0,
    },
    {
      id: 'cust-2',
      tenantId: 'tenant-1',
      phone: '+1 (555) 234-5678',
      email: 'michael.chen@example.com',
      name: 'Michael Chen',
      languagePreference: 'en',
      preferences: {},
      tags: ['New Lead'],
      vip: false,
      blacklisted: false,
      createdAt: '2026-01-10T12:00:00Z',
      updatedAt: '2026-01-18T14:45:00Z',
      displayName: 'Michael Chen',
      lastContactDate: new Date('2026-01-18T14:45:00Z'),
      daysSinceLastContact: 1,
    },
    {
      id: 'cust-3',
      tenantId: 'tenant-1',
      phone: '+1 (555) 345-6789',
      email: 'emily.davis@example.com',
      name: 'Emily Davis',
      languagePreference: 'en',
      preferences: {},
      tags: ['VIP', 'Corporate'],
      vip: true,
      blacklisted: false,
      createdAt: '2024-11-20T10:00:00Z',
      updatedAt: '2026-01-17T09:15:00Z',
      displayName: 'Emily Davis',
      lastContactDate: new Date('2026-01-17T09:15:00Z'),
      daysSinceLastContact: 2,
    },
    {
      id: 'cust-4',
      tenantId: 'tenant-1',
      phone: '+1 (555) 456-7890',
      email: 'james.wilson@example.com',
      name: 'James Wilson',
      languagePreference: 'en',
      preferences: {},
      tags: ['Returning'],
      vip: false,
      blacklisted: false,
      createdAt: '2025-08-05T14:00:00Z',
      updatedAt: '2026-01-15T16:20:00Z',
      displayName: 'James Wilson',
      lastContactDate: new Date('2026-01-15T16:20:00Z'),
      daysSinceLastContact: 4,
    },
    {
      id: 'cust-5',
      tenantId: 'tenant-1',
      phone: '+1 (555) 567-8901',
      email: 'lisa.anderson@example.com',
      name: 'Lisa Anderson',
      languagePreference: 'en',
      preferences: {},
      tags: [],
      vip: false,
      blacklisted: true,
      createdAt: '2025-03-12T09:00:00Z',
      updatedAt: '2026-01-10T11:00:00Z',
      displayName: 'Lisa Anderson',
      lastContactDate: new Date('2026-01-10T11:00:00Z'),
      daysSinceLastContact: 9,
    },
    {
      id: 'cust-6',
      tenantId: 'tenant-1',
      phone: '+1 (555) 678-9012',
      email: 'david.martinez@example.com',
      name: 'David Martinez',
      languagePreference: 'es',
      preferences: {},
      tags: ['Premium', 'Enterprise'],
      vip: true,
      blacklisted: false,
      createdAt: '2025-01-22T11:00:00Z',
      updatedAt: '2026-01-19T08:00:00Z',
      displayName: 'David Martinez',
      lastContactDate: new Date('2026-01-19T08:00:00Z'),
      daysSinceLastContact: 0,
    },
    {
      id: 'cust-7',
      tenantId: 'tenant-1',
      phone: '+1 (555) 789-0123',
      email: 'jennifer.brown@example.com',
      name: 'Jennifer Brown',
      languagePreference: 'en',
      preferences: {},
      tags: ['New Lead'],
      vip: false,
      blacklisted: false,
      createdAt: '2026-01-08T15:00:00Z',
      updatedAt: '2026-01-16T13:30:00Z',
      displayName: 'Jennifer Brown',
      lastContactDate: new Date('2026-01-16T13:30:00Z'),
      daysSinceLastContact: 3,
    },
    {
      id: 'cust-8',
      tenantId: 'tenant-1',
      phone: '+1 (555) 890-1234',
      email: 'robert.taylor@example.com',
      name: 'Robert Taylor',
      languagePreference: 'en',
      preferences: {},
      tags: ['Inactive'],
      vip: false,
      blacklisted: false,
      createdAt: '2025-05-30T08:00:00Z',
      updatedAt: '2025-12-20T10:00:00Z',
      displayName: 'Robert Taylor',
      lastContactDate: new Date('2025-12-20T10:00:00Z'),
      daysSinceLastContact: 30,
    },
    {
      id: 'cust-9',
      tenantId: 'tenant-1',
      phone: '+1 (555) 901-2345',
      email: 'amanda.garcia@example.com',
      name: 'Amanda Garcia',
      languagePreference: 'en',
      preferences: {},
      tags: ['VIP', 'Loyal'],
      vip: true,
      blacklisted: false,
      createdAt: '2024-09-10T13:00:00Z',
      updatedAt: '2026-01-18T17:00:00Z',
      displayName: 'Amanda Garcia',
      lastContactDate: new Date('2026-01-18T17:00:00Z'),
      daysSinceLastContact: 1,
    },
    {
      id: 'cust-10',
      tenantId: 'tenant-1',
      phone: '+1 (555) 012-3456',
      email: 'christopher.lee@example.com',
      name: 'Christopher Lee',
      languagePreference: 'en',
      preferences: {},
      tags: ['Returning'],
      vip: false,
      blacklisted: false,
      createdAt: '2025-07-18T16:00:00Z',
      updatedAt: '2026-01-14T09:45:00Z',
      displayName: 'Christopher Lee',
      lastContactDate: new Date('2026-01-14T09:45:00Z'),
      daysSinceLastContact: 5,
    },
    {
      id: 'cust-11',
      tenantId: 'tenant-1',
      phone: '+1 (555) 111-2222',
      email: 'michelle.white@example.com',
      name: 'Michelle White',
      languagePreference: 'en',
      preferences: {},
      tags: ['New Lead'],
      vip: false,
      blacklisted: false,
      createdAt: '2026-01-05T10:00:00Z',
      updatedAt: '2026-01-12T11:30:00Z',
      displayName: 'Michelle White',
      lastContactDate: new Date('2026-01-12T11:30:00Z'),
      daysSinceLastContact: 7,
    },
    {
      id: 'cust-12',
      tenantId: 'tenant-1',
      phone: '+1 (555) 222-3333',
      email: 'daniel.harris@example.com',
      name: 'Daniel Harris',
      languagePreference: 'en',
      preferences: {},
      tags: ['Premium'],
      vip: true,
      blacklisted: false,
      createdAt: '2025-04-25T12:00:00Z',
      updatedAt: '2026-01-19T15:00:00Z',
      displayName: 'Daniel Harris',
      lastContactDate: new Date('2026-01-19T15:00:00Z'),
      daysSinceLastContact: 0,
    },
  ];
}

export function getMockCustomerContext(customerId: string): CustomerContext {
  const customer = getMockCustomers().find((c) => c.id === customerId);
  return {
    id: `ctx-${customerId}`,
    tenantId: 'tenant-1',
    customerId,
    activeConversation: Math.random() > 0.7,
    currentChannel: Math.random() > 0.5 ? 'whatsapp' : null,
    currentIntent: null,
    currentSentiment: 'neutral',
    currentEntities: {},
    awaitingInput: null,
    totalCalls: Math.floor(Math.random() * 10),
    totalMessages: Math.floor(Math.random() * 50),
    totalBookings: Math.floor(Math.random() * 5),
    lastContactAt: customer?.updatedAt || new Date().toISOString(),
    preferredChannel: 'whatsapp',
    conversationHistory: [],
    reminderPreferences: {},
    needsFollowUp: Math.random() > 0.8,
    followUpReason: null,
    followUpDeadline: null,
    lastSyncedAt: new Date().toISOString(),
    cacheVersion: 1,
    createdAt: customer?.createdAt || new Date().toISOString(),
    updatedAt: customer?.updatedAt || new Date().toISOString(),
  };
}

export interface CustomerStats {
  total: number;
  vip: number;
  newThisMonth: number;
  blacklisted: number;
  activeConversations: number;
  tagCounts: Record<string, number>;
}

export function calculateCustomerStats(customers: MockCustomerWithDetails[]): CustomerStats {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const tagCounts: Record<string, number> = {};
  customers.forEach((c) => {
    c.tags.forEach((tag) => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  });

  return {
    total: customers.length,
    vip: customers.filter((c) => c.vip).length,
    newThisMonth: customers.filter((c) => new Date(c.createdAt) >= startOfMonth).length,
    blacklisted: customers.filter((c) => c.blacklisted).length,
    activeConversations: Math.floor(customers.filter((c) => !c.blacklisted).length * 0.3),
    tagCounts,
  };
}
