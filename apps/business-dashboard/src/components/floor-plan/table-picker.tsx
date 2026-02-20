'use client';

import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import type { FloorPlan, FloorPlanTable } from '@/types/floor-plan';

interface TablePickerProps {
  floorPlan: FloorPlan;
  selectedTableId?: string;
  onSelect: (tableId: string) => void;
  partySize: number;
  reservedTableIds?: string[];
  className?: string;
}

function TableShape({
  table,
  isAvailable,
  isSelected,
}: {
  table: FloorPlanTable;
  isAvailable: boolean;
  isSelected: boolean;
}) {
  const baseClasses = cn(
    'w-full h-full flex items-center justify-center font-medium transition-all duration-200 border-2',
    isAvailable
      ? 'bg-green-50 dark:bg-green-900/20 border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900/40'
      : 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-400 dark:text-gray-500',
    isSelected && 'ring-2 ring-primary ring-offset-2 dark:ring-offset-gray-900 border-primary',
  );

  const shapeClasses = cn(
    baseClasses,
    table.shape === 'round' && 'rounded-full',
    table.shape === 'oval' && 'rounded-full',
    table.shape === 'square' && 'rounded-lg',
    table.shape === 'rectangle' && 'rounded-lg',
    table.shape === 'bar' && 'rounded-md',
  );

  return (
    <div className={shapeClasses}>
      <div className="text-center">
        <div className="text-xs font-bold">{table.capacity}</div>
        <div className="text-[8px] opacity-70 truncate max-w-[40px]">{table.name}</div>
      </div>
    </div>
  );
}

export function TablePicker({
  floorPlan,
  selectedTableId,
  onSelect,
  partySize,
  reservedTableIds = [],
  className,
}: TablePickerProps) {
  const [hoveredTableId, setHoveredTableId] = useState<string | null>(null);

  const tableAvailability = useMemo(() => {
    const availability: Record<string, boolean> = {};
    floorPlan.tables.forEach((table) => {
      const canFit = table.capacity >= partySize;
      const isNotReserved = !reservedTableIds.includes(table.id);
      availability[table.id] = canFit && isNotReserved;
    });
    return availability;
  }, [floorPlan.tables, partySize, reservedTableIds]);

  const availableCount = Object.values(tableAvailability).filter(Boolean).length;

  const getTableTooltip = (table: FloorPlanTable): string => {
    if (reservedTableIds.includes(table.id)) return `${table.name} - Reserved`;
    if (table.capacity < partySize) return `${table.name} - Too small (seats ${table.capacity})`;
    return `${table.name} - ${table.capacity} seats`;
  };

  if (floorPlan.tables.length === 0) {
    return (
      <div
        className={cn(
          'flex items-center justify-center bg-gray-100 dark:bg-gray-800 rounded-lg p-8',
          className,
        )}
      >
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No tables configured. Set up your floor plan first.
        </p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {/* Legend */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-green-100 dark:bg-green-900/30 border border-green-400" />
            <span className="text-gray-600 dark:text-gray-400">Available</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-gray-100 dark:bg-gray-800 border border-gray-300" />
            <span className="text-gray-600 dark:text-gray-400">Unavailable</span>
          </div>
        </div>
        <span className="text-gray-500 dark:text-gray-400">
          {availableCount} available for {partySize} guest{partySize !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Floor Plan Canvas */}
      <div
        className="relative bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden"
        style={{
          aspectRatio: `${floorPlan.canvasWidth} / ${floorPlan.canvasHeight}`,
          minHeight: '200px',
        }}
      >
        {/* Grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-30"
          style={{
            backgroundImage: `linear-gradient(to right, rgba(128,128,128,0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(128,128,128,0.1) 1px, transparent 1px)`,
            backgroundSize: `${floorPlan.gridSize}% ${floorPlan.gridSize}%`,
          }}
        />

        {/* Tables */}
        {floorPlan.tables.map((table) => {
          const isAvailable = tableAvailability[table.id];
          const isSelected = table.id === selectedTableId;
          const isHovered = table.id === hoveredTableId;

          return (
            <button
              key={table.id}
              type="button"
              onClick={() => isAvailable && onSelect(table.id)}
              onMouseEnter={() => setHoveredTableId(table.id)}
              onMouseLeave={() => setHoveredTableId(null)}
              disabled={!isAvailable}
              title={getTableTooltip(table)}
              className={cn(
                'absolute transition-transform duration-150',
                isAvailable ? 'cursor-pointer' : 'cursor-not-allowed',
                isHovered && isAvailable && 'scale-105 z-10',
              )}
              style={{
                left: `${table.x}%`,
                top: `${table.y}%`,
                width: `${table.width}%`,
                height: `${table.height}%`,
                transform: `rotate(${table.rotation}deg)`,
              }}
            >
              <TableShape table={table} isAvailable={isAvailable} isSelected={isSelected} />
            </button>
          );
        })}

        {/* No tables available overlay */}
        {availableCount === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900/20 dark:bg-gray-900/50">
            <div className="bg-white dark:bg-gray-800 rounded-lg px-4 py-2 shadow-lg">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                No tables available for {partySize} guests
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Selected table info */}
      {selectedTableId && (
        <div className="flex items-center justify-between p-2 bg-primary/10 dark:bg-primary/20 rounded-lg">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-sm font-medium text-gray-900 dark:text-white">
              {floorPlan.tables.find((t) => t.id === selectedTableId)?.name}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelect('')}
            className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}

export default TablePicker;
