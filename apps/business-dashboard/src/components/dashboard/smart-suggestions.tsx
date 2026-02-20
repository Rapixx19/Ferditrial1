'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';

// Types for the suggestions
export interface SuggestionItem {
  id: string;
  type: 'warning' | 'action' | 'info' | 'success';
  title: string;
  description: string;
  link?: string;
  linkText?: string;
  priority: 'high' | 'medium' | 'low';
  icon?: React.ReactNode;
  metric?: {
    value: number | string;
    label: string;
  };
}

interface SmartSuggestionsProps {
  pendingAppointments?: number;
  overdueFollowUps?: number;
  uncontactedLeads?: number;
  unreadMessages?: number;
  failedIntegrations?: number;
  lowStock?: number;
  cancelledAppointmentsRate?: number;
  missedCalls?: number;
  upcomingAppointments?: number;
  customSuggestions?: SuggestionItem[];
  className?: string;
  maxItems?: number;
}

const typeConfig = {
  warning: {
    bg: 'bg-amber-50 dark:bg-amber-900/20',
    border: 'border-amber-200 dark:border-amber-800',
    iconBg: 'bg-amber-100 dark:bg-amber-900/50',
    iconColor: 'text-amber-600 dark:text-amber-400',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
      </svg>
    ),
  },
  action: {
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    border: 'border-blue-200 dark:border-blue-800',
    iconBg: 'bg-blue-100 dark:bg-blue-900/50',
    iconColor: 'text-blue-600 dark:text-blue-400',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
      </svg>
    ),
  },
  info: {
    bg: 'bg-gray-50 dark:bg-gray-800/50',
    border: 'border-gray-200 dark:border-gray-700',
    iconBg: 'bg-gray-100 dark:bg-gray-800',
    iconColor: 'text-gray-600 dark:text-gray-400',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
      </svg>
    ),
  },
  success: {
    bg: 'bg-green-50 dark:bg-green-900/20',
    border: 'border-green-200 dark:border-green-800',
    iconBg: 'bg-green-100 dark:bg-green-900/50',
    iconColor: 'text-green-600 dark:text-green-400',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
};

export function SmartSuggestions({
  pendingAppointments = 0,
  overdueFollowUps = 0,
  uncontactedLeads = 0,
  unreadMessages = 0,
  failedIntegrations = 0,
  missedCalls = 0,
  upcomingAppointments = 0,
  customSuggestions = [],
  className,
  maxItems = 4,
}: SmartSuggestionsProps) {
  // Generate suggestions based on data
  const suggestions = useMemo<SuggestionItem[]>(() => {
    const items: SuggestionItem[] = [];

    // High priority: Failed integrations
    if (failedIntegrations > 0) {
      items.push({
        id: 'failed-integrations',
        type: 'warning',
        title: 'Integration Issues',
        description: `${failedIntegrations} integration${failedIntegrations > 1 ? 's' : ''} need${failedIntegrations === 1 ? 's' : ''} attention. Sync may be failing.`,
        link: '/integrations',
        linkText: 'View Integrations',
        priority: 'high',
        metric: { value: failedIntegrations, label: 'failing' },
      });
    }

    // High priority: Pending appointments need confirmation
    if (pendingAppointments > 0) {
      items.push({
        id: 'pending-appointments',
        type: 'action',
        title: 'Appointments Need Confirmation',
        description: `You have ${pendingAppointments} appointment${pendingAppointments > 1 ? 's' : ''} waiting to be confirmed.`,
        link: '/appointments?status=scheduled',
        linkText: 'Review Now',
        priority: 'high',
        metric: { value: pendingAppointments, label: 'pending' },
      });
    }

    // Medium priority: Overdue follow-ups
    if (overdueFollowUps > 0) {
      items.push({
        id: 'overdue-followups',
        type: 'warning',
        title: 'Overdue Follow-ups',
        description: `${overdueFollowUps} lead${overdueFollowUps > 1 ? 's' : ''} haven't been contacted in over 7 days.`,
        link: '/leads?sort=lastContacted',
        linkText: 'View Leads',
        priority: 'medium',
        metric: { value: overdueFollowUps, label: 'overdue' },
      });
    }

    // Medium priority: Uncontacted leads
    if (uncontactedLeads > 0) {
      items.push({
        id: 'uncontacted-leads',
        type: 'action',
        title: 'New Leads Waiting',
        description: `${uncontactedLeads} new lead${uncontactedLeads > 1 ? 's' : ''} haven't been contacted yet. Reach out to convert!`,
        link: '/leads?filter=uncontacted',
        linkText: 'Contact Leads',
        priority: 'medium',
        metric: { value: uncontactedLeads, label: 'new' },
      });
    }

    // Medium priority: Unread messages
    if (unreadMessages > 0) {
      items.push({
        id: 'unread-messages',
        type: 'action',
        title: 'Unread Messages',
        description: `You have ${unreadMessages} unread message${unreadMessages > 1 ? 's' : ''} from customers.`,
        link: '/messages?filter=unread',
        linkText: 'View Messages',
        priority: 'medium',
        metric: { value: unreadMessages, label: 'unread' },
      });
    }

    // Medium priority: Missed calls
    if (missedCalls > 0) {
      items.push({
        id: 'missed-calls',
        type: 'warning',
        title: 'Missed Calls Today',
        description: `${missedCalls} call${missedCalls > 1 ? 's were' : ' was'} missed. Consider following up with these customers.`,
        link: '/calls?status=missed',
        linkText: 'View Calls',
        priority: 'medium',
        metric: { value: missedCalls, label: 'missed' },
      });
    }

    // Positive: Upcoming appointments today
    if (upcomingAppointments > 0) {
      items.push({
        id: 'upcoming-today',
        type: 'info',
        title: 'Today\'s Schedule',
        description: `You have ${upcomingAppointments} appointment${upcomingAppointments > 1 ? 's' : ''} scheduled for today.`,
        link: '/appointments',
        linkText: 'View Schedule',
        priority: 'low',
        metric: { value: upcomingAppointments, label: 'today' },
      });
    }

    // Add custom suggestions
    items.push(...customSuggestions);

    // Sort by priority
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    items.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

    return items.slice(0, maxItems);
  }, [
    pendingAppointments,
    overdueFollowUps,
    uncontactedLeads,
    unreadMessages,
    failedIntegrations,
    missedCalls,
    upcomingAppointments,
    customSuggestions,
    maxItems,
  ]);

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-primary">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
        </svg>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          Recommended Actions
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {suggestions.map((suggestion) => {
          const config = typeConfig[suggestion.type];
          return (
            <div
              key={suggestion.id}
              className={cn(
                'rounded-lg border p-4 transition-shadow hover:shadow-md',
                config.bg,
                config.border,
              )}
            >
              <div className="flex items-start gap-3">
                {/* Icon */}
                <div className={cn('p-2 rounded-lg flex-shrink-0', config.iconBg, config.iconColor)}>
                  {suggestion.icon || config.icon}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                      {suggestion.title}
                    </h4>
                    {suggestion.metric && (
                      <span className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                        suggestion.type === 'warning' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300' :
                        suggestion.type === 'action' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300' :
                        suggestion.type === 'success' ? 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300' :
                        'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                      )}>
                        {suggestion.metric.value} {suggestion.metric.label}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    {suggestion.description}
                  </p>
                  {suggestion.link && (
                    <Link
                      href={suggestion.link}
                      className="inline-flex items-center gap-1 mt-2 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                    >
                      {suggestion.linkText || 'Take Action'}
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                      </svg>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default SmartSuggestions;
