'use client';

import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { useAppointments } from '@/lib/hooks/use-appointments';
import { useAppointmentOptions } from '@/lib/hooks/use-appointment-options';
import { toast } from '@/lib/hooks/use-toast';
import { PageWrapper } from '@/components/layout';
import { TablePicker } from '@/components/floor-plan';
import { MonthCalendar, CalendarIntegrations, CalendarSyncButton } from '@/components/reservations';
import type { Appointment } from '@/types';
import type { FloorPlan } from '@/types/floor-plan';

type ViewMode = 'table' | 'calendar';

// =============================================================================
// HELPERS
// =============================================================================

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatWeekLabel(weekStart: Date): string {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const startStr = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const endStr = weekEnd.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${startStr} - ${endStr}`;
}

function getStatusBadgeVariant(
  status: string,
): 'success' | 'info' | 'warning' | 'danger' | 'default' {
  switch (status) {
    case 'scheduled':
      return 'info';
    case 'confirmed':
      return 'success';
    case 'completed':
      return 'default';
    case 'cancelled':
      return 'danger';
    default:
      return 'default';
  }
}

function getStatusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

// =============================================================================
// MAIN PAGE COMPONENT
// =============================================================================

export default function AppointmentsPage() {
  const {
    appointments,
    stats,
    filters,
    updateFilters,
    isLoading,
    isMutating,
    error,
    weekStart,
    currentDate: _currentDate,
    goToToday,
    goToPrevWeek,
    goToNextWeek,
    createAppointment,
    cancelAppointment,
    confirmAppointment,
    deleteAppointment: _deleteAppointment,
    page,
    setPage,
    totalPages,
  } = useAppointments();

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [floorPlan, setFloorPlan] = useState<FloorPlan | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('calendar');
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<Date | null>(null);
  const [isIntegrationsOpen, setIsIntegrationsOpen] = useState(false);

  // Load floor plan from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('vecterai_floor_plan');
      if (stored) {
        setFloorPlan(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Failed to load floor plan:', error);
    }
  }, []);

  // Create form state
  const [createForm, setCreateForm] = useState({
    customerId: '',
    serviceId: '',
    staffId: '',
    dateTime: null as Date | null,
    notes: '',
    // Restaurant-specific fields (optional)
    partySize: null as number | null,
    specialRequests: '',
    tablePreference: '',
    tableId: '',
  });

  // Form validation errors
  const [formErrors, setFormErrors] = useState<{
    customerId?: string;
    dateTime?: string;
    partySize?: string;
  }>({});

  // Real data from API for form selects
  const { staff, services, customers, isLoading: optionsLoading } = useAppointmentOptions();

  // Filtered appointments by search query
  const filteredAppointments = useMemo(() => {
    if (!searchQuery.trim()) return appointments;
    const query = searchQuery.toLowerCase();
    return appointments.filter((appt: Appointment) => {
      const customerName = appt.customer?.name?.toLowerCase() || '';
      const serviceName = appt.service?.name?.toLowerCase() || '';
      const staffName = appt.staff?.name?.toLowerCase() || '';
      return (
        customerName.includes(query) || serviceName.includes(query) || staffName.includes(query)
      );
    });
  }, [appointments, searchQuery]);

  // Validate form and return true if valid
  const validateForm = (): boolean => {
    const errors: typeof formErrors = {};

    if (!createForm.customerId) {
      errors.customerId = 'Please select a customer';
    }
    if (!createForm.dateTime) {
      errors.dateTime = 'Please select a date and time';
    }
    if (createForm.partySize !== null && (createForm.partySize < 1 || createForm.partySize > 50)) {
      errors.partySize = 'Party size must be between 1 and 50';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handlers
  const handleCreateSubmit = async () => {
    if (!validateForm()) {
      toast.error('Please fill in all required fields');
      return;
    }

    const startTime = createForm.dateTime!;
    const selectedService = services.find((s) => s.id === createForm.serviceId);
    const duration = selectedService?.durationMinutes || 60;
    const endTime = new Date(startTime.getTime() + duration * 60000);

    try {
      await createAppointment({
        customerId: createForm.customerId,
        serviceId: createForm.serviceId || undefined,
        staffId: createForm.staffId || undefined,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        notes: createForm.notes || undefined,
        // Restaurant-specific fields (optional)
        partySize: createForm.partySize || undefined,
        specialRequests: createForm.specialRequests || undefined,
        tablePreference: createForm.tablePreference || undefined,
        // tableId: createForm.tableId || undefined, // TODO: Add to API when backend supports it
      });
      toast.success('Reservation created successfully');
      setIsCreateModalOpen(false);
      setFormErrors({});
      setCreateForm({
        customerId: '',
        serviceId: '',
        staffId: '',
        dateTime: null,
        notes: '',
        partySize: null,
        specialRequests: '',
        tablePreference: '',
        tableId: '',
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Failed to create appointment. Please check your connection and try again.';
      toast.error(errorMessage);
    }
  };

  const handleConfirmAppointment = async (id: string) => {
    try {
      await confirmAppointment(id);
      toast.success('Appointment confirmed');
    } catch {
      toast.error('Failed to confirm appointment');
    }
  };

  const handleCancelConfirmed = async () => {
    if (!cancelTargetId) return;
    try {
      await cancelAppointment(cancelTargetId);
      toast.success('Appointment cancelled');
    } catch {
      toast.error('Failed to cancel appointment');
    } finally {
      setCancelTargetId(null);
    }
  };

  // Select options
  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const customerOptions = [
    { value: '', label: optionsLoading ? 'Loading customers...' : 'Select Customer' },
    ...customers.map((c) => ({ value: c.id, label: c.name || c.email || c.phone || 'Unknown' })),
  ];

  const serviceOptions = [
    { value: '', label: optionsLoading ? 'Loading services...' : 'Select Service' },
    ...services.map((s) => ({
      value: s.id,
      label: `${s.name} (${s.durationMinutes}min${s.price ? ` - $${s.price}` : ''})`,
    })),
  ];

  const staffOptions = [
    { value: '', label: optionsLoading ? 'Loading staff...' : 'Select Staff' },
    ...staff.map((s) => ({
      value: s.id,
      label: `${s.name}${s.role ? ` - ${s.role}` : ''}`,
    })),
  ];

  // Table preference options for restaurant reservations
  const tablePreferenceOptions = [
    { value: '', label: 'No Preference' },
    { value: 'indoor', label: 'Indoor' },
    { value: 'outdoor', label: 'Outdoor' },
    { value: 'booth', label: 'Booth' },
    { value: 'bar', label: 'Bar' },
    { value: 'window', label: 'Window' },
    { value: 'private', label: 'Private Room' },
  ];

  // =========================================================================
  // RENDER
  // =========================================================================

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-primary/20 to-primary/10 dark:from-primary/30 dark:to-primary/20 rounded-xl">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6 text-primary"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                Table Reservations
              </h1>
              {!isLoading && stats && (
                <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
                  {stats.total} total &middot; {stats.todayCount} today &middot;{' '}
                  {stats.confirmedCount} confirmed
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* View Toggle */}
            <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
              <button
                onClick={() => setViewMode('calendar')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  viewMode === 'calendar'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-4 h-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                  />
                </svg>
                Calendar
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-4 h-4"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z"
                  />
                </svg>
                Table
              </button>
            </div>

            {/* Calendar Sync Button */}
            <CalendarSyncButton onClick={() => setIsIntegrationsOpen(true)} />

            <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              New Reservation
            </Button>
          </div>
        </div>

        {/* Quick Stats Cards */}
        {!isLoading && stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Today</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {stats.todayCount}
                  </p>
                </div>
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg" aria-hidden="true">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5 text-blue-600 dark:text-blue-400"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Confirmed</p>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {stats.confirmedCount}
                  </p>
                </div>
                <div
                  className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg"
                  aria-hidden="true"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5 text-green-600 dark:text-green-400"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Scheduled</p>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                    {(stats.total || 0) - (stats.confirmedCount || 0) - (stats.completedCount || 0)}
                  </p>
                </div>
                <div
                  className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg"
                  aria-hidden="true"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5 text-purple-600 dark:text-purple-400"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                    />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">This Week</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
                </div>
                <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded-lg" aria-hidden="true">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5 text-gray-600 dark:text-gray-400"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            {/* Search */}
            <div className="flex-1 max-w-sm">
              <Input
                placeholder="Search by customer, service, or staff..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                aria-label="Search appointments by customer, service, or staff"
                leftIcon={
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-4 h-4"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                    />
                  </svg>
                }
              />
            </div>

            {/* Status Filter */}
            <div className="w-44">
              <Select
                options={statusOptions}
                value={filters?.status || ''}
                onChange={(value) =>
                  updateFilters({
                    status: (value || 'all') as
                      | 'all'
                      | 'scheduled'
                      | 'confirmed'
                      | 'completed'
                      | 'cancelled',
                  })
                }
              />
            </div>

            {/* Date Navigation */}
            <nav className="flex items-center gap-2" aria-label="Week navigation">
              <Button
                variant="outline"
                size="sm"
                onClick={goToPrevWeek}
                aria-label="Go to previous week"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  className="w-4 h-4"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 19.5 8.25 12l7.5-7.5"
                  />
                </svg>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={goToToday}
                aria-label="Go to current week"
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={goToNextWeek}
                aria-label="Go to next week"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  className="w-4 h-4"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m8.25 4.5 7.5 7.5-7.5 7.5"
                  />
                </svg>
              </Button>
              <span
                className="ml-2 text-sm font-medium text-gray-600 dark:text-gray-400"
                aria-live="polite"
              >
                {weekStart && formatWeekLabel(weekStart)}
              </span>
            </nav>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <p className="text-sm text-red-700 dark:text-red-300">
              Failed to load appointments. Please try again.
            </p>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div
            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-12"
            role="status"
            aria-live="polite"
          >
            <div className="flex flex-col items-center justify-center">
              <svg
                className="animate-spin h-8 w-8 text-primary mb-4"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading appointments...</p>
              <span className="sr-only">Loading appointments, please wait</span>
            </div>
          </div>
        )}

        {/* Empty State - only in table view */}
        {!isLoading && !error && viewMode === 'table' && filteredAppointments.length === 0 && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
            <EmptyState
              icon={
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-8 h-8"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                  />
                </svg>
              }
              title={searchQuery ? 'No reservations found' : 'No reservations scheduled'}
              description={
                searchQuery
                  ? 'Try adjusting your search or filters.'
                  : 'Your upcoming appointments will appear here. Book your first one to get started.'
              }
              action={
                searchQuery
                  ? undefined
                  : {
                      label: 'New Reservation',
                      onClick: () => setIsCreateModalOpen(true),
                    }
              }
            />
          </div>
        )}

        {/* Calendar View */}
        {!isLoading && !error && viewMode === 'calendar' && (
          <MonthCalendar
            appointments={appointments}
            selectedDate={selectedCalendarDate}
            onDateSelect={(date) => {
              setSelectedCalendarDate(date);
              // Open create modal with pre-filled date
              setCreateForm((prev) => ({ ...prev, dateTime: date }));
              setIsCreateModalOpen(true);
            }}
            onAppointmentClick={(apt) => {
              // Could open a detail modal here
              toast.info(
                `Reservation: ${apt.customer?.name || 'Guest'} at ${new Date(apt.startTime).toLocaleTimeString()}`,
              );
            }}
          />
        )}

        {/* Data Table */}
        {!isLoading && !error && viewMode === 'table' && filteredAppointments.length > 0 && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full" role="grid" aria-label="Reservations list">
                <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th
                      scope="col"
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                    >
                      Date/Time
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                    >
                      Customer
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                    >
                      Service
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                    >
                      Assigned To
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {filteredAppointments.map((appointment: Appointment) => (
                    <tr
                      key={appointment.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {formatDateTime(appointment.startTime)}
                        </div>
                        {appointment.service?.durationMinutes && (
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {appointment.service.durationMinutes} min
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 dark:bg-primary/20 flex items-center justify-center">
                            <span className="text-sm font-medium text-primary">
                              {(appointment.customer?.name || 'U')[0].toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                {appointment.customer?.name || 'Unknown Customer'}
                              </span>
                              {(appointment as Appointment & { partySize?: number }).partySize && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-medium text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/30 rounded">
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={1.5}
                                    stroke="currentColor"
                                    className="w-3 h-3"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                                    />
                                  </svg>
                                  {(appointment as Appointment & { partySize?: number }).partySize}
                                </span>
                              )}
                            </div>
                            {appointment.customer?.email && (
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {appointment.customer.email}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {appointment.service?.name || 'N/A'}
                        </div>
                        {appointment.price !== null && appointment.price !== undefined && (
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            ${appointment.price}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {appointment.staff ? (
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                              <span className="text-xs font-medium text-green-600 dark:text-green-400">
                                {appointment.staff.name[0].toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {appointment.staff.name}
                              </div>
                              {appointment.staff.role && (
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  {appointment.staff.role}
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 rounded-full">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                              strokeWidth={1.5}
                              stroke="currentColor"
                              className="w-3 h-3"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                              />
                            </svg>
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant={getStatusBadgeVariant(appointment.status)}>
                          {getStatusLabel(appointment.status)}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          {appointment.status === 'scheduled' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleConfirmAppointment(appointment.id)}
                              disabled={isMutating}
                            >
                              Confirm
                            </Button>
                          )}
                          {(appointment.status === 'scheduled' ||
                            appointment.status === 'confirmed') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/30"
                              onClick={() => setCancelTargetId(appointment.id)}
                              disabled={isMutating}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Page {page} of {totalPages}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page - 1)}
                    disabled={page <= 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page + 1)}
                    disabled={page >= totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Create Appointment Modal */}
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => {
            setIsCreateModalOpen(false);
            setFormErrors({});
            setCreateForm({
              customerId: '',
              serviceId: '',
              staffId: '',
              dateTime: null,
              notes: '',
              partySize: null,
              specialRequests: '',
              tablePreference: '',
              tableId: '',
            });
          }}
          title="New Reservation"
          size="md"
        >
          <div className="space-y-4">
            <div>
              <Select
                label="Customer"
                options={customerOptions}
                value={createForm.customerId}
                onChange={(value) => {
                  setCreateForm((prev) => ({ ...prev, customerId: value }));
                  if (formErrors.customerId) {
                    setFormErrors((prev) => ({ ...prev, customerId: undefined }));
                  }
                }}
                required
                error={formErrors.customerId}
                aria-label="Select customer"
              />
            </div>
            <div>
              <Select
                label="Service"
                options={serviceOptions}
                value={createForm.serviceId}
                onChange={(value) => setCreateForm((prev) => ({ ...prev, serviceId: value }))}
                aria-label="Select service"
              />
            </div>
            <div>
              <Select
                label="Staff"
                options={staffOptions}
                value={createForm.staffId}
                onChange={(value) => setCreateForm((prev) => ({ ...prev, staffId: value }))}
                aria-label="Select staff member"
              />
            </div>
            <div>
              <DateTimePicker
                label="Date & Time"
                value={createForm.dateTime}
                onChange={(date) => {
                  setCreateForm((prev) => ({ ...prev, dateTime: date }));
                  if (formErrors.dateTime) {
                    setFormErrors((prev) => ({ ...prev, dateTime: undefined }));
                  }
                }}
                minDate={new Date()}
                required
                showTime
                timeInterval={15}
                placeholder="Select appointment date and time..."
                error={formErrors.dateTime}
              />
            </div>
            <div>
              <Textarea
                label="Notes"
                placeholder="Any special notes for this appointment..."
                value={createForm.notes}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, notes: e.target.value }))}
                rows={3}
                aria-label="Appointment notes"
              />
            </div>

            {/* Restaurant-specific fields (optional) */}
            <fieldset className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
              <legend className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Restaurant Reservation Details (Optional)
              </legend>
              <div className="space-y-4">
                <div>
                  <Input
                    label="Party Size"
                    type="number"
                    min={1}
                    max={50}
                    placeholder="Number of guests (1-50)"
                    value={createForm.partySize ?? ''}
                    onChange={(e) => {
                      const value = e.target.value ? parseInt(e.target.value, 10) : null;
                      setCreateForm((prev) => ({ ...prev, partySize: value }));
                      if (formErrors.partySize) {
                        setFormErrors((prev) => ({ ...prev, partySize: undefined }));
                      }
                    }}
                    error={formErrors.partySize}
                    hint="Enter a number between 1 and 50"
                    aria-label="Party size"
                  />
                </div>
                <div>
                  <Select
                    label="Table Preference"
                    options={tablePreferenceOptions}
                    value={createForm.tablePreference}
                    onChange={(value) =>
                      setCreateForm((prev) => ({ ...prev, tablePreference: value }))
                    }
                    aria-label="Select table preference"
                  />
                </div>
                {/* Table Picker - Visual table selection */}
                {floorPlan &&
                  floorPlan.tables.length > 0 &&
                  createForm.partySize &&
                  createForm.partySize > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Assign Table (Optional)
                      </label>
                      <TablePicker
                        floorPlan={floorPlan}
                        selectedTableId={createForm.tableId}
                        onSelect={(tableId) => setCreateForm((prev) => ({ ...prev, tableId }))}
                        partySize={createForm.partySize}
                      />
                      {createForm.tableId && (
                        <p className="mt-2 text-sm text-green-600 dark:text-green-400">
                          Selected:{' '}
                          {floorPlan.tables.find((t) => t.id === createForm.tableId)?.name}
                        </p>
                      )}
                    </div>
                  )}
                <div>
                  <Textarea
                    label="Special Requests"
                    placeholder="Dietary restrictions, special occasions, accessibility needs..."
                    value={createForm.specialRequests}
                    onChange={(e) =>
                      setCreateForm((prev) => ({ ...prev, specialRequests: e.target.value }))
                    }
                    rows={2}
                    aria-label="Special requests"
                  />
                </div>
              </div>
            </fieldset>
          </div>

          <ModalFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreateModalOpen(false);
                setFormErrors({});
                setCreateForm({
                  customerId: '',
                  serviceId: '',
                  staffId: '',
                  dateTime: null,
                  notes: '',
                  partySize: null,
                  specialRequests: '',
                  tablePreference: '',
                  tableId: '',
                });
              }}
              disabled={isMutating}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleCreateSubmit}
              disabled={!createForm.customerId || !createForm.dateTime || isMutating}
              isLoading={isMutating}
            >
              Create Appointment
            </Button>
          </ModalFooter>
        </Modal>

        {/* Cancel Confirmation Dialog */}
        <ConfirmationDialog
          isOpen={cancelTargetId !== null}
          onClose={() => setCancelTargetId(null)}
          title="Cancel Reservation"
          message="Are you sure you want to cancel this appointment? This action cannot be undone."
          confirmText="Yes, Cancel Reservation"
          cancelText="Keep Appointment"
          variant="danger"
          onConfirm={handleCancelConfirmed}
          isLoading={isMutating}
        />

        {/* Calendar Integrations Modal */}
        <CalendarIntegrations
          isOpen={isIntegrationsOpen}
          onClose={() => setIsIntegrationsOpen(false)}
          appointments={appointments}
        />
      </div>
    </PageWrapper>
  );
}
