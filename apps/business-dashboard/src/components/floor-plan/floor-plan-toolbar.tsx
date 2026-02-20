'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import type { TablePreset, FloorPlanSection } from '@/types/floor-plan';

interface FloorPlanToolbarProps {
  presets: TablePreset[];
  activePreset: TablePreset | null;
  onPresetSelect: (preset: TablePreset | null) => void;
  sections: FloorPlanSection[];
  selectedSectionId: string;
  onSectionSelect: (sectionId: string) => void;
}

// Table shape icons
function RoundTableIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className}>
      <circle cx="20" cy="20" r="14" className="fill-current" />
      <circle cx="20" cy="4" r="3" className="fill-gray-400" />
      <circle cx="20" cy="36" r="3" className="fill-gray-400" />
      <circle cx="4" cy="20" r="3" className="fill-gray-400" />
      <circle cx="36" cy="20" r="3" className="fill-gray-400" />
    </svg>
  );
}

function SquareTableIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className}>
      <rect x="8" y="8" width="24" height="24" rx="3" className="fill-current" />
      <circle cx="20" cy="4" r="3" className="fill-gray-400" />
      <circle cx="20" cy="36" r="3" className="fill-gray-400" />
      <circle cx="4" cy="20" r="3" className="fill-gray-400" />
      <circle cx="36" cy="20" r="3" className="fill-gray-400" />
    </svg>
  );
}

function RectangleTableIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className}>
      <rect x="4" y="6" width="40" height="20" rx="3" className="fill-current" />
      <circle cx="12" cy="4" r="2.5" className="fill-gray-400" />
      <circle cx="24" cy="4" r="2.5" className="fill-gray-400" />
      <circle cx="36" cy="4" r="2.5" className="fill-gray-400" />
      <circle cx="12" cy="28" r="2.5" className="fill-gray-400" />
      <circle cx="24" cy="28" r="2.5" className="fill-gray-400" />
      <circle cx="36" cy="28" r="2.5" className="fill-gray-400" />
    </svg>
  );
}

function OvalTableIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className}>
      <ellipse cx="24" cy="16" rx="20" ry="12" className="fill-current" />
      <circle cx="8" cy="8" r="2.5" className="fill-gray-400" />
      <circle cx="24" cy="4" r="2.5" className="fill-gray-400" />
      <circle cx="40" cy="8" r="2.5" className="fill-gray-400" />
      <circle cx="8" cy="24" r="2.5" className="fill-gray-400" />
      <circle cx="24" cy="28" r="2.5" className="fill-gray-400" />
      <circle cx="40" cy="24" r="2.5" className="fill-gray-400" />
    </svg>
  );
}

function BarStoolIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className}>
      <circle cx="16" cy="16" r="10" className="fill-current" />
    </svg>
  );
}

function getTableIcon(preset: TablePreset) {
  switch (preset.shape) {
    case 'round':
      return RoundTableIcon;
    case 'square':
      return SquareTableIcon;
    case 'rectangle':
      return RectangleTableIcon;
    case 'oval':
      return OvalTableIcon;
    case 'bar':
      return BarStoolIcon;
    default:
      return RoundTableIcon;
  }
}

export function FloorPlanToolbar({
  presets,
  activePreset,
  onPresetSelect,
  sections,
  selectedSectionId,
  onSectionSelect,
}: FloorPlanToolbarProps) {
  const selectedSection = sections.find((s) => s.id === selectedSectionId);

  return (
    <div className="w-48 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 overflow-y-auto">
      {/* Section selector */}
      <div className="p-3 border-b border-gray-200 dark:border-gray-700">
        <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
          Add to Section
        </label>
        <select
          value={selectedSectionId}
          onChange={(e) => onSectionSelect(e.target.value)}
          className="w-full px-2 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
        >
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.name}
            </option>
          ))}
        </select>
        {selectedSection && (
          <div className="mt-2 h-1 rounded" style={{ backgroundColor: selectedSection.color }} />
        )}
      </div>

      {/* Table presets */}
      <div className="p-3">
        <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
          Table Types
        </label>
        <div className="space-y-2">
          {presets.map((preset, index) => {
            const Icon = getTableIcon(preset);
            const isActive = activePreset === preset;

            return (
              <button
                key={index}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-left',
                  isActive
                    ? 'bg-primary/10 text-primary border-2 border-primary'
                    : 'bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-2 border-transparent hover:bg-gray-100 dark:hover:bg-gray-800',
                )}
                onClick={() => onPresetSelect(isActive ? null : preset)}
              >
                <Icon
                  className={cn(
                    'w-8 h-8 flex-shrink-0',
                    isActive ? 'text-primary' : 'text-gray-400 dark:text-gray-500',
                  )}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{preset.label}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">
                    {preset.capacity} seat{preset.capacity !== 1 ? 's' : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Instructions */}
      <div className="p-3 border-t border-gray-200 dark:border-gray-700">
        <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
          <p>
            <strong>Click</strong> a table type above
          </p>
          <p>
            <strong>Click</strong> on canvas to place
          </p>
          <p>
            <strong>Drag</strong> tables to move
          </p>
          <p>
            <strong>Click</strong> table to select & edit
          </p>
        </div>
      </div>
    </div>
  );
}

export default FloorPlanToolbar;
