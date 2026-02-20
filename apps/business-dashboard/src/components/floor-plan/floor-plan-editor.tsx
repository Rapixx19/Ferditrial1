'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { FloorPlanTable } from './floor-plan-table';
import { FloorPlanToolbar } from './floor-plan-toolbar';
import { SectionManager } from './section-manager';
import type {
  FloorPlan,
  FloorPlanTable as TableType,
  FloorPlanSection,
  TablePreset,
} from '@/types/floor-plan';
import { createTable, createFloorPlan, TABLE_PRESETS } from '@/types/floor-plan';

// Icons
function SaveIcon({ className }: { className?: string }) {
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
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  );
}

function UndoIcon({ className }: { className?: string }) {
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
      <path d="M3 7v6h6" />
      <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
    </svg>
  );
}

function RedoIcon({ className }: { className?: string }) {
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
      <path d="M21 7v6h-6" />
      <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
    </svg>
  );
}

function GridIcon({ className }: { className?: string }) {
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
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <line x1="3" x2="21" y1="9" y2="9" />
      <line x1="3" x2="21" y1="15" y2="15" />
      <line x1="9" x2="9" y1="3" y2="21" />
      <line x1="15" x2="15" y1="3" y2="21" />
    </svg>
  );
}

function ZoomInIcon({ className }: { className?: string }) {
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
      <circle cx="11" cy="11" r="8" />
      <line x1="21" x2="16.65" y1="21" y2="16.65" />
      <line x1="11" x2="11" y1="8" y2="14" />
      <line x1="8" x2="14" y1="11" y2="11" />
    </svg>
  );
}

function ZoomOutIcon({ className }: { className?: string }) {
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
      <circle cx="11" cy="11" r="8" />
      <line x1="21" x2="16.65" y1="21" y2="16.65" />
      <line x1="8" x2="14" y1="11" y2="11" />
    </svg>
  );
}

interface FloorPlanEditorProps {
  initialFloorPlan?: FloorPlan;
  tenantId: string;
  onSave?: (floorPlan: FloorPlan) => Promise<void>;
  readOnly?: boolean;
}

export function FloorPlanEditor({
  initialFloorPlan,
  tenantId,
  onSave,
  readOnly = false,
}: FloorPlanEditorProps) {
  // Initialize floor plan
  const [floorPlan, setFloorPlan] = useState<FloorPlan>(
    () => initialFloorPlan || createFloorPlan(tenantId),
  );

  // Editor state
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    floorPlan.sections[0]?.id || '',
  );
  const [activePreset, setActivePreset] = useState<TablePreset | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [_isDragging, _setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // History for undo/redo
  const [history, setHistory] = useState<FloorPlan[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Canvas ref for coordinate calculations
  const canvasRef = useRef<HTMLDivElement>(null);

  // Get selected table
  const selectedTable = floorPlan.tables.find((t) => t.id === selectedTableId);

  // Track changes
  useEffect(() => {
    if (initialFloorPlan) {
      setHasChanges(JSON.stringify(floorPlan) !== JSON.stringify(initialFloorPlan));
    } else {
      setHasChanges(floorPlan.tables.length > 0);
    }
  }, [floorPlan, initialFloorPlan]);

  // Add to history
  const pushHistory = useCallback(
    (newPlan: FloorPlan) => {
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), newPlan]);
      setHistoryIndex((prev) => prev + 1);
    },
    [historyIndex],
  );

  // Update floor plan with history
  const updateFloorPlan = useCallback(
    (updater: (prev: FloorPlan) => FloorPlan) => {
      setFloorPlan((prev) => {
        const next = updater(prev);
        pushHistory(next);
        return next;
      });
    },
    [pushHistory],
  );

  // Undo
  const undo = useCallback(() => {
    if (historyIndex > 0) {
      setHistoryIndex((prev) => prev - 1);
      setFloorPlan(history[historyIndex - 1]);
    }
  }, [history, historyIndex]);

  // Redo
  const redo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex((prev) => prev + 1);
      setFloorPlan(history[historyIndex + 1]);
    }
  }, [history, historyIndex]);

  // Get canvas position from mouse event
  const getCanvasPosition = useCallback(
    (e: React.MouseEvent): { x: number; y: number } => {
      if (!canvasRef.current) return { x: 0, y: 0 };

      const rect = canvasRef.current.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;

      // Snap to grid
      const gridSize = floorPlan.gridSize;
      const snappedX = Math.round(x / gridSize) * gridSize;
      const snappedY = Math.round(y / gridSize) * gridSize;

      return { x: Math.max(0, Math.min(100, snappedX)), y: Math.max(0, Math.min(100, snappedY)) };
    },
    [floorPlan.gridSize],
  );

  // Handle canvas click to add table
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent) => {
      if (readOnly || !activePreset) return;

      const position = getCanvasPosition(e);
      const tableNumber = floorPlan.tables.length + 1;
      const newTable = createTable(activePreset, selectedSectionId, position, tableNumber);

      updateFloorPlan((prev) => ({
        ...prev,
        tables: [...prev.tables, newTable],
        updatedAt: new Date().toISOString(),
      }));

      setSelectedTableId(newTable.id);
      setActivePreset(null); // Deselect preset after adding
    },
    [
      readOnly,
      activePreset,
      selectedSectionId,
      getCanvasPosition,
      floorPlan.tables.length,
      updateFloorPlan,
    ],
  );

  // Handle table drag
  const handleTableDrag = useCallback(
    (tableId: string, newPosition: { x: number; y: number }) => {
      if (readOnly) return;

      // Snap to grid
      const gridSize = floorPlan.gridSize;
      const snappedX = Math.round(newPosition.x / gridSize) * gridSize;
      const snappedY = Math.round(newPosition.y / gridSize) * gridSize;

      updateFloorPlan((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId
            ? {
                ...t,
                x: Math.max(0, Math.min(100, snappedX)),
                y: Math.max(0, Math.min(100, snappedY)),
              }
            : t,
        ),
        updatedAt: new Date().toISOString(),
      }));
    },
    [readOnly, floorPlan.gridSize, updateFloorPlan],
  );

  // Handle table select
  const handleTableSelect = useCallback((tableId: string) => {
    setSelectedTableId(tableId);
    setActivePreset(null);
  }, []);

  // Handle table delete
  const handleTableDelete = useCallback(
    (tableId: string) => {
      if (readOnly) return;

      updateFloorPlan((prev) => ({
        ...prev,
        tables: prev.tables.filter((t) => t.id !== tableId),
        updatedAt: new Date().toISOString(),
      }));

      if (selectedTableId === tableId) {
        setSelectedTableId(null);
      }
    },
    [readOnly, selectedTableId, updateFloorPlan],
  );

  // Handle table rotate
  const handleTableRotate = useCallback(
    (tableId: string) => {
      if (readOnly) return;

      updateFloorPlan((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId ? { ...t, rotation: (t.rotation + 90) % 360 } : t,
        ),
        updatedAt: new Date().toISOString(),
      }));
    },
    [readOnly, updateFloorPlan],
  );

  // Handle table update (name, capacity, etc.)
  const handleTableUpdate = useCallback(
    (tableId: string, updates: Partial<TableType>) => {
      if (readOnly) return;

      updateFloorPlan((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => (t.id === tableId ? { ...t, ...updates } : t)),
        updatedAt: new Date().toISOString(),
      }));
    },
    [readOnly, updateFloorPlan],
  );

  // Handle section update
  const handleSectionUpdate = useCallback(
    (sectionId: string, updates: Partial<FloorPlanSection>) => {
      if (readOnly) return;

      updateFloorPlan((prev) => ({
        ...prev,
        sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, ...updates } : s)),
        updatedAt: new Date().toISOString(),
      }));
    },
    [readOnly, updateFloorPlan],
  );

  // Handle section add
  const handleSectionAdd = useCallback(
    (section: FloorPlanSection) => {
      if (readOnly) return;

      updateFloorPlan((prev) => ({
        ...prev,
        sections: [...prev.sections, section],
        updatedAt: new Date().toISOString(),
      }));
    },
    [readOnly, updateFloorPlan],
  );

  // Handle section delete
  const handleSectionDelete = useCallback(
    (sectionId: string) => {
      if (readOnly) return;

      // Move tables from deleted section to first section
      const firstSectionId = floorPlan.sections.find((s) => s.id !== sectionId)?.id;

      updateFloorPlan((prev) => ({
        ...prev,
        sections: prev.sections.filter((s) => s.id !== sectionId),
        tables: prev.tables.map((t) =>
          t.sectionId === sectionId && firstSectionId ? { ...t, sectionId: firstSectionId } : t,
        ),
        updatedAt: new Date().toISOString(),
      }));

      if (selectedSectionId === sectionId && firstSectionId) {
        setSelectedSectionId(firstSectionId);
      }
    },
    [readOnly, floorPlan.sections, selectedSectionId, updateFloorPlan],
  );

  // Handle save
  const handleSave = async () => {
    if (!onSave || readOnly) return;

    setIsSaving(true);
    try {
      await onSave(floorPlan);
      setHasChanges(false);
    } catch (error) {
      console.error('Failed to save floor plan:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Calculate stats
  const totalCapacity = floorPlan.tables.reduce((sum, t) => sum + t.capacity, 0);
  const tableCount = floorPlan.tables.length;

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Floor Plan Editor</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {tableCount} tables · {totalCapacity} seats
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Undo/Redo */}
          <div className="flex items-center border-r border-gray-200 dark:border-gray-700 pr-2 mr-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={undo}
              disabled={historyIndex <= 0}
              title="Undo"
            >
              <UndoIcon className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={redo}
              disabled={historyIndex >= history.length - 1}
              title="Redo"
            >
              <RedoIcon className="w-4 h-4" />
            </Button>
          </div>

          {/* Grid toggle */}
          <Button
            variant={showGrid ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle grid"
          >
            <GridIcon className="w-4 h-4" />
          </Button>

          {/* Zoom */}
          <div className="flex items-center gap-1 border-l border-gray-200 dark:border-gray-700 pl-2 ml-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setZoom((z) => Math.max(50, z - 10))}
              disabled={zoom <= 50}
              title="Zoom out"
            >
              <ZoomOutIcon className="w-4 h-4" />
            </Button>
            <span className="text-sm text-gray-600 dark:text-gray-400 w-12 text-center">
              {zoom}%
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setZoom((z) => Math.min(150, z + 10))}
              disabled={zoom >= 150}
              title="Zoom in"
            >
              <ZoomInIcon className="w-4 h-4" />
            </Button>
          </div>

          {/* Save */}
          {!readOnly && onSave && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleSave}
              disabled={isSaving || !hasChanges}
              isLoading={isSaving}
            >
              <SaveIcon className="w-4 h-4 mr-1" />
              Save
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar - Toolbar */}
        {!readOnly && (
          <FloorPlanToolbar
            presets={TABLE_PRESETS}
            activePreset={activePreset}
            onPresetSelect={setActivePreset}
            sections={floorPlan.sections}
            selectedSectionId={selectedSectionId}
            onSectionSelect={setSelectedSectionId}
          />
        )}

        {/* Main Canvas */}
        <div className="flex-1 overflow-auto p-4">
          <div
            className="relative mx-auto bg-white dark:bg-gray-800 rounded-lg shadow-lg overflow-hidden"
            style={{
              width: `${zoom}%`,
              maxWidth: '100%',
              aspectRatio: `${floorPlan.canvasWidth} / ${floorPlan.canvasHeight}`,
            }}
          >
            {/* Grid overlay */}
            {showGrid && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: `
                    linear-gradient(to right, rgba(0,0,0,0.05) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(0,0,0,0.05) 1px, transparent 1px)
                  `,
                  backgroundSize: `${floorPlan.gridSize}% ${floorPlan.gridSize}%`,
                }}
              />
            )}

            {/* Canvas for tables */}
            <div
              ref={canvasRef}
              className={cn('absolute inset-0', activePreset && 'cursor-crosshair')}
              onClick={handleCanvasClick}
            >
              {/* Render tables */}
              {floorPlan.tables.map((table) => {
                const section = floorPlan.sections.find((s) => s.id === table.sectionId);
                return (
                  <FloorPlanTable
                    key={table.id}
                    table={table}
                    section={section}
                    isSelected={table.id === selectedTableId}
                    onSelect={() => handleTableSelect(table.id)}
                    onDrag={(pos) => handleTableDrag(table.id, pos)}
                    onDelete={() => handleTableDelete(table.id)}
                    onRotate={() => handleTableRotate(table.id)}
                    onUpdate={(updates) => handleTableUpdate(table.id, updates)}
                    readOnly={readOnly}
                  />
                );
              })}
            </div>

            {/* Empty state */}
            {floorPlan.tables.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center">
                  <p className="text-gray-400 dark:text-gray-500 mb-2">
                    {readOnly
                      ? 'No tables configured'
                      : 'Click a table type, then click here to add'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar - Section Manager & Selected Table */}
        {!readOnly && (
          <div className="w-64 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 overflow-y-auto">
            <SectionManager
              sections={floorPlan.sections}
              tables={floorPlan.tables}
              selectedSectionId={selectedSectionId}
              onSectionSelect={setSelectedSectionId}
              onSectionAdd={handleSectionAdd}
              onSectionUpdate={handleSectionUpdate}
              onSectionDelete={handleSectionDelete}
            />

            {/* Selected table details */}
            {selectedTable && (
              <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                  Selected Table
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      value={selectedTable.name}
                      onChange={(e) =>
                        handleTableUpdate(selectedTable.id, { name: e.target.value })
                      }
                      className="w-full px-2 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                      Capacity
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={selectedTable.capacity}
                      onChange={(e) =>
                        handleTableUpdate(selectedTable.id, {
                          capacity: parseInt(e.target.value) || 1,
                        })
                      }
                      className="w-full px-2 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                      Section
                    </label>
                    <select
                      value={selectedTable.sectionId}
                      onChange={(e) =>
                        handleTableUpdate(selectedTable.id, { sectionId: e.target.value })
                      }
                      className="w-full px-2 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    >
                      {floorPlan.sections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleTableRotate(selectedTable.id)}
                    >
                      Rotate
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleTableDelete(selectedTable.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default FloorPlanEditor;
