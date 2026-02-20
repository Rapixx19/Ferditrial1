'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { PageWrapper } from '@/components/layout';
// DashboardLayout is provided by the route layout, do not import here
// import { DashboardLayout } from '@/components/layout';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton, ActivityFeedSkeleton } from '@/components/ui/skeleton';
import { cn, formatDate, formatDateTime, formatRelativeTime, formatDuration, formatPhone } from '@/lib/utils';
import { useRequireAuth, useTenantId } from '@/lib/hooks/use-auth';
import { useApi } from '@/lib/hooks/use-api';
import { customersApi } from '@/lib/api/customers';
import { appointmentsApi } from '@/lib/api/appointments';
import { callsApi } from '@/lib/api/calls';
import { messagesApi } from '@/lib/api/messages';
import { interactionsApi } from '@/lib/api/interactions';
import type { Customer, CustomerContext, Appointment, Call, Message, Interaction, AppointmentStatus, Sentiment, MessageChannel, CustomerNote } from '@/types';

// Check if demo mode is enabled
const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

// Tab types
type TabType = 'overview' | 'appointments' | 'calls' | 'messages' | 'notes';

// Mock data for demo mode
const mockCustomer: Customer = {
  id: 'cust-1',
  tenantId: 'demo-tenant',
  phone: '+1 (555) 123-4567',
  email: 'sarah.johnson@example.com',
  name: 'Sarah Johnson',
  languagePreference: 'en',
  preferences: { reminderChannel: 'sms', appointmentReminders: true },
  tags: ['VIP', 'Premium', 'Returning'],
  vip: true,
  blacklisted: false,
  createdAt: '2025-06-15T08:00:00Z',
  updatedAt: '2026-01-19T10:30:00Z',
};

const mockContext: CustomerContext = {
  id: 'ctx-1',
  tenantId: 'demo-tenant',
  customerId: 'cust-1',
  activeConversation: false,
  currentChannel: null,
  currentIntent: null,
  currentSentiment: 'positive',
  currentEntities: {},
  awaitingInput: null,
  totalCalls: 12,
  totalMessages: 45,
  totalBookings: 8,
  lastContactAt: '2026-01-19T14:30:00Z',
  preferredChannel: 'sms',
  conversationHistory: [],
  reminderPreferences: { daysBefore: 1, hoursBefore: 2 },
  needsFollowUp: false,
  followUpReason: null,
  followUpDeadline: null,
  lastSyncedAt: '2026-01-19T14:30:00Z',
  cacheVersion: 1,
  createdAt: '2025-06-15T08:00:00Z',
  updatedAt: '2026-01-19T14:30:00Z',
};

const mockAppointments: Appointment[] = [
  {
    id: 'apt-1',
    tenantId: 'demo-tenant',
    locationId: 'loc-1',
    customerId: 'cust-1',
    serviceId: 'svc-1',
    staffId: 'staff-1',
    startTime: '2026-01-22T14:00:00Z',
    endTime: '2026-01-22T15:00:00Z',
    status: 'confirmed',
    confirmationStatus: 'confirmed',
    reminderSent: true,
    reminderSentAt: '2026-01-21T14:00:00Z',
    notes: 'Regular appointment - haircut and color',
    price: 120,
    metadata: {},
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-01-19T14:30:00Z',
  },
  {
    id: 'apt-2',
    tenantId: 'demo-tenant',
    locationId: 'loc-1',
    customerId: 'cust-1',
    serviceId: 'svc-2',
    staffId: 'staff-2',
    startTime: '2026-01-15T10:00:00Z',
    endTime: '2026-01-15T11:30:00Z',
    status: 'completed',
    confirmationStatus: 'confirmed',
    reminderSent: true,
    reminderSentAt: '2026-01-14T10:00:00Z',
    notes: 'Spa treatment package',
    price: 200,
    metadata: {},
    createdAt: '2026-01-10T08:00:00Z',
    updatedAt: '2026-01-15T11:30:00Z',
  },
  {
    id: 'apt-3',
    tenantId: 'demo-tenant',
    locationId: 'loc-1',
    customerId: 'cust-1',
    serviceId: 'svc-1',
    staffId: 'staff-1',
    startTime: '2026-01-08T16:00:00Z',
    endTime: '2026-01-08T17:00:00Z',
    status: 'completed',
    confirmationStatus: 'confirmed',
    reminderSent: true,
    reminderSentAt: '2026-01-07T16:00:00Z',
    notes: null,
    price: 85,
    metadata: {},
    createdAt: '2026-01-05T12:00:00Z',
    updatedAt: '2026-01-08T17:00:00Z',
  },
  {
    id: 'apt-4',
    tenantId: 'demo-tenant',
    locationId: 'loc-1',
    customerId: 'cust-1',
    serviceId: 'svc-3',
    staffId: 'staff-1',
    startTime: '2025-12-20T11:00:00Z',
    endTime: '2025-12-20T12:00:00Z',
    status: 'no_show',
    confirmationStatus: 'pending',
    reminderSent: true,
    reminderSentAt: '2025-12-19T11:00:00Z',
    notes: 'Customer did not show up - rescheduled',
    price: 75,
    metadata: {},
    createdAt: '2025-12-15T09:00:00Z',
    updatedAt: '2025-12-20T12:00:00Z',
  },
];

const mockCalls: Call[] = [
  {
    id: 'call-1',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-1',
    twilioCallSid: null,
    vapiCallId: 'vapi-001',
    phoneNumber: '+1 (555) 123-4567',
    direction: 'inbound',
    durationSeconds: 245,
    recordingUrl: 'https://example.com/recordings/call-1.mp3',
    transcript: 'Customer called to book an appointment for next week. Very friendly conversation.',
    intent: 'appointment_booking',
    sentiment: 'positive',
    confidenceScore: 0.92,
    outcome: 'appointment_booked',
    voiceProvider: 'vapi',
    vapiCost: 0.15,
    vapiSummary: 'Sarah called to book a haircut appointment for next Tuesday. She requested her usual stylist Emma. The appointment was successfully scheduled for 2 PM.',
    vapiEndReason: 'completed',
    createdAt: '2026-01-19T14:30:00Z',
  },
  {
    id: 'call-2',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-2',
    twilioCallSid: null,
    vapiCallId: 'vapi-002',
    phoneNumber: '+1 (555) 123-4567',
    direction: 'outbound',
    durationSeconds: 120,
    recordingUrl: 'https://example.com/recordings/call-2.mp3',
    transcript: 'Automated reminder call for upcoming appointment.',
    intent: 'appointment_reminder',
    sentiment: 'neutral',
    confidenceScore: 0.88,
    outcome: 'confirmed',
    voiceProvider: 'vapi',
    vapiCost: 0.08,
    vapiSummary: 'Appointment reminder call. Customer confirmed her appointment for January 15th.',
    vapiEndReason: 'completed',
    createdAt: '2026-01-14T10:00:00Z',
  },
  {
    id: 'call-3',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-3',
    twilioCallSid: null,
    vapiCallId: 'vapi-003',
    phoneNumber: '+1 (555) 123-4567',
    direction: 'inbound',
    durationSeconds: 180,
    recordingUrl: 'https://example.com/recordings/call-3.mp3',
    transcript: 'Customer inquired about pricing for new services.',
    intent: 'inquiry',
    sentiment: 'positive',
    confidenceScore: 0.85,
    outcome: 'information_provided',
    voiceProvider: 'vapi',
    vapiCost: 0.12,
    vapiSummary: 'Sarah called to ask about the new spa package pricing. Information was provided and she expressed interest in booking soon.',
    vapiEndReason: 'completed',
    createdAt: '2026-01-10T15:20:00Z',
  },
];

const mockMessages: Message[] = [
  {
    id: 'msg-1',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-4',
    channel: 'sms',
    direction: 'outbound',
    content: 'Hi Sarah! This is a reminder that your appointment is scheduled for tomorrow at 2 PM. Reply YES to confirm or call us to reschedule.',
    status: 'delivered',
    externalMessageId: 'twilio-msg-001',
    metadata: {},
    createdAt: '2026-01-21T14:00:00Z',
  },
  {
    id: 'msg-2',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-4',
    channel: 'sms',
    direction: 'inbound',
    content: 'YES, confirmed! Looking forward to it.',
    status: 'read',
    externalMessageId: 'twilio-msg-002',
    metadata: {},
    createdAt: '2026-01-21T14:05:00Z',
  },
  {
    id: 'msg-3',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-5',
    channel: 'whatsapp',
    direction: 'inbound',
    content: 'Hi! Do you have any availability this Friday afternoon?',
    status: 'read',
    externalMessageId: 'wa-msg-001',
    metadata: {},
    createdAt: '2026-01-18T09:30:00Z',
  },
  {
    id: 'msg-4',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-5',
    channel: 'whatsapp',
    direction: 'outbound',
    content: 'Hi Sarah! Yes, we have openings at 2 PM and 4 PM on Friday. Would either of those work for you?',
    status: 'delivered',
    externalMessageId: 'wa-msg-002',
    metadata: {},
    createdAt: '2026-01-18T09:32:00Z',
  },
  {
    id: 'msg-5',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    interactionId: 'int-5',
    channel: 'whatsapp',
    direction: 'inbound',
    content: '2 PM works great! Can you book me in?',
    status: 'read',
    externalMessageId: 'wa-msg-003',
    metadata: {},
    createdAt: '2026-01-18T09:35:00Z',
  },
];

const mockInteractions: Interaction[] = [
  {
    id: 'int-1',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    type: 'call',
    direction: 'inbound',
    status: 'completed',
    intent: 'appointment_booking',
    sentiment: 'positive',
    escalated: false,
    escalatedTo: null,
    summary: 'Customer booked appointment for haircut',
    metadata: {},
    createdAt: '2026-01-19T14:30:00Z',
    completedAt: '2026-01-19T14:35:00Z',
  },
  {
    id: 'int-4',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    type: 'sms',
    direction: 'outbound',
    status: 'completed',
    intent: 'appointment_reminder',
    sentiment: 'positive',
    escalated: false,
    escalatedTo: null,
    summary: 'Appointment reminder - customer confirmed',
    metadata: {},
    createdAt: '2026-01-21T14:00:00Z',
    completedAt: '2026-01-21T14:05:00Z',
  },
  {
    id: 'int-5',
    tenantId: 'demo-tenant',
    customerId: 'cust-1',
    type: 'whatsapp',
    direction: 'inbound',
    status: 'completed',
    intent: 'inquiry',
    sentiment: 'positive',
    escalated: false,
    escalatedTo: null,
    summary: 'Customer inquired about Friday availability',
    metadata: {},
    createdAt: '2026-01-18T09:30:00Z',
    completedAt: '2026-01-18T09:40:00Z',
  },
];

// Mock notes for demo
const mockNotes: CustomerNote[] = [
  {
    id: 'note-1',
    content: 'Prefers appointments in the afternoon. Always requests Emma as her stylist.',
    createdAt: '2025-10-15T14:00:00Z',
    createdBy: 'John Smith',
  },
  {
    id: 'note-2',
    content: 'VIP customer - upgraded to premium membership in December 2025.',
    createdAt: '2025-12-01T09:00:00Z',
    createdBy: 'Sarah Manager',
  },
  {
    id: 'note-3',
    content: 'Interested in the new spa packages. Follow up in January.',
    createdAt: '2026-01-05T11:30:00Z',
    createdBy: 'Emily Davis',
  },
];

// Helper functions
function getAppointmentStatusBadge(status: AppointmentStatus) {
  const config: Record<AppointmentStatus, { variant: 'success' | 'warning' | 'danger' | 'info' | 'default'; label: string }> = {
    scheduled: { variant: 'info', label: 'Scheduled' },
    confirmed: { variant: 'success', label: 'Confirmed' },
    completed: { variant: 'default', label: 'Completed' },
    cancelled: { variant: 'danger', label: 'Cancelled' },
    no_show: { variant: 'warning', label: 'No Show' },
  };
  const { variant, label } = config[status];
  return <Badge variant={variant}>{label}</Badge>;
}

function getSentimentBadge(sentiment: Sentiment | null) {
  if (!sentiment) return null;
  const config: Record<Sentiment, { variant: 'success' | 'warning' | 'danger' | 'default'; label: string }> = {
    positive: { variant: 'success', label: 'Positive' },
    neutral: { variant: 'default', label: 'Neutral' },
    negative: { variant: 'danger', label: 'Negative' },
    frustrated: { variant: 'danger', label: 'Frustrated' },
  };
  const { variant, label } = config[sentiment];
  return <Badge variant={variant} size="sm">{label}</Badge>;
}

function getChannelBadge(channel: MessageChannel | null) {
  if (!channel) return null;
  const config: Record<MessageChannel, { variant: 'info' | 'success' | 'default'; label: string }> = {
    sms: { variant: 'info', label: 'SMS' },
    whatsapp: { variant: 'success', label: 'WhatsApp' },
    email: { variant: 'default', label: 'Email' },
  };
  const { variant, label } = config[channel];
  return <Badge variant={variant} size="sm">{label}</Badge>;
}

// Loading skeleton component
function CustomerDetailSkeleton() {
  return (
    <div className="space-y-6">
      {/* Breadcrumb skeleton */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-20" />
        <span className="text-gray-300">/</span>
        <Skeleton className="h-4 w-32" />
      </div>

      {/* Profile card skeleton */}
      <Card padding="md">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <Skeleton variant="circular" className="w-16 h-16" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-20" />
            <Skeleton className="h-10 w-40" />
          </div>
        </div>
      </Card>

      {/* Tabs skeleton */}
      <div className="border-b border-gray-200">
        <div className="flex gap-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-24" />
          ))}
        </div>
      </div>

      {/* Content skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card padding="md">
            <Skeleton className="h-6 w-48 mb-4" />
            <ActivityFeedSkeleton items={4} />
          </Card>
        </div>
        <div className="space-y-6">
          <Card padding="md">
            <Skeleton className="h-5 w-32 mb-4" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i}>
                  <Skeleton className="h-3 w-16 mb-1" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

// Stats card component
function QuickStatCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
      <div className="p-2 rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-lg font-semibold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

// Activity timeline item component
function ActivityTimelineItem({
  type,
  title,
  description,
  time,
  sentiment
}: {
  type: 'call' | 'sms' | 'whatsapp' | 'email' | 'appointment';
  title: string;
  description?: string;
  time: string;
  sentiment?: Sentiment | null;
}) {
  const iconMap = {
    call: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
      </svg>
    ),
    sms: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
      </svg>
    ),
    whatsapp: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 8.511c.884.284 1.5 1.128 1.5 2.097v4.286c0 1.136-.847 2.1-1.98 2.193-.34.027-.68.052-1.02.072v3.091l-3-3c-1.354 0-2.694-.055-4.02-.163a2.115 2.115 0 01-.825-.242m9.345-8.334a2.126 2.126 0 00-.476-.095 48.64 48.64 0 00-8.048 0c-1.131.094-1.976 1.057-1.976 2.192v4.286c0 .837.46 1.58 1.155 1.951m9.345-8.334V6.637c0-1.621-1.152-3.026-2.76-3.235A48.455 48.455 0 0011.25 3c-2.115 0-4.198.137-6.24.402-1.608.209-2.76 1.614-2.76 3.235v6.226c0 1.621 1.152 3.026 2.76 3.235.577.075 1.157.14 1.74.194V21l4.155-4.155" />
      </svg>
    ),
    email: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
      </svg>
    ),
    appointment: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
      </svg>
    ),
  };

  const colorMap = {
    call: 'bg-blue-100 text-blue-600',
    sms: 'bg-purple-100 text-purple-600',
    whatsapp: 'bg-green-100 text-green-600',
    email: 'bg-orange-100 text-orange-600',
    appointment: 'bg-primary/10 text-primary',
  };

  return (
    <div className="flex gap-3">
      <div className={cn('flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center', colorMap[type])}>
        {iconMap[type]}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-gray-900">{title}</p>
          {sentiment && getSentimentBadge(sentiment)}
        </div>
        {description && <p className="text-sm text-gray-500 mt-0.5">{description}</p>}
        <p className="text-xs text-gray-400 mt-1">{formatRelativeTime(time)}</p>
      </div>
    </div>
  );
}

export default function CustomerDetailPage() {
  useRequireAuth();
  const tenantId = useTenantId();
  const params = useParams();
  const router = useRouter();
  const customerId = params.id as string;

  // State
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddNoteModalOpen, setIsAddNoteModalOpen] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [newTag, setNewTag] = useState('');
  const [notes, setNotes] = useState<CustomerNote[]>(isDemoMode ? mockNotes : []);
  const [selectedCall, setSelectedCall] = useState<Call | null>(null);
  const [isCallDetailOpen, setIsCallDetailOpen] = useState(false);

  // API hooks - only fetch if not in demo mode
  const customerApi = useApi(customersApi.get);
  const contextApi = useApi(customersApi.context.get);
  const appointmentsApiHook = useApi(appointmentsApi.getByCustomer);
  const callsApiHook = useApi(callsApi.getByCustomer);
  const messagesApiHook = useApi(messagesApi.getByCustomer);
  const interactionsApiHook = useApi(interactionsApi.getByCustomer);
  const notesApiHook = useApi(customersApi.notes.list);
  const createNoteApi = useApi(customersApi.notes.create);

  // Use demo data or API data
  const customer = isDemoMode ? mockCustomer : customerApi.data;
  const context = isDemoMode ? mockContext : contextApi.data;
  const appointments = isDemoMode ? mockAppointments : (appointmentsApiHook.data?.data ?? []);
  const calls = isDemoMode ? mockCalls : (callsApiHook.data?.data ?? []);
  const messages = isDemoMode ? mockMessages : (messagesApiHook.data?.data ?? []);
  const interactions = useMemo(
    () => isDemoMode ? mockInteractions : (interactionsApiHook.data?.data ?? []),
    [interactionsApiHook.data?.data]
  );

  // Notes: use local state for demo mode, API data otherwise
  // We keep local state to allow optimistic updates when adding notes
  const apiNotes = useMemo(() => notesApiHook.data?.data ?? [], [notesApiHook.data?.data]);
  const displayNotes = isDemoMode ? notes : (notes.length > 0 ? notes : apiNotes);

  const isLoading = !isDemoMode && (customerApi.isLoading || !customer);
  const hasError = !isDemoMode && customerApi.error;

  // Fetch data on mount (only if not demo mode)
  useEffect(() => {
    if (!isDemoMode && tenantId && customerId) {
      customerApi.execute(tenantId, customerId);
      contextApi.execute(tenantId, customerId);
      appointmentsApiHook.execute(tenantId, customerId, { limit: 20 });
      callsApiHook.execute(tenantId, customerId, { limit: 20 });
      messagesApiHook.execute(tenantId, customerId, { limit: 50 });
      interactionsApiHook.execute(tenantId, customerId, { limit: 20 });
      notesApiHook.execute(tenantId, customerId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId, customerId]);

  // Sync API notes to local state when they load
  useEffect(() => {
    if (!isDemoMode && apiNotes.length > 0 && notes.length === 0) {
      setNotes(apiNotes);
    }
  }, [apiNotes, notes.length]);

  // Memoized recent activity
  const recentActivity = useMemo(() => {
    const activities: Array<{
      id: string;
      type: 'call' | 'sms' | 'whatsapp' | 'email' | 'appointment';
      title: string;
      description?: string;
      time: string;
      sentiment?: Sentiment | null;
    }> = [];

    // Add interactions
    interactions.forEach((interaction) => {
      activities.push({
        id: interaction.id,
        type: interaction.type,
        title: interaction.summary || `${interaction.type.charAt(0).toUpperCase() + interaction.type.slice(1)} interaction`,
        description: interaction.intent ? `Intent: ${interaction.intent.replace(/_/g, ' ')}` : undefined,
        time: interaction.createdAt,
        sentiment: interaction.sentiment,
      });
    });

    // Sort by time descending and take top 10
    return activities
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .slice(0, 10);
  }, [interactions]);

  // Handlers
  const handleAddTag = useCallback(() => {
    if (newTag.trim() && customer) {
      // TODO: In real implementation, call API to add tag
      setNewTag('');
    }
  }, [newTag, customer]);

  const handleRemoveTag = useCallback((_tag: string) => {
    // TODO: In real implementation, call API to remove tag
  }, []);

  const handleAddNote = useCallback(async () => {
    if (!newNote.trim()) return;

    // Optimistic update - add note to local state immediately
    const tempNote: CustomerNote = {
      id: `temp-${Date.now()}`,
      content: newNote,
      createdAt: new Date().toISOString(),
      createdBy: 'Current User',
    };
    setNotes((prev) => [tempNote, ...prev]);
    setNewNote('');
    setIsAddNoteModalOpen(false);

    // If not demo mode, persist to API
    if (!isDemoMode && tenantId && customerId) {
      try {
        const savedNote = await createNoteApi.execute(tenantId, customerId, newNote);
        // Replace temp note with saved note from API
        if (savedNote) {
          setNotes((prev) => prev.map((n) => (n.id === tempNote.id ? savedNote : n)));
        }
      } catch {
        // Remove optimistic note on error - API failure handled silently
        setNotes((prev) => prev.filter((n) => n.id !== tempNote.id));
      }
    }
  }, [newNote, tenantId, customerId, createNoteApi]);

  const handleViewCall = useCallback((call: Call) => {
    setSelectedCall(call);
    setIsCallDetailOpen(true);
  }, []);

  // Tabs configuration
  const tabs: Array<{ id: TabType; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'appointments', label: 'Appointments', count: appointments.length },
    { id: 'calls', label: 'Calls', count: calls.length },
    { id: 'messages', label: 'Messages', count: messages.length },
    { id: 'notes', label: 'Notes', count: displayNotes.length },
  ];

  // Loading state
  if (isLoading) {
    return (
      <PageWrapper>
        <CustomerDetailSkeleton />
      </PageWrapper>
    );
  }

  // Error state
  if (hasError || !customer) {
    return (
      <PageWrapper>
        <div className="space-y-6">
          <nav className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/customers" className="hover:text-primary">
              Customers
            </Link>
            <span>/</span>
            <span className="text-gray-900">Customer Not Found</span>
          </nav>
          <EmptyState
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            }
            title="Customer not found"
            description="The customer you're looking for doesn't exist or has been removed."
            action={{ label: 'Back to Customers', onClick: () => router.push('/customers') }}
          />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500">
          <Link href="/customers" className="hover:text-primary transition-colors">
            Customers
          </Link>
          <span>/</span>
          <span className="text-gray-900">{customer.name || 'Customer Details'}</span>
        </nav>

        {/* Customer Profile Card */}
        <Card padding="md">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <Avatar
              name={customer.name || 'Unknown'}
              size="lg"
              className="w-16 h-16"
            />
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-gray-900">{customer.name || 'Unknown Customer'}</h1>
                {customer.vip && (
                  <Badge variant="warning" size="sm">VIP</Badge>
                )}
                {customer.blacklisted && (
                  <Badge variant="danger" size="sm">Blacklisted</Badge>
                )}
              </div>
              <p className="text-gray-500 mt-1">
                {customer.email && <span>{customer.email}</span>}
                {customer.email && customer.phone && <span> &bull; </span>}
                {customer.phone && <span>{formatPhone(customer.phone)}</span>}
              </p>
              {customer.tags && customer.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {customer.tags.map((tag) => (
                    <Badge key={tag} variant="default" size="sm">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setIsEditModalOpen(true)}>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                </svg>
                Edit
              </Button>
              <Button onClick={() => router.push('/appointments?customerId=' + customerId)}>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                </svg>
                Schedule Appointment
              </Button>
            </div>
          </div>
        </Card>

        {/* Tabs */}
        <div className="border-b border-gray-200">
          <nav className="flex gap-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2',
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                )}
              >
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <span className={cn(
                    'px-2 py-0.5 rounded-full text-xs',
                    activeTab === tab.id ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-600'
                  )}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main content */}
            <div className="lg:col-span-2 space-y-6">
              {/* AI Summary / Customer Context */}
              {context && (
                <Card padding="md">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-primary">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                      </svg>
                      AI Customer Summary
                    </CardTitle>
                  </CardHeader>
                  <div className="p-4 bg-gradient-to-r from-primary/5 to-primary/10 rounded-lg">
                    <p className="text-gray-700">
                      {customer.vip && 'VIP customer with a strong relationship. '}
                      {context.totalBookings > 0 && `Has made ${context.totalBookings} booking${context.totalBookings > 1 ? 's' : ''} with us. `}
                      {context.preferredChannel && `Prefers communication via ${context.preferredChannel}. `}
                      {context.currentSentiment === 'positive' && 'Recent interactions have been positive. '}
                      {context.needsFollowUp && context.followUpReason && `Needs follow-up: ${context.followUpReason}. `}
                      {!context.needsFollowUp && context.lastContactAt && `Last contact was ${formatRelativeTime(context.lastContactAt)}.`}
                    </p>
                  </div>
                </Card>
              )}

              {/* Quick Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <QuickStatCard
                  label="Total Calls"
                  value={context?.totalCalls ?? calls.length}
                  icon={
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                    </svg>
                  }
                />
                <QuickStatCard
                  label="Messages"
                  value={context?.totalMessages ?? messages.length}
                  icon={
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                    </svg>
                  }
                />
                <QuickStatCard
                  label="Bookings"
                  value={context?.totalBookings ?? appointments.length}
                  icon={
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                    </svg>
                  }
                />
                <QuickStatCard
                  label="Last Contact"
                  value={context?.lastContactAt ? formatRelativeTime(context.lastContactAt) : 'Never'}
                  icon={
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  }
                />
              </div>

              {/* Recent Activity */}
              <Card padding="md">
                <CardHeader>
                  <CardTitle>Recent Activity</CardTitle>
                </CardHeader>
                {recentActivity.length > 0 ? (
                  <div className="space-y-4">
                    {recentActivity.map((activity) => (
                      <ActivityTimelineItem
                        key={activity.id}
                        type={activity.type}
                        title={activity.title}
                        description={activity.description}
                        time={activity.time}
                        sentiment={activity.sentiment}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    variant="compact"
                    title="No activity yet"
                    description="Interactions with this customer will appear here."
                  />
                )}
              </Card>

              {/* Upcoming Appointments */}
              <Card padding="md">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Upcoming Appointments</CardTitle>
                    <Button variant="ghost" size="sm" onClick={() => setActiveTab('appointments')}>
                      View All
                    </Button>
                  </div>
                </CardHeader>
                {appointments.filter(a => a.status !== 'completed' && a.status !== 'cancelled' && a.status !== 'no_show').length > 0 ? (
                  <div className="space-y-3">
                    {appointments
                      .filter(a => a.status !== 'completed' && a.status !== 'cancelled' && a.status !== 'no_show')
                      .slice(0, 3)
                      .map((appointment) => (
                        <div
                          key={appointment.id}
                          className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                          <div className="text-center min-w-[60px]">
                            <p className="text-xs text-gray-500">{formatDate(appointment.startTime, { month: 'short' })}</p>
                            <p className="text-lg font-bold text-gray-900">{new Date(appointment.startTime).getDate()}</p>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-gray-900">
                              {formatDate(appointment.startTime, { weekday: 'short' })}, {formatDateTime(appointment.startTime, { hour: 'numeric', minute: '2-digit' })}
                            </p>
                            {appointment.notes && (
                              <p className="text-sm text-gray-500 truncate">{appointment.notes}</p>
                            )}
                          </div>
                          {getAppointmentStatusBadge(appointment.status)}
                        </div>
                      ))}
                  </div>
                ) : (
                  <EmptyState
                    variant="compact"
                    title="No upcoming appointments"
                    description="Schedule an appointment for this customer."
                    action={{ label: 'Schedule', onClick: () => router.push('/appointments?customerId=' + customerId) }}
                  />
                )}
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Contact Information */}
              <Card padding="md">
                <h3 className="text-sm font-semibold text-gray-900 mb-4">Contact Information</h3>
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-gray-500">Phone</dt>
                    <dd className="text-gray-900 font-medium">{customer.phone ? formatPhone(customer.phone) : '--'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Email</dt>
                    <dd className="text-gray-900 font-medium">{customer.email || '--'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Language</dt>
                    <dd className="text-gray-900 font-medium">{customer.languagePreference === 'en' ? 'English' : customer.languagePreference || '--'}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Customer Since</dt>
                    <dd className="text-gray-900 font-medium">{formatDate(customer.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">Preferred Channel</dt>
                    <dd className="text-gray-900 font-medium capitalize">{context?.preferredChannel || '--'}</dd>
                  </div>
                </dl>
              </Card>

              {/* Tags */}
              <Card padding="md">
                <h3 className="text-sm font-semibold text-gray-900 mb-4">Tags</h3>
                <div className="flex flex-wrap gap-2 mb-3">
                  {customer.tags && customer.tags.length > 0 ? (
                    customer.tags.map((tag) => (
                      <Badge
                        key={tag}
                        variant="default"
                        size="sm"
                        className="group cursor-pointer"
                        onClick={() => handleRemoveTag(tag)}
                      >
                        {tag}
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3 h-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-gray-500">No tags</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add tag..."
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                    className="flex-1"
                  />
                  <Button variant="outline" size="sm" onClick={handleAddTag} disabled={!newTag.trim()}>
                    Add
                  </Button>
                </div>
              </Card>

              {/* Quick Notes */}
              <Card padding="md">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-900">Quick Notes</h3>
                  <Button variant="ghost" size="sm" onClick={() => setIsAddNoteModalOpen(true)}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                  </Button>
                </div>
                {displayNotes.length > 0 ? (
                  <div className="space-y-3">
                    {displayNotes.slice(0, 3).map((note) => (
                      <div key={note.id} className="p-2 bg-gray-50 rounded-lg">
                        <p className="text-sm text-gray-700">{note.content}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {note.createdBy} - {formatRelativeTime(note.createdAt)}
                        </p>
                      </div>
                    ))}
                    {displayNotes.length > 3 && (
                      <Button variant="ghost" size="sm" className="w-full" onClick={() => setActiveTab('notes')}>
                        View all {displayNotes.length} notes
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No notes yet</p>
                )}
              </Card>
            </div>
          </div>
        )}

        {activeTab === 'appointments' && (
          <Card padding="md">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Appointment History</CardTitle>
                <Button onClick={() => router.push('/appointments?customerId=' + customerId)}>
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  New Appointment
                </Button>
              </div>
            </CardHeader>
            {appointments.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date & Time</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Service</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Price</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {appointments.map((appointment) => (
                      <tr key={appointment.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium text-gray-900">{formatDate(appointment.startTime)}</p>
                            <p className="text-sm text-gray-500">{formatDateTime(appointment.startTime, { hour: 'numeric', minute: '2-digit' })}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {appointment.service?.name || 'Service'}
                        </td>
                        <td className="px-4 py-3">
                          {getAppointmentStatusBadge(appointment.status)}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">
                          {appointment.price ? `$${appointment.price}` : '--'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500 max-w-xs truncate">
                          {appointment.notes || '--'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No appointments"
                description="This customer hasn't booked any appointments yet."
                action={{ label: 'Schedule Appointment', onClick: () => router.push('/appointments?customerId=' + customerId) }}
              />
            )}
          </Card>
        )}

        {activeTab === 'calls' && (
          <Card padding="md">
            <CardHeader>
              <CardTitle>Call History</CardTitle>
            </CardHeader>
            {calls.length > 0 ? (
              <div className="space-y-4">
                {calls.map((call) => (
                  <div
                    key={call.id}
                    className="flex items-start gap-4 p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => handleViewCall(call)}
                  >
                    <div className={cn(
                      'flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center',
                      call.direction === 'inbound' ? 'bg-blue-100 text-blue-600' : 'bg-green-100 text-green-600'
                    )}>
                      {call.direction === 'inbound' ? (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 9.75v-4.5m0 4.5h4.5m-4.5 0l6-6m-3 18c-8.284 0-15-6.716-15-15V4.5A2.25 2.25 0 014.5 2.25h1.372c.516 0 .966.351 1.091.852l1.106 4.423c.11.44-.054.902-.417 1.173l-1.293.97a1.062 1.062 0 00-.38 1.21 12.035 12.035 0 007.143 7.143c.441.162.928-.004 1.21-.38l.97-1.293a1.125 1.125 0 011.173-.417l4.423 1.106c.5.125.852.575.852 1.091V19.5a2.25 2.25 0 01-2.25 2.25h-2.25z" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 3.75v4.5m0-4.5h-4.5m4.5 0l-6 6m3 12c-8.284 0-15-6.716-15-15V4.5A2.25 2.25 0 014.5 2.25h1.372c.516 0 .966.351 1.091.852l1.106 4.423c.11.44-.054.902-.417 1.173l-1.293.97a1.062 1.062 0 00-.38 1.21 12.035 12.035 0 007.143 7.143c.441.162.928-.004 1.21-.38l.97-1.293a1.125 1.125 0 011.173-.417l4.423 1.106c.5.125.852.575.852 1.091V19.5a2.25 2.25 0 01-2.25 2.25h-2.25z" />
                        </svg>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium text-gray-900">
                          {call.direction === 'inbound' ? 'Incoming Call' : 'Outgoing Call'}
                        </p>
                        {getSentimentBadge(call.sentiment)}
                        {call.intent && (
                          <Badge variant="default" size="sm">
                            {call.intent.replace(/_/g, ' ')}
                          </Badge>
                        )}
                      </div>
                      {call.vapiSummary && (
                        <p className="text-sm text-gray-600 mt-1 line-clamp-2">{call.vapiSummary}</p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        <span>{formatDateTime(call.createdAt)}</span>
                        {call.durationSeconds && (
                          <span>{formatDuration(call.durationSeconds)}</span>
                        )}
                        {call.recordingUrl && (
                          <span className="text-primary">Has recording</span>
                        )}
                      </div>
                    </div>
                    <Button variant="ghost" size="sm">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No calls"
                description="Call history with this customer will appear here."
              />
            )}
          </Card>
        )}

        {activeTab === 'messages' && (
          <Card padding="md">
            <CardHeader>
              <CardTitle>Message History</CardTitle>
            </CardHeader>
            {messages.length > 0 ? (
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      'max-w-[80%] p-3 rounded-lg',
                      message.direction === 'outbound'
                        ? 'ml-auto bg-primary text-white'
                        : 'bg-gray-100 text-gray-900'
                    )}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      {getChannelBadge(message.channel)}
                      <span className={cn(
                        'text-xs',
                        message.direction === 'outbound' ? 'text-white/70' : 'text-gray-500'
                      )}>
                        {message.direction === 'outbound' ? 'Sent' : 'Received'}
                      </span>
                    </div>
                    <p className="text-sm">{message.content}</p>
                    <p className={cn(
                      'text-xs mt-2',
                      message.direction === 'outbound' ? 'text-white/60' : 'text-gray-400'
                    )}>
                      {formatDateTime(message.createdAt)}
                      {message.status && message.direction === 'outbound' && ` - ${message.status}`}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No messages"
                description="SMS and WhatsApp messages with this customer will appear here."
              />
            )}
          </Card>
        )}

        {activeTab === 'notes' && (
          <Card padding="md">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Customer Notes</CardTitle>
                <Button onClick={() => setIsAddNoteModalOpen(true)}>
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  Add Note
                </Button>
              </div>
            </CardHeader>
            {displayNotes.length > 0 ? (
              <div className="space-y-4">
                {displayNotes.map((note) => (
                  <div key={note.id} className="p-4 bg-gray-50 rounded-lg">
                    <p className="text-gray-700">{note.content}</p>
                    <div className="flex items-center gap-2 mt-3 text-xs text-gray-500">
                      <span className="font-medium">{note.createdBy}</span>
                      <span>&bull;</span>
                      <span>{formatDateTime(note.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No notes"
                description="Add notes about this customer to help your team provide better service."
                action={{ label: 'Add Note', onClick: () => setIsAddNoteModalOpen(true) }}
              />
            )}
          </Card>
        )}

        {/* Edit Customer Modal */}
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          title="Edit Customer"
          size="lg"
        >
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setIsEditModalOpen(false); }}>
            <Input
              label="Name"
              defaultValue={customer.name || ''}
              placeholder="Customer name"
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Email"
                type="email"
                defaultValue={customer.email || ''}
                placeholder="email@example.com"
              />
              <Input
                label="Phone"
                type="tel"
                defaultValue={customer.phone || ''}
                placeholder="+1 (555) 000-0000"
              />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  defaultChecked={customer.vip}
                  className="rounded border-gray-300 text-primary focus:ring-primary"
                />
                <span className="text-sm text-gray-700">VIP Customer</span>
              </label>
            </div>
            <ModalFooter>
              <Button variant="outline" type="button" onClick={() => setIsEditModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                Save Changes
              </Button>
            </ModalFooter>
          </form>
        </Modal>

        {/* Add Note Modal */}
        <Modal
          isOpen={isAddNoteModalOpen}
          onClose={() => setIsAddNoteModalOpen(false)}
          title="Add Note"
          size="md"
        >
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); handleAddNote(); }}>
            <Textarea
              label="Note"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Write a note about this customer..."
              rows={4}
            />
            <ModalFooter>
              <Button variant="outline" type="button" onClick={() => setIsAddNoteModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newNote.trim()}>
                Add Note
              </Button>
            </ModalFooter>
          </form>
        </Modal>

        {/* Call Detail Modal */}
        <Modal
          isOpen={isCallDetailOpen}
          onClose={() => { setIsCallDetailOpen(false); setSelectedCall(null); }}
          title="Call Details"
          size="lg"
        >
          {selectedCall && (
            <div className="space-y-6">
              {/* Call header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center',
                    selectedCall.direction === 'inbound' ? 'bg-blue-100 text-blue-600' : 'bg-green-100 text-green-600'
                  )}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                    </svg>
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">
                      {selectedCall.direction === 'inbound' ? 'Incoming Call' : 'Outgoing Call'}
                    </p>
                    <p className="text-sm text-gray-500">{formatDateTime(selectedCall.createdAt)}</p>
                  </div>
                </div>
                {getSentimentBadge(selectedCall.sentiment)}
              </div>

              {/* Call metadata */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-xs text-gray-500 uppercase">Duration</p>
                  <p className="font-medium">{selectedCall.durationSeconds ? formatDuration(selectedCall.durationSeconds) : '--'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Intent</p>
                  <p className="font-medium capitalize">{selectedCall.intent?.replace(/_/g, ' ') || '--'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Outcome</p>
                  <p className="font-medium capitalize">{selectedCall.outcome?.replace(/_/g, ' ') || '--'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Confidence</p>
                  <p className="font-medium">{selectedCall.confidenceScore ? `${Math.round(selectedCall.confidenceScore * 100)}%` : '--'}</p>
                </div>
              </div>

              {/* Recording placeholder */}
              {selectedCall.recordingUrl && (
                <div className="p-4 bg-gray-50 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">Call Recording</h4>
                  <div className="flex items-center gap-4 p-4 bg-white rounded-lg border border-gray-200">
                    <Button variant="primary" size="sm">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
                      </svg>
                      Play
                    </Button>
                    <div className="flex-1 h-2 bg-gray-200 rounded-full">
                      <div className="w-0 h-full bg-primary rounded-full" />
                    </div>
                    <span className="text-sm text-gray-500 font-mono">
                      0:00 / {selectedCall.durationSeconds ? formatDuration(selectedCall.durationSeconds) : '0:00'}
                    </span>
                  </div>
                </div>
              )}

              {/* AI Summary */}
              {selectedCall.vapiSummary && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">AI Summary</h4>
                  <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                    <p className="text-gray-700">{selectedCall.vapiSummary}</p>
                  </div>
                </div>
              )}

              {/* Transcript */}
              {selectedCall.transcript && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Transcript</h4>
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 max-h-48 overflow-y-auto">
                    <p className="text-sm text-gray-600 whitespace-pre-wrap">{selectedCall.transcript}</p>
                  </div>
                </div>
              )}
            </div>
          )}
          <ModalFooter>
            <Button variant="outline" onClick={() => { setIsCallDetailOpen(false); setSelectedCall(null); }}>
              Close
            </Button>
          </ModalFooter>
        </Modal>
      </div>
    </PageWrapper>
  );
}
