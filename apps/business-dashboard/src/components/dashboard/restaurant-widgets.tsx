'use client';

import React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { TimeSlot, CoversData, OrderStatusCounts } from '@/lib/hooks/use-restaurant-dashboard';
import type { AppointmentStatus } from '@/types';

// =============================================================================
// ERROR STATE COMPONENT
// =============================================================================

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

function ErrorState({
  title = 'Unable to load data',
  message = 'Something went wrong. Please try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="py-8 text-center" role="alert">
      <div className="w-12 h-12 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-3">
        <svg
          className="w-6 h-6 text-red-500 dark:text-red-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      </div>
      <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{title}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  );
}

// =============================================================================
// RESERVATION TIMELINE
// =============================================================================

interface ReservationTimelineProps {
  timeSlots: TimeSlot[];
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}

function getStatusColor(status: AppointmentStatus): {
  bg: string;
  border: string;
  text: string;
  dot: string;
} {
  switch (status) {
    case 'confirmed':
      return {
        bg: 'bg-green-50 dark:bg-green-900/20',
        border: 'border-green-200 dark:border-green-800',
        text: 'text-green-700 dark:text-green-400',
        dot: 'bg-green-500',
      };
    case 'scheduled':
      return {
        bg: 'bg-blue-50 dark:bg-blue-900/20',
        border: 'border-blue-200 dark:border-blue-800',
        text: 'text-blue-700 dark:text-blue-400',
        dot: 'bg-blue-500',
      };
    case 'completed':
      return {
        bg: 'bg-gray-50 dark:bg-gray-800',
        border: 'border-gray-200 dark:border-gray-700',
        text: 'text-gray-500 dark:text-gray-400',
        dot: 'bg-gray-400',
      };
    case 'cancelled':
      return {
        bg: 'bg-red-50 dark:bg-red-900/20',
        border: 'border-red-200 dark:border-red-800',
        text: 'text-red-700 dark:text-red-400',
        dot: 'bg-red-500',
      };
    default:
      return {
        bg: 'bg-gray-50 dark:bg-gray-800',
        border: 'border-gray-200 dark:border-gray-700',
        text: 'text-gray-600 dark:text-gray-400',
        dot: 'bg-gray-400',
      };
  }
}

function ReservationTimelineSkeleton() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 animate-pulse">
      <div className="h-5 w-40 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
      <div className="h-3 w-56 bg-gray-100 dark:bg-gray-700 rounded mb-6" />
      <div className="space-y-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-start gap-4">
            <div className="h-4 w-12 bg-gray-200 dark:bg-gray-700 rounded" />
            <div className="flex-1">
              <div className="h-12 bg-gray-100 dark:bg-gray-700 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReservationTimeline({
  timeSlots,
  isLoading,
  error,
  onRetry,
}: ReservationTimelineProps) {
  if (isLoading) {
    return <ReservationTimelineSkeleton />;
  }

  const hasReservations = timeSlots.some((slot) => slot.reservations.length > 0);
  const currentHour = new Date().getHours();

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <div className="mb-6">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
          Today&apos;s Reservations
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Timeline view of scheduled reservations
        </p>
      </div>

      {/* Error State */}
      {error && (
        <ErrorState
          title="Unable to load reservations"
          message={error.message || 'Please try again later.'}
          onRetry={onRetry}
        />
      )}

      {/* Legend */}
      {!error && (
        <div
          className="flex items-center gap-4 mb-4 text-xs"
          role="legend"
          aria-label="Reservation status legend"
        >
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-green-500" aria-hidden="true" />
            <span className="text-gray-500 dark:text-gray-400">Confirmed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-blue-500" aria-hidden="true" />
            <span className="text-gray-500 dark:text-gray-400">Scheduled</span>
          </div>
        </div>
      )}

      {/* Timeline */}
      {!error && (
        <div
          className="relative max-h-[400px] overflow-y-auto pr-2"
          role="list"
          aria-label="Today's reservations by time slot"
        >
          {!hasReservations ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 bg-gray-50 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-3">
                <svg
                  className="w-6 h-6 text-gray-300 dark:text-gray-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400">No reservations today</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                Reservations will appear here when booked
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {timeSlots.map((slot) => {
                const isCurrentHour = slot.hour === currentHour;
                const isPastHour = slot.hour < currentHour;

                return (
                  <div
                    key={slot.hour}
                    role="listitem"
                    aria-label={`${slot.label}${slot.reservations.length > 0 ? `, ${slot.reservations.length} reservation${slot.reservations.length > 1 ? 's' : ''}` : ', no reservations'}`}
                    className={cn(
                      'flex items-start gap-3 py-2 rounded-lg transition-colors',
                      isCurrentHour && 'bg-amber-50/50 dark:bg-amber-900/10',
                    )}
                  >
                    {/* Time label */}
                    <div
                      className={cn(
                        'w-14 text-xs font-medium pt-0.5 flex-shrink-0 text-right',
                        isCurrentHour
                          ? 'text-amber-600 dark:text-amber-400'
                          : isPastHour
                            ? 'text-gray-400 dark:text-gray-500'
                            : 'text-gray-500 dark:text-gray-400',
                      )}
                    >
                      {slot.label}
                      {isCurrentHour && (
                        <span className="block text-[10px] text-amber-500">now</span>
                      )}
                    </div>

                    {/* Time marker line */}
                    <div className="relative flex flex-col items-center flex-shrink-0">
                      <div
                        className={cn(
                          'w-2 h-2 rounded-full',
                          isCurrentHour
                            ? 'bg-amber-500'
                            : slot.reservations.length > 0
                              ? 'bg-gray-400 dark:bg-gray-500'
                              : 'bg-gray-200 dark:bg-gray-600',
                        )}
                      />
                      <div
                        className={cn(
                          'w-px flex-1 min-h-[20px]',
                          isPastHour
                            ? 'bg-gray-200 dark:bg-gray-700'
                            : 'bg-gray-100 dark:bg-gray-700',
                        )}
                      />
                    </div>

                    {/* Reservations */}
                    <div className="flex-1 min-w-0">
                      {slot.reservations.length === 0 ? (
                        <div className="h-6 flex items-center">
                          <span className="text-xs text-gray-300 dark:text-gray-600">
                            No reservations
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {slot.reservations.map((res) => {
                            const colors = getStatusColor(res.status);
                            return (
                              <div
                                key={res.id}
                                className={cn(
                                  'px-3 py-2 rounded-lg border transition-all',
                                  'hover:shadow-sm cursor-default',
                                  colors.bg,
                                  colors.border,
                                )}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={cn(
                                        'w-1.5 h-1.5 rounded-full flex-shrink-0',
                                        colors.dot,
                                      )}
                                    />
                                    <span
                                      className={cn('text-sm font-medium truncate', colors.text)}
                                    >
                                      {res.customerName}
                                    </span>
                                  </div>
                                  <div
                                    className="flex items-center gap-1.5 flex-shrink-0"
                                    aria-label={`Party size: ${res.partySize}`}
                                  >
                                    <svg
                                      className={cn('w-3.5 h-3.5', colors.text)}
                                      fill="none"
                                      viewBox="0 0 24 24"
                                      stroke="currentColor"
                                      aria-hidden="true"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                                      />
                                    </svg>
                                    <span className={cn('text-xs font-semibold', colors.text)}>
                                      {res.partySize}
                                    </span>
                                  </div>
                                </div>
                                {(res.tablePreference || res.notes) && (
                                  <div className="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                    {res.tablePreference && (
                                      <span className="capitalize">{res.tablePreference}</span>
                                    )}
                                    {res.tablePreference && res.notes && (
                                      <span className="text-gray-300 dark:text-gray-600">|</span>
                                    )}
                                    {res.notes && <span className="truncate">{res.notes}</span>}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// COVERS COUNT
// =============================================================================

interface CoversCountProps {
  covers: CoversData;
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}

function CoversCountSkeleton() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 animate-pulse">
      <div className="h-5 w-32 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
      <div className="h-3 w-48 bg-gray-100 dark:bg-gray-700 rounded mb-6" />
      <div className="flex justify-center mb-6">
        <div className="w-36 h-36 bg-gray-100 dark:bg-gray-700 rounded-full" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="text-center">
            <div className="h-6 w-8 bg-gray-200 dark:bg-gray-700 rounded mx-auto mb-1" />
            <div className="h-3 w-16 bg-gray-100 dark:bg-gray-700 rounded mx-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CoversCount({ covers, isLoading, error, onRetry }: CoversCountProps) {
  if (isLoading) {
    return <CoversCountSkeleton />;
  }

  const { expected, seated, remaining, percentSeated } = covers;

  // Calculate the stroke dash for the progress ring
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentSeated / 100) * circumference;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <div className="mb-6">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
          Today&apos;s Covers
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
          Expected guest count from reservations
        </p>
      </div>

      {/* Error State */}
      {error && (
        <ErrorState
          title="Unable to load covers data"
          message={error.message || 'Please try again later.'}
          onRetry={onRetry}
        />
      )}

      {/* Circular Progress */}
      {!error && (
        <div className="flex justify-center mb-6">
          <div
            className="relative"
            role="progressbar"
            aria-valuenow={percentSeated}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${seated} of ${expected} guests seated, ${percentSeated}% progress`}
          >
            <svg className="w-36 h-36 transform -rotate-90" aria-hidden="true">
              {/* Background circle */}
              <circle
                cx="72"
                cy="72"
                r={radius}
                stroke="currentColor"
                strokeWidth="12"
                fill="none"
                className="text-gray-100 dark:text-gray-700"
              />
              {/* Progress circle */}
              <circle
                cx="72"
                cy="72"
                r={radius}
                stroke="currentColor"
                strokeWidth="12"
                fill="none"
                strokeLinecap="round"
                className="text-green-500 transition-all duration-500 ease-out"
                style={{
                  strokeDasharray: circumference,
                  strokeDashoffset: strokeDashoffset,
                }}
              />
            </svg>
            {/* Center text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-gray-900 dark:text-gray-100">{seated}</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">seated</span>
            </div>
          </div>
        </div>
      )}

      {/* Stats row */}
      {!error && (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 pt-4 border-t border-gray-100 dark:border-gray-700">
          <div className="text-center">
            <div className="text-lg sm:text-xl font-bold text-gray-900 dark:text-gray-100">
              {expected}
            </div>
            <div className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">Expected</div>
          </div>
          <div className="text-center">
            <div className="text-lg sm:text-xl font-bold text-green-600 dark:text-green-400">
              {seated}
            </div>
            <div className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">Seated</div>
          </div>
          <div className="text-center">
            <div className="text-lg sm:text-xl font-bold text-amber-600 dark:text-amber-400">
              {remaining}
            </div>
            <div className="text-[10px] sm:text-xs text-gray-500 dark:text-gray-400">Remaining</div>
          </div>
        </div>
      )}

      {/* Progress bar alternative (linear) */}
      {!error && (
        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-gray-500 dark:text-gray-400">Progress</span>
            <span className="font-medium text-gray-700 dark:text-gray-300">{percentSeated}%</span>
          </div>
          <div
            className="h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={percentSeated}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Seating progress: ${percentSeated}%`}
          >
            <div
              className="h-full bg-gradient-to-r from-green-400 to-green-500 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${percentSeated}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// ACTIVE ORDERS SUMMARY
// =============================================================================

interface ActiveOrdersSummaryProps {
  orderStatus: OrderStatusCounts;
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}

function ActiveOrdersSummarySkeleton() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 animate-pulse">
      <div className="h-5 w-32 bg-gray-200 dark:bg-gray-700 rounded mb-2" />
      <div className="h-3 w-48 bg-gray-100 dark:bg-gray-700 rounded mb-6" />
      <div className="grid grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="text-center p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
            <div className="h-8 w-12 bg-gray-200 dark:bg-gray-600 rounded mx-auto mb-2" />
            <div className="h-3 w-16 bg-gray-100 dark:bg-gray-600 rounded mx-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActiveOrdersSummary({
  orderStatus,
  isLoading,
  error,
  onRetry,
}: ActiveOrdersSummaryProps) {
  if (isLoading) {
    return <ActiveOrdersSummarySkeleton />;
  }

  const { pending, preparing, ready, total, averageWaitMinutes } = orderStatus;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
            Active Orders
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Current kitchen and service status
          </p>
        </div>
        {total > 0 && (
          <span className="text-xs font-medium text-gray-400 dark:text-gray-500 bg-gray-50 dark:bg-gray-700 px-2 py-1 rounded-full">
            {total} active
          </span>
        )}
      </div>

      {/* Error State */}
      {error && (
        <ErrorState
          title="Unable to load orders"
          message={error.message || 'Please try again later.'}
          onRetry={onRetry}
        />
      )}

      {/* Order status cards */}
      {!error && (
        <div
          className="grid grid-cols-3 gap-2 sm:gap-3 mb-4"
          role="group"
          aria-label="Order status summary"
        >
          {/* Pending */}
          <div
            className="text-center p-3 sm:p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-100 dark:border-amber-800"
            role="status"
            aria-label={`${pending} pending orders`}
          >
            <div className="flex items-center justify-center mb-2">
              <div
                className="w-3 h-3 bg-amber-400 rounded-full animate-pulse mr-2"
                aria-hidden="true"
              />
              <span className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400">
                {pending}
              </span>
            </div>
            <div className="text-[10px] sm:text-xs font-medium text-amber-700 dark:text-amber-300">
              Pending
            </div>
          </div>

          {/* Preparing */}
          <div
            className="text-center p-3 sm:p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800"
            role="status"
            aria-label={`${preparing} orders being prepared`}
          >
            <div className="flex items-center justify-center mb-2">
              <svg
                className="w-4 h-4 text-blue-500 mr-1.5 animate-spin"
                style={{ animationDuration: '3s' }}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span className="text-xl sm:text-2xl font-bold text-blue-600 dark:text-blue-400">
                {preparing}
              </span>
            </div>
            <div className="text-[10px] sm:text-xs font-medium text-blue-700 dark:text-blue-300">
              Preparing
            </div>
          </div>

          {/* Ready */}
          <div
            className="text-center p-3 sm:p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-100 dark:border-green-800"
            role="status"
            aria-label={`${ready} orders ready`}
          >
            <div className="flex items-center justify-center mb-2">
              <svg
                className="w-4 h-4 text-green-500 mr-1.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <span className="text-xl sm:text-2xl font-bold text-green-600 dark:text-green-400">
                {ready}
              </span>
            </div>
            <div className="text-[10px] sm:text-xs font-medium text-green-700 dark:text-green-300">
              Ready
            </div>
          </div>
        </div>
      )}

      {/* Average wait time */}
      {!error && averageWaitMinutes !== null && preparing > 0 && (
        <div className="pt-4 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span className="text-sm text-gray-500 dark:text-gray-400">Avg. wait time</span>
            </div>
            <span
              className={cn(
                'text-sm font-semibold',
                averageWaitMinutes > 20
                  ? 'text-red-600 dark:text-red-400'
                  : averageWaitMinutes > 10
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-green-600 dark:text-green-400',
              )}
              role="status"
              aria-label={`Average wait time: ${averageWaitMinutes} minutes`}
            >
              {averageWaitMinutes} min
            </span>
          </div>
          {averageWaitMinutes > 15 && (
            <p
              className="text-xs text-amber-600 dark:text-amber-400 mt-2 flex items-center gap-1"
              role="alert"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              Consider additional kitchen support
            </p>
          )}
        </div>
      )}

      {/* Empty state */}
      {!error && total === 0 && (
        <div className="py-6 text-center">
          <div className="w-12 h-12 bg-gray-50 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-3">
            <svg
              className="w-6 h-6 text-gray-300 dark:text-gray-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
              />
            </svg>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">No active orders</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
            Orders will appear here when placed
          </p>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// RESTAURANT OVERVIEW SECTION (combines all widgets)
// =============================================================================

interface RestaurantOverviewProps {
  timeSlots: TimeSlot[];
  covers: CoversData;
  orderStatus: OrderStatusCounts;
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}

// =============================================================================
// FLOOR PLAN MINI WIDGET
// =============================================================================

interface FloorPlanStats {
  available: number;
  occupied: number;
  reserved: number;
  cleaning: number;
  total: number;
}

function FloorPlanMiniWidget() {
  const [stats, setStats] = React.useState<FloorPlanStats | null>(null);

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem('vecterai_floor_plan');
      if (stored) {
        const floorPlan = JSON.parse(stored);
        const tables = floorPlan.tables || [];
        setStats({
          available: tables.filter(
            (t: { status?: string }) => !t.status || t.status === 'available',
          ).length,
          occupied: tables.filter((t: { status?: string }) => t.status === 'occupied').length,
          reserved: tables.filter((t: { status?: string }) => t.status === 'reserved').length,
          cleaning: tables.filter((t: { status?: string }) => t.status === 'cleaning').length,
          total: tables.length,
        });
      }
    } catch {
      // Ignore errors
    }
  }, []);

  if (!stats || stats.total === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">
          Floor Plan
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">No tables configured yet.</p>
        <Link
          href="/tables"
          className="inline-flex items-center text-sm font-medium text-primary hover:text-primary/80"
        >
          Set up floor plan
          <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">Table Status</h3>
        <Link
          href="/tables/live"
          className="text-xs font-medium text-primary hover:text-primary/80"
        >
          Live View →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <div>
            <p className="text-lg font-bold text-green-700 dark:text-green-400">
              {stats.available}
            </p>
            <p className="text-xs text-green-600 dark:text-green-500">Available</p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <div className="w-3 h-3 rounded-full bg-blue-500" />
          <div>
            <p className="text-lg font-bold text-blue-700 dark:text-blue-400">{stats.occupied}</p>
            <p className="text-xs text-blue-600 dark:text-blue-500">Occupied</p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
          <div className="w-3 h-3 rounded-full bg-purple-500" />
          <div>
            <p className="text-lg font-bold text-purple-700 dark:text-purple-400">
              {stats.reserved}
            </p>
            <p className="text-xs text-purple-600 dark:text-purple-500">Reserved</p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <div>
            <p className="text-lg font-bold text-yellow-700 dark:text-yellow-400">
              {stats.cleaning}
            </p>
            <p className="text-xs text-yellow-600 dark:text-yellow-500">Cleaning</p>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          {stats.total} total tables
        </p>
      </div>
    </div>
  );
}

export function RestaurantOverview({
  timeSlots,
  covers,
  orderStatus,
  isLoading,
  error,
  onRetry,
}: RestaurantOverviewProps) {
  return (
    <section className="space-y-6" aria-labelledby="restaurant-overview-title">
      {/* Section header */}
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center">
          <svg
            className="w-5 h-5 text-amber-600 dark:text-amber-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div>
          <h2
            id="restaurant-overview-title"
            className="text-lg font-semibold text-gray-900 dark:text-gray-100"
          >
            Restaurant Overview
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Today&apos;s reservations, covers, and kitchen status
          </p>
        </div>
      </div>

      {/* Widgets grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="lg:col-span-2">
          <ReservationTimeline
            timeSlots={timeSlots}
            isLoading={isLoading}
            error={error}
            onRetry={onRetry}
          />
        </div>
        <div className="space-y-4 sm:space-y-6">
          <FloorPlanMiniWidget />
          <CoversCount covers={covers} isLoading={isLoading} error={error} onRetry={onRetry} />
          <ActiveOrdersSummary
            orderStatus={orderStatus}
            isLoading={isLoading}
            error={error}
            onRetry={onRetry}
          />
        </div>
      </div>
    </section>
  );
}
