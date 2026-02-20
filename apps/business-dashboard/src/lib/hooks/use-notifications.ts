'use client';

import { useState, useCallback } from 'react';
import {
  useRealtimeEvent,
  type MessageEventData,
  type AppointmentEventData,
  type CallEventData,
} from './use-realtime';

// =============================================================================
// TYPES
// =============================================================================

export type NotificationType =
  | 'conversation.message'
  | 'appointment.created'
  | 'call.started'
  | 'lead.new';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  link?: string;
}

// =============================================================================
// DEMO DATA
// =============================================================================

const DEMO_NOTIFICATIONS: Notification[] = [
  {
    id: 'demo-1',
    type: 'conversation.message',
    title: 'New message from Sarah Johnson',
    body: 'Hi, I would like to reschedule my appointment for next week.',
    timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    read: false,
    link: '/messages',
  },
  {
    id: 'demo-2',
    type: 'appointment.created',
    title: 'New appointment booked',
    body: 'Michael Chen booked a consultation for Jan 28 at 2:00 PM.',
    timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    read: false,
    link: '/appointments',
  },
  {
    id: 'demo-3',
    type: 'call.started',
    title: 'Incoming call',
    body: 'Call from +1 (555) 234-5678 - Emily Rodriguez.',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    read: true,
    link: '/calls',
  },
  {
    id: 'demo-4',
    type: 'lead.new',
    title: 'New lead captured',
    body: 'David Park submitted interest via the website contact form.',
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    read: true,
    link: '/leads',
  },
  {
    id: 'demo-5',
    type: 'conversation.message',
    title: 'New WhatsApp message',
    body: 'Lisa Thompson: "Thanks for the reminder!"',
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    read: true,
    link: '/messages',
  },
];

// =============================================================================
// HELPER
// =============================================================================

function generateId(): string {
  return `notif-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

// =============================================================================
// HOOK
// =============================================================================

export function useNotifications() {
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

  const [notifications, setNotifications] = useState<Notification[]>(
    isDemoMode ? DEMO_NOTIFICATIONS : [],
  );

  // Subscribe to real-time message events
  useRealtimeEvent<MessageEventData>('MESSAGE_RECEIVED', (event) => {
    if (event.data.direction === 'inbound') {
      const notification: Notification = {
        id: generateId(),
        type: 'conversation.message',
        title: `New message from ${event.data.customerName || 'Unknown'}`,
        body: event.data.preview || event.data.content,
        timestamp: event.timestamp,
        read: false,
        link: '/messages',
      };
      setNotifications((prev) => [notification, ...prev]);
    }
  });

  // Subscribe to appointment creation events
  useRealtimeEvent<AppointmentEventData>('APPOINTMENT_CREATED', (event) => {
    const notification: Notification = {
      id: generateId(),
      type: 'appointment.created',
      title: 'New appointment booked',
      body: `${event.data.customerName || 'A customer'} booked ${event.data.serviceName || 'an appointment'}.`,
      timestamp: event.timestamp,
      read: false,
      link: '/appointments',
    };
    setNotifications((prev) => [notification, ...prev]);
  });

  // Subscribe to call started events
  useRealtimeEvent<CallEventData>('CALL_STARTED', (event) => {
    const notification: Notification = {
      id: generateId(),
      type: 'call.started',
      title: event.data.direction === 'inbound' ? 'Incoming call' : 'Outgoing call',
      body: `Call ${event.data.direction === 'inbound' ? 'from' : 'to'} ${event.data.customerName || event.data.phoneNumber}.`,
      timestamp: event.timestamp,
      read: false,
      link: '/calls',
    };
    setNotifications((prev) => [notification, ...prev]);
  });

  // Derived state
  const unreadCount = notifications.filter((n) => !n.read).length;

  // Actions
  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearAll,
  };
}

export default useNotifications;
