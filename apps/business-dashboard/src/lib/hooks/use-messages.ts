'use client';

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { messagesApi } from '../api/messages';
import { customersApi } from '../api/customers';
import { useTenantId } from './use-auth';
import type { MessageChannel, MessageDirection, MessageStatus, Customer, MessageFilters } from '@/types';

// Check if demo mode is enabled
const isDemoMode = (): boolean => {
  return process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
};

// =============================================================================
// TYPES
// =============================================================================

export interface ConversationCustomer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  avatar?: string;
}

export interface ConversationMessage {
  id: string;
  content: string;
  direction: MessageDirection;
  channel: MessageChannel;
  status: MessageStatus;
  isAiResponse: boolean;
  createdAt: string;
}

export interface Conversation {
  id: string;
  customer: ConversationCustomer;
  channel: MessageChannel;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  messages: ConversationMessage[];
}

export interface MessagesFilterState {
  search: string;
  channel: 'all' | MessageChannel;
}

export interface MessagesStatsData {
  total: number;
  unread: number;
  byChannel: {
    whatsapp: number;
    sms: number;
    email: number;
  };
}

export interface SendMessageInput {
  conversationId: string;
  content: string;
  channel: MessageChannel;
}

// =============================================================================
// MOCK DATA
// =============================================================================

const mockCustomers: ConversationCustomer[] = [
  {
    id: 'cust-1',
    name: 'Sarah Johnson',
    phone: '+1 (555) 123-4567',
    email: 'sarah.johnson@example.com',
  },
  {
    id: 'cust-2',
    name: 'Michael Chen',
    phone: '+1 (555) 234-5678',
    email: 'michael.chen@example.com',
  },
  {
    id: 'cust-3',
    name: 'Emily Davis',
    phone: '+1 (555) 345-6789',
    email: 'emily.davis@example.com',
  },
  {
    id: 'cust-4',
    name: 'James Wilson',
    phone: '+1 (555) 456-7890',
    email: 'james.wilson@example.com',
  },
  {
    id: 'cust-5',
    name: 'Lisa Anderson',
    phone: '+1 (555) 567-8901',
    email: 'lisa.anderson@example.com',
  },
  {
    id: 'cust-6',
    name: 'David Martinez',
    phone: '+1 (555) 678-9012',
    email: 'david.martinez@example.com',
  },
];

function getMockConversations(): Conversation[] {
  return [
    {
      id: 'conv-1',
      customer: mockCustomers[0],
      channel: 'whatsapp',
      lastMessage: 'Perfect, see you tomorrow at 2pm!',
      lastMessageAt: '2026-01-20T09:30:00Z',
      unreadCount: 2,
      messages: [
        {
          id: 'msg-1',
          content: 'Hi! I would like to reschedule my appointment.',
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-20T09:00:00Z',
        },
        {
          id: 'msg-2',
          content: "Hello Sarah! I'd be happy to help you reschedule. What date and time works best for you?",
          direction: 'outbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: true,
          createdAt: '2026-01-20T09:01:00Z',
        },
        {
          id: 'msg-3',
          content: 'How about tomorrow at 2pm?',
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-20T09:15:00Z',
        },
        {
          id: 'msg-4',
          content: "Great choice! I've rescheduled your appointment for tomorrow, January 21st at 2:00 PM. You'll receive a confirmation email shortly. Is there anything else I can help you with?",
          direction: 'outbound',
          channel: 'whatsapp',
          status: 'delivered',
          isAiResponse: true,
          createdAt: '2026-01-20T09:16:00Z',
        },
        {
          id: 'msg-5',
          content: 'Perfect, see you tomorrow at 2pm!',
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'delivered',
          isAiResponse: false,
          createdAt: '2026-01-20T09:30:00Z',
        },
      ],
    },
    {
      id: 'conv-2',
      customer: mockCustomers[1],
      channel: 'sms',
      lastMessage: 'Thank you for the quick response!',
      lastMessageAt: '2026-01-20T08:45:00Z',
      unreadCount: 0,
      messages: [
        {
          id: 'msg-6',
          content: 'What are your business hours?',
          direction: 'inbound',
          channel: 'sms',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-20T08:30:00Z',
        },
        {
          id: 'msg-7',
          content: 'Hi Michael! Our business hours are Monday-Friday 9AM-6PM, and Saturday 10AM-4PM. We are closed on Sundays. Would you like to schedule an appointment?',
          direction: 'outbound',
          channel: 'sms',
          status: 'read',
          isAiResponse: true,
          createdAt: '2026-01-20T08:31:00Z',
        },
        {
          id: 'msg-8',
          content: 'Thank you for the quick response!',
          direction: 'inbound',
          channel: 'sms',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-20T08:45:00Z',
        },
      ],
    },
    {
      id: 'conv-3',
      customer: mockCustomers[2],
      channel: 'whatsapp',
      lastMessage: "I'll think about it and get back to you.",
      lastMessageAt: '2026-01-19T16:20:00Z',
      unreadCount: 0,
      messages: [
        {
          id: 'msg-9',
          content: 'Do you offer any discounts for new customers?',
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-19T16:00:00Z',
        },
        {
          id: 'msg-10',
          content: 'Hi Emily! Yes, we offer a 20% discount for first-time customers. This applies to all our services. Would you like me to tell you more about our services or help you book an appointment?',
          direction: 'outbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: true,
          createdAt: '2026-01-19T16:01:00Z',
        },
        {
          id: 'msg-11',
          content: 'That sounds great! What services do you offer?',
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-19T16:10:00Z',
        },
        {
          id: 'msg-12',
          content: 'We offer a wide range of services including:\n\n1. Basic Consultation - $50 (30 min)\n2. Premium Package - $120 (60 min)\n3. Full Service - $200 (90 min)\n\nAll services include a complimentary follow-up session. Would you like to book any of these?',
          direction: 'outbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-19T16:12:00Z',
        },
        {
          id: 'msg-13',
          content: "I'll think about it and get back to you.",
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-19T16:20:00Z',
        },
      ],
    },
    {
      id: 'conv-4',
      customer: mockCustomers[3],
      channel: 'sms',
      lastMessage: 'Can I cancel my appointment for Friday?',
      lastMessageAt: '2026-01-19T14:00:00Z',
      unreadCount: 1,
      messages: [
        {
          id: 'msg-14',
          content: 'Can I cancel my appointment for Friday?',
          direction: 'inbound',
          channel: 'sms',
          status: 'delivered',
          isAiResponse: false,
          createdAt: '2026-01-19T14:00:00Z',
        },
      ],
    },
    {
      id: 'conv-5',
      customer: mockCustomers[4],
      channel: 'whatsapp',
      lastMessage: "You're welcome! Have a great day!",
      lastMessageAt: '2026-01-18T11:30:00Z',
      unreadCount: 0,
      messages: [
        {
          id: 'msg-15',
          content: 'Thanks for the reminder about my appointment!',
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-18T11:00:00Z',
        },
        {
          id: 'msg-16',
          content: "You're welcome, Lisa! We look forward to seeing you. If you need to reschedule or have any questions, feel free to message us anytime.",
          direction: 'outbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: true,
          createdAt: '2026-01-18T11:01:00Z',
        },
        {
          id: 'msg-17',
          content: 'Thank you so much!',
          direction: 'inbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-18T11:15:00Z',
        },
        {
          id: 'msg-18',
          content: "You're welcome! Have a great day!",
          direction: 'outbound',
          channel: 'whatsapp',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-18T11:30:00Z',
        },
      ],
    },
    {
      id: 'conv-6',
      customer: mockCustomers[5],
      channel: 'sms',
      lastMessage: 'Is parking available at your location?',
      lastMessageAt: '2026-01-15T10:00:00Z',
      unreadCount: 0,
      messages: [
        {
          id: 'msg-19',
          content: 'Is parking available at your location?',
          direction: 'inbound',
          channel: 'sms',
          status: 'read',
          isAiResponse: false,
          createdAt: '2026-01-15T10:00:00Z',
        },
        {
          id: 'msg-20',
          content: 'Yes David! We have free parking available in the lot behind our building. There are also street parking options available. See you soon!',
          direction: 'outbound',
          channel: 'sms',
          status: 'read',
          isAiResponse: true,
          createdAt: '2026-01-15T10:02:00Z',
        },
      ],
    },
  ];
}

// =============================================================================
// HOOK STATE
// =============================================================================

interface UseMessagesState {
  conversations: Conversation[];
  stats: MessagesStatsData;
  isLoading: boolean;
  isSending: boolean;
  error: Error | null;
}

interface UseMessagesOptions {
  autoRefresh?: boolean;
  refreshInterval?: number;
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useMessages(options: UseMessagesOptions = {}) {
  const tenantId = useTenantId();
  const { autoRefresh = false, refreshInterval = 30000 } = options;

  // Filter state
  const [filters, setFilters] = useState<MessagesFilterState>({
    search: '',
    channel: 'all',
  });

  // Data state
  const [state, setState] = useState<UseMessagesState>({
    conversations: [],
    stats: { total: 0, unread: 0, byChannel: { whatsapp: 0, sms: 0, email: 0 } },
    isLoading: true,
    isSending: false,
    error: null,
  });

  // Customer cache for enriching message data
  const customerCacheRef = useRef<Map<string, Customer>>(new Map());

  // Fetch conversations from API
  const fetchConversations = useCallback(async () => {
    const useMockData = !tenantId || isDemoMode();

    if (useMockData) {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      // Simulate loading delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      let conversations = getMockConversations();

      // Apply filters client-side for mock data
      if (filters.channel !== 'all') {
        conversations = conversations.filter((c) => c.channel === filters.channel);
      }

      if (filters.search) {
        const query = filters.search.toLowerCase();
        conversations = conversations.filter(
          (c) =>
            c.customer.name.toLowerCase().includes(query) ||
            c.customer.phone?.includes(query) ||
            c.lastMessage.toLowerCase().includes(query)
        );
      }

      // Sort by most recent
      conversations.sort(
        (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );

      // Calculate stats
      const allConversations = getMockConversations();
      const total = allConversations.length;
      const unread = allConversations.reduce((sum, c) => sum + c.unreadCount, 0);
      const whatsapp = allConversations.filter((c) => c.channel === 'whatsapp').length;
      const sms = allConversations.filter((c) => c.channel === 'sms').length;
      const email = allConversations.filter((c) => c.channel === 'email').length;

      setState({
        conversations,
        stats: { total, unread, byChannel: { whatsapp, sms, email } },
        isLoading: false,
        isSending: false,
        error: null,
      });

      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // Build API filters
      const apiFilters: MessageFilters = {
        limit: 100,
        ...(filters.channel !== 'all' && { channel: filters.channel }),
      };

      // Fetch messages
      const response = await messagesApi.list(tenantId, apiFilters);
      const messages = response.data || [];

      // Group messages by customer to create conversations
      const conversationMap = new Map<string, Conversation>();

      for (const message of messages) {
        if (!message.customerId) continue;

        const key = `${message.customerId}-${message.channel}`;

        if (!conversationMap.has(key)) {
          // Fetch customer data if not in cache
          let customer: Customer | undefined = customerCacheRef.current.get(message.customerId);
          if (!customer) {
            try {
              customer = await customersApi.get(tenantId, message.customerId);
              customerCacheRef.current.set(message.customerId!, customer!);
            } catch {
              // Create placeholder customer
              customer = {
                id: message.customerId,
                tenantId,
                name: 'Unknown Customer',
                phone: null,
                email: null,
                languagePreference: 'en',
                preferences: {},
                tags: [],
                vip: false,
                blacklisted: false,
                createdAt: message.createdAt,
                updatedAt: message.createdAt,
              };
            }
          }

          conversationMap.set(key, {
            id: key,
            customer: {
              id: customer.id,
              name: customer.name || 'Unknown',
              phone: customer.phone,
              email: customer.email,
            },
            channel: message.channel || 'sms',
            lastMessage: message.content || '',
            lastMessageAt: message.createdAt,
            unreadCount: 0,
            messages: [],
          });
        }

        const conversation = conversationMap.get(key)!;
        conversation.messages.push({
          id: message.id,
          content: message.content || '',
          direction: message.direction || 'inbound',
          channel: message.channel || 'sms',
          status: message.status || 'delivered',
          isAiResponse: message.metadata?.isAiResponse === true,
          createdAt: message.createdAt,
        });

        // Update last message if this is more recent
        if (new Date(message.createdAt) > new Date(conversation.lastMessageAt)) {
          conversation.lastMessage = message.content || '';
          conversation.lastMessageAt = message.createdAt;
        }

        // Count unread (inbound messages not marked as read)
        if (message.direction === 'inbound' && message.status !== 'read') {
          conversation.unreadCount++;
        }
      }

      // Convert to array and sort by most recent
      let conversations = Array.from(conversationMap.values());

      // Sort messages within each conversation by date
      conversations.forEach((conv) => {
        conv.messages.sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      });

      // Apply search filter
      if (filters.search) {
        const query = filters.search.toLowerCase();
        conversations = conversations.filter(
          (c) =>
            c.customer.name.toLowerCase().includes(query) ||
            c.customer.phone?.includes(query) ||
            c.lastMessage.toLowerCase().includes(query)
        );
      }

      // Sort conversations by most recent
      conversations.sort(
        (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );

      // Calculate stats
      const total = conversations.length;
      const unread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
      const whatsapp = conversations.filter((c) => c.channel === 'whatsapp').length;
      const sms = conversations.filter((c) => c.channel === 'sms').length;
      const email = conversations.filter((c) => c.channel === 'email').length;

      setState({
        conversations,
        stats: { total, unread, byChannel: { whatsapp, sms, email } },
        isLoading: false,
        isSending: false,
        error: null,
      });
    } catch (err) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err : new Error('Failed to fetch messages'),
      }));
    }
  }, [tenantId, filters]);

  // Send a message
  const sendMessage = useCallback(
    async (input: SendMessageInput): Promise<ConversationMessage | null> => {
      const useMockData = !tenantId || isDemoMode();

      setState((prev) => ({ ...prev, isSending: true }));

      try {
        if (useMockData) {
          // Simulate API call delay
          await new Promise((resolve) => setTimeout(resolve, 300));

          const newMessage: ConversationMessage = {
            id: `msg-${Date.now()}`,
            content: input.content,
            direction: 'outbound',
            channel: input.channel,
            status: 'sent',
            isAiResponse: false,
            createdAt: new Date().toISOString(),
          };

          // Update local state
          setState((prev) => ({
            ...prev,
            isSending: false,
            conversations: prev.conversations.map((conv) =>
              conv.id === input.conversationId
                ? {
                    ...conv,
                    messages: [...conv.messages, newMessage],
                    lastMessage: newMessage.content,
                    lastMessageAt: newMessage.createdAt,
                  }
                : conv
            ),
          }));

          return newMessage;
        }

        // Extract customer ID from conversation ID (format: "customerId-channel")
        const lastDash = input.conversationId.lastIndexOf('-');
        const customerId = input.conversationId.substring(0, lastDash);

        // Call API to send message
        const response = await messagesApi.send(tenantId, {
          customerId,
          channel: input.channel,
          content: input.content,
        });

        const newMessage: ConversationMessage = {
          id: response.id,
          content: response.content || input.content,
          direction: 'outbound',
          channel: input.channel,
          status: response.status || 'sent',
          isAiResponse: false,
          createdAt: response.createdAt || new Date().toISOString(),
        };

        // Update local state
        setState((prev) => ({
          ...prev,
          isSending: false,
          conversations: prev.conversations.map((conv) =>
            conv.id === input.conversationId
              ? {
                  ...conv,
                  messages: [...conv.messages, newMessage],
                  lastMessage: newMessage.content,
                  lastMessageAt: newMessage.createdAt,
                }
              : conv
          ),
        }));

        return newMessage;
      } catch (err) {
        setState((prev) => ({
          ...prev,
          isSending: false,
          error: err instanceof Error ? err : new Error('Failed to send message'),
        }));
        return null;
      }
    },
    [tenantId]
  );

  // Mark conversation as read
  const markAsRead = useCallback((conversationId: string) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((conv) =>
        conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv
      ),
      stats: {
        ...prev.stats,
        unread: prev.stats.unread - (prev.conversations.find((c) => c.id === conversationId)?.unreadCount || 0),
      },
    }));
  }, []);

  // Fetch data on mount and when dependencies change
  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Auto-refresh interval
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      fetchConversations();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, fetchConversations]);

  // Update filters
  const updateFilters = useCallback((newFilters: Partial<MessagesFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  }, []);

  // Refresh function
  const refresh = useCallback(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Total unread count
  const totalUnread = useMemo(() => {
    return state.conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  }, [state.conversations]);

  return {
    // Data
    conversations: state.conversations,
    stats: state.stats,
    totalUnread,

    // Filters
    filters,
    updateFilters,

    // State
    isLoading: state.isLoading,
    isSending: state.isSending,
    error: state.error,

    // Actions
    sendMessage,
    markAsRead,
    refresh,
  };
}

// =============================================================================
// CONVERSATION DETAIL HOOK
// =============================================================================

export function useConversationDetail(conversationId: string | null) {
  const { conversations, sendMessage, markAsRead, isSending, error } = useMessages();

  const conversation = useMemo(() => {
    if (!conversationId) return null;
    return conversations.find((c) => c.id === conversationId) || null;
  }, [conversations, conversationId]);

  // Mark as read when conversation is selected
  useEffect(() => {
    if (conversationId && conversation && conversation.unreadCount > 0) {
      markAsRead(conversationId);
    }
  }, [conversationId, conversation, markAsRead]);

  const send = useCallback(
    async (content: string) => {
      if (!conversation) return null;
      return sendMessage({
        conversationId: conversation.id,
        content,
        channel: conversation.channel,
      });
    },
    [conversation, sendMessage]
  );

  return {
    conversation,
    messages: conversation?.messages || [],
    customer: conversation?.customer || null,
    channel: conversation?.channel || null,
    send,
    isSending,
    error,
  };
}

export default useMessages;
