'use client';

import { useRouter } from 'next/navigation';
import { PageWrapper } from '@/components/layout';
import {
  CustomersStatCard,
  AppointmentsStatCard,
  CallsStatCard,
  LeadsStatCard,
  ActivityFeed,
  UpcomingAppointments,
  QuickActions,
  type Activity,
} from '@/components/dashboard';
import { AreaChart, BarChart } from '@/components/charts';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

// ============================================================================
// MOCK DATA
// ============================================================================

// Stats data
const mockStats = {
  customers: {
    total: 1234,
    newThisMonth: 87,
  },
  appointments: {
    todayCount: 8,
    upcomingCount: 23,
  },
  calls: {
    totalCalls: 156,
    averageDuration: 245, // in seconds (4:05)
  },
  leads: {
    total: 45,
    conversionRate: 12,
  },
};

// Call trends data for the last 7 days
const mockCallTrendsData = [
  { date: '2026-01-14', calls: 18 },
  { date: '2026-01-15', calls: 24 },
  { date: '2026-01-16', calls: 21 },
  { date: '2026-01-17', calls: 28 },
  { date: '2026-01-18', calls: 32 },
  { date: '2026-01-19', calls: 15 },
  { date: '2026-01-20', calls: 18 },
];

// Appointment status data
const mockAppointmentStatusData = [
  { status: 'completed', count: 45 },
  { status: 'confirmed', count: 28 },
  { status: 'scheduled', count: 18 },
  { status: 'pending', count: 12 },
  { status: 'cancelled', count: 8 },
  { status: 'no_show', count: 4 },
];

// Upcoming appointments
const mockUpcomingAppointments = [
  {
    id: 'apt-1',
    startTime: new Date().toISOString(),
    customer: {
      id: 'cust-1',
      firstName: 'Sarah',
      lastName: 'Johnson',
    },
    service: { name: 'Consultation Call' },
    staff: { firstName: 'Mike', lastName: 'Smith' },
    status: 'confirmed' as const,
  },
  {
    id: 'apt-2',
    startTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
    customer: {
      id: 'cust-2',
      firstName: 'David',
      lastName: 'Chen',
    },
    service: { name: 'Product Demo' },
    staff: { firstName: 'Emily', lastName: 'Brown' },
    status: 'scheduled' as const,
  },
  {
    id: 'apt-3',
    startTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
    customer: {
      id: 'cust-3',
      firstName: 'Maria',
      lastName: 'Garcia',
    },
    service: { name: 'Follow-up Meeting' },
    staff: { firstName: 'James', lastName: 'Wilson' },
    status: 'pending' as const,
  },
  {
    id: 'apt-4',
    startTime: new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString(), // Tomorrow + 2 hours
    customer: {
      id: 'cust-4',
      firstName: 'Robert',
      lastName: 'Taylor',
    },
    service: { name: 'Onboarding Session' },
    staff: { firstName: 'Lisa', lastName: 'Anderson' },
    status: 'confirmed' as const,
  },
];

// Activity feed data
const mockActivities: Activity[] = [
  {
    id: 'act-1',
    type: 'call',
    title: 'Call completed with Sarah Johnson',
    description: 'Duration: 8 minutes - Consultation about pricing plans',
    timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(), // 15 mins ago
    status: 'success',
  },
  {
    id: 'act-2',
    type: 'appointment',
    title: 'New appointment scheduled',
    description: 'Product Demo with David Chen - Tomorrow at 2:00 PM',
    timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(), // 45 mins ago
    status: 'info',
  },
  {
    id: 'act-3',
    type: 'lead',
    title: 'New lead captured',
    description: 'Jennifer Martinez - Interested in Enterprise plan',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    status: 'warning',
  },
  {
    id: 'act-4',
    type: 'customer',
    title: 'Customer profile updated',
    description: 'Robert Taylor - Updated contact information',
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 hours ago
    status: 'info',
  },
  {
    id: 'act-5',
    type: 'message',
    title: 'SMS sent to Maria Garcia',
    description: 'Appointment reminder for tomorrow',
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 hours ago
    status: 'success',
  },
  {
    id: 'act-6',
    type: 'call',
    title: 'Missed call from unknown number',
    description: '+1 (555) 123-4567 - No voicemail left',
    timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(), // 8 hours ago
    status: 'error',
  },
];

// ============================================================================
// SIDEBAR PLACEHOLDER COMPONENT
// ============================================================================

function SidebarPlaceholder() {
  const navItems = [
    { label: 'Dashboard', icon: 'grid', active: true },
    { label: 'Customers', icon: 'users' },
    { label: 'Appointments', icon: 'calendar' },
    { label: 'Calls', icon: 'phone' },
    { label: 'Leads', icon: 'trending-up' },
    { label: 'Messages', icon: 'message' },
    { label: 'Analytics', icon: 'chart' },
    { label: 'Settings', icon: 'settings' },
  ];

  return (
    <aside className="w-64 bg-white border-r border-gray-200 min-h-screen flex flex-col">
      {/* Logo */}
      <div className="h-16 flex items-center px-6 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-white font-bold text-sm">V</span>
          </div>
          <span className="font-semibold text-gray-900">VecteraAI</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4">
        <ul className="space-y-1">
          {navItems.map((item) => (
            <li key={item.label}>
              <button
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  item.active
                    ? 'bg-primary/10 text-primary'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <span className="h-5 w-5 flex items-center justify-center">
                  <NavIcon name={item.icon} />
                </span>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* User section */}
      <div className="p-4 border-t border-gray-100">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
            <span className="text-primary font-medium text-sm">JD</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">John Doe</p>
            <p className="text-xs text-gray-500 truncate">john@example.com</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function NavIcon({ name }: { name: string }) {
  const icons: Record<string, React.ReactNode> = {
    grid: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
        />
      </svg>
    ),
    users: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
        />
      </svg>
    ),
    calendar: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
      </svg>
    ),
    phone: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
        />
      </svg>
    ),
    'trending-up': (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
        />
      </svg>
    ),
    message: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
        />
      </svg>
    ),
    chart: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
        />
      </svg>
    ),
    settings: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    ),
  };

  return icons[name] || null;
}

// ============================================================================
// HEADER COMPONENT
// ============================================================================

function DemoHeader() {
  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500">Welcome back, John</p>
      </div>
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm">
          <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>
          Notifications
        </Button>
        <Button variant="primary" size="sm">
          <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Appointment
        </Button>
      </div>
    </header>
  );
}

// ============================================================================
// DEMO BANNER
// ============================================================================

function DemoBanner() {
  return (
    <div className="bg-amber-50 border-b border-amber-200 px-6 py-3">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <svg
            className="h-5 w-5 text-amber-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <p className="text-sm text-amber-800">
          <span className="font-medium">Demo Mode:</span> This page displays mock data and does not
          require authentication. All components shown here are production-ready dashboard widgets.
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN DEMO PAGE
// ============================================================================

export default function DemoPage() {
  const router = useRouter();

  const formatDate = (value: string | number) => {
    const date = new Date(String(value));
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const formatStatus = (status: string | number) => {
    return String(status)
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const statusColors: Record<string, string> = {
    completed: 'rgb(34, 197, 94)',
    confirmed: 'rgb(59, 130, 246)',
    scheduled: 'rgb(99, 102, 241)',
    pending: 'rgb(245, 158, 11)',
    cancelled: 'rgb(239, 68, 68)',
    no_show: 'rgb(156, 163, 175)',
  };

  return (
    <PageWrapper>
      <div className="flex min-h-screen bg-gray-50">
        {/* Sidebar */}
        <SidebarPlaceholder />

        {/* Main Content */}
        <div className="flex-1 flex flex-col">
          {/* Demo Banner */}
          <DemoBanner />

          {/* Header */}
          <DemoHeader />

          {/* Dashboard Content */}
          <main className="flex-1 p-6 overflow-auto">
            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <CustomersStatCard
                total={mockStats.customers.total}
                newThisMonth={mockStats.customers.newThisMonth}
                onClick={() => router.push('/customers')}
              />
              <AppointmentsStatCard
                todayCount={mockStats.appointments.todayCount}
                upcomingCount={mockStats.appointments.upcomingCount}
                onClick={() => router.push('/appointments')}
              />
              <CallsStatCard
                totalCalls={mockStats.calls.totalCalls}
                averageDuration={mockStats.calls.averageDuration}
                onClick={() => router.push('/calls')}
              />
              <LeadsStatCard
                total={mockStats.leads.total}
                conversionRate={mockStats.leads.conversionRate}
                onClick={() => router.push('/analytics')}
              />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <AreaChart
                data={mockCallTrendsData}
                xKey="date"
                yKey="calls"
                title="Call Trends"
                subtitle="Number of calls over the last 7 days"
                height={280}
                formatXAxis={formatDate}
              />
              <BarChart
                data={mockAppointmentStatusData}
                xKey="status"
                yKey="count"
                title="Appointments by Status"
                subtitle="Distribution of appointment statuses"
                height={280}
                colors={mockAppointmentStatusData.map((d) => statusColors[d.status])}
                formatXAxis={formatStatus}
              />
            </div>

            {/* Bottom Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Upcoming Appointments */}
              <div className="lg:col-span-1">
                <UpcomingAppointments
                  appointments={mockUpcomingAppointments}
                  maxItems={4}
                  onViewAll={() => router.push('/appointments')}
                  onAppointmentClick={(apt) => router.push(`/appointments?id=${apt.id}`)}
                />
              </div>

              {/* Activity Feed */}
              <div className="lg:col-span-1">
                <ActivityFeed
                  activities={mockActivities}
                  maxItems={6}
                  onViewAll={() => router.push('/dashboard')}
                />
              </div>

              {/* Quick Actions */}
              <div className="lg:col-span-1">
                <QuickActions />
              </div>
            </div>

            {/* Loading States Demo Section */}
            <div className="mt-8 pt-8 border-t border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">
                Loading States (Skeleton Demo)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100">
                  <div className="flex items-start justify-between">
                    <div className="space-y-3 flex-1">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-8 w-32" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                    <Skeleton variant="circular" className="h-12 w-12" />
                  </div>
                </div>
                <div className="bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100">
                  <div className="flex items-start justify-between">
                    <div className="space-y-3 flex-1">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-8 w-32" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                    <Skeleton variant="circular" className="h-12 w-12" />
                  </div>
                </div>
                <div className="bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100">
                  <div className="flex items-start justify-between">
                    <div className="space-y-3 flex-1">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-8 w-32" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                    <Skeleton variant="circular" className="h-12 w-12" />
                  </div>
                </div>
                <div className="bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100">
                  <div className="flex items-start justify-between">
                    <div className="space-y-3 flex-1">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-8 w-32" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                    <Skeleton variant="circular" className="h-12 w-12" />
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </PageWrapper>
  );
}
