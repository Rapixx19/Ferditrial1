'use client';

import { useState, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { Appointment } from '@/types';

interface MonthCalendarProps {
  appointments: Appointment[];
  onDateSelect?: (date: Date) => void;
  onAppointmentClick?: (appointment: Appointment) => void;
  selectedDate?: Date | null;
  className?: string;
}

// Icons
function ChevronLeftIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
      <line x1="16" x2="16" y1="2" y2="6" />
      <line x1="8" x2="8" y1="2" y2="6" />
      <line x1="3" x2="21" y1="10" y2="10" />
    </svg>
  );
}

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getStatusBg(status: string): string {
  switch (status) {
    case 'confirmed':
      return 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300';
    case 'scheduled':
      return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300';
    case 'completed':
      return 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400';
    case 'cancelled':
      return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300';
    default:
      return 'bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400';
  }
}

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function MonthCalendar({
  appointments,
  onDateSelect,
  onAppointmentClick,
  selectedDate,
  className,
}: MonthCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  // Get calendar data
  const calendarData = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    // First day of month
    const firstDay = new Date(year, month, 1);
    const startingDayOfWeek = firstDay.getDay();

    // Last day of month
    const lastDay = new Date(year, month + 1, 0);
    const totalDays = lastDay.getDate();

    // Previous month days to show
    const prevMonthLastDay = new Date(year, month, 0).getDate();

    // Build calendar grid (6 rows x 7 cols = 42 cells)
    const days: Array<{
      date: Date;
      day: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      appointments: Appointment[];
    }> = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Previous month days
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const day = prevMonthLastDay - i;
      const date = new Date(year, month - 1, day);
      days.push({
        date,
        day,
        isCurrentMonth: false,
        isToday: false,
        appointments: [],
      });
    }

    // Current month days
    for (let day = 1; day <= totalDays; day++) {
      const date = new Date(year, month, day);
      date.setHours(0, 0, 0, 0);

      // Filter appointments for this day
      const dayAppointments = appointments.filter((apt) => {
        const aptDate = new Date(apt.startTime);
        return (
          aptDate.getFullYear() === year &&
          aptDate.getMonth() === month &&
          aptDate.getDate() === day
        );
      });

      days.push({
        date,
        day,
        isCurrentMonth: true,
        isToday: date.getTime() === today.getTime(),
        appointments: dayAppointments,
      });
    }

    // Next month days to fill the grid
    const remainingCells = 42 - days.length;
    for (let day = 1; day <= remainingCells; day++) {
      const date = new Date(year, month + 1, day);
      days.push({
        date,
        day,
        isCurrentMonth: false,
        isToday: false,
        appointments: [],
      });
    }

    return days;
  }, [currentDate, appointments]);

  // Navigation
  const goToPrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  // Stats for current month
  const monthStats = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthAppointments = appointments.filter((apt) => {
      const aptDate = new Date(apt.startTime);
      return aptDate.getFullYear() === year && aptDate.getMonth() === month;
    });

    return {
      total: monthAppointments.length,
      confirmed: monthAppointments.filter((a) => a.status === 'confirmed').length,
      scheduled: monthAppointments.filter((a) => a.status === 'scheduled').length,
      cancelled: monthAppointments.filter((a) => a.status === 'cancelled').length,
    };
  }, [appointments, currentDate]);

  return (
    <div
      className={cn(
        'bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden',
        className,
      )}
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={goToPrevMonth}>
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={goToToday}>
                Today
              </Button>
              <Button variant="outline" size="sm" onClick={goToNextMonth}>
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
            </h2>
          </div>

          {/* Month stats */}
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
              <span className="text-gray-600 dark:text-gray-400">
                {monthStats.confirmed} confirmed
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span className="text-gray-600 dark:text-gray-400">
                {monthStats.scheduled} scheduled
              </span>
            </div>
            <span className="text-gray-400 dark:text-gray-500">|</span>
            <span className="font-medium text-gray-900 dark:text-white">
              {monthStats.total} total
            </span>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="p-4">
        {/* Day headers */}
        <div className="grid grid-cols-7 mb-2">
          {DAYS_OF_WEEK.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar days */}
        <div className="grid grid-cols-7 gap-1">
          {calendarData.map((dayData, index) => {
            const dateKey = dayData.date.toISOString().split('T')[0];
            const isSelected =
              selectedDate && dayData.date.toDateString() === selectedDate.toDateString();
            const isHovered = hoveredDate === dateKey;
            const hasAppointments = dayData.appointments.length > 0;

            return (
              <div
                key={index}
                className={cn(
                  'min-h-[100px] p-1 rounded-lg border transition-all cursor-pointer',
                  dayData.isCurrentMonth
                    ? 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700'
                    : 'bg-gray-50 dark:bg-gray-900 border-transparent',
                  dayData.isToday && 'ring-2 ring-primary ring-offset-2 dark:ring-offset-gray-800',
                  isSelected && 'bg-primary/5 dark:bg-primary/10 border-primary',
                  isHovered && dayData.isCurrentMonth && 'bg-gray-50 dark:bg-gray-700/50',
                )}
                onClick={() => onDateSelect?.(dayData.date)}
                onMouseEnter={() => setHoveredDate(dateKey)}
                onMouseLeave={() => setHoveredDate(null)}
              >
                {/* Day number */}
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={cn(
                      'inline-flex items-center justify-center w-7 h-7 text-sm font-medium rounded-full',
                      dayData.isToday
                        ? 'bg-primary text-white'
                        : dayData.isCurrentMonth
                          ? 'text-gray-900 dark:text-white'
                          : 'text-gray-400 dark:text-gray-600',
                    )}
                  >
                    {dayData.day}
                  </span>
                  {hasAppointments && (
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {dayData.appointments.length}
                    </span>
                  )}
                </div>

                {/* Appointments */}
                <div className="space-y-1 overflow-hidden">
                  {dayData.appointments.slice(0, 3).map((apt) => (
                    <button
                      key={apt.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAppointmentClick?.(apt);
                      }}
                      className={cn(
                        'w-full text-left px-1.5 py-0.5 rounded text-xs truncate border transition-colors hover:opacity-80',
                        getStatusBg(apt.status),
                      )}
                      title={`${formatTime(apt.startTime)} - ${apt.customer?.name || 'Guest'}`}
                    >
                      <span className="font-medium">{formatTime(apt.startTime)}</span>
                      <span className="ml-1 opacity-75">
                        {apt.customer?.name?.split(' ')[0] || 'Guest'}
                      </span>
                    </button>
                  ))}
                  {dayData.appointments.length > 3 && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 px-1.5">
                      +{dayData.appointments.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-gray-600 dark:text-gray-400">Confirmed</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-blue-500" />
              <span className="text-gray-600 dark:text-gray-400">Scheduled</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <span className="text-gray-600 dark:text-gray-400">Cancelled</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-gray-400" />
              <span className="text-gray-600 dark:text-gray-400">Completed</span>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
            <CalendarIcon className="w-4 h-4" />
            <span>Click a date to create reservation</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MonthCalendar;
