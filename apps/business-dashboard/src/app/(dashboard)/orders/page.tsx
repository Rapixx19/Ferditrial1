'use client';

import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { PageWrapper } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { OrderKanban } from '@/components/orders/order-kanban';
import { KitchenDisplayView } from '@/components/orders/kitchen-display';
import { OrderDetailModal } from '@/components/orders/order-detail-modal';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useKanban, useOrders, useOrderStats } from '@/lib/hooks/use-orders';
import { toast } from '@/lib/hooks/use-toast';
import type { Order, OrderStatus } from '@vecterai/shared-types';
import { ORDER_STATUS_CONFIG } from '@vecterai/shared-types';

type ViewMode = 'kanban' | 'table' | 'kds';

// Icons
function KanbanIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 4.5v15m6-15v15m-10.875 0h15.75c.621 0 1.125-.504 1.125-1.125V5.625c0-.621-.504-1.125-1.125-1.125H4.125C3.504 4.5 3 5.004 3 5.625v12.75c0 .621.504 1.125 1.125 1.125z"
      />
    </svg>
  );
}

function TableIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
      />
    </svg>
  );
}

function KitchenIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z"
      />
    </svg>
  );
}

function RefreshIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
      />
    </svg>
  );
}

function VolumeIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z"
      />
    </svg>
  );
}

function VolumeMuteIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M17.25 9.75L19.5 12m0 0l2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z"
      />
    </svg>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
      />
    </svg>
  );
}

function ShoppingBagIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      className={className}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
      />
    </svg>
  );
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export default function OrdersPage() {
  // State
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoRefresh, _setAutoRefresh] = useState(true);
  const previousOrderCountRef = useRef<number>(0);

  // Hooks
  const {
    columns,
    totalOrders,
    isLoading: kanbanLoading,
    isMutating: kanbanMutating,
    error: kanbanError,
    updateOrderStatus: kanbanUpdateStatus,
    cancelOrder: kanbanCancelOrder,
    refresh: refreshKanban,
  } = useKanban();

  const {
    orders,
    total,
    page,
    totalPages,
    filters,
    updateFilters,
    isLoading: tableLoading,
    isMutating: tableMutating,
    error: tableError,
    updateOrderStatus: tableUpdateStatus,
    cancelOrder: tableCancelOrder,
    refresh: refreshTable,
  } = useOrders({ page: 1, limit: 20 });

  const { stats, isLoading: statsLoading } = useOrderStats();

  // Active orders count (pending + confirmed + preparing)
  const activeOrdersCount = useMemo(() => {
    if (!columns) return 0;
    return columns
      .filter((col) => ['pending', 'confirmed', 'preparing'].includes(col.status))
      .reduce((sum, col) => sum + col.count, 0);
  }, [columns]);

  // Pending orders (need attention)
  const pendingCount = useMemo(() => {
    if (!columns) return 0;
    const pendingCol = columns.find((col) => col.status === 'pending');
    return pendingCol?.count || 0;
  }, [columns]);

  // Play notification sound for new orders
  const playNotificationSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const audio = new Audio('/sounds/new-order.mp3');
      audio.volume = 0.5;
      audio.play().catch(() => {
        // Audio play failed (user hasn't interacted with page yet)
      });
    } catch {
      // Audio not available
    }
  }, [soundEnabled]);

  // Check for new orders and play sound
  useEffect(() => {
    if (pendingCount > previousOrderCountRef.current && previousOrderCountRef.current > 0) {
      playNotificationSound();
      toast.success('New order received!');
    }
    previousOrderCountRef.current = pendingCount;
  }, [pendingCount, playNotificationSound]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      if (viewMode === 'kanban' || viewMode === 'kds') {
        refreshKanban();
      } else {
        refreshTable();
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [autoRefresh, viewMode, refreshKanban, refreshTable]);

  // Computed
  const isLoading = viewMode === 'kanban' || viewMode === 'kds' ? kanbanLoading : tableLoading;
  const isMutating = viewMode === 'kanban' || viewMode === 'kds' ? kanbanMutating : tableMutating;
  const error = viewMode === 'kanban' || viewMode === 'kds' ? kanbanError : tableError;

  // Filter orders by search query (for table view)
  const filteredOrders = useMemo(() => {
    if (!searchQuery.trim()) return orders;
    const query = searchQuery.toLowerCase();
    return orders.filter((order: Order) => {
      return (
        order.orderNumber.toLowerCase().includes(query) ||
        order.customerName?.toLowerCase().includes(query) ||
        order.customerPhone.includes(query)
      );
    });
  }, [orders, searchQuery]);

  // Handlers
  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    try {
      if (viewMode === 'kanban' || viewMode === 'kds') {
        await kanbanUpdateStatus(orderId, status);
      } else {
        await tableUpdateStatus(orderId, status);
      }
      toast.success(`Order status updated to ${ORDER_STATUS_CONFIG[status]?.label || status}`);
    } catch {
      toast.error('Failed to update order status');
    }
  };

  const handleCancelOrder = async (orderId: string, reason?: string) => {
    try {
      if (viewMode === 'kanban' || viewMode === 'kds') {
        await kanbanCancelOrder(orderId, reason);
      } else {
        await tableCancelOrder(orderId, reason);
      }
      toast.success('Order cancelled');
      setSelectedOrder(null);
    } catch {
      toast.error('Failed to cancel order');
    }
  };

  const handleCancelConfirm = async () => {
    if (!cancelOrderId) return;
    await handleCancelOrder(cancelOrderId);
    setCancelOrderId(null);
  };

  const handleRefresh = () => {
    if (viewMode === 'kanban' || viewMode === 'kds') {
      refreshKanban();
    } else {
      refreshTable();
    }
    toast.success('Orders refreshed');
  };

  // Status options for filter
  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'pending', label: 'New' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'preparing', label: 'Preparing' },
    { value: 'ready', label: 'Ready' },
    { value: 'out_for_delivery', label: 'Out for Delivery' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const orderTypeOptions = [
    { value: '', label: 'All Types' },
    { value: 'delivery', label: 'Delivery' },
    { value: 'pickup', label: 'Pickup' },
  ];

  // KDS mode - fullscreen-ish layout
  if (viewMode === 'kds') {
    return (
      <div className="h-screen bg-gray-900 text-white p-4 flex flex-col">
        {/* KDS Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <KitchenIcon className="w-7 h-7 text-orange-400" />
              Kitchen Display
            </h1>
            {pendingCount > 0 && (
              <span className="px-3 py-1 bg-red-500 text-white text-lg font-bold rounded-full animate-pulse">
                {pendingCount} NEW
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-gray-400 text-sm">{activeOrdersCount} active orders</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="text-gray-400 hover:text-white"
            >
              {soundEnabled ? (
                <VolumeIcon className="w-5 h-5" />
              ) : (
                <VolumeMuteIcon className="w-5 h-5" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isLoading}
              className="text-gray-400 hover:text-white"
            >
              <RefreshIcon className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setViewMode('kanban')}
              className="border-gray-600 text-gray-300 hover:bg-gray-800"
            >
              Exit KDS
            </Button>
          </div>
        </div>

        {/* KDS Content */}
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <RefreshIcon className="w-12 h-12 animate-spin text-gray-500 mx-auto mb-4" />
              <p className="text-gray-400">Loading orders...</p>
            </div>
          </div>
        ) : error ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-red-400 mb-4">Failed to load orders</p>
              <Button variant="outline" onClick={handleRefresh}>
                Try Again
              </Button>
            </div>
          </div>
        ) : (
          <KitchenDisplayView
            columns={columns}
            onStatusChange={handleStatusChange}
            onOrderClick={setSelectedOrder}
          />
        )}

        {/* Order Detail Modal (for KDS) */}
        <OrderDetailModal
          order={selectedOrder}
          isOpen={selectedOrder !== null}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={(status) => {
            if (selectedOrder) {
              handleStatusChange(selectedOrder.id, status);
              setSelectedOrder(null);
            }
          }}
          onCancel={() => selectedOrder && setCancelOrderId(selectedOrder.id)}
          isLoading={isMutating}
        />

        {/* Cancel Confirmation */}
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

  return (
    <PageWrapper>
      <div className="h-full flex flex-col space-y-4">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Orders</h1>
            <div className="flex items-center gap-3 mt-1">
              {!statsLoading && stats && (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {stats.totalOrders} total &middot; {formatCurrency(stats.totalRevenue)} revenue
                </p>
              )}
              {pendingCount > 0 && (
                <Badge variant="danger" className="animate-pulse">
                  {pendingCount} pending
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* View Toggle */}
            <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
              <button
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                  viewMode === 'kanban'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
                onClick={() => setViewMode('kanban')}
              >
                <KanbanIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Board</span>
              </button>
              <button
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
                onClick={() => setViewMode('table')}
              >
                <TableIcon className="w-4 h-4" />
                <span className="hidden sm:inline">List</span>
              </button>
              <button
                className="px-3 py-1.5 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                onClick={() => setViewMode('kds')}
              >
                <KitchenIcon className="w-4 h-4" />
                <span className="hidden sm:inline">Kitchen</span>
              </button>
            </div>

            {/* Sound Toggle */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={soundEnabled ? 'text-primary' : 'text-gray-400'}
              title={soundEnabled ? 'Sound on' : 'Sound off'}
            >
              {soundEnabled ? (
                <VolumeIcon className="w-4 h-4" />
              ) : (
                <VolumeMuteIcon className="w-4 h-4" />
              )}
            </Button>

            {/* Refresh */}
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isLoading}>
              <RefreshIcon className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline ml-1.5">Refresh</span>
            </Button>
          </div>
        </div>

        {/* Filter Bar (Table view only) */}
        {viewMode === 'table' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex-1 max-w-sm">
                <Input
                  placeholder="Search by order #, customer name, or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  leftIcon={<SearchIcon className="w-4 h-4" />}
                />
              </div>
              <div className="w-40">
                <Select
                  options={statusOptions}
                  value={filters?.status || ''}
                  onChange={(value) => updateFilters({ status: value as OrderStatus | undefined })}
                />
              </div>
              <div className="w-40">
                <Select
                  options={orderTypeOptions}
                  value={filters?.orderType || ''}
                  onChange={(value) =>
                    updateFilters({ orderType: value as 'delivery' | 'pickup' | undefined })
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-center justify-between">
            <p className="text-sm text-red-700 dark:text-red-400">
              Failed to load orders. Please try again.
            </p>
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              Retry
            </Button>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center">
              <RefreshIcon className="w-8 h-8 animate-spin text-primary mb-4" />
              <p className="text-sm text-gray-500 dark:text-gray-400">Loading orders...</p>
            </div>
          </div>
        )}

        {/* Main Content */}
        {!isLoading && !error && (
          <>
            {/* Kanban View */}
            {viewMode === 'kanban' && (
              <div className="flex-1 overflow-hidden">
                {columns.length === 0 || totalOrders === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <EmptyState
                      icon={<ShoppingBagIcon className="w-12 h-12" />}
                      title="No orders yet"
                      description="Orders taken by your AI receptionist will appear here."
                    />
                  </div>
                ) : (
                  <OrderKanban
                    columns={columns}
                    onStatusChange={handleStatusChange}
                    onCancelOrder={handleCancelOrder}
                    isLoading={isMutating}
                  />
                )}
              </div>
            )}

            {/* Table View */}
            {viewMode === 'table' && (
              <>
                {filteredOrders.length === 0 ? (
                  <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-12">
                    <EmptyState
                      icon={<ShoppingBagIcon className="w-12 h-12" />}
                      title={searchQuery ? 'No orders found' : 'No orders yet'}
                      description={
                        searchQuery
                          ? 'Try adjusting your search or filters.'
                          : 'Orders taken by your AI receptionist will appear here.'
                      }
                    />
                  </div>
                ) : (
                  <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
                          <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Order
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Customer
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Type
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Items
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Total
                            </th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Status
                            </th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                          {filteredOrders.map((order: Order) => {
                            const statusConfig = ORDER_STATUS_CONFIG[order.status as OrderStatus];
                            return (
                              <tr
                                key={order.id}
                                className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer"
                                onClick={() => setSelectedOrder(order)}
                              >
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                                    #{order.orderNumber}
                                  </div>
                                  <div className="text-xs text-gray-500 dark:text-gray-400">
                                    {formatDateTime(order.createdAt)}
                                  </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                                    {order.customerName || 'Unknown'}
                                  </div>
                                  <div className="text-xs text-gray-500 dark:text-gray-400">
                                    {order.customerPhone}
                                  </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <Badge
                                    variant={order.orderType === 'delivery' ? 'info' : 'default'}
                                  >
                                    {order.orderType === 'delivery' ? 'Delivery' : 'Pickup'}
                                  </Badge>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="text-sm text-gray-900 dark:text-white">
                                    {order.items.length} item{order.items.length !== 1 ? 's' : ''}
                                  </div>
                                  <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">
                                    {order.items
                                      .slice(0, 2)
                                      .map((i) => `${i.quantity}x ${i.itemName}`)
                                      .join(', ')}
                                    {order.items.length > 2 && '...'}
                                  </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                                    {formatCurrency(order.totalAmount)}
                                  </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span
                                    className={`px-2 py-1 text-xs font-medium rounded ${statusConfig?.bgColor} ${statusConfig?.color}`}
                                  >
                                    {statusConfig?.label || order.status}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedOrder(order);
                                    }}
                                  >
                                    View
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          Page {page} of {totalPages} ({total} orders)
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateFilters({ page: page - 1 })}
                            disabled={page <= 1}
                          >
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => updateFilters({ page: page + 1 })}
                            disabled={page >= totalPages}
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* Order Detail Modal (for kanban/table view clicks) */}
        <OrderDetailModal
          order={selectedOrder}
          isOpen={selectedOrder !== null}
          onClose={() => setSelectedOrder(null)}
          onStatusChange={(status) => {
            if (selectedOrder) {
              handleStatusChange(selectedOrder.id, status);
              setSelectedOrder(null);
            }
          }}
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
    </PageWrapper>
  );
}
