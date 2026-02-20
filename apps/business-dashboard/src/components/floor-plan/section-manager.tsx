'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { FloorPlanSection, FloorPlanTable, SectionType } from '@/types/floor-plan';
import { createSection } from '@/types/floor-plan';

interface SectionManagerProps {
  sections: FloorPlanSection[];
  tables: FloorPlanTable[];
  selectedSectionId: string;
  onSectionSelect: (sectionId: string) => void;
  onSectionAdd: (section: FloorPlanSection) => void;
  onSectionUpdate: (sectionId: string, updates: Partial<FloorPlanSection>) => void;
  onSectionDelete: (sectionId: string) => void;
}

// Icons
function PlusIcon({ className }: { className?: string }) {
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
      <line x1="12" x2="12" y1="5" y2="19" />
      <line x1="5" x2="19" y1="12" y2="12" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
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
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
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
      <path d="m15 5 4 4" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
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
      <polyline points="20 6 9 17 4 12" />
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

const SECTION_TYPES: { value: SectionType; label: string }[] = [
  { value: 'main', label: 'Main Dining' },
  { value: 'patio', label: 'Patio' },
  { value: 'bar', label: 'Bar Area' },
  { value: 'private', label: 'Private Room' },
  { value: 'outdoor', label: 'Outdoor' },
  { value: 'vip', label: 'VIP' },
];

export function SectionManager({
  sections,
  tables,
  selectedSectionId,
  onSectionSelect,
  onSectionAdd,
  onSectionUpdate,
  onSectionDelete,
}: SectionManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionType, setNewSectionType] = useState<SectionType>('main');
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  // Get table count per section
  const getTableCount = (sectionId: string) => {
    return tables.filter((t) => t.sectionId === sectionId).length;
  };

  // Get capacity per section
  const getCapacity = (sectionId: string) => {
    return tables.filter((t) => t.sectionId === sectionId).reduce((sum, t) => sum + t.capacity, 0);
  };

  // Handle add section
  const handleAddSection = () => {
    if (!newSectionName.trim()) return;

    const newSection = createSection(newSectionName.trim(), newSectionType, sections.length);
    onSectionAdd(newSection);

    setNewSectionName('');
    setNewSectionType('main');
    setIsAdding(false);
  };

  // Handle edit section
  const handleStartEdit = (section: FloorPlanSection) => {
    setEditingSectionId(section.id);
    setEditingName(section.name);
  };

  const handleSaveEdit = () => {
    if (!editingSectionId || !editingName.trim()) return;

    onSectionUpdate(editingSectionId, { name: editingName.trim() });
    setEditingSectionId(null);
    setEditingName('');
  };

  const handleCancelEdit = () => {
    setEditingSectionId(null);
    setEditingName('');
  };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Sections</h3>
        {!isAdding && (
          <Button variant="ghost" size="sm" onClick={() => setIsAdding(true)} className="h-7 px-2">
            <PlusIcon className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* Section list */}
      <div className="space-y-2">
        {sections.map((section) => {
          const tableCount = getTableCount(section.id);
          const capacity = getCapacity(section.id);
          const isEditing = editingSectionId === section.id;
          const isSelected = selectedSectionId === section.id;

          return (
            <div
              key={section.id}
              className={cn(
                'rounded-lg border p-2 transition-colors',
                isSelected
                  ? 'border-primary bg-primary/5'
                  : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50',
              )}
            >
              {isEditing ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    className="flex-1 px-2 py-1 text-sm border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveEdit();
                      if (e.key === 'Escape') handleCancelEdit();
                    }}
                  />
                  <button
                    onClick={handleSaveEdit}
                    className="p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded"
                  >
                    <CheckIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleCancelEdit}
                    className="p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="cursor-pointer" onClick={() => onSectionSelect(section.id)}>
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: section.color }}
                    />
                    <span className="text-sm font-medium text-gray-900 dark:text-white flex-1">
                      {section.name}
                    </span>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartEdit(section);
                        }}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
                      >
                        <EditIcon className="w-3 h-3" />
                      </button>
                      {sections.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSectionDelete(section.id);
                          }}
                          className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                        >
                          <TrashIcon className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-1 text-xs text-gray-500 dark:text-gray-400 pl-5">
                    {tableCount} table{tableCount !== 1 ? 's' : ''} · {capacity} seat
                    {capacity !== 1 ? 's' : ''}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add section form */}
      {isAdding && (
        <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Section name"
              value={newSectionName}
              onChange={(e) => setNewSectionName(e.target.value)}
              className="w-full px-2 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              autoFocus
            />
            <select
              value={newSectionType}
              onChange={(e) => setNewSectionType(e.target.value as SectionType)}
              className="w-full px-2 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              {SECTION_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                onClick={handleAddSection}
                disabled={!newSectionName.trim()}
              >
                Add
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => {
                  setIsAdding(false);
                  setNewSectionName('');
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SectionManager;
