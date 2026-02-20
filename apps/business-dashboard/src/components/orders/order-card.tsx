'use client';

import React, { useMemo, useState, useEffect } from 'react';
// Badge imported but currently unused - keeping for future use
// import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Order, OrderStatus } from '@vecterai/shared-types';
import { ORDER_STATUS_CONFIG } from '@vecterai/shared-types';

// Icons
function AlertTriangleIcon({ className }: { className?: string }) {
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
      aria-hidden="true"
    >
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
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
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function TruckIcon({ className }: { className?: string }) {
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
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </svg>
  );
}

function ShoppingBagIcon({ className }: { className?: string }) {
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
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

interface OrderCardProps {
  order: Order;
  onClick?: () => void;
  onStatusChange?: (status: OrderStatus) => void;
  onCancel?: () => void;
  isDragging?: boolean;
}

// Time thresholds for urgency (in minutes)
const URGENT_THRESHOLD = 10; // Yellow warning
const LATE_THRESHOLD = 20; // Red alert

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

// Calculate and format time elapsed
function useTimeElapsed(createdAt: string, statusTimestamp?: string | null) {
  const [elapsed, setElapsed] = useState(() => calculateElapsed(createdAt, statusTimestamp));

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(calculateElapsed(createdAt, statusTimestamp));
    }, 30000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, [createdAt, statusTimestamp]);

  return elapsed;
}

function calculateElapsed(createdAt: string, _statusTimestamp?: string | null) {
  const startTime = new Date(createdAt);
  const now = new Date();
  const diffMs = now.getTime() - startTime.getTime();
  const minutes = Math.floor(diffMs / 60000);

  let display: string;
  let urgency: 'normal' | 'warning' | 'late';

  if (minutes < 1) {
    display = 'Just now';
    urgency = 'normal';
  } else if (minutes < 60) {
    display = `${minutes}m`;
    urgency =
      minutes >= LATE_THRESHOLD ? 'late' : minutes >= URGENT_THRESHOLD ? 'warning' : 'normal';
  } else {
    const hours = Math.floor(minutes / 60);
    const remainingMins = minutes % 60;
    display = `${hours}h ${remainingMins}m`;
    urgency = 'late';
  }

  return { minutes, display, urgency };
}

// Format estimated ready time relative to now
function formatTimeUntilReady(estimatedReadyTime: string): { display: string; isPast: boolean } {
  const readyTime = new Date(estimatedReadyTime);
  const now = new Date();
  const diffMs = readyTime.getTime() - now.getTime();
  const minutes = Math.floor(diffMs / 60000);

  if (minutes <= 0) {
    return { display: 'Now', isPast: true };
  } else if (minutes < 60) {
    return { display: `${minutes}m`, isPast: false };
  } else {
    const hours = Math.floor(minutes / 60);
    const remainingMins = minutes % 60;
    return { display: `${hours}h ${remainingMins}m`, isPast: false };
  }
}

export function OrderCard({
  order,
  onClick,
  onStatusChange,
  onCancel,
  isDragging,
}: OrderCardProps) {
  const statusConfig = ORDER_STATUS_CONFIG[order.status as OrderStatus];
  const isActiveOrder = ['pending', 'confirmed', 'preparing'].includes(order.status);
  const timeElapsed = useTimeElapsed(order.createdAt, order.preparingAt || order.confirmedAt);

  // Format estimated ready time if available
  const estimatedReady = order.estimatedReadyTime
    ? formatTimeUntilReady(order.estimatedReadyTime)
    : null;

  // Check if any items have allergens
  const hasAllergens = useMemo(() => {
    return order.items.some((item) => item.allergens && item.allergens.length > 0);
  }, [order.items]);

  // Get all unique allergens
  const allAllergens = useMemo(() => {
    return [...new Set(order.items.flatMap((item) => item.allergens || []))];
  }, [order.items]);

  return (
    <div
      className={cn(
        'bg-white dark:bg-gray-800 rounded-lg border shadow-sm p-4 cursor-pointer transition-all hover:shadow-md',
        isDragging && 'shadow-lg ring-2 ring-primary/50 rotate-1 scale-105',
        // Urgency border
        isActiveOrder && timeElapsed.urgency === 'late' && 'border-l-4 border-l-red-500',
        isActiveOrder && timeElapsed.urgency === 'warning' && 'border-l-4 border-l-amber-500',
        isActiveOrder && timeElapsed.urgency === 'normal' && 'border-l-4 border-l-green-500',
        !isActiveOrder && 'border-gray-200 dark:border-gray-700',
      )}
      onClick={onClick}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-base text-gray-900 dark:text-white">
              #{order.orderNumber}
            </span>
            {/* Order Type Badge */}
            <span
              className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium',
                order.orderType === 'delivery'
                  ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
              )}
            >
              {order.orderType === 'delivery' ? (
                <>
                  <TruckIcon className="w-3 h-3" />
                  Delivery
                </>
              ) : (
                <>
                  <ShoppingBagIcon className="w-3 h-3" />
                  Pickup
                </>
              )}
            </span>
            {/* Allergen Warning */}
            {hasAllergens && (
              <span
                role="status"
                aria-label={`Allergens: ${allAllergens.join(', ')}`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300 rounded text-xs font-medium"
                title={`Allergens: ${allAllergens.join(', ')}`}
              >
                <AlertTriangleIcon className="w-3 h-3" />
                <span>
                  {allAllergens.length > 2
                    ? `${allAllergens.length} allergens`
                    : allAllergens.join(', ')}
                </span>
              </span>
            )}
          </div>
          {/* Time Elapsed */}
          <div className="flex items-center gap-2 mt-1">
            <span
              className={cn(
                'inline-flex items-center gap-1 text-xs font-medium',
                timeElapsed.urgency === 'late' && 'text-red-600 dark:text-red-400',
                timeElapsed.urgency === 'warning' && 'text-amber-600 dark:text-amber-400',
                timeElapsed.urgency === 'normal' && 'text-gray-500 dark:text-gray-400',
              )}
            >
              <ClockIcon className="w-3 h-3" />
              {timeElapsed.display}
              {timeElapsed.urgency === 'late' && ' - LATE'}
            </span>
            {estimatedReady && (
              <span
                className={cn(
                  'text-xs',
                  estimatedReady.isPast
                    ? 'text-red-600 dark:text-red-400 font-medium'
                    : 'text-gray-500 dark:text-gray-400',
                )}
              >
                • Ready: {estimatedReady.display}
              </span>
            )}
          </div>
        </div>
        {/* Status Badge */}
        <div
          className={cn(
            'px-2 py-1 rounded text-xs font-medium',
            statusConfig.bgColor,
            statusConfig.color,
          )}
        >
          {statusConfig.label}
        </div>
      </div>

      {/* Customer Info */}
      <div className="mb-3">
        <p className="font-medium text-sm text-gray-900 dark:text-white">
          {order.customerName || 'Unknown Customer'}
        </p>
        <a
          href={`tel:${order.customerPhone}`}
          className="text-xs text-primary hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {order.customerPhone}
        </a>
      </div>

      {/* Items Summary */}
      <div className="mb-3 space-y-1">
        {order.items.slice(0, 3).map((item, idx) => (
          <div key={idx} className="flex items-start justify-between text-xs">
            <div className="flex-1 text-gray-600 dark:text-gray-300">
              <span className="font-semibold text-gray-900 dark:text-white">{item.quantity}x</span>{' '}
              {item.itemName}
              {item.specialRequests && (
                <span className="text-orange-600 dark:text-orange-400 block text-xs">
                  → {item.specialRequests}
                </span>
              )}
            </div>
            <span className="text-gray-500 dark:text-gray-400 ml-2">
              {formatCurrency(item.totalPrice)}
            </span>
          </div>
        ))}
        {order.items.length > 3 && (
          <p className="text-xs text-gray-400 dark:text-gray-500">
            +{order.items.length - 3} more items
          </p>
        )}
      </div>

      {/* Order Notes */}
      {order.notes && (
        <div className="mb-3 px-2 py-1.5 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded text-xs text-yellow-800 dark:text-yellow-200">
          {order.notes}
        </div>
      )}

      {/* Footer: Total + Actions */}
      <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
        <span className="font-bold text-base text-gray-900 dark:text-white">
          {formatCurrency(order.totalAmount)}
        </span>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {order.items.length} item{order.items.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Quick Actions */}
      {(onStatusChange || onCancel) && isActiveOrder && (
        <div className="mt-3 flex gap-2">
          {/* Cancel Button */}
          {onCancel && order.status !== 'cancelled' && (
            <Button
              size="sm"
              variant="ghost"
              className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 px-2"
              onClick={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              title="Cancel order"
            >
              <XIcon className="w-4 h-4" />
            </Button>
          )}

          {/* Status Actions */}
          {onStatusChange && (
            <>
              {order.status === 'pending' && (
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange('confirmed');
                  }}
                >
                  Confirm
                </Button>
              )}
              {order.status === 'confirmed' && (
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange('preparing');
                  }}
                >
                  Start Preparing
                </Button>
              )}
              {order.status === 'preparing' && (
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1 text-xs bg-green-600 hover:bg-green-700"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange('ready');
                  }}
                >
                  Mark Ready
                </Button>
              )}
              {order.status === 'ready' && order.orderType === 'delivery' && (
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange('out_for_delivery');
                  }}
                >
                  Out for Delivery
                </Button>
              )}
              {order.status === 'ready' && order.orderType === 'pickup' && (
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange('completed');
                  }}
                >
                  Complete
                </Button>
              )}
              {order.status === 'out_for_delivery' && (
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStatusChange('delivered');
                  }}
                >
                  Delivered
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default OrderCard;
