'use client';

import { useState, useCallback } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatsCard, StatsGrid } from '@/components/ui/stats-card';
import { PageHeader } from '@/components/ui/page-header';
import { FilterBar, FilterConfig } from '@/components/ui/filter-bar';
import { DataTable, Column, Pagination } from '@/components/ui/data-table';
import { NoResultsEmptyState, ErrorEmptyState } from '@/components/ui/empty-state';
import { SkeletonStatsCard } from '@/components/ui/skeleton';
import { useAdminLeads, LeadStage, LeadSource, PlatformLead } from '@/lib/hooks/use-admin-leads';
import { formatDate } from '@/lib/utils';

// Filter configuration
const stageFilters: FilterConfig = {
  key: 'stage',
  label: 'Stage',
  options: [
    { value: 'new', label: 'New' },
    { value: 'contacted', label: 'Contacted' },
    { value: 'qualified', label: 'Qualified' },
    { value: 'converted', label: 'Converted' },
    { value: 'lost', label: 'Lost' },
  ],
};

const sourceFilters: FilterConfig = {
  key: 'source',
  label: 'Source',
  options: [
    { value: 'phone', label: 'Phone' },
    { value: 'web', label: 'Web' },
    { value: 'referral', label: 'Referral' },
    { value: 'social', label: 'Social' },
    { value: 'other', label: 'Other' },
  ],
};

export default function LeadsPage() {
  const [stageFilter, setStageFilter] = useState<LeadStage | ''>('');
  const [sourceFilter, setSourceFilter] = useState<LeadSource | ''>('');
  const [searchQuery, setSearchQuery] = useState('');

  const { leads, stats, isLoading, error, page, totalPages, setPage, refetch } = useAdminLeads({
    stage: stageFilter || undefined,
    source: sourceFilter || undefined,
    search: searchQuery || undefined,
  });

  const handleFilterChange = useCallback((key: string, value: string) => {
    if (key === 'stage') setStageFilter(value as LeadStage | '');
    if (key === 'source') setSourceFilter(value as LeadSource | '');
  }, []);

  const handleClearFilters = useCallback(() => {
    setStageFilter('');
    setSourceFilter('');
    setSearchQuery('');
  }, []);

  const getStageBadge = (stage: string) => {
    const config: Record<string, { variant: 'info' | 'warning' | 'primary' | 'success' | 'danger'; label: string }> = {
      new: { variant: 'info', label: 'New' },
      contacted: { variant: 'warning', label: 'Contacted' },
      qualified: { variant: 'primary', label: 'Qualified' },
      converted: { variant: 'success', label: 'Converted' },
      lost: { variant: 'danger', label: 'Lost' },
    };
    const stageConfig = config[stage] || { variant: 'default' as const, label: stage };
    return <Badge variant={stageConfig.variant}>{stageConfig.label}</Badge>;
  };

  const getSourceBadge = (source: string | null) => {
    const config: Record<string, { variant: 'default' | 'info' | 'primary'; label: string }> = {
      phone: { variant: 'primary', label: 'Phone' },
      web: { variant: 'info', label: 'Web' },
      referral: { variant: 'default', label: 'Referral' },
      social: { variant: 'info', label: 'Social' },
      other: { variant: 'default', label: 'Other' },
    };
    const sourceConfig = config[source || 'other'] || { variant: 'default' as const, label: source || 'Other' };
    return <Badge variant={sourceConfig.variant}>{sourceConfig.label}</Badge>;
  };

  // Table columns configuration
  const columns: Column<PlatformLead>[] = [
    {
      key: 'contact',
      header: 'Contact',
      render: (lead) => (
        <div>
          <p className="font-medium text-gray-900">{lead.name}</p>
          {lead.email && <p className="text-sm text-gray-500">{lead.email}</p>}
          {lead.phone && <p className="text-sm text-gray-400">{lead.phone}</p>}
        </div>
      ),
    },
    {
      key: 'tenant',
      header: 'Tenant',
      render: (lead) => <span className="text-sm text-gray-600">{lead.tenantName}</span>,
    },
    {
      key: 'source',
      header: 'Source',
      render: (lead) => getSourceBadge(lead.source),
    },
    {
      key: 'stage',
      header: 'Stage',
      render: (lead) => getStageBadge(lead.stage),
    },
    {
      key: 'assignedTo',
      header: 'Assigned To',
      render: (lead) =>
        lead.assignedUserName ? (
          <span className="text-sm text-gray-600">{lead.assignedUserName}</span>
        ) : (
          <span className="text-sm text-gray-400">Unassigned</span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (lead) => <span className="text-sm text-gray-600">{formatDate(lead.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: () => (
        <div className="flex gap-2">
          <button className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">View Tenant</button>
          <button className="text-sm text-gray-600 hover:text-gray-800">Details</button>
        </div>
      ),
    },
  ];

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Platform Leads"
          description="View leads from all tenants across the platform"
        />
        <Card>
          <ErrorEmptyState onRetry={refetch} message={error} />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Leads"
        description="View leads from all tenants across the platform"
      />

      {/* Stats Cards */}
      <StatsGrid columns={4}>
        {isLoading ? (
          <>
            <SkeletonStatsCard />
            <SkeletonStatsCard />
            <SkeletonStatsCard />
            <SkeletonStatsCard />
          </>
        ) : (
          <>
            <StatsCard
              title="Total Leads"
              value={stats?.total || 0}
              icon={<UserPlusIcon className="h-6 w-6" />}
              iconBgColor="bg-indigo-100"
              iconColor="text-indigo-600"
            />
            <StatsCard
              title="New This Week"
              value={stats?.newThisWeek || 0}
              icon={<SparkleIcon className="h-6 w-6" />}
              iconBgColor="bg-blue-100"
              iconColor="text-blue-600"
              trend={stats?.newThisWeek ? { value: 12, label: 'vs last week' } : undefined}
            />
            <StatsCard
              title="Converted (Month)"
              value={stats?.convertedThisMonth || 0}
              icon={<CheckIcon className="h-6 w-6" />}
              iconBgColor="bg-green-100"
              iconColor="text-green-600"
            />
            <StatsCard
              title="Qualified"
              value={stats?.byStage?.qualified || 0}
              icon={<ChartIcon className="h-6 w-6" />}
              iconBgColor="bg-yellow-100"
              iconColor="text-yellow-600"
            />
          </>
        )}
      </StatsGrid>

      {/* Stage Pipeline */}
      <Card>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Lead Pipeline</h3>
        <div className="flex gap-4 overflow-x-auto pb-2">
          {(['new', 'contacted', 'qualified', 'converted', 'lost'] as LeadStage[]).map((stage) => {
            const colors: Record<LeadStage, string> = {
              new: 'bg-blue-50 border-blue-100',
              contacted: 'bg-yellow-50 border-yellow-100',
              qualified: 'bg-indigo-50 border-indigo-100',
              converted: 'bg-green-50 border-green-100',
              lost: 'bg-red-50 border-red-100',
            };
            return (
              <div
                key={stage}
                className={`flex-1 min-w-[120px] p-4 rounded-xl border text-center ${colors[stage]}`}
              >
                <p className="text-2xl font-bold text-gray-900">{stats?.byStage?.[stage] || 0}</p>
                <p className="text-sm text-gray-600 capitalize">{stage}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Filters */}
      <FilterBar
        filters={[stageFilters, sourceFilters]}
        values={{ stage: stageFilter, source: sourceFilter }}
        onChange={handleFilterChange}
        onClear={handleClearFilters}
        searchPlaceholder="Search by name, email, or tenant..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Leads Table */}
      <DataTable
        columns={columns}
        data={leads}
        keyExtractor={(lead) => lead.id}
        isLoading={isLoading}
        emptyMessage="No leads found"
      />

      {/* Show custom empty state when no results match filters */}
      {!isLoading && leads.length === 0 && (stageFilter || sourceFilter || searchQuery) && (
        <Card>
          <NoResultsEmptyState onClearFilters={handleClearFilters} />
        </Card>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          className="bg-white rounded-xl border border-gray-200 shadow-sm"
        />
      )}
    </div>
  );
}

// Icons
function UserPlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
    </svg>
  );
}

function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function ChartIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}
