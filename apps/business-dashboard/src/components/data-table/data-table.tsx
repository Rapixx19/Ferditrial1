'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';

export interface Column<T> {
  key: string;
  header: string | React.ReactNode;
  cell: (row: T, index: number) => React.ReactNode;
  /** Custom render for mobile card view */
  mobileCell?: (row: T, index: number) => React.ReactNode;
  sortable?: boolean;
  width?: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
  /** Whether to show in mobile card view (default: true for first 3 columns) */
  showOnMobile?: boolean;
  /** Priority for mobile view - lower numbers shown first (default: index) */
  mobilePriority?: number;
}

const EMPTY_SET = new Set<string>();

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (row: T) => string;
  isLoading?: boolean;
  emptyMessage?: string;
  emptyIcon?: React.ReactNode;

  // Selection
  selectable?: boolean;
  selectedKeys?: Set<string>;
  onSelectionChange?: (keys: Set<string>) => void;

  // Sorting
  sortColumn?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (column: string, direction: 'asc' | 'desc') => void;

  // Pagination
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onLimitChange?: (limit: number) => void;
  };

  // Row click
  onRowClick?: (row: T) => void;

  // Styling
  className?: string;
  rowClassName?: (row: T) => string;
  stickyHeader?: boolean;

  // Mobile
  /** Custom render for entire mobile card */
  renderMobileCard?: (row: T, index: number) => React.ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  isLoading = false,
  emptyMessage = 'No data found',
  emptyIcon,
  selectable = false,
  selectedKeys = EMPTY_SET,
  onSelectionChange,
  sortColumn,
  sortDirection,
  onSort,
  pagination,
  onRowClick,
  className,
  rowClassName,
  stickyHeader = false,
  renderMobileCard,
}: DataTableProps<T>) {
  const allSelected = data.length > 0 && data.every((row) => selectedKeys.has(keyExtractor(row)));
  const someSelected = data.some((row) => selectedKeys.has(keyExtractor(row))) && !allSelected;

  const handleSelectAll = () => {
    if (!onSelectionChange) return;

    if (allSelected) {
      onSelectionChange(new Set());
    } else {
      const newKeys = new Set(data.map((row) => keyExtractor(row)));
      onSelectionChange(newKeys);
    }
  };

  const handleSelectRow = (row: T) => {
    if (!onSelectionChange) return;

    const key = keyExtractor(row);
    const newKeys = new Set(selectedKeys);

    if (newKeys.has(key)) {
      newKeys.delete(key);
    } else {
      newKeys.add(key);
    }

    onSelectionChange(newKeys);
  };

  const handleSort = (column: Column<T>) => {
    if (!column.sortable || !onSort) return;

    const newDirection = sortColumn === column.key && sortDirection === 'asc' ? 'desc' : 'asc';
    onSort(column.key, newDirection);
  };

  const renderSortIcon = (column: Column<T>) => {
    if (!column.sortable) return null;

    if (sortColumn !== column.key) {
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="w-4 h-4 ml-1 opacity-40"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.25 15L12 18.75 15.75 15m-7.5-6L12 5.25 15.75 9"
          />
        </svg>
      );
    }

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className={cn(
          'w-4 h-4 ml-1 transition-transform',
          sortDirection === 'desc' && 'rotate-180',
        )}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 15.75l7.5-7.5 7.5 7.5" />
      </svg>
    );
  };

  const alignClasses = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right',
  };

  // Get columns for mobile view (with priority sorting)
  const mobileColumns = columns
    .map((col, index) => ({ ...col, mobilePriority: col.mobilePriority ?? index }))
    .filter((col, index) => col.showOnMobile !== false && col.key !== 'actions' && index < 4)
    .sort((a, b) => a.mobilePriority - b.mobilePriority);

  // Find actions column
  const actionsColumn = columns.find((col) => col.key === 'actions');

  // Default mobile card renderer
  const defaultMobileCard = (row: T, index: number) => {
    const key = keyExtractor(row);
    const isSelected = selectedKeys.has(key);
    const primaryCol = mobileColumns[0];
    const secondaryCols = mobileColumns.slice(1);

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.03 }}
        onClick={() => onRowClick?.(row)}
        className={cn(
          'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4',
          onRowClick && 'cursor-pointer active:bg-gray-50 dark:active:bg-gray-750',
          isSelected && 'bg-primary/5 border-primary/30',
          rowClassName?.(row),
        )}
      >
        {/* Header row with primary info and actions */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            {primaryCol && (
              <div className="font-medium text-gray-900 dark:text-gray-100">
                {primaryCol.mobileCell
                  ? primaryCol.mobileCell(row, index)
                  : primaryCol.cell(row, index)}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {selectable && (
              <div onClick={(e) => e.stopPropagation()}>
                <Checkbox
                  checked={isSelected}
                  onChange={() => handleSelectRow(row)}
                  aria-label={`Select row ${key}`}
                />
              </div>
            )}
            {actionsColumn && (
              <div onClick={(e) => e.stopPropagation()}>
                {actionsColumn.cell(row, index)}
              </div>
            )}
          </div>
        </div>

        {/* Secondary info */}
        <div className="space-y-1.5">
          {secondaryCols.map((col) => (
            <div key={col.key} className="flex items-center gap-2 text-sm">
              <span className="text-gray-500 dark:text-gray-400 min-w-[80px] flex-shrink-0">
                {typeof col.header === 'string' ? col.header : col.key}:
              </span>
              <span className="text-gray-700 dark:text-gray-300 truncate">
                {col.mobileCell ? col.mobileCell(row, index) : col.cell(row, index)}
              </span>
            </div>
          ))}
        </div>
      </motion.div>
    );
  };

  // Loading skeleton
  const loadingContent = (
    <>
      {/* Desktop skeleton */}
      <div className="hidden md:block">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-3">
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse w-20" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}>
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-4">
                    <div
                      className="h-4 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"
                      style={{ width: `${50 + Math.random() * 50}%` }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Mobile skeleton */}
      <div className="md:hidden space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
            <div className="flex items-start justify-between mb-3">
              <div className="space-y-2 flex-1">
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
    </>
  );

  // Empty state
  const emptyContent = (
    <div className="px-4 py-12 text-center">
      <div className="flex flex-col items-center gap-3">
        {emptyIcon || (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-12 h-12 text-gray-300 dark:text-gray-600"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z"
            />
          </svg>
        )}
        <span className="text-sm text-gray-500 dark:text-gray-400">{emptyMessage}</span>
      </div>
    </div>
  );

  return (
    <div className={cn('bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden', className)}>
      {isLoading ? (
        loadingContent
      ) : data.length === 0 ? (
        emptyContent
      ) : (
        <>
          {/* Desktop: Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full">
              <thead
                className={cn(
                  'bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700',
                  stickyHeader && 'sticky top-0 z-10',
                )}
              >
                <tr>
                  {selectable && (
                    <th className="px-4 py-3 w-12">
                      <Checkbox
                        checked={allSelected}
                        onChange={handleSelectAll}
                        aria-label="Select all"
                        className={someSelected ? 'opacity-50' : ''}
                      />
                    </th>
                  )}
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      className={cn(
                        'px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider',
                        alignClasses[column.align || 'left'],
                        column.sortable && 'cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 select-none',
                        column.className,
                      )}
                      style={{ width: column.width }}
                      onClick={() => handleSort(column)}
                    >
                      <div
                        className={cn(
                          'flex items-center',
                          column.align === 'right' && 'justify-end',
                          column.align === 'center' && 'justify-center',
                        )}
                      >
                        {column.header}
                        {renderSortIcon(column)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {data.map((row, index) => {
                  const key = keyExtractor(row);
                  const isSelected = selectedKeys.has(key);

                  return (
                    <tr
                      key={key}
                      onClick={() => onRowClick?.(row)}
                      className={cn(
                        'transition-colors',
                        onRowClick && 'cursor-pointer',
                        isSelected && 'bg-primary/5',
                        !isSelected && 'hover:bg-gray-50 dark:hover:bg-gray-750',
                        rowClassName?.(row),
                      )}
                    >
                      {selectable && (
                        <td className="px-4 py-3 w-12" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isSelected}
                            onChange={() => handleSelectRow(row)}
                            aria-label={`Select row ${key}`}
                          />
                        </td>
                      )}
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            'px-4 py-3 text-sm text-gray-700 dark:text-gray-300',
                            alignClasses[column.align || 'left'],
                            column.className,
                          )}
                        >
                          {column.cell(row, index)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile: Card View */}
          <div className="md:hidden p-3 space-y-3">
            {data.map((row, index) =>
              renderMobileCard ? (
                <div key={keyExtractor(row)}>{renderMobileCard(row, index)}</div>
              ) : (
                <div key={keyExtractor(row)}>{defaultMobileCard(row, index)}</div>
              )
            )}
          </div>
        </>
      )}

      {/* Pagination */}
      {pagination && !isLoading && data.length > 0 && (
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
            <span>
              Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}{' '}
              results
            </span>
            {pagination.onLimitChange && (
              <select
                value={pagination.limit}
                onChange={(e) => pagination.onLimitChange!(Number(e.target.value))}
                className="ml-2 px-2 py-1 border border-gray-200 dark:border-gray-600 rounded text-sm bg-white dark:bg-gray-800"
              >
                {[10, 25, 50, 100].map((limit) => (
                  <option key={limit} value={limit}>
                    {limit} / page
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => pagination.onPageChange(1)}
              disabled={pagination.page <= 1}
              className="hidden sm:inline-flex"
            >
              First
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
            >
              Previous
            </Button>
            <span className="px-3 text-sm text-gray-700 dark:text-gray-300">
              {pagination.page} / {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
            >
              Next
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => pagination.onPageChange(pagination.totalPages)}
              disabled={pagination.page >= pagination.totalPages}
              className="hidden sm:inline-flex"
            >
              Last
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
