'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
// DashboardLayout is provided by the route layout, do not import here
// import { DashboardLayout } from '@/components/layout';
import { PageWrapper } from '@/components/layout';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton, StatCardSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { cn, formatCurrency, formatRelativeTime } from '@/lib/utils';
import { useLeads, type LeadWithDetails } from '@/lib/hooks/use-leads';
import { useToast } from '@/lib/hooks/use-toast';
import type { LeadSource, CreateLeadInput } from '@/types';

// Source options for filter and form
const sourceOptions = [
  { value: '', label: 'All Sources' },
  { value: 'website', label: 'Website' },
  { value: 'referral', label: 'Referral' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'cold_call', label: 'Cold Call' },
  { value: 'email_campaign', label: 'Email Campaign' },
  { value: 'trade_show', label: 'Trade Show' },
  { value: 'advertisement', label: 'Advertisement' },
  { value: 'partner', label: 'Partner' },
  { value: 'other', label: 'Other' },
];

const sourceLabels: Record<string, string> = {
  website: 'Website',
  referral: 'Referral',
  social_media: 'Social',
  cold_call: 'Cold Call',
  email_campaign: 'Email',
  trade_show: 'Trade Show',
  advertisement: 'Ad',
  partner: 'Partner',
  other: 'Other',
};

const sourceBadgeVariants: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'> = {
  website: 'info',
  referral: 'success',
  social_media: 'primary',
  cold_call: 'warning',
  email_campaign: 'default',
  trade_show: 'danger',
  advertisement: 'info',
  partner: 'success',
  other: 'default',
};

// Lead Card Component
interface LeadCardProps {
  lead: LeadWithDetails;
  onDragStart: (e: React.DragEvent, leadId: string) => void;
  onClick: (lead: LeadWithDetails) => void;
}

function LeadCard({ lead, onDragStart, onClick }: LeadCardProps) {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, lead.id)}
      onClick={() => onClick(lead)}
      className="bg-white rounded-lg border border-gray-200 p-4 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-gray-900 truncate">{lead.displayName}</h4>
          <p className="text-sm text-gray-500 truncate">{lead.company || 'No company'}</p>
        </div>
        {lead.assignedToStaff && (
          <Avatar name={lead.assignedToStaff.name} size="sm" />
        )}
      </div>

      <div className="flex items-center justify-between mb-3">
        <span className="text-lg font-semibold text-gray-900">
          {lead.value ? formatCurrency(lead.value) : '-'}
        </span>
        {lead.source && (
          <Badge variant={sourceBadgeVariants[lead.source] || 'default'} size="sm">
            {sourceLabels[lead.source] || lead.source}
          </Badge>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span className="flex items-center gap-1">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {lead.daysInStage} day{lead.daysInStage !== 1 ? 's' : ''} in stage
        </span>
        {lead.lastContactedAt && (
          <span className="text-gray-400">{formatRelativeTime(lead.lastContactedAt)}</span>
        )}
      </div>
    </div>
  );
}

// Lead Card Skeleton
function LeadCardSkeleton() {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0 space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton variant="circular" className="h-8 w-8" />
      </div>
      <div className="flex items-center justify-between mb-3">
        <Skeleton className="h-6 w-20" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="flex items-center justify-between">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  );
}

// Stats Card Component
function StatCard({ label, value, change, icon, isLoading }: { label: string; value: string; change?: string; icon: React.ReactNode; isLoading?: boolean }) {
  if (isLoading) {
    return <StatCardSkeleton />;
  }

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className="p-3 rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="text-2xl font-semibold text-gray-900">{value}</p>
        {change && <p className="text-xs text-green-600">{change}</p>}
      </div>
    </Card>
  );
}

// Activity Icon Component
function ActivityIcon({ type }: { type: 'call' | 'email' | 'meeting' | 'note' | 'stage_change' | 'task' }) {
  const iconClasses = "w-4 h-4";
  switch (type) {
    case 'call':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={iconClasses}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
        </svg>
      );
    case 'email':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={iconClasses}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
        </svg>
      );
    case 'meeting':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={iconClasses}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
      );
    case 'note':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={iconClasses}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      );
    case 'stage_change':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={iconClasses}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
        </svg>
      );
    case 'task':
      return (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={iconClasses}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    default:
      return null;
  }
}

// Error Alert Component
function ErrorAlert({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
      <div className="flex items-start gap-3">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>
        <div className="flex-1">
          <h4 className="font-medium text-red-800">Error loading leads</h4>
          <p className="text-sm text-red-600 mt-1">{message}</p>
          {onRetry && (
            <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              Try Again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// Hook for detecting mobile screen
function useIsMobile(breakpoint: number = 768) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth < breakpoint);
    };

    // Check on mount
    checkIsMobile();

    // Listen for resize events
    window.addEventListener('resize', checkIsMobile);
    return () => window.removeEventListener('resize', checkIsMobile);
  }, [breakpoint]);

  return isMobile;
}

export default function LeadsPage() {
  const { toast } = useToast();
  const isMobile = useIsMobile(768);
  const [userPreferredView, setUserPreferredView] = useState<'kanban' | 'list'>('kanban');
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<LeadWithDetails | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | undefined>();

  // Auto-switch to list view on mobile, but respect user preference on desktop
  const viewMode = useMemo(() => {
    if (isMobile) return 'list';
    return userPreferredView;
  }, [isMobile, userPreferredView]);

  // Form state for new lead
  const [newLeadForm, setNewLeadForm] = useState<CreateLeadInput>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
    source: undefined,
    value: undefined,
    assignedStaffId: undefined,
    notes: '',
  });

  // Use the leads hook
  const {
    leads,
    stats,
    pipelines,
    stages,
    staff,
    leadsByStage,
    filters,
    updateFilters,
    isLoading,
    isLoadingStats,
    error,
    refresh,
    moveLeadToStage,
    createLead,
  } = useLeads({ pipelineId: selectedPipelineId });

  // Drag and drop handlers
  const handleDragStart = useCallback((e: React.DragEvent, leadId: string) => {
    setDraggedLeadId(leadId);
    e.dataTransfer.effectAllowed = 'move';
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    if (draggedLeadId) {
      try {
        await moveLeadToStage(draggedLeadId, stageId);
        toast({
          type: 'success',
          title: 'Lead has been moved to the new stage.',
        });
      } catch {
        toast({
          type: 'error',
          title: 'Failed to move lead. Please try again.',
        });
      }
      setDraggedLeadId(null);
    }
  }, [draggedLeadId, moveLeadToStage, toast]);

  // Open lead detail
  const handleLeadClick = (lead: LeadWithDetails) => {
    setSelectedLead(lead);
    setIsDetailOpen(true);
  };

  // Update selected lead when leads change
  useEffect(() => {
    if (selectedLead) {
      const updated = leads.find((l) => l.id === selectedLead.id);
      if (updated) {
        setSelectedLead(updated);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, selectedLead?.id]);

  // Move to next stage
  const moveToNextStage = async () => {
    if (!selectedLead) return;
    const currentIndex = stages.findIndex((s) => s.id === selectedLead.stageId);
    if (currentIndex < stages.length - 1) {
      const nextStage = stages[currentIndex + 1];
      try {
        await moveLeadToStage(selectedLead.id, nextStage.id);
        toast({
          type: 'success',
          title: `Lead moved to ${nextStage.name}.`,
        });
      } catch {
        toast({
          type: 'error',
          title: 'Failed to move lead. Please try again.',
        });
      }
    }
  };

  // Handle add lead form submission
  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await createLead({
        ...newLeadForm,
        stageId: stages[0]?.id,
      });

      toast({
        type: 'success',
        title: 'New lead has been added successfully.',
      });

      setIsAddModalOpen(false);
      setNewLeadForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        company: '',
        source: undefined,
        value: undefined,
        assignedStaffId: undefined,
        notes: '',
      });
    } catch {
      toast({
        type: 'error',
        title: 'Failed to create lead. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Get stage totals
  const getStageTotals = (stageId: string) => {
    const stageLeads = leadsByStage[stageId] || [];
    const count = stageLeads.length;
    const value = stageLeads.reduce((sum, lead) => sum + (lead.value || 0), 0);
    return { count, value };
  };

  // Staff options for select
  const staffOptions = [
    { value: '', label: 'Select team member' },
    ...staff.map((s) => ({ value: s.id, label: s.name })),
  ];

  // Build filter source options
  const filterSourceOptions = [
    { value: 'all', label: 'All Sources' },
    ...sourceOptions.filter((o) => o.value !== ''),
  ];

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Leads Pipeline</h1>
            <p className="text-gray-500 mt-1">Track and manage your sales opportunities</p>
          </div>
          <div className="flex items-center gap-3">
            {/* View toggle - hidden on mobile since we auto-switch to list */}
            <div className={cn(
              "items-center bg-gray-100 rounded-lg p-1",
              isMobile ? "hidden" : "flex"
            )}>
              <button
                onClick={() => setUserPreferredView('kanban')}
                aria-label="Switch to Kanban view"
                aria-pressed={viewMode === 'kanban'}
                className={cn(
                  'px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5',
                  viewMode === 'kanban' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-900'
                )}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 4.5v15m6-15v15m-10.875 0h15.75c.621 0 1.125-.504 1.125-1.125V5.625c0-.621-.504-1.125-1.125-1.125H4.125C3.504 4.5 3 5.004 3 5.625v12.75c0 .621.504 1.125 1.125 1.125z" />
                </svg>
                Kanban
              </button>
              <button
                onClick={() => setUserPreferredView('list')}
                aria-label="Switch to List view"
                aria-pressed={viewMode === 'list'}
                className={cn(
                  'px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5',
                  viewMode === 'list' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-900'
                )}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                </svg>
                List
              </button>
            </div>

            {/* Mobile indicator showing we're in list view */}
            {isMobile && (
              <span className="text-xs text-gray-500 dark:text-gray-400 px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded">
                List view (mobile)
              </span>
            )}

            {/* Pipeline filter */}
            {pipelines.length > 1 && (
              <Select
                options={[
                  { value: '', label: 'Default Pipeline' },
                  ...pipelines.map((p) => ({ value: p.id, label: p.name })),
                ]}
                value={selectedPipelineId || ''}
                onChange={(value) => setSelectedPipelineId(value || undefined)}
                className="w-44"
              />
            )}

            {/* Source filter */}
            <Select
              options={filterSourceOptions}
              value={filters.source}
              onChange={(value) => updateFilters({ source: value as LeadSource | 'all' })}
              className="w-40"
            />

            {/* Add Lead button */}
            <Button onClick={() => setIsAddModalOpen(true)}>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              Add Lead
            </Button>
          </div>
        </div>

        {/* Error state */}
        {error && (
          <ErrorAlert message={error.message} onRetry={refresh} />
        )}

        {/* Stats bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Leads"
            value={stats.total.toString()}
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
              </svg>
            }
          />
          <StatCard
            label="New This Week"
            value={stats.newThisWeek.toString()}
            change="+12% vs last week"
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
              </svg>
            }
          />
          <StatCard
            label="Conversion Rate"
            value={`${stats.conversionRate.toFixed(1)}%`}
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941" />
              </svg>
            }
          />
          <StatCard
            label="Pipeline Value"
            value={formatCurrency(stats.pipelineValue)}
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
        </div>

        {/* Search bar */}
        <div className="relative max-w-md">
          <Input
            placeholder="Search leads by name, company, or email..."
            value={filters.search}
            onChange={(e) => updateFilters({ search: e.target.value })}
            leftIcon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
            }
          />
        </div>

        {/* Kanban / List view */}
        {viewMode === 'kanban' ? (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {isLoading ? (
              // Loading skeleton for Kanban
              <>
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex-shrink-0 w-80">
                    <div className="flex items-center justify-between mb-3 px-1">
                      <div className="flex items-center gap-2">
                        <Skeleton variant="circular" className="h-3 w-3" />
                        <Skeleton className="h-5 w-20" />
                        <Skeleton className="h-5 w-8 rounded-full" />
                      </div>
                      <Skeleton className="h-4 w-16" />
                    </div>
                    <div className="space-y-3 min-h-[500px] rounded-lg p-3 bg-gray-50">
                      {[1, 2, 3].map((j) => (
                        <LeadCardSkeleton key={j} />
                      ))}
                    </div>
                  </div>
                ))}
              </>
            ) : (
              stages.map((stage) => {
                const { count, value } = getStageTotals(stage.id);
                const stageLeads = leadsByStage[stage.id] || [];

                return (
                  <div
                    key={stage.id}
                    className="flex-shrink-0 w-80"
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, stage.id)}
                  >
                    {/* Stage header */}
                    <div className="flex items-center justify-between mb-3 px-1">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: stage.color || '#6B7280' }}
                        />
                        <h3 className="font-semibold text-gray-900">{stage.name}</h3>
                        <span className="text-sm text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{count}</span>
                      </div>
                      <span className="text-sm font-medium text-gray-600">{formatCurrency(value)}</span>
                    </div>

                    {/* Stage cards */}
                    <div
                      className={cn(
                        'space-y-3 min-h-[500px] rounded-lg p-3 transition-colors',
                        stage.bgColor,
                        draggedLeadId && 'border-2 border-dashed border-gray-300'
                      )}
                    >
                      {stageLeads.length > 0 ? (
                        stageLeads.map((lead) => (
                          <LeadCard
                            key={lead.id}
                            lead={lead}
                            onDragStart={handleDragStart}
                            onClick={handleLeadClick}
                          />
                        ))
                      ) : (
                        <div className="text-center text-sm text-gray-500 py-8">
                          <p>No leads in this stage</p>
                          <p className="text-xs mt-1">Drag leads here to move them</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* List view */
          <Card padding="none" className="overflow-hidden">
            {isLoading ? (
              <div className="p-4">
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-4">
                      <Skeleton className="h-10 w-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-1/3" />
                        <Skeleton className="h-3 w-1/4" />
                      </div>
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-5 w-20 rounded-full" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  ))}
                </div>
              </div>
            ) : leads.length === 0 ? (
              <EmptyState
                icon={
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                  </svg>
                }
                title="No leads in your pipeline"
                description="Leads from calls and forms will appear here."
                action={{
                  label: 'Add Lead',
                  onClick: () => setIsAddModalOpen(true),
                }}
              />
            ) : (
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Company</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Value</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Source</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Stage</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Assigned To</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Last Contact</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {leads.map((lead) => {
                    const stage = stages.find((s) => s.id === lead.stageId);
                    return (
                      <tr key={lead.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer" onClick={() => handleLeadClick(lead)}>
                        <td className="px-4 py-4">
                          <div>
                            <p className="font-medium text-gray-900">{lead.displayName}</p>
                            <p className="text-sm text-gray-500">{lead.email || '-'}</p>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-900">{lead.company || '-'}</td>
                        <td className="px-4 py-4 text-sm font-medium text-gray-900">
                          {lead.value ? formatCurrency(lead.value) : '-'}
                        </td>
                        <td className="px-4 py-4">
                          {lead.source && (
                            <Badge variant={sourceBadgeVariants[lead.source] || 'default'} size="sm">
                              {sourceLabels[lead.source] || lead.source}
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: stage?.color || '#6B7280' }}
                            />
                            <span className="text-sm text-gray-900">{stage?.name || '-'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {lead.assignedToStaff ? (
                            <div className="flex items-center gap-2">
                              <Avatar name={lead.assignedToStaff.name} size="xs" />
                              <span className="text-sm text-gray-900">{lead.assignedToStaff.name}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-sm text-gray-500">
                          {lead.lastContactedAt ? formatRelativeTime(lead.lastContactedAt) : 'Never'}
                        </td>
                        <td className="px-4 py-4">
                          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleLeadClick(lead); }}>
                            View
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </Card>
        )}

        {/* Lead Detail Slide-over */}
        {selectedLead && (
          <div
            className={cn(
              'fixed inset-0 z-50 transition-opacity',
              isDetailOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
            )}
          >
            {/* Overlay */}
            <div
              className="fixed inset-0 bg-black/30"
              onClick={() => setIsDetailOpen(false)}
            />

            {/* Slide-over panel */}
            <div
              className={cn(
                'fixed inset-y-0 right-0 w-full max-w-lg bg-white shadow-xl transform transition-transform',
                isDetailOpen ? 'translate-x-0' : 'translate-x-full'
              )}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-gray-200">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">{selectedLead.displayName}</h2>
                  <p className="text-sm text-gray-500">{selectedLead.company || 'No company'}</p>
                </div>
                <button
                  onClick={() => setIsDetailOpen(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Content */}
              <div className="p-4 space-y-6 overflow-y-auto h-[calc(100vh-140px)]">
                {/* Quick info */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-500 mb-1">Value</p>
                    <p className="text-lg font-semibold text-gray-900">
                      {selectedLead.value ? formatCurrency(selectedLead.value) : '-'}
                    </p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-500 mb-1">Stage</p>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: stages.find(s => s.id === selectedLead.stageId)?.color || '#6B7280' }}
                      />
                      <p className="text-lg font-semibold text-gray-900">
                        {stages.find(s => s.id === selectedLead.stageId)?.name || '-'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Contact info */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Contact Information</h3>
                  <div className="space-y-2">
                    {selectedLead.email && (
                      <div className="flex items-center gap-3 text-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-gray-400">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                        </svg>
                        <span className="text-gray-600">{selectedLead.email}</span>
                      </div>
                    )}
                    {selectedLead.phone && (
                      <div className="flex items-center gap-3 text-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-gray-400">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                        </svg>
                        <span className="text-gray-600">{selectedLead.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-3 text-sm">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-gray-400">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                      </svg>
                      <span className="text-gray-600">
                        {selectedLead.assignedToStaff
                          ? `Assigned to ${selectedLead.assignedToStaff.name}`
                          : 'Unassigned'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Notes */}
                {selectedLead.notes && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-3">Notes</h3>
                    <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">{selectedLead.notes}</p>
                  </div>
                )}

                {/* Score and Tags */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-2">Lead Score</h3>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-primary rounded-full h-2"
                          style={{ width: `${selectedLead.score}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-gray-900">{selectedLead.score}</span>
                    </div>
                  </div>
                  {selectedLead.tags && selectedLead.tags.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-gray-900 mb-2">Tags</h3>
                      <div className="flex flex-wrap gap-1">
                        {selectedLead.tags.map((tag) => (
                          <Badge key={tag} variant="default" size="sm">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Activity Timeline (placeholder) */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">Activity Timeline</h3>
                  <div className="space-y-4">
                    <div className="flex gap-3">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600">
                        <ActivityIcon type="note" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-900">Lead created</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {formatRelativeTime(selectedLead.createdAt)}
                        </p>
                      </div>
                    </div>
                    {selectedLead.lastContactedAt && (
                      <div className="flex gap-3">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600">
                          <ActivityIcon type="call" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900">Last contacted</p>
                          <p className="text-xs text-gray-500 mt-1">
                            {formatRelativeTime(selectedLead.lastContactedAt)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick actions footer */}
              <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 bg-white">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                    </svg>
                    Add Note
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                    </svg>
                    Schedule Call
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={moveToNextStage}
                    disabled={selectedLead.stageId === stages[stages.length - 1]?.id}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                    </svg>
                    Next Stage
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Add Lead Modal */}
        <Modal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          title="Add New Lead"
          description="Enter the lead information below"
          size="lg"
        >
          <form onSubmit={handleAddLead} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="First Name"
                placeholder="Enter first name"
                value={newLeadForm.firstName || ''}
                onChange={(e) => setNewLeadForm({ ...newLeadForm, firstName: e.target.value })}
                required
              />
              <Input
                label="Last Name"
                placeholder="Enter last name"
                value={newLeadForm.lastName || ''}
                onChange={(e) => setNewLeadForm({ ...newLeadForm, lastName: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Email"
                type="email"
                placeholder="email@example.com"
                value={newLeadForm.email || ''}
                onChange={(e) => setNewLeadForm({ ...newLeadForm, email: e.target.value })}
              />
              <Input
                label="Phone"
                type="tel"
                placeholder="+1 (555) 000-0000"
                value={newLeadForm.phone || ''}
                onChange={(e) => setNewLeadForm({ ...newLeadForm, phone: e.target.value })}
              />
            </div>
            <Input
              label="Company"
              placeholder="Enter company name"
              value={newLeadForm.company || ''}
              onChange={(e) => setNewLeadForm({ ...newLeadForm, company: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Value"
                type="number"
                placeholder="0.00"
                leftIcon={<span className="text-gray-500">$</span>}
                value={newLeadForm.value?.toString() || ''}
                onChange={(e) => setNewLeadForm({ ...newLeadForm, value: e.target.value ? parseFloat(e.target.value) : undefined })}
              />
              <Select
                label="Source"
                options={sourceOptions.filter(o => o.value !== '')}
                value={newLeadForm.source || ''}
                onChange={(value) => setNewLeadForm({ ...newLeadForm, source: value as LeadSource || undefined })}
                placeholder="Select source"
              />
            </div>
            <Select
              label="Assigned To"
              options={staffOptions}
              value={newLeadForm.assignedStaffId || ''}
              onChange={(value) => setNewLeadForm({ ...newLeadForm, assignedStaffId: value || undefined })}
              placeholder="Select team member"
            />
            <ModalFooter>
              <Button variant="outline" type="button" onClick={() => setIsAddModalOpen(false)} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Adding...' : 'Add Lead'}
              </Button>
            </ModalFooter>
          </form>
        </Modal>
      </div>
    </PageWrapper>
  );
}
