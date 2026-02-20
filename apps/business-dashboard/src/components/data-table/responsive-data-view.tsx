'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

// =============================================================================
// Types
// =============================================================================

export interface Column<T> {
  key: string;
  header: string;
  /** Render function for table cell */
  cell: (item: T) => ReactNode;
  /** Render function for mobile card (optional - uses cell if not provided) */
  mobileCell?: (item: T) => ReactNode;
  /** Whether to show this column in mobile card view */
  showOnMobile?: boolean;
  /** Priority for mobile view (lower = more prominent) */
  mobilePriority?: number;
  /** Class name for table header */
  headerClassName?: string;
  /** Class name for table cell */
  cellClassName?: string;
}

export interface ResponsiveDataViewProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  /** Called when a row/card is clicked */
  onRowClick?: (item: T) => void;
  /** Custom render for mobile card */
  renderMobileCard?: (item: T, columns: Column<T>[]) => ReactNode;
  /** Show loading skeleton */
  isLoading?: boolean;
  /** Number of skeleton items to show when loading */
  skeletonCount?: number;
  /** Custom empty state */
  emptyState?: ReactNode;
  /** Class name for the container */
  className?: string;
  /** Actions column render (shown at end of row/card) */
  renderActions?: (item: T) => ReactNode;
}

// =============================================================================
// Skeleton Components
// =============================================================================

function TableSkeleton({ columns, count }: { columns: number; count: number }) {
  return (
    <div className="hidden md:block bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
      <table className="w-full">
        <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
          <tr>
            {Array.from({ length: columns }).map((_, i) => (
              <th key={i} className="px-6 py-3 text-left">
                <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-20" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {Array.from({ length: count }).map((_, rowIndex) => (
            <tr key={rowIndex}>
              {Array.from({ length: columns }).map((_, colIndex) => (
                <td key={colIndex} className="px-6 py-4">
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" style={{ width: `${60 + Math.random() * 40}%` }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CardSkeleton({ count }: { count: number }) {
  return (
    <div className="md:hidden space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <div className="flex items-start justify-between mb-3">
            <div className="space-y-2">
              <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-32" />
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-24" />
            </div>
            <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-full animate-pulse w-16" />
          </div>
          <div className="space-y-2">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-3/4" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

// =============================================================================
// Default Mobile Card
// =============================================================================

function DefaultMobileCard<T>({
  item,
  columns,
  onRowClick,
  renderActions,
}: {
  item: T;
  columns: Column<T>[];
  onRowClick?: (item: T) => void;
  renderActions?: (item: T) => ReactNode;
}) {
  // Sort columns by mobile priority
  const sortedColumns = [...columns]
    .filter((col) => col.showOnMobile !== false)
    .sort((a, b) => (a.mobilePriority ?? 99) - (b.mobilePriority ?? 99));

  const primaryColumn = sortedColumns[0];
  const secondaryColumns = sortedColumns.slice(1, 4); // Show up to 3 more fields

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4',
        onRowClick && 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-750 active:bg-gray-100 dark:active:bg-gray-700 transition-colors'
      )}
      onClick={() => onRowClick?.(item)}
    >
      {/* Primary Info */}
      {primaryColumn && (
        <div className="flex items-start justify-between mb-3">
          <div className="font-medium text-gray-900 dark:text-gray-100">
            {primaryColumn.mobileCell ? primaryColumn.mobileCell(item) : primaryColumn.cell(item)}
          </div>
          {renderActions && (
            <div onClick={(e) => e.stopPropagation()}>
              {renderActions(item)}
            </div>
          )}
        </div>
      )}

      {/* Secondary Info */}
      <div className="space-y-1.5">
        {secondaryColumns.map((column) => (
          <div key={column.key} className="flex items-center gap-2 text-sm">
            <span className="text-gray-500 dark:text-gray-400 min-w-[80px]">{column.header}:</span>
            <span className="text-gray-700 dark:text-gray-300">
              {column.mobileCell ? column.mobileCell(item) : column.cell(item)}
            </span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

// =============================================================================
// Main Component
// =============================================================================

export function ResponsiveDataView<T>({
  data,
  columns,
  keyExtractor,
  onRowClick,
  renderMobileCard,
  isLoading = false,
  skeletonCount = 5,
  emptyState,
  className,
  renderActions,
}: ResponsiveDataViewProps<T>) {
  // Loading state
  if (isLoading) {
    return (
      <div className={className}>
        <TableSkeleton columns={columns.length + (renderActions ? 1 : 0)} count={skeletonCount} />
        <CardSkeleton count={skeletonCount} />
      </div>
    );
  }

  // Empty state
  if (data.length === 0) {
    return (
      <div className={className}>
        {emptyState || (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-12 text-center">
            <p className="text-gray-500 dark:text-gray-400">No data to display</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={className}>
      {/* Desktop: Table View */}
      <div className="hidden md:block bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={cn(
                      'px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider',
                      column.headerClassName
                    )}
                  >
                    {column.header}
                  </th>
                ))}
                {renderActions && (
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {data.map((item) => (
                <tr
                  key={keyExtractor(item)}
                  className={cn(
                    'transition-colors',
                    onRowClick && 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-750'
                  )}
                  onClick={() => onRowClick?.(item)}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn('px-6 py-4 whitespace-nowrap', column.cellClassName)}
                    >
                      {column.cell(item)}
                    </td>
                  ))}
                  {renderActions && (
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div onClick={(e) => e.stopPropagation()}>
                        {renderActions(item)}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile: Card View */}
      <div className="md:hidden space-y-3">
        {data.map((item) =>
          renderMobileCard ? (
            <div key={keyExtractor(item)}>{renderMobileCard(item, columns)}</div>
          ) : (
            <DefaultMobileCard
              key={keyExtractor(item)}
              item={item}
              columns={columns}
              onRowClick={onRowClick}
              renderActions={renderActions}
            />
          )
        )}
      </div>
    </div>
  );
}

export default ResponsiveDataView;
