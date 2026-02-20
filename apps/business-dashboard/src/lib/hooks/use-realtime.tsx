'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './use-auth';
import { apiClient } from '../api/client';

// =============================================================================
// TYPES
// =============================================================================

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface RealtimeConfig {
  autoConnect?: boolean;
  reconnectionAttempts?: number;
  reconnectionDelay?: number;
}

// Event types matching backend RealtimeEventType
export type RealtimeEventType =
  | 'APPOINTMENT_CREATED'
  | 'APPOINTMENT_UPDATED'
  | 'APPOINTMENT_CANCELLED'
  | 'APPOINTMENT_RESCHEDULED'
  | 'APPOINTMENT_SERIES_CREATED'
  | 'APPOINTMENT_SERIES_CANCELLED'
  | 'MESSAGE_RECEIVED'
  | 'CALL_STARTED'
  | 'CALL_ENDED'
  | 'CALL_UPDATED'
  | 'CUSTOMER_UPDATED'
  | 'SYNC_COMPLETED'
  | 'HUMAN_TAKEOVER_INITIATED'
  | 'HUMAN_TAKEOVER_RELEASED'
  | 'HUMAN_MESSAGE_RECEIVED'
  | 'DOCUMENT_PROCESSING'
  | 'DOCUMENT_COMPLETED'
  | 'DOCUMENT_FAILED';

// Base event payload structure
export interface RealtimeEvent<T = unknown> {
  event: RealtimeEventType;
  timestamp: string;
  tenantId: string;
  data: T;
}

// Specific event payloads
export interface AppointmentEventData {
  appointmentId: string;
  customerId?: string;
  customerName?: string;
  staffId?: string;
  staffName?: string;
  serviceId?: string;
  serviceName?: string;
  startTime: string;
  endTime: string;
  status: string;
  changedFields?: string[];
  previousStartTime?: string;
  previousEndTime?: string;
  cancellationReason?: string;
}

export interface MessageEventData {
  messageId: string;
  conversationId: string;
  customerId: string;
  customerName?: string;
  channel: 'whatsapp' | 'sms' | 'email';
  direction: 'inbound' | 'outbound';
  content: string;
  preview: string;
}

export interface CallEventData {
  callId: string;
  customerId?: string;
  customerName?: string;
  phoneNumber: string;
  direction: 'inbound' | 'outbound';
  status: string;
  duration?: number;
  durationSeconds?: number;
  endReason?: string;
  externalCallId?: string;
  outcome?: string;
  sentiment?: string;
  intent?: string;
}

export interface DocumentEventData {
  documentId: string;
  documentTitle: string;
  status: 'processing' | 'completed' | 'failed';
  progress?: number;
  error?: string;
  embeddingModel?: string;
}

export interface CustomerEventData {
  customerId: string;
  customerName: string;
  email?: string;
  phone?: string;
  changedFields: string[];
}

export interface SyncEventData {
  syncType: 'crm' | 'calendar' | 'contacts';
  recordsProcessed: number;
  recordsCreated: number;
  recordsUpdated: number;
  recordsFailed: number;
  success: boolean;
  error?: string;
}

export interface HumanTakeoverEventData {
  conversationId: string;
  customerId: string;
  customerName: string;
  agentId?: string;
  agentName?: string;
  reason?: string;
}

// Event listener type
export type RealtimeEventListener<T = unknown> = (event: RealtimeEvent<T>) => void;

// =============================================================================
// SOCKET SINGLETON
// =============================================================================

let socketInstance: Socket | null = null;
const eventListeners = new Map<string, Set<RealtimeEventListener>>();

function getSocketUrl(): string {
  // Use WebSocket URL from env, fallback to API URL
  const wsUrl =
    process.env.NEXT_PUBLIC_WS_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
  return wsUrl;
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useRealtime(config: RealtimeConfig = {}) {
  const { autoConnect = true, reconnectionAttempts = 5, reconnectionDelay = 1000 } = config;

  const { user, isAuthenticated } = useAuth();
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [error, setError] = useState<Error | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimeout = useRef<NodeJS.Timeout | null>(null);

  // Get auth token from apiClient
  const getToken = useCallback((): string | null => {
    return apiClient.getAccessToken();
  }, []);

  // Use ref to break circular dependency between connect and attemptReconnect
  const attemptReconnectRef = useRef<() => void>(() => {
    /* initialized by useEffect below */
  });

  // Initialize socket connection
  const connect = useCallback(() => {
    const token = getToken();
    if (!token || !isAuthenticated) {
      setStatus('disconnected');
      return;
    }

    if (socketInstance?.connected) {
      setStatus('connected');
      return;
    }

    setStatus('connecting');
    setError(null);

    const socketUrl = getSocketUrl();

    socketInstance = io(socketUrl, {
      path: '/realtime',
      transports: ['websocket', 'polling'],
      auth: { token },
      reconnection: false, // We handle reconnection manually
      timeout: 10000,
    });

    socketInstance.on('connect', () => {
      setStatus('connected');
      setError(null);
      reconnectAttempts.current = 0;
    });

    socketInstance.on('disconnect', (reason) => {
      setStatus('disconnected');

      // Auto-reconnect for recoverable disconnects
      if (reason === 'io server disconnect' || reason === 'transport close') {
        attemptReconnectRef.current();
      }
    });

    socketInstance.on('connect_error', (err) => {
      const currentToken = getToken();
      if (currentToken && isAuthenticated) {
        setStatus('error');
        setError(new Error(err.message));
        attemptReconnectRef.current();
      } else {
        setStatus('disconnected');
      }
    });

    // Forward all events to listeners
    socketInstance.onAny((eventName: string, data: RealtimeEvent) => {
      const listeners = eventListeners.get(eventName);
      if (listeners) {
        listeners.forEach((listener) => {
          try {
            listener(data);
          } catch (error) {
            console.error('[Realtime] Error in event listener:', error);
          }
        });
      }

      // Also notify wildcard listeners
      const wildcardListeners = eventListeners.get('*');
      if (wildcardListeners) {
        wildcardListeners.forEach((listener) => {
          try {
            listener(data);
          } catch (error) {
            console.error('[Realtime] Error in wildcard listener:', error);
          }
        });
      }
    });
  }, [getToken, isAuthenticated]);

  // Attempt reconnection with exponential backoff
  const attemptReconnect = useCallback(() => {
    const token = getToken();
    if (!token || !isAuthenticated) {
      setStatus('disconnected');
      return;
    }

    if (reconnectAttempts.current >= reconnectionAttempts) {
      setError(new Error('Failed to connect after multiple attempts'));
      return;
    }

    const delay = reconnectionDelay * Math.pow(2, reconnectAttempts.current);

    reconnectTimeout.current = setTimeout(() => {
      reconnectAttempts.current++;
      connect();
    }, delay);
  }, [connect, reconnectionAttempts, reconnectionDelay, getToken, isAuthenticated]);

  // Keep ref in sync
  useEffect(() => {
    attemptReconnectRef.current = attemptReconnect;
  }, [attemptReconnect]);

  // Disconnect
  const disconnect = useCallback(() => {
    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
      reconnectTimeout.current = null;
    }

    if (socketInstance) {
      socketInstance.disconnect();
      socketInstance = null;
    }

    setStatus('disconnected');
  }, []);

  // Subscribe to a specific room (e.g., for specific customer updates)
  const subscribe = useCallback((room: string) => {
    if (socketInstance?.connected) {
      socketInstance.emit('subscribe', { room });
    }
  }, []);

  // Unsubscribe from a room
  const unsubscribe = useCallback((room: string) => {
    if (socketInstance?.connected) {
      socketInstance.emit('unsubscribe', { room });
    }
  }, []);

  // Auto-connect on mount if authenticated
  useEffect(() => {
    if (autoConnect && isAuthenticated && user) {
      connect();
    }

    return () => {
      // Don't disconnect on unmount - keep connection alive
      // Only clear reconnect timeout
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
    };
  }, [autoConnect, isAuthenticated, user, connect]);

  // Reconnect when auth status changes
  useEffect(() => {
    if (isAuthenticated && user && status === 'disconnected') {
      connect();
    } else if (!isAuthenticated && socketInstance) {
      disconnect();
    }
  }, [isAuthenticated, user, status, connect, disconnect]);

  return {
    status,
    error,
    isConnected: status === 'connected',
    connect,
    disconnect,
    subscribe,
    unsubscribe,
  };
}

// =============================================================================
// EVENT LISTENER HOOK
// =============================================================================

export function useRealtimeEvent<T = unknown>(
  eventType: RealtimeEventType | '*',
  callback: RealtimeEventListener<T>,
  deps: React.DependencyList = [],
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const listener: RealtimeEventListener = (event) => {
      callbackRef.current(event as RealtimeEvent<T>);
    };

    // Add to listeners
    if (!eventListeners.has(eventType)) {
      eventListeners.set(eventType, new Set());
    }
    eventListeners.get(eventType)!.add(listener);

    return () => {
      eventListeners.get(eventType)?.delete(listener);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventType, ...deps]);
}

// =============================================================================
// CONVENIENCE HOOKS FOR SPECIFIC EVENTS
// =============================================================================

export function useAppointmentEvents(
  callbacks: {
    onCreated?: (data: AppointmentEventData) => void;
    onUpdated?: (data: AppointmentEventData) => void;
    onCancelled?: (data: AppointmentEventData) => void;
    onRescheduled?: (data: AppointmentEventData) => void;
  },
  deps: React.DependencyList = [],
) {
  useRealtimeEvent<AppointmentEventData>(
    'APPOINTMENT_CREATED',
    (e) => callbacks.onCreated?.(e.data),
    deps,
  );
  useRealtimeEvent<AppointmentEventData>(
    'APPOINTMENT_UPDATED',
    (e) => callbacks.onUpdated?.(e.data),
    deps,
  );
  useRealtimeEvent<AppointmentEventData>(
    'APPOINTMENT_CANCELLED',
    (e) => callbacks.onCancelled?.(e.data),
    deps,
  );
  useRealtimeEvent<AppointmentEventData>(
    'APPOINTMENT_RESCHEDULED',
    (e) => callbacks.onRescheduled?.(e.data),
    deps,
  );
}

export function useMessageEvents(
  callback: (data: MessageEventData) => void,
  deps: React.DependencyList = [],
) {
  useRealtimeEvent<MessageEventData>('MESSAGE_RECEIVED', (e) => callback(e.data), deps);
}

export function useCallEvents(
  callbacks: {
    onStarted?: (data: CallEventData) => void;
    onEnded?: (data: CallEventData) => void;
    onUpdated?: (data: CallEventData) => void;
  },
  deps: React.DependencyList = [],
) {
  useRealtimeEvent<CallEventData>('CALL_STARTED', (e) => callbacks.onStarted?.(e.data), deps);
  useRealtimeEvent<CallEventData>('CALL_ENDED', (e) => callbacks.onEnded?.(e.data), deps);
  useRealtimeEvent<CallEventData>('CALL_UPDATED', (e) => callbacks.onUpdated?.(e.data), deps);
}

export function useDocumentEvents(
  callbacks: {
    onProcessing?: (data: DocumentEventData) => void;
    onCompleted?: (data: DocumentEventData) => void;
    onFailed?: (data: DocumentEventData) => void;
  },
  deps: React.DependencyList = [],
) {
  useRealtimeEvent<DocumentEventData>(
    'DOCUMENT_PROCESSING',
    (e) => callbacks.onProcessing?.(e.data),
    deps,
  );
  useRealtimeEvent<DocumentEventData>(
    'DOCUMENT_COMPLETED',
    (e) => callbacks.onCompleted?.(e.data),
    deps,
  );
  useRealtimeEvent<DocumentEventData>('DOCUMENT_FAILED', (e) => callbacks.onFailed?.(e.data), deps);
}

export function useCustomerEvents(
  callback: (data: CustomerEventData) => void,
  deps: React.DependencyList = [],
) {
  useRealtimeEvent<CustomerEventData>('CUSTOMER_UPDATED', (e) => callback(e.data), deps);
}

export function useSyncEvents(
  callback: (data: SyncEventData) => void,
  deps: React.DependencyList = [],
) {
  useRealtimeEvent<SyncEventData>('SYNC_COMPLETED', (e) => callback(e.data), deps);
}

export function useHumanTakeoverEvents(
  callbacks: {
    onInitiated?: (data: HumanTakeoverEventData) => void;
    onReleased?: (data: HumanTakeoverEventData) => void;
    onMessage?: (data: MessageEventData) => void;
  },
  deps: React.DependencyList = [],
) {
  useRealtimeEvent<HumanTakeoverEventData>(
    'HUMAN_TAKEOVER_INITIATED',
    (e) => callbacks.onInitiated?.(e.data),
    deps,
  );
  useRealtimeEvent<HumanTakeoverEventData>(
    'HUMAN_TAKEOVER_RELEASED',
    (e) => callbacks.onReleased?.(e.data),
    deps,
  );
  useRealtimeEvent<MessageEventData>(
    'HUMAN_MESSAGE_RECEIVED',
    (e) => callbacks.onMessage?.(e.data),
    deps,
  );
}

// =============================================================================
// CONNECTION STATUS CONTEXT (Optional - for global status indicator)
// =============================================================================

import { createContext, useContext, ReactNode } from 'react';

interface RealtimeContextValue {
  status: ConnectionStatus;
  error: Error | null;
  isConnected: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const realtime = useRealtime();

  return (
    <RealtimeContext.Provider
      value={{
        status: realtime.status,
        error: realtime.error,
        isConnected: realtime.isConnected,
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtimeStatus() {
  const context = useContext(RealtimeContext);
  if (!context) {
    // Return default values if not in provider
    return {
      status: 'disconnected' as ConnectionStatus,
      error: null,
      isConnected: false,
    };
  }
  return context;
}
