'use client';

import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { AppointmentListSkeleton } from '@/components/ui/skeleton';
import { NoDataEmptyState } from '@/components/ui/empty-state';

interface Appointment {
  id: string;
  startTime: string;
  endTime?: string;
  customer: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  };
  service?: {
    name: string;
  };
  staff?: {
    firstName: string;
    lastName: string;
  };
  status: 'scheduled' | 'confirmed' | 'pending' | 'cancelled' | 'completed' | 'no_show';
}

interface UpcomingAppointmentsProps {
  appointments: Appointment[];
  isLoading?: boolean;
  maxItems?: number;
  onViewAll?: () => void;
  onAppointmentClick?: (appointment: Appointment) => void;
  title?: string;
  className?: string;
}

const statusConfig: Record<string, { label: string; variant: 'success' | 'warning' | 'info' | 'danger' | 'default' }> = {
  scheduled: { label: 'Scheduled', variant: 'info' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  pending: { label: 'Pending', variant: 'warning' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
  completed: { label: 'Completed', variant: 'default' },
  no_show: { label: 'No Show', variant: 'danger' },
};

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.toDateString() === today.toDateString()) {
    return 'Today';
  }
  if (date.toDateString() === tomorrow.toDateString()) {
    return 'Tomorrow';
  }
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function groupAppointmentsByDate(appointments: Appointment[]): Record<string, Appointment[]> {
  const groups: Record<string, Appointment[]> = {};

  appointments.forEach((appointment) => {
    const dateKey = formatDate(appointment.startTime);
    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push(appointment);
  });

  return groups;
}

function AppointmentItem({
  appointment,
  onClick,
}: {
  appointment: Appointment;
  onClick?: () => void;
}) {
  const status = statusConfig[appointment.status] || statusConfig.scheduled;
  const customerName = `${appointment.customer.firstName} ${appointment.customer.lastName}`;

  return (
    <div
      onClick={onClick}
      className={cn(
        'flex items-center gap-4 p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors',
        onClick && 'cursor-pointer'
      )}
    >
      <div className="text-center min-w-[60px]">
        <p className="text-sm font-semibold text-gray-900">
          {formatTime(appointment.startTime)}
        </p>
      </div>
      <Avatar
        name={customerName}
        src={appointment.customer.avatar}
        size="sm"
      />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">
          {customerName}
        </p>
        {appointment.service && (
          <p className="text-xs text-gray-500 truncate">
            {appointment.service.name}
            {appointment.staff && ` with ${appointment.staff.firstName}`}
          </p>
        )}
      </div>
      <Badge variant={status.variant} size="sm">
        {status.label}
      </Badge>
    </div>
  );
}

export function UpcomingAppointments({
  appointments,
  isLoading = false,
  maxItems = 5,
  onViewAll,
  onAppointmentClick,
  title = 'Upcoming Appointments',
  className,
}: UpcomingAppointmentsProps) {
  if (isLoading) {
    return (
      <div
        className={cn(
          'bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100',
          className
        )}
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        </div>
        <AppointmentListSkeleton items={maxItems} />
      </div>
    );
  }

  const displayAppointments = appointments.slice(0, maxItems);
  const groupedAppointments = groupAppointmentsByDate(displayAppointments);

  return (
    <div
      className={cn(
        'bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100 animate-fade-in',
        className
      )}
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {onViewAll && appointments.length > 0 && (
          <button
            onClick={onViewAll}
            className="text-sm text-primary hover:text-primary/80 font-medium"
          >
            View all
          </button>
        )}
      </div>

      {displayAppointments.length === 0 ? (
        <NoDataEmptyState
          title="No upcoming appointments"
          description="Schedule an appointment to see it here."
          action={{
            label: 'Schedule Appointment',
            href: '/appointments',
          }}
          variant="compact"
        />
      ) : (
        <div className="space-y-4">
          {Object.entries(groupedAppointments).map(([date, dateAppointments]) => (
            <div key={date}>
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
                {date}
              </p>
              <div className="space-y-2">
                {dateAppointments.map((appointment) => (
                  <AppointmentItem
                    key={appointment.id}
                    appointment={appointment}
                    onClick={
                      onAppointmentClick
                        ? () => onAppointmentClick(appointment)
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
