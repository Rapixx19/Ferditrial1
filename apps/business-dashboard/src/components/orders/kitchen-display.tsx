'use client';

import React, { useMemo } from 'react';
import { cn } from '@/lib/utils';
import type { Order, OrderStatus, KanbanColumn } from '@vecterai/shared-types';

interface KitchenDisplayViewProps {
  columns: KanbanColumn[];
  onStatusChange: (orderId: string, status: OrderStatus) => Promise<void>;
  onOrderClick: (order: Order) => void;
}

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

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ChefHatIcon({ className }: { className?: string }) {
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
      <path d="M6 13.87A4 4 0 0 1 7.41 6a5.11 5.11 0 0 1 1.05-1.54 5 5 0 0 1 7.08 0A5.11 5.11 0 0 1 16.59 6 4 4 0 0 1 18 13.87V21H6Z" />
      <line x1="6" y1="17" x2="18" y2="17" />
    </svg>
  );
}

// Calculate time elapsed since order was created or entered current status
function getTimeElapsed(
  createdAt: string,
  statusTimestamp?: string | null,
): { minutes: number; isLate: boolean; display: string } {
  const startTime = statusTimestamp ? new Date(statusTimestamp) : new Date(createdAt);
  const now = new Date();
  const diffMs = now.getTime() - startTime.getTime();
  const minutes = Math.floor(diffMs / 60000);

  // Consider late if pending > 5 min, preparing > 15 min
  const isLate = minutes > 15;

  if (minutes < 1) {
    return { minutes: 0, isLate: false, display: 'Just now' };
  } else if (minutes < 60) {
    return { minutes, isLate, display: `${minutes}m` };
  } else {
    const hours = Math.floor(minutes / 60);
    const remainingMins = minutes % 60;
    return { minutes, isLate: true, display: `${hours}h ${remainingMins}m` };
  }
}

// KDS column configuration
const KDS_COLUMNS: {
  status: OrderStatus;
  title: string;
  color: string;
  bgColor: string;
  borderColor: string;
}[] = [
  {
    status: 'pending',
    title: 'NEW',
    color: 'text-red-400',
    bgColor: 'bg-red-500/20',
    borderColor: 'border-red-500',
  },
  {
    status: 'confirmed',
    title: 'CONFIRMED',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/20',
    borderColor: 'border-purple-500',
  },
  {
    status: 'preparing',
    title: 'COOKING',
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/20',
    borderColor: 'border-yellow-500',
  },
  {
    status: 'ready',
    title: 'READY',
    color: 'text-green-400',
    bgColor: 'bg-green-500/20',
    borderColor: 'border-green-500',
  },
];

interface KDSOrderCardProps {
  order: Order;
  onStatusChange: (orderId: string, status: OrderStatus) => Promise<void>;
  onClick: () => void;
}

function KDSOrderCard({ order, onStatusChange, onClick }: KDSOrderCardProps) {
  // Get time elapsed based on current status
  const statusTimestamp =
    order.status === 'preparing'
      ? order.preparingAt
      : order.status === 'confirmed'
        ? order.confirmedAt
        : order.createdAt;
  const timeInfo = getTimeElapsed(order.createdAt, statusTimestamp);

  // Check for allergens
  const hasAllergens = order.items.some((item) => item.allergens && item.allergens.length > 0);
  const allAllergens = useMemo(() => {
    return [...new Set(order.items.flatMap((item) => item.allergens || []))];
  }, [order.items]);

  // Next action based on status
  const nextAction = useMemo(() => {
    switch (order.status) {
      case 'pending':
        return {
          label: 'CONFIRM',
          status: 'confirmed' as OrderStatus,
          color: 'bg-purple-600 hover:bg-purple-700',
        };
      case 'confirmed':
        return {
          label: 'START',
          status: 'preparing' as OrderStatus,
          color: 'bg-yellow-600 hover:bg-yellow-700',
        };
      case 'preparing':
        return {
          label: 'READY',
          status: 'ready' as OrderStatus,
          color: 'bg-green-600 hover:bg-green-700',
        };
      case 'ready':
        return order.orderType === 'delivery'
          ? {
              label: 'OUT',
              status: 'out_for_delivery' as OrderStatus,
              color: 'bg-blue-600 hover:bg-blue-700',
            }
          : {
              label: 'DONE',
              status: 'completed' as OrderStatus,
              color: 'bg-gray-600 hover:bg-gray-700',
            };
      default:
        return null;
    }
  }, [order.status, order.orderType]);

  return (
    <div
      className={cn(
        'bg-gray-800 rounded-lg border-l-4 p-4 cursor-pointer transition-all hover:bg-gray-750',
        order.status === 'pending' && 'border-red-500',
        order.status === 'confirmed' && 'border-purple-500',
        order.status === 'preparing' && 'border-yellow-500',
        order.status === 'ready' && 'border-green-500',
        timeInfo.isLate && 'ring-2 ring-red-500 animate-pulse',
      )}
      onClick={onClick}
    >
      {/* Header: Order # + Type + Time */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <span className="text-2xl font-bold text-white">#{order.orderNumber}</span>
          <span
            className={cn(
              'px-2 py-1 rounded text-sm font-bold uppercase',
              order.orderType === 'delivery' ? 'bg-blue-600 text-white' : 'bg-gray-600 text-white',
            )}
          >
            {order.orderType === 'delivery' ? (
              <span className="flex items-center gap-1">
                <TruckIcon className="w-4 h-4" />
                DEL
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <ShoppingBagIcon className="w-4 h-4" />
                P/U
              </span>
            )}
          </span>
        </div>
        <div
          className={cn(
            'flex items-center gap-1 px-2 py-1 rounded text-lg font-bold',
            timeInfo.isLate ? 'bg-red-600 text-white' : 'bg-gray-700 text-gray-300',
          )}
        >
          <ClockIcon className="w-5 h-5" />
          {timeInfo.display}
        </div>
      </div>

      {/* Allergen Warning */}
      {hasAllergens && (
        <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-orange-500/20 border border-orange-500 rounded">
          <AlertTriangleIcon className="w-5 h-5 text-orange-400 flex-shrink-0" />
          <span className="text-orange-300 font-bold text-sm uppercase">
            {allAllergens.join(', ')}
          </span>
        </div>
      )}

      {/* Items - Large, readable text */}
      <div className="space-y-2 mb-4">
        {order.items.map((item, idx) => (
          <div key={idx} className="flex items-start gap-3">
            <span className="text-2xl font-bold text-yellow-400 w-8">{item.quantity}x</span>
            <div className="flex-1">
              <span className="text-xl font-semibold text-white">{item.itemName}</span>
              {item.customizations && item.customizations.length > 0 && (
                <div className="text-sm text-gray-400 mt-0.5">
                  {item.customizations.map((c) => `${c.name}: ${c.value}`).join(' • ')}
                </div>
              )}
              {item.specialRequests && (
                <div className="text-sm text-orange-400 font-medium mt-0.5">
                  NOTE: {item.specialRequests}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Customer + Notes */}
      {order.notes && (
        <div className="mb-3 px-3 py-2 bg-yellow-500/20 border border-yellow-500/50 rounded">
          <span className="text-yellow-300 text-sm font-medium">{order.notes}</span>
        </div>
      )}

      {/* Action Button */}
      {nextAction && (
        <button
          className={cn(
            'w-full py-3 rounded-lg font-bold text-xl text-white transition-colors flex items-center justify-center gap-2',
            nextAction.color,
          )}
          onClick={(e) => {
            e.stopPropagation();
            onStatusChange(order.id, nextAction.status);
          }}
        >
          {nextAction.status === 'ready' && <CheckIcon className="w-6 h-6" />}
          {nextAction.status === 'preparing' && <ChefHatIcon className="w-6 h-6" />}
          {nextAction.label}
        </button>
      )}
    </div>
  );
}

export function KitchenDisplayView({
  columns,
  onStatusChange,
  onOrderClick,
}: KitchenDisplayViewProps) {
  // Get orders for each KDS column
  const kdsColumns = useMemo(() => {
    return KDS_COLUMNS.map((kdsCol) => {
      const sourceColumn = columns.find((col) => col.status === kdsCol.status);
      return {
        ...kdsCol,
        orders: sourceColumn?.orders || [],
        count: sourceColumn?.count || 0,
      };
    });
  }, [columns]);

  // Check if all columns are empty
  const hasOrders = kdsColumns.some((col) => col.orders.length > 0);

  if (!hasOrders) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <ChefHatIcon className="w-24 h-24 text-gray-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-400 mb-2">Kitchen is quiet</h2>
          <p className="text-gray-500">No active orders right now</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 overflow-hidden">
      {kdsColumns.map((column) => (
        <div
          key={column.status}
          className={cn('flex flex-col rounded-lg overflow-hidden', column.bgColor)}
        >
          {/* Column Header */}
          <div
            className={cn(
              'px-4 py-3 border-b-2 flex items-center justify-between',
              column.borderColor,
            )}
          >
            <h2 className={cn('text-xl font-bold', column.color)}>{column.title}</h2>
            <span
              className={cn(
                'px-3 py-1 rounded-full text-lg font-bold',
                column.count > 0 ? 'bg-white/20 text-white' : 'bg-gray-700 text-gray-500',
              )}
            >
              {column.count}
            </span>
          </div>

          {/* Column Content */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {column.orders.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-gray-600">
                <span className="text-lg">—</span>
              </div>
            ) : (
              column.orders.map((order) => (
                <KDSOrderCard
                  key={order.id}
                  order={order}
                  onStatusChange={onStatusChange}
                  onClick={() => onOrderClick(order)}
                />
              ))
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export default KitchenDisplayView;
