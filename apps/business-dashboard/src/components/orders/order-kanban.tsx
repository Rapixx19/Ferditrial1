'use client';

import React, { useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { OrderCard } from './order-card';
import { OrderDetailModal } from './order-detail-modal';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import type { Order, OrderStatus, KanbanColumn } from '@vecterai/shared-types';
import { ORDER_STATUS_CONFIG } from '@vecterai/shared-types';

interface OrderKanbanProps {
  columns: KanbanColumn[];
  onStatusChange: (orderId: string, newStatus: OrderStatus) => Promise<void>;
  onCancelOrder: (orderId: string, reason?: string) => Promise<void>;
  isLoading?: boolean;
}

// Column configuration with colors
const COLUMN_CONFIG: Record<OrderStatus, { bgColor: string; borderColor: string }> = {
  pending: { bgColor: 'bg-blue-50', borderColor: 'border-t-blue-500' },
  confirmed: { bgColor: 'bg-purple-50', borderColor: 'border-t-purple-500' },
  preparing: { bgColor: 'bg-yellow-50', borderColor: 'border-t-yellow-500' },
  ready: { bgColor: 'bg-green-50', borderColor: 'border-t-green-500' },
  out_for_delivery: { bgColor: 'bg-orange-50', borderColor: 'border-t-orange-500' },
  delivered: { bgColor: 'bg-teal-50', borderColor: 'border-t-teal-500' },
  completed: { bgColor: 'bg-gray-50', borderColor: 'border-t-gray-500' },
  cancelled: { bgColor: 'bg-red-50', borderColor: 'border-t-red-500' },
};

export function OrderKanban({
  columns,
  onStatusChange,
  onCancelOrder,
  isLoading: _isLoading,
}: OrderKanbanProps) {
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  // Drag state
  const [draggedOrder, setDraggedOrder] = useState<Order | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  const handleDragStart = useCallback((order: Order) => {
    setDraggedOrder(order);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedOrder(null);
    setDragOverColumn(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, columnStatus: string) => {
    e.preventDefault();
    setDragOverColumn(columnStatus);
  }, []);

  const handleDrop = useCallback(
    async (columnStatus: OrderStatus) => {
      if (!draggedOrder || draggedOrder.status === columnStatus) {
        handleDragEnd();
        return;
      }

      setIsMutating(true);
      try {
        await onStatusChange(draggedOrder.id, columnStatus);
      } finally {
        setIsMutating(false);
        handleDragEnd();
      }
    },
    [draggedOrder, onStatusChange, handleDragEnd],
  );

  const handleOrderClick = useCallback((order: Order) => {
    setSelectedOrder(order);
    setIsDetailOpen(true);
  }, []);

  const handleStatusChange = useCallback(
    async (status: OrderStatus) => {
      if (!selectedOrder) return;
      setIsMutating(true);
      try {
        await onStatusChange(selectedOrder.id, status);
        setIsDetailOpen(false);
        setSelectedOrder(null);
      } finally {
        setIsMutating(false);
      }
    },
    [selectedOrder, onStatusChange],
  );

  const handleQuickStatusChange = useCallback(
    async (orderId: string, status: OrderStatus) => {
      setIsMutating(true);
      try {
        await onStatusChange(orderId, status);
      } finally {
        setIsMutating(false);
      }
    },
    [onStatusChange],
  );

  const handleCancelConfirm = useCallback(async () => {
    if (!cancelOrderId) return;
    setIsMutating(true);
    try {
      await onCancelOrder(cancelOrderId);
      if (selectedOrder?.id === cancelOrderId) {
        setIsDetailOpen(false);
        setSelectedOrder(null);
      }
    } finally {
      setIsMutating(false);
      setCancelOrderId(null);
    }
  }, [cancelOrderId, selectedOrder, onCancelOrder]);

  // Filter columns to show only active order statuses (not completed/cancelled)
  const activeColumns = columns.filter((col) => !['completed', 'cancelled'].includes(col.status));

  return (
    <div className="h-full">
      {/* Kanban Board */}
      <div className="flex gap-4 overflow-x-auto pb-4 h-full">
        {activeColumns.map((column) => {
          const config = COLUMN_CONFIG[column.status as OrderStatus];
          const statusConfig = ORDER_STATUS_CONFIG[column.status as OrderStatus];
          const isDragOver = dragOverColumn === column.status;

          return (
            <div
              key={column.id}
              className={cn(
                'flex-shrink-0 w-80 rounded-lg border-t-4 flex flex-col',
                config?.bgColor || 'bg-gray-50',
                config?.borderColor || 'border-t-gray-500',
                isDragOver && 'ring-2 ring-primary/50',
              )}
              onDragOver={(e) => handleDragOver(e, column.status)}
              onDrop={() => handleDrop(column.status as OrderStatus)}
            >
              {/* Column Header */}
              <div className="p-4 border-b bg-white/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900">
                    {statusConfig?.label || column.title}
                  </h3>
                  <span className="bg-gray-200 text-gray-700 text-xs font-medium px-2 py-0.5 rounded-full">
                    {column.count}
                  </span>
                </div>
              </div>

              {/* Column Content */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[200px]">
                {column.orders.length === 0 ? (
                  <div className="flex items-center justify-center h-32 text-sm text-gray-400">
                    No orders
                  </div>
                ) : (
                  column.orders.map((order) => (
                    <div
                      key={order.id}
                      draggable
                      onDragStart={() => handleDragStart(order)}
                      onDragEnd={handleDragEnd}
                    >
                      <OrderCard
                        order={order}
                        onClick={() => handleOrderClick(order)}
                        onStatusChange={(status) => handleQuickStatusChange(order.id, status)}
                        onCancel={() => setCancelOrderId(order.id)}
                        isDragging={draggedOrder?.id === order.id}
                      />
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Order Detail Modal */}
      <OrderDetailModal
        order={selectedOrder}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedOrder(null);
        }}
        onStatusChange={handleStatusChange}
        onCancel={() => selectedOrder && setCancelOrderId(selectedOrder.id)}
        isLoading={isMutating}
      />

      {/* Cancel Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={cancelOrderId !== null}
        onClose={() => setCancelOrderId(null)}
        title="Cancel Order"
        message="Are you sure you want to cancel this order? This action cannot be undone."
        confirmText="Yes, Cancel Order"
        cancelText="Keep Order"
        variant="danger"
        onConfirm={handleCancelConfirm}
        isLoading={isMutating}
      />
    </div>
  );
}

export default OrderKanban;
