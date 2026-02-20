'use client';

import React, { useMemo } from 'react';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Order, OrderStatus } from '@vecterai/shared-types';
import { ORDER_STATUS_CONFIG, VALID_STATUS_TRANSITIONS } from '@vecterai/shared-types';

// Inline AlertTriangleIcon SVG icon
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

interface OrderDetailModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusChange?: (status: OrderStatus) => void;
  onCancel?: (reason?: string) => void;
  isLoading?: boolean;
}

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

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function OrderDetailModal({
  order,
  isOpen,
  onClose,
  onStatusChange,
  onCancel,
  isLoading,
}: OrderDetailModalProps) {
  // Collect all unique allergens from order items
  const orderAllergens = useMemo(() => {
    if (!order) return [];
    const allAllergens = order.items
      .flatMap((item) => item.allergens || [])
      .filter((allergen, index, self) => self.indexOf(allergen) === index);
    return allAllergens;
  }, [order]);

  const hasAllergens = orderAllergens.length > 0;

  if (!order) return null;

  const statusConfig = ORDER_STATUS_CONFIG[order.status as OrderStatus];
  const validNextStatuses = VALID_STATUS_TRANSITIONS[order.status as OrderStatus] || [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Order #${order.orderNumber}`} size="lg">
      <div className="space-y-6">
        {/* Allergen Warning Banner */}
        {hasAllergens && (
          <div
            role="alert"
            aria-label={`Allergen warning: This order contains ${orderAllergens.join(', ')}`}
            className="bg-orange-50 border border-orange-300 rounded-lg p-4 flex items-start gap-3"
          >
            <AlertTriangleIcon className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-orange-800 text-sm">Allergen Warning</h3>
              <p className="text-sm text-orange-700 mt-1">
                This order contains items with the following allergens:
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {orderAllergens.map((allergen) => (
                  <span
                    key={allergen}
                    className="px-2 py-1 bg-orange-100 text-orange-800 text-xs font-medium rounded-full capitalize"
                  >
                    {allergen}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Status and Type */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'px-3 py-1.5 rounded-md text-sm font-medium',
                statusConfig.bgColor,
                statusConfig.color,
              )}
            >
              {statusConfig.label}
            </div>
            <Badge variant={order.orderType === 'delivery' ? 'info' : 'default'}>
              {order.orderType === 'delivery' ? 'Delivery' : 'Pickup'}
            </Badge>
          </div>
          <span className="text-sm text-gray-500">{formatDateTime(order.createdAt)}</span>
        </div>

        {/* Customer Info */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-medium text-gray-900 mb-2">Customer Information</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Name:</span>
              <span className="ml-2 text-gray-900">{order.customerName || 'N/A'}</span>
            </div>
            <div>
              <span className="text-gray-500">Phone:</span>
              <a href={`tel:${order.customerPhone}`} className="ml-2 text-primary hover:underline">
                {order.customerPhone}
              </a>
            </div>
            {order.customerEmail && (
              <div className="col-span-2">
                <span className="text-gray-500">Email:</span>
                <a
                  href={`mailto:${order.customerEmail}`}
                  className="ml-2 text-primary hover:underline"
                >
                  {order.customerEmail}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Delivery Info (if delivery order) */}
        {order.orderType === 'delivery' && order.deliveryAddress && (
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="font-medium text-gray-900 mb-2">Delivery Information</h3>
            <div className="text-sm space-y-2">
              <div>
                <span className="text-gray-500">Address:</span>
                <span className="ml-2 text-gray-900">{order.deliveryAddress}</span>
              </div>
              {order.deliveryInstructions && (
                <div>
                  <span className="text-gray-500">Instructions:</span>
                  <span className="ml-2 text-gray-900">{order.deliveryInstructions}</span>
                </div>
              )}
              {order.estimatedDeliveryTime && (
                <div>
                  <span className="text-gray-500">Est. Delivery:</span>
                  <span className="ml-2 text-gray-900">
                    {formatDateTime(order.estimatedDeliveryTime)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Order Items */}
        <div>
          <h3 className="font-medium text-gray-900 mb-3">Order Items</h3>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-2 font-medium text-gray-500">Item</th>
                  <th className="text-center px-4 py-2 font-medium text-gray-500">Qty</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-500">Price</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-500">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {order.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{item.itemName}</div>
                      {item.customizations && item.customizations.length > 0 && (
                        <div className="text-xs text-gray-500 mt-1">
                          {item.customizations.map((c, i) => (
                            <span key={i}>
                              {c.name}: {c.value}
                              {i < item.customizations.length - 1 ? ', ' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                      {item.specialRequests && (
                        <div className="text-xs text-orange-600 mt-1">
                          Note: {item.specialRequests}
                        </div>
                      )}
                      {item.allergens && item.allergens.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <AlertTriangleIcon className="w-3 h-3 text-orange-500" />
                          <span className="text-xs text-orange-600 font-medium">
                            Allergens:{' '}
                            {item.allergens
                              .map((a) => a.charAt(0).toUpperCase() + a.slice(1))
                              .join(', ')}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-900">{item.quantity}</td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-900">
                      {formatCurrency(item.totalPrice)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Order Summary */}
        <div className="border-t pt-4">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal</span>
              <span className="text-gray-900">{formatCurrency(order.subtotal)}</span>
            </div>
            {order.taxAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">Tax</span>
                <span className="text-gray-900">{formatCurrency(order.taxAmount)}</span>
              </div>
            )}
            {order.deliveryFee > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">Delivery Fee</span>
                <span className="text-gray-900">{formatCurrency(order.deliveryFee)}</span>
              </div>
            )}
            {order.tipAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">Tip</span>
                <span className="text-gray-900">{formatCurrency(order.tipAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold pt-2 border-t">
              <span className="text-gray-900">Total</span>
              <span className="text-gray-900">{formatCurrency(order.totalAmount)}</span>
            </div>
          </div>
        </div>

        {/* Notes */}
        {order.notes && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h3 className="font-medium text-yellow-800 mb-1">Order Notes</h3>
            <p className="text-sm text-yellow-700">{order.notes}</p>
          </div>
        )}

        {/* Status History */}
        {order.statusHistory && order.statusHistory.length > 0 && (
          <div>
            <h3 className="font-medium text-gray-900 mb-3">Status History</h3>
            <div className="space-y-2">
              {order.statusHistory.map((entry, idx) => (
                <div key={idx} className="flex items-center gap-3 text-sm">
                  <span className="text-gray-400 w-32">{formatDateTime(entry.createdAt)}</span>
                  <span className="text-gray-500">
                    {entry.fromStatus ? (
                      <>
                        {ORDER_STATUS_CONFIG[entry.fromStatus as OrderStatus]?.label ||
                          entry.fromStatus}
                        {' → '}
                      </>
                    ) : null}
                    <span className="font-medium text-gray-900">
                      {ORDER_STATUS_CONFIG[entry.toStatus as OrderStatus]?.label || entry.toStatus}
                    </span>
                  </span>
                  {entry.changedBy && (
                    <span className="text-gray-400">by {entry.changedByType}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ModalFooter>
        <div className="flex items-center justify-between w-full">
          <div>
            {onCancel && order.status !== 'cancelled' && order.status !== 'completed' && (
              <Button
                variant="ghost"
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={() => onCancel()}
                disabled={isLoading}
              >
                Cancel Order
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              Close
            </Button>
            {onStatusChange && validNextStatuses.length > 0 && (
              <>
                {validNextStatuses
                  .filter((s) => s !== 'cancelled')
                  .map((nextStatus) => (
                    <Button
                      key={nextStatus}
                      variant="primary"
                      onClick={() => onStatusChange(nextStatus)}
                      disabled={isLoading}
                      isLoading={isLoading}
                    >
                      {ORDER_STATUS_CONFIG[nextStatus]?.label || nextStatus}
                    </Button>
                  ))}
              </>
            )}
          </div>
        </div>
      </ModalFooter>
    </Modal>
  );
}

export default OrderDetailModal;
