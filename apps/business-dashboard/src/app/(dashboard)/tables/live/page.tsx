'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { PageWrapper } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { FloorPlan, FloorPlanTable, TableStatus } from '@/types/floor-plan';
import { TABLE_STATUS_CONFIG } from '@/types/floor-plan';

const FLOOR_PLAN_STORAGE_KEY = 'vecterai_floor_plan';

// Icons
function RefreshIcon({ className }: { className?: string }) {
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
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

function EditIcon({ className }: { className?: string }) {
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
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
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

// Status button component
function StatusButton({
  status,
  isActive,
  onClick,
}: {
  status: TableStatus;
  isActive: boolean;
  onClick: () => void;
}) {
  const config = TABLE_STATUS_CONFIG[status];
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-3 py-2 rounded-lg text-sm font-medium transition-all',
        isActive
          ? `${config.bgColor} ${config.color} ring-2 ring-offset-2 ring-current`
          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700',
      )}
    >
      {config.label}
    </button>
  );
}

// Live table component
function LiveTable({
  table,
  section: _section,
  onClick,
  isSelected,
}: {
  table: FloorPlanTable;
  section?: { name: string; color: string };
  onClick: () => void;
  isSelected: boolean;
}) {
  const status = table.status || 'available';

  const statusColors: Record<TableStatus, string> = {
    available: 'bg-green-400 dark:bg-green-500 border-green-500',
    occupied: 'bg-blue-400 dark:bg-blue-500 border-blue-500',
    reserved: 'bg-purple-400 dark:bg-purple-500 border-purple-500',
    cleaning: 'bg-yellow-400 dark:bg-yellow-500 border-yellow-500',
    blocked: 'bg-gray-400 dark:bg-gray-500 border-gray-500',
  };

  const shapeClasses = cn(
    'w-full h-full flex flex-col items-center justify-center border-2 transition-all cursor-pointer',
    statusColors[status],
    table.shape === 'round' && 'rounded-full',
    table.shape === 'oval' && 'rounded-full',
    table.shape === 'square' && 'rounded-lg',
    table.shape === 'rectangle' && 'rounded-lg',
    table.shape === 'bar' && 'rounded-md',
    isSelected && 'ring-4 ring-white dark:ring-gray-900 shadow-xl scale-105 z-20',
  );

  return (
    <button
      onClick={onClick}
      className="absolute transition-transform hover:scale-105"
      style={{
        left: `${table.x}%`,
        top: `${table.y}%`,
        width: `${table.width}%`,
        height: `${table.height}%`,
        transform: `rotate(${table.rotation}deg)`,
      }}
    >
      <div className={shapeClasses}>
        <span className="text-white text-xs font-bold drop-shadow-sm">{table.name}</span>
        <span className="text-white/80 text-[10px] drop-shadow-sm">{table.capacity} seats</span>
      </div>
    </button>
  );
}

// Table detail modal
function TableDetailModal({
  table,
  onClose,
  onStatusChange,
}: {
  table: FloorPlanTable;
  onClose: () => void;
  onStatusChange: (status: TableStatus) => void;
}) {
  const currentStatus = table.status || 'available';
  const statuses: TableStatus[] = ['available', 'occupied', 'reserved', 'cleaning', 'blocked'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">{table.name}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <XIcon className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
          <p>
            Capacity:{' '}
            <span className="font-medium text-gray-900 dark:text-white">
              {table.capacity} seats
            </span>
          </p>
          <p>
            Current Status:{' '}
            <span className={cn('font-medium', TABLE_STATUS_CONFIG[currentStatus].color)}>
              {TABLE_STATUS_CONFIG[currentStatus].label}
            </span>
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Change Status:</p>
          <div className="grid grid-cols-2 gap-2">
            {statuses.map((status) => (
              <StatusButton
                key={status}
                status={status}
                isActive={currentStatus === status}
                onClick={() => onStatusChange(status)}
              />
            ))}
          </div>
        </div>

        <Button variant="outline" className="w-full" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}

export default function LiveFloorPlanPage() {
  const [floorPlan, setFloorPlan] = useState<FloorPlan | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Load floor plan
  const loadFloorPlan = useCallback(() => {
    try {
      const stored = localStorage.getItem(FLOOR_PLAN_STORAGE_KEY);
      if (stored) {
        setFloorPlan(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Failed to load floor plan:', error);
    } finally {
      setIsLoading(false);
      setLastRefresh(new Date());
    }
  }, []);

  useEffect(() => {
    loadFloorPlan();
  }, [loadFloorPlan]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const interval = setInterval(loadFloorPlan, 30000);
    return () => clearInterval(interval);
  }, [loadFloorPlan]);

  // Update table status
  const updateTableStatus = useCallback(
    (tableId: string, status: TableStatus) => {
      if (!floorPlan) return;

      const updated: FloorPlan = {
        ...floorPlan,
        tables: floorPlan.tables.map((t) => (t.id === tableId ? { ...t, status } : t)),
        updatedAt: new Date().toISOString(),
      };

      setFloorPlan(updated);
      localStorage.setItem(FLOOR_PLAN_STORAGE_KEY, JSON.stringify(updated));
    },
    [floorPlan],
  );

  const selectedTable = floorPlan?.tables.find((t) => t.id === selectedTableId);

  // Stats
  const stats = floorPlan
    ? {
        available: floorPlan.tables.filter((t) => !t.status || t.status === 'available').length,
        occupied: floorPlan.tables.filter((t) => t.status === 'occupied').length,
        reserved: floorPlan.tables.filter((t) => t.status === 'reserved').length,
        cleaning: floorPlan.tables.filter((t) => t.status === 'cleaning').length,
      }
    : null;

  if (isLoading) {
    return (
      <PageWrapper>
        <div className="h-full flex items-center justify-center">
          <RefreshIcon className="w-8 h-8 animate-spin text-primary" />
        </div>
      </PageWrapper>
    );
  }

  if (!floorPlan || floorPlan.tables.length === 0) {
    return (
      <PageWrapper>
        <div className="h-full flex flex-col items-center justify-center gap-4">
          <p className="text-gray-500 dark:text-gray-400">No floor plan configured.</p>
          <Link href="/tables">
            <Button variant="primary">
              <EditIcon className="w-4 h-4 mr-2" />
              Set Up Floor Plan
            </Button>
          </Link>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="h-full flex flex-col -mx-4 md:-mx-6 lg:-mx-8 -my-4 md:-my-6">
        {/* Header */}
        <div className="flex items-center justify-between px-4 md:px-6 py-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Live Floor Plan</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Click a table to change its status
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400">
              Updated {lastRefresh.toLocaleTimeString()}
            </span>
            <Button variant="outline" size="sm" onClick={loadFloorPlan}>
              <RefreshIcon className="w-4 h-4" />
            </Button>
            <Link href="/tables">
              <Button variant="ghost" size="sm">
                <EditIcon className="w-4 h-4 mr-1" />
                Edit
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats bar */}
        {stats && (
          <div className="flex items-center gap-4 px-4 md:px-6 py-3 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {stats.available} Available
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {stats.occupied} Occupied
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-purple-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {stats.reserved} Reserved
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-yellow-400" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {stats.cleaning} Cleaning
              </span>
            </div>
          </div>
        )}

        {/* Floor Plan */}
        <div className="flex-1 overflow-auto p-4 md:p-6 bg-gray-100 dark:bg-gray-950">
          <div
            className="relative mx-auto bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden"
            style={{
              width: '100%',
              maxWidth: '1200px',
              aspectRatio: `${floorPlan.canvasWidth} / ${floorPlan.canvasHeight}`,
            }}
          >
            {/* Grid */}
            <div
              className="absolute inset-0 pointer-events-none opacity-20"
              style={{
                backgroundImage: `linear-gradient(to right, rgba(128,128,128,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(128,128,128,0.2) 1px, transparent 1px)`,
                backgroundSize: `${floorPlan.gridSize}% ${floorPlan.gridSize}%`,
              }}
            />

            {/* Section labels */}
            {floorPlan.sections.map((section) => {
              const sectionTables = floorPlan.tables.filter((t) => t.sectionId === section.id);
              if (sectionTables.length === 0) return null;
              const avgX = sectionTables.reduce((sum, t) => sum + t.x, 0) / sectionTables.length;
              const minY = Math.min(...sectionTables.map((t) => t.y));

              return (
                <div
                  key={section.id}
                  className="absolute text-xs font-semibold px-2 py-1 rounded-full pointer-events-none"
                  style={{
                    left: `${avgX}%`,
                    top: `${Math.max(2, minY - 6)}%`,
                    transform: 'translateX(-50%)',
                    backgroundColor: section.color + '20',
                    color: section.color,
                  }}
                >
                  {section.name}
                </div>
              );
            })}

            {/* Tables */}
            {floorPlan.tables.map((table) => {
              const section = floorPlan.sections.find((s) => s.id === table.sectionId);
              return (
                <LiveTable
                  key={table.id}
                  table={table}
                  section={section}
                  onClick={() => setSelectedTableId(table.id)}
                  isSelected={table.id === selectedTableId}
                />
              );
            })}
          </div>
        </div>

        {/* Table Detail Modal */}
        {selectedTable && (
          <TableDetailModal
            table={selectedTable}
            onClose={() => setSelectedTableId(null)}
            onStatusChange={(status) => {
              updateTableStatus(selectedTable.id, status);
            }}
          />
        )}
      </div>
    </PageWrapper>
  );
}
