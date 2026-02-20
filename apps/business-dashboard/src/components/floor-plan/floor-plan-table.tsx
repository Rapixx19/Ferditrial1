'use client';

import React, { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import type { FloorPlanTable as TableType, FloorPlanSection } from '@/types/floor-plan';
import { TABLE_STATUS_CONFIG } from '@/types/floor-plan';

interface FloorPlanTableProps {
  table: TableType;
  section?: FloorPlanSection;
  isSelected: boolean;
  onSelect: () => void;
  onDrag: (position: { x: number; y: number }) => void;
  onDelete: () => void;
  onRotate: () => void;
  onUpdate: (updates: Partial<TableType>) => void;
  readOnly?: boolean;
}

// SVG shapes for different table types
function TableShape({ shape, className }: { shape: TableType['shape']; className?: string }) {
  switch (shape) {
    case 'round':
      return <circle cx="50%" cy="50%" r="45%" className={className} />;
    case 'oval':
      return <ellipse cx="50%" cy="50%" rx="48%" ry="40%" className={className} />;
    case 'square':
      return <rect x="5%" y="5%" width="90%" height="90%" rx="8%" className={className} />;
    case 'rectangle':
      return <rect x="2%" y="10%" width="96%" height="80%" rx="8%" className={className} />;
    case 'bar':
      return <circle cx="50%" cy="50%" r="40%" className={className} />;
    default:
      return <rect x="5%" y="5%" width="90%" height="90%" className={className} />;
  }
}

// Chair/seat indicator dots
function SeatIndicators({ capacity, shape }: { capacity: number; shape: TableType['shape'] }) {
  const seats = [];

  if (shape === 'bar') {
    // Single seat for bar stool
    return null;
  }

  // Calculate seat positions around the table
  for (let i = 0; i < capacity; i++) {
    const angle = (i / capacity) * 2 * Math.PI - Math.PI / 2;
    const radius = shape === 'round' || shape === 'oval' ? 52 : 55;
    const x = 50 + radius * Math.cos(angle);
    const y = 50 + radius * Math.sin(angle);

    seats.push(
      <circle
        key={i}
        cx={`${x}%`}
        cy={`${y}%`}
        r="4%"
        className="fill-gray-300 dark:fill-gray-600"
      />,
    );
  }

  return <>{seats}</>;
}

export function FloorPlanTable({
  table,
  section,
  isSelected,
  onSelect,
  onDrag,
  onDelete,
  onRotate,
  onUpdate: _onUpdate,
  readOnly = false,
}: FloorPlanTableProps) {
  const [isDragging, setIsDragging] = useState(false);
  const tableRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{ x: number; y: number; tableX: number; tableY: number } | null>(
    null,
  );

  const status = table.status || 'available';
  const statusConfig = TABLE_STATUS_CONFIG[status];

  // Handle drag start
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (readOnly || e.button !== 0) return;

      e.preventDefault();
      e.stopPropagation();
      onSelect();

      const parent = tableRef.current?.parentElement;
      if (!parent) return;

      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        tableX: table.x,
        tableY: table.y,
      };
      setIsDragging(true);

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!dragStartRef.current || !parent) return;

        const parentRect = parent.getBoundingClientRect();
        const deltaX = ((moveEvent.clientX - dragStartRef.current.x) / parentRect.width) * 100;
        const deltaY = ((moveEvent.clientY - dragStartRef.current.y) / parentRect.height) * 100;

        onDrag({
          x: dragStartRef.current.tableX + deltaX,
          y: dragStartRef.current.tableY + deltaY,
        });
      };

      const handleMouseUp = () => {
        setIsDragging(false);
        dragStartRef.current = null;
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [readOnly, table.x, table.y, onSelect, onDrag],
  );

  // Handle click (without drag)
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!isDragging) {
        onSelect();
      }
    },
    [isDragging, onSelect],
  );

  return (
    <div
      ref={tableRef}
      className={cn(
        'absolute cursor-pointer transition-all',
        isDragging && 'z-50',
        isSelected && 'z-40',
      )}
      style={{
        left: `${table.x}%`,
        top: `${table.y}%`,
        width: `${table.width}%`,
        height: `${table.height}%`,
        transform: `translate(-50%, -50%) rotate(${table.rotation}deg)`,
      }}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
    >
      {/* Table SVG */}
      <svg
        viewBox="0 0 100 100"
        className={cn(
          'w-full h-full drop-shadow-sm transition-all',
          isSelected && 'drop-shadow-lg',
          isDragging && 'scale-110 opacity-80',
        )}
      >
        {/* Seat indicators */}
        <SeatIndicators capacity={table.capacity} shape={table.shape} />

        {/* Table shape */}
        <TableShape
          shape={table.shape}
          className={cn(
            'stroke-2 transition-colors',
            status === 'available' && section?.color
              ? `fill-[${section.color}]/20 stroke-[${section.color}]`
              : status === 'available'
                ? 'fill-blue-100 dark:fill-blue-900/50 stroke-blue-400 dark:stroke-blue-600'
                : status === 'occupied'
                  ? 'fill-blue-200 stroke-blue-500'
                  : status === 'reserved'
                    ? 'fill-purple-200 stroke-purple-500'
                    : status === 'cleaning'
                      ? 'fill-yellow-200 stroke-yellow-500'
                      : 'fill-gray-200 stroke-gray-500',
            isSelected && 'stroke-primary stroke-[3]',
          )}
        />

        {/* Table number */}
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="middle"
          className={cn(
            'text-[24px] font-bold',
            status === 'available'
              ? 'fill-gray-700 dark:fill-gray-300'
              : statusConfig.color.replace('text-', 'fill-'),
          )}
          style={{ transform: `rotate(-${table.rotation}deg)`, transformOrigin: 'center' }}
        >
          {table.name.replace('Table ', '')}
        </text>

        {/* Capacity indicator */}
        <text
          x="50%"
          y="72%"
          textAnchor="middle"
          dominantBaseline="middle"
          className="text-[14px] fill-gray-500 dark:fill-gray-400"
          style={{ transform: `rotate(-${table.rotation}deg)`, transformOrigin: 'center' }}
        >
          {table.capacity}
        </text>
      </svg>

      {/* Selection ring */}
      {isSelected && !readOnly && (
        <div className="absolute inset-[-4px] border-2 border-primary border-dashed rounded-lg pointer-events-none animate-pulse" />
      )}

      {/* Status badge */}
      {status !== 'available' && (
        <div
          className={cn(
            'absolute -top-1 -right-1 px-1.5 py-0.5 text-[10px] font-bold rounded',
            statusConfig.bgColor,
            statusConfig.color,
          )}
          style={{ transform: `rotate(-${table.rotation}deg)` }}
        >
          {statusConfig.label}
        </div>
      )}

      {/* Quick actions on hover (when selected) */}
      {isSelected && !readOnly && !isDragging && (
        <div
          className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex gap-1 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-1 z-50"
          style={{ transform: `translateX(-50%) rotate(-${table.rotation}deg)` }}
        >
          <button
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-gray-600 dark:text-gray-400"
            onClick={(e) => {
              e.stopPropagation();
              onRotate();
            }}
            title="Rotate"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-4 h-4"
            >
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </button>
          <button
            className="p-1 hover:bg-red-100 dark:hover:bg-red-900/20 rounded text-red-600"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="w-4 h-4"
            >
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

export default FloorPlanTable;
