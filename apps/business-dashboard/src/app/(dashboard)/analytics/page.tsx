'use client';

import { useState, useCallback } from 'react';
import { StatCard } from '@/components/dashboard/stat-card';
import { AreaChart } from '@/components/charts/area-chart';
import { BarChart } from '@/components/charts/bar-chart';
import { DonutChart } from '@/components/charts/donut-chart';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PageWrapper } from '@/components/layout';
import { useAnalytics } from '@/lib/hooks';
import {
  exportToCSV,
  exportToPDF,
  generateExportFilename,
  formatExportCurrency,
  type CSVColumn,
  type PDFSection,
} from '@/lib/export-utils';

// Check if demo mode is enabled
const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

// ============================================================================
// ICONS
// ============================================================================

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
      />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
    </svg>
  );
}

function UsersIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
      />
    </svg>
  );
}

function CurrencyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function ChartIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
      />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
      />
    </svg>
  );
}

function SparklesIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
      />
    </svg>
  );
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
      />
    </svg>
  );
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

function formatDate(dateStr: string | number): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// ============================================================================
// LOADING SKELETON COMPONENTS
// ============================================================================

function KPISkeletonCard() {
  return (
    <Card className="shadow-soft-sm">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-12 w-12 rounded-lg" />
        </div>
      </CardContent>
    </Card>
  );
}

function ChartSkeleton({ height = 280 }: { height?: number }) {
  return (
    <Card className="shadow-soft-sm">
      <CardHeader>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-60" />
      </CardHeader>
      <CardContent>
        <Skeleton className="w-full" height={height} />
      </CardContent>
    </Card>
  );
}

function TableSkeleton() {
  return (
    <Card className="shadow-soft-sm">
      <CardHeader>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-60" />
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState('30d');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // Fetch analytics data using the hook
  const { data, isLoading, error, refresh } = useAnalytics(dateRange);

  const handleExport = useCallback((format: 'csv' | 'pdf') => {
    setExportMenuOpen(false);

    if (!data) {
      alert('No data available to export');
      return;
    }

    const filename = generateExportFilename('analytics-report');

    if (format === 'csv') {
      // Combine multiple data sets into one CSV
      type AnalyticsRow = Record<string, string | number> & {
        category: string;
        metric: string;
        value: string | number;
        period: string;
      };

      const csvData: AnalyticsRow[] = [
        // KPI data
        { category: 'KPI', metric: 'Total Calls', value: data.kpi.totalCalls, period: dateRange },
        { category: 'KPI', metric: 'Total Appointments', value: data.kpi.totalAppointments, period: dateRange },
        { category: 'KPI', metric: 'New Customers', value: data.kpi.newCustomers, period: dateRange },
        { category: 'KPI', metric: 'Revenue', value: formatExportCurrency(data.kpi.revenue), period: dateRange },
        { category: 'KPI', metric: 'Conversion Rate', value: `${data.kpi.conversionRate}%`, period: dateRange },
        { category: 'KPI', metric: 'Avg Response Time', value: `${data.kpi.avgResponseTime}s`, period: dateRange },
        // Top services
        ...data.topServices.map((s) => ({
          category: 'Top Service',
          metric: s.name,
          value: formatExportCurrency(s.revenue),
          period: dateRange,
        })),
        // Lead sources
        ...data.leadSources.map((s) => ({
          category: 'Lead Source',
          metric: s.name,
          value: s.value,
          period: dateRange,
        })),
      ];

      const columns: CSVColumn<AnalyticsRow>[] = [
        { header: 'Category', accessor: 'category' },
        { header: 'Metric', accessor: 'metric' },
        { header: 'Value', accessor: 'value' },
        { header: 'Period', accessor: 'period' },
      ];

      exportToCSV(csvData, columns, filename);
    } else {
      // PDF export
      const sections: PDFSection[] = [
        { type: 'title', content: 'Analytics Report' },
        { type: 'subtitle', content: `Period: ${dateRange === '7d' ? 'Last 7 Days' : dateRange === '30d' ? 'Last 30 Days' : dateRange === '90d' ? 'Last 90 Days' : 'Last 12 Months'}` },
        { type: 'spacer' },
        { type: 'title', content: 'Key Performance Indicators' },
        {
          type: 'table',
          columns: [
            { header: 'Metric', accessor: 'metric' },
            { header: 'Value', accessor: 'value' },
            { header: 'Trend', accessor: 'trend' },
          ],
          data: [
            { metric: 'Total Calls', value: data.kpi.totalCalls.toLocaleString(), trend: `${data.kpi.callsTrend > 0 ? '+' : ''}${data.kpi.callsTrend}%` },
            { metric: 'Appointments', value: data.kpi.totalAppointments.toLocaleString(), trend: `${data.kpi.appointmentsTrend > 0 ? '+' : ''}${data.kpi.appointmentsTrend}%` },
            { metric: 'New Customers', value: data.kpi.newCustomers.toLocaleString(), trend: `${data.kpi.customersTrend > 0 ? '+' : ''}${data.kpi.customersTrend}%` },
            { metric: 'Revenue', value: formatExportCurrency(data.kpi.revenue), trend: `${data.kpi.revenueTrend > 0 ? '+' : ''}${data.kpi.revenueTrend}%` },
            { metric: 'Conversion Rate', value: `${data.kpi.conversionRate}%`, trend: `${data.kpi.conversionTrend > 0 ? '+' : ''}${data.kpi.conversionTrend}%` },
          ],
        },
        { type: 'spacer' },
        { type: 'title', content: 'Lead Sources' },
        {
          type: 'chart',
          chartData: data.leadSources.map((s) => ({ label: s.name, value: s.value })),
        },
        { type: 'spacer' },
        { type: 'title', content: 'Top Performing Services' },
        {
          type: 'table',
          columns: [
            { header: 'Service', accessor: 'name' },
            { header: 'Appointments', accessor: 'appointments' },
            { header: 'Revenue', accessor: 'revenue' },
            { header: 'Rating', accessor: 'rating' },
          ],
          data: data.topServices.map((s) => ({
            name: s.name,
            appointments: s.appointments.toString(),
            revenue: formatExportCurrency(s.revenue),
            rating: s.rating.toString(),
          })),
        },
        { type: 'spacer' },
        { type: 'title', content: 'Top Customers' },
        {
          type: 'table',
          columns: [
            { header: 'Customer', accessor: 'name' },
            { header: 'Appointments', accessor: 'appointments' },
            { header: 'Revenue', accessor: 'revenue' },
            { header: 'Last Visit', accessor: 'lastVisit' },
          ],
          data: data.topCustomers.map((c) => ({
            name: c.name,
            appointments: c.appointments.toString(),
            revenue: formatExportCurrency(c.revenue),
            lastVisit: c.lastVisit,
          })),
        },
      ];

      exportToPDF({
        title: 'Analytics Report',
        subtitle: `Generated for the period: ${dateRange === '7d' ? 'Last 7 Days' : dateRange === '30d' ? 'Last 30 Days' : dateRange === '90d' ? 'Last 90 Days' : 'Last 12 Months'}`,
        sections,
        footer: 'Generated by Lucie AI Business Dashboard',
      });
    }
  }, [data, dateRange]);

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* ================================================================ */}
        {/* HEADER SECTION */}
        {/* ================================================================ */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics</h1>
            <p className="text-gray-500 dark:text-gray-400 mt-1">
              Comprehensive insights into your business performance
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Refresh Button */}
            <button
              onClick={() => refresh()}
              disabled={isLoading}
              className="p-2 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
              title="Refresh data"
            >
              <RefreshIcon className={`h-5 w-5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            {/* Date Range Selector */}
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm bg-white dark:bg-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="12m">Last 12 months</option>
            </select>

            {/* Export Button with Dropdown */}
            <div className="relative">
              <button
                onClick={() => setExportMenuOpen(!exportMenuOpen)}
                className="flex items-center gap-2 px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 dark:text-gray-200 transition-colors"
              >
                <DownloadIcon className="h-4 w-4" />
                Export
              </button>
              {exportMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setExportMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-40 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-20">
                    <button
                      onClick={() => handleExport('csv')}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 dark:text-gray-200 transition-colors"
                    >
                      Export as CSV
                    </button>
                    <button
                      onClick={() => handleExport('pdf')}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700 dark:text-gray-200 transition-colors"
                    >
                      Export as PDF
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Demo Mode Banner */}
        {isDemoMode && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex items-center gap-3">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-sm text-amber-800">
              <span className="font-medium">Demo Mode:</span> Displaying sample analytics data. Connect your account to see real metrics.
            </p>
          </div>
        )}

        {/* Error Banner */}
        {error && !isDemoMode && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-center gap-3">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-sm text-red-800">
              <span className="font-medium">Error loading analytics:</span> {error.message}. Showing cached data.
            </p>
          </div>
        )}

        {/* ================================================================ */}
        {/* KPI SUMMARY CARDS */}
        {/* ================================================================ */}
        {isLoading || !data ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <KPISkeletonCard key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard
              title="Total Calls"
              value={formatNumber(data.kpi.totalCalls)}
              trend={{
                value: data.kpi.callsTrend,
                direction: data.kpi.callsTrend > 0 ? 'up' : 'down',
                period: 'vs last period',
              }}
              icon={<PhoneIcon className="h-6 w-6" />}
              iconColor="primary"
            />
            <StatCard
              title="Appointments"
              value={formatNumber(data.kpi.totalAppointments)}
              trend={{
                value: data.kpi.appointmentsTrend,
                direction: data.kpi.appointmentsTrend > 0 ? 'up' : 'down',
                period: 'vs last period',
              }}
              icon={<CalendarIcon className="h-6 w-6" />}
              iconColor="success"
            />
            <StatCard
              title="New Customers"
              value={formatNumber(data.kpi.newCustomers)}
              trend={{
                value: data.kpi.customersTrend,
                direction: data.kpi.customersTrend > 0 ? 'up' : 'down',
                period: 'vs last period',
              }}
              icon={<UsersIcon className="h-6 w-6" />}
              iconColor="info"
            />
            <StatCard
              title="Revenue"
              value={formatCurrency(data.kpi.revenue)}
              trend={{
                value: data.kpi.revenueTrend,
                direction: data.kpi.revenueTrend > 0 ? 'up' : 'down',
                period: 'vs last period',
              }}
              icon={<CurrencyIcon className="h-6 w-6" />}
              iconColor="success"
            />
            <StatCard
              title="Conversion Rate"
              value={`${data.kpi.conversionRate}%`}
              trend={{
                value: data.kpi.conversionTrend,
                direction: data.kpi.conversionTrend > 0 ? 'up' : 'down',
                period: 'vs last period',
              }}
              icon={<ChartIcon className="h-6 w-6" />}
              iconColor="warning"
            />
            <StatCard
              title="Avg Response"
              value={`${data.kpi.avgResponseTime}s`}
              trend={{
                value: Math.abs(data.kpi.responseTrend),
                direction: data.kpi.responseTrend < 0 ? 'up' : 'down',
                period: 'vs last period',
              }}
              icon={<ClockIcon className="h-6 w-6" />}
              iconColor="info"
            />
          </div>
        )}

        {/* ================================================================ */}
        {/* MAIN CHARTS SECTION (2x2 Grid) */}
        {/* ================================================================ */}
        {isLoading || !data ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <ChartSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Call Volume Over Time */}
            <AreaChart
              data={data.callVolume}
              xKey="date"
              yKey="calls"
              title="Call Volume Over Time"
              subtitle="Daily incoming calls"
              height={280}
              formatXAxis={formatDate}
              color="rgb(99, 102, 241)"
              gradientFrom="rgba(99, 102, 241, 0.3)"
              gradientTo="rgba(99, 102, 241, 0)"
            />

            {/* Appointments by Status */}
            <BarChart
              data={data.appointmentsByStatus}
              xKey="status"
              yKey="count"
              title="Appointments by Status"
              subtitle="Distribution of appointment outcomes"
              height={280}
              colors={data.appointmentsByStatus.map((d) => d.color)}
              formatXAxis={(value) =>
                String(value).replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
              }
            />

            {/* Lead Sources */}
            <DonutChart
              data={data.leadSources}
              title="Lead Sources"
              subtitle="Where your leads come from"
              height={280}
              centerValue={data.leadSources.reduce((sum, item) => sum + item.value, 0)}
              centerLabel="Total Leads"
            />

            {/* Revenue by Service */}
            <BarChart
              data={data.revenueByService}
              xKey="service"
              yKey="revenue"
              title="Revenue by Service"
              subtitle="Revenue breakdown by service type"
              height={280}
              formatYAxis={(value) => `$${(value / 1000).toFixed(0)}k`}
              formatTooltip={(value) => formatCurrency(value)}
              color="rgb(16, 185, 129)"
            />
          </div>
        )}

        {/* ================================================================ */}
        {/* ADDITIONAL ANALYTICS */}
        {/* ================================================================ */}
        {isLoading || !data ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[1, 2].map((i) => (
              <ChartSkeleton key={i} height={250} />
            ))}
            <Card className="shadow-soft-sm">
              <CardHeader>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-48" />
              </CardHeader>
              <CardContent className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Busiest Hours */}
            <BarChart
              data={data.busiestHours}
              xKey="hour"
              yKey="calls"
              title="Busiest Hours"
              subtitle="Call distribution by hour of day"
              height={250}
              color="rgb(245, 158, 11)"
            />

            {/* Customer Acquisition */}
            <AreaChart
              data={data.customerAcquisition}
              xKey="date"
              yKey="customers"
              title="Customer Acquisition"
              subtitle="New customers over time"
              height={250}
              formatXAxis={formatDate}
              color="rgb(59, 130, 246)"
              gradientFrom="rgba(59, 130, 246, 0.3)"
              gradientTo="rgba(59, 130, 246, 0)"
            />

            {/* AI Performance Card */}
            <Card className="shadow-soft-sm">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <SparklesIcon className="h-5 w-5 text-primary" />
                  <CardTitle>AI Performance</CardTitle>
                </div>
                <CardDescription>AI assistant effectiveness metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Success Rate */}
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-600 dark:text-gray-400">Success Rate</span>
                      <span className="font-semibold text-green-600">{data.aiPerformance.successRate}%</span>
                    </div>
                    <div className="w-full h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-green-500 rounded-full transition-all duration-500"
                        style={{ width: `${data.aiPerformance.successRate}%` }}
                      />
                    </div>
                  </div>

                  {/* Avg Call Duration */}
                  <div className="flex justify-between items-center py-2 border-t border-gray-100 dark:border-gray-700">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Avg Call Duration</span>
                    <span className="font-semibold">{formatDuration(data.aiPerformance.avgDuration)}</span>
                  </div>

                  {/* Sentiment Breakdown */}
                  <div className="border-t border-gray-100 dark:border-gray-700 pt-3">
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Sentiment Breakdown</p>
                    <div className="flex gap-2">
                      <div className="flex-1 text-center p-2 bg-green-50 rounded-lg">
                        <p className="text-lg font-bold text-green-600">{data.aiPerformance.sentiment.positive}%</p>
                        <p className="text-xs text-green-700">Positive</p>
                      </div>
                      <div className="flex-1 text-center p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                        <p className="text-lg font-bold text-gray-600 dark:text-gray-300">{data.aiPerformance.sentiment.neutral}%</p>
                        <p className="text-xs text-gray-700 dark:text-gray-400">Neutral</p>
                      </div>
                      <div className="flex-1 text-center p-2 bg-red-50 rounded-lg">
                        <p className="text-lg font-bold text-red-600">{data.aiPerformance.sentiment.negative}%</p>
                        <p className="text-xs text-red-700">Negative</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ================================================================ */}
        {/* TOP INTENTS */}
        {/* ================================================================ */}
        {isLoading || !data ? (
          <Card className="shadow-soft-sm">
            <CardHeader>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-60" />
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-lg" />
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-soft-sm">
            <CardHeader>
              <CardTitle>Top Call Intents</CardTitle>
              <CardDescription>Most common reasons customers are calling</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {data.aiPerformance.intents.map((item, index) => (
                  <div
                    key={item.intent}
                    className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant={index === 0 ? 'primary' : 'default'}>#{index + 1}</Badge>
                      <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{item.percent}%</span>
                    </div>
                    <p className="font-medium text-gray-900 dark:text-white mb-1">{item.intent}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{formatNumber(item.count)} calls</p>
                    <div className="mt-2 w-full h-1.5 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ================================================================ */}
        {/* DATA TABLES SECTION */}
        {/* ================================================================ */}
        {isLoading || !data ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <TableSkeleton />
            <TableSkeleton />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Performing Services */}
            <Card className="shadow-soft-sm">
              <CardHeader>
                <CardTitle>Top Performing Services</CardTitle>
                <CardDescription>Services ranked by appointments and revenue</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Service
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Appointments
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Revenue
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Rating
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {data.topServices.map((service, index) => (
                        <tr key={service.name} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-medium">
                                {index + 1}
                              </span>
                              <span className="font-medium text-gray-900 dark:text-white">{service.name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                            {formatNumber(service.appointments)}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-gray-900 dark:text-white">
                            {formatCurrency(service.revenue)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <svg className="h-4 w-4 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                              </svg>
                              <span className="font-medium text-gray-700 dark:text-gray-300">{service.rating}</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Top Customers */}
            <Card className="shadow-soft-sm">
              <CardHeader>
                <CardTitle>Top Customers</CardTitle>
                <CardDescription>Customers ranked by appointments and revenue</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Customer
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Appointments
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Revenue
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Last Visit
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {data.topCustomers.map((customer, index) => (
                        <tr key={customer.name} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 text-xs font-medium">
                                {index + 1}
                              </span>
                              <span className="font-medium text-gray-900 dark:text-white">{customer.name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right text-gray-600 dark:text-gray-300">
                            {customer.appointments}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-gray-900 dark:text-white">
                            {formatCurrency(customer.revenue)}
                          </td>
                          <td className="px-4 py-3 text-right text-gray-500 dark:text-gray-400 text-sm">
                            {customer.lastVisit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ================================================================ */}
        {/* TRENDS SUMMARY */}
        {/* ================================================================ */}
        {isLoading || !data ? (
          <Card className="shadow-soft-sm">
            <CardHeader>
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-60" />
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-32 w-full rounded-lg" />
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-soft-sm">
            <CardHeader>
              <CardTitle>Recent Trends Summary</CardTitle>
              <CardDescription>Key insights from your analytics data</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-100 dark:border-green-800">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-800 flex items-center justify-center">
                      <svg className="h-4 w-4 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                      </svg>
                    </div>
                    <span className="text-sm font-medium text-green-800 dark:text-green-300">Growth</span>
                  </div>
                  <p className="text-sm text-green-700 dark:text-green-400">
                    Customer acquisition is up <span className="font-bold">{data.kpi.customersTrend}%</span> compared to the previous period.
                  </p>
                </div>

                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-800 flex items-center justify-center">
                      <PhoneIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="text-sm font-medium text-blue-800 dark:text-blue-300">Engagement</span>
                  </div>
                  <p className="text-sm text-blue-700 dark:text-blue-400">
                    Peak call hours are between <span className="font-bold">10 AM - 2 PM</span>. Consider adjusting staffing.
                  </p>
                </div>

                <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-100 dark:border-purple-800">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-800 flex items-center justify-center">
                      <SparklesIcon className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    </div>
                    <span className="text-sm font-medium text-purple-800 dark:text-purple-300">AI Efficiency</span>
                  </div>
                  <p className="text-sm text-purple-700 dark:text-purple-400">
                    AI handles <span className="font-bold">{data.aiPerformance.successRate}%</span> of calls successfully without human intervention.
                  </p>
                </div>

                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-100 dark:border-amber-800">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-800 flex items-center justify-center">
                      <CurrencyIcon className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <span className="text-sm font-medium text-amber-800 dark:text-amber-300">Revenue</span>
                  </div>
                  <p className="text-sm text-amber-700 dark:text-amber-400">
                    <span className="font-bold">{data.revenueByService[0]?.service || 'Top service'}</span> is your top revenue generator at {formatCurrency(data.revenueByService[0]?.revenue || 0)}.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </PageWrapper>
  );
}
