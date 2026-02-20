'use client';

import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';

interface VirtualListProps<T> {
  items: T[];
  itemHeight: number;
  containerHeight?: number;
  overscan?: number;
  renderItem: (item: T, index: number, style: React.CSSProperties) => React.ReactNode;
  className?: string;
  emptyState?: React.ReactNode;
  loadingState?: React.ReactNode;
  isLoading?: boolean;
  onEndReached?: () => void;
  endReachedThreshold?: number;
  keyExtractor?: (item: T, index: number) => string;
}

interface VirtualItem {
  index: number;
  start: number;
  size: number;
}

export function VirtualList<T>({
  items,
  itemHeight,
  containerHeight = 400,
  overscan = 5,
  renderItem,
  className,
  emptyState,
  loadingState,
  isLoading = false,
  onEndReached,
  endReachedThreshold = 100,
  keyExtractor,
}: VirtualListProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [hasCalledEndReached, setHasCalledEndReached] = useState(false);

  // Calculate total height
  const totalHeight = items.length * itemHeight;

  // Calculate visible range
  const virtualItems = useMemo(() => {
    const start = Math.floor(scrollTop / itemHeight);
    const visibleCount = Math.ceil(containerHeight / itemHeight);

    const startIdx = Math.max(0, start - overscan);
    const endIdx = Math.min(items.length - 1, start + visibleCount + overscan);

    const result: VirtualItem[] = [];
    for (let i = startIdx; i <= endIdx; i++) {
      result.push({
        index: i,
        start: i * itemHeight,
        size: itemHeight,
      });
    }

    return result;
  }, [scrollTop, itemHeight, containerHeight, items.length, overscan]);

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    setScrollTop(target.scrollTop);

    // Check if we've reached the end
    if (onEndReached && !hasCalledEndReached) {
      const distanceFromEnd = totalHeight - (target.scrollTop + containerHeight);
      if (distanceFromEnd < endReachedThreshold) {
        setHasCalledEndReached(true);
        onEndReached();
      }
    }
  }, [totalHeight, containerHeight, endReachedThreshold, onEndReached, hasCalledEndReached]);

  // Reset end reached flag when items change
  useEffect(() => {
    setHasCalledEndReached(false);
  }, [items.length]);

  // Default key extractor
  const getKey = useCallback((item: T, index: number) => {
    if (keyExtractor) return keyExtractor(item, index);
    return String(index);
  }, [keyExtractor]);

  // Loading state
  if (isLoading && items.length === 0) {
    return (
      <div
        className={cn('flex items-center justify-center', className)}
        style={{ height: containerHeight }}
      >
        {loadingState || (
          <div className="flex flex-col items-center gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
            <span className="text-sm text-gray-500">Loading...</span>
          </div>
        )}
      </div>
    );
  }

  // Empty state
  if (items.length === 0 && !isLoading) {
    return (
      <div
        className={cn('flex items-center justify-center', className)}
        style={{ height: containerHeight }}
      >
        {emptyState || (
          <div className="text-center text-gray-500">
            <p>No items to display</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn('overflow-auto', className)}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
      role="list"
      aria-rowcount={items.length}
    >
      <div
        style={{
          height: totalHeight,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualItems.map((virtualItem) => {
          const item = items[virtualItem.index];
          const style: React.CSSProperties = {
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: virtualItem.size,
            transform: `translateY(${virtualItem.start}px)`,
          };

          return (
            <div
              key={getKey(item, virtualItem.index)}
              role="listitem"
              aria-rowindex={virtualItem.index + 1}
            >
              {renderItem(item, virtualItem.index, style)}
            </div>
          );
        })}
      </div>

      {/* Loading more indicator */}
      {isLoading && items.length > 0 && (
        <div className="py-4 flex justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
        </div>
      )}
    </div>
  );
}

// =============================================================================
// VIRTUAL TABLE COMPONENT
// =============================================================================

interface VirtualTableColumn<T> {
  key: string;
  header: string;
  width?: string | number;
  align?: 'left' | 'center' | 'right';
  render?: (item: T, index: number) => React.ReactNode;
  accessor?: keyof T;
}

interface VirtualTableProps<T> {
  items: T[];
  columns: VirtualTableColumn<T>[];
  rowHeight?: number;
  containerHeight?: number;
  overscan?: number;
  className?: string;
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  onRowClick?: (item: T, index: number) => void;
  keyExtractor?: (item: T, index: number) => string;
  stickyHeader?: boolean;
}

export function VirtualTable<T>({
  items,
  columns,
  rowHeight = 52,
  containerHeight = 400,
  overscan = 5,
  className,
  isLoading = false,
  emptyState,
  onRowClick,
  keyExtractor,
  stickyHeader = true,
}: VirtualTableProps<T>) {
  const headerHeight = 48;
  const effectiveContainerHeight = containerHeight - (stickyHeader ? headerHeight : 0);

  const renderRow = useCallback((item: T, index: number, style: React.CSSProperties) => {
    return (
      <div
        style={style}
        className={cn(
          'flex items-center border-b border-gray-100 dark:border-gray-800',
          onRowClick && 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors'
        )}
        onClick={() => onRowClick?.(item, index)}
        role="row"
        aria-rowindex={index + 2} // +2 because header is row 1
      >
        {columns.map((column) => {
          const value = column.accessor ? item[column.accessor] : null;
          return (
            <div
              key={column.key}
              className={cn(
                'px-4 py-3 truncate',
                column.align === 'center' && 'text-center',
                column.align === 'right' && 'text-right'
              )}
              style={{ width: column.width || 'auto', flex: column.width ? 'none' : 1 }}
              role="cell"
            >
              {column.render ? column.render(item, index) : String(value ?? '')}
            </div>
          );
        })}
      </div>
    );
  }, [columns, onRowClick]);

  return (
    <div className={cn('border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden', className)}>
      {/* Header */}
      {stickyHeader && (
        <div
          className="flex items-center bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700"
          style={{ height: headerHeight }}
          role="row"
          aria-rowindex={1}
        >
          {columns.map((column) => (
            <div
              key={column.key}
              className={cn(
                'px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider',
                column.align === 'center' && 'text-center',
                column.align === 'right' && 'text-right'
              )}
              style={{ width: column.width || 'auto', flex: column.width ? 'none' : 1 }}
              role="columnheader"
            >
              {column.header}
            </div>
          ))}
        </div>
      )}

      {/* Virtual List */}
      <VirtualList
        items={items}
        itemHeight={rowHeight}
        containerHeight={effectiveContainerHeight}
        overscan={overscan}
        renderItem={renderRow}
        isLoading={isLoading}
        keyExtractor={keyExtractor}
        emptyState={emptyState}
      />
    </div>
  );
}

export default VirtualList;
