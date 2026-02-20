'use client';

import React, { useState, useCallback } from 'react';
import { Input } from './input';
import { Select } from './select';
import { Button } from './button';
import { Badge } from './badge';
import { cn } from '@/lib/utils';

// Filter types
export type FilterType = 'text' | 'select' | 'multi-select' | 'date-range' | 'number-range';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterConfig {
  id: string;
  label: string;
  type: FilterType;
  placeholder?: string;
  options?: FilterOption[];
  defaultValue?: string | string[] | { from?: string; to?: string };
}

export interface FilterValues {
  [key: string]: string | string[] | { from?: string; to?: string } | undefined;
}

export interface SavedFilter {
  id: string;
  name: string;
  values: FilterValues;
}

interface FilterBarProps {
  filters: FilterConfig[];
  values: FilterValues;
  onChange: (values: FilterValues) => void;
  onReset?: () => void;
  savedFilters?: SavedFilter[];
  onSaveFilter?: (name: string, values: FilterValues) => void;
  onDeleteSavedFilter?: (id: string) => void;
  onLoadSavedFilter?: (filter: SavedFilter) => void;
  searchPlaceholder?: string;
  showSearch?: boolean;
  className?: string;
}

export function FilterBar({
  filters,
  values,
  onChange,
  onReset,
  savedFilters = [],
  onSaveFilter,
  onLoadSavedFilter,
  onDeleteSavedFilter,
  searchPlaceholder = 'Search...',
  showSearch = true,
  className,
}: FilterBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveFilterName, setSaveFilterName] = useState('');

  const handleFilterChange = useCallback((id: string, value: string | string[] | { from?: string; to?: string } | undefined) => {
    onChange({ ...values, [id]: value });
  }, [values, onChange]);

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ ...values, search: e.target.value });
  }, [values, onChange]);

  const handleReset = useCallback(() => {
    if (onReset) {
      onReset();
    } else {
      const resetValues: FilterValues = {};
      filters.forEach(f => {
        resetValues[f.id] = f.defaultValue || '';
      });
      onChange(resetValues);
    }
  }, [filters, onChange, onReset]);

  const handleSaveFilter = useCallback(() => {
    if (saveFilterName.trim() && onSaveFilter) {
      onSaveFilter(saveFilterName.trim(), values);
      setSaveFilterName('');
      setShowSaveDialog(false);
    }
  }, [saveFilterName, values, onSaveFilter]);

  const activeFilterCount = Object.entries(values).filter(([key, val]) => {
    if (key === 'search') return false;
    if (!val) return false;
    if (typeof val === 'string') return val !== '';
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === 'object') return val.from || val.to;
    return false;
  }).length;

  return (
    <div className={cn('bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg', className)}>
      {/* Main Filter Row */}
      <div className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          {/* Search Input */}
          {showSearch && (
            <div className="flex-1 max-w-sm">
              <Input
                placeholder={searchPlaceholder}
                value={(values.search as string) || ''}
                onChange={handleSearchChange}
                aria-label="Search"
                leftIcon={
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                  </svg>
                }
              />
            </div>
          )}

          {/* Quick Filters (first 3) */}
          <div className="flex flex-wrap items-center gap-3">
            {filters.slice(0, 3).map((filter) => (
              <div key={filter.id} className="w-40">
                {filter.type === 'select' && filter.options && (
                  <Select
                    options={filter.options}
                    value={(values[filter.id] as string) || ''}
                    onChange={(val) => handleFilterChange(filter.id, val)}
                    aria-label={filter.label}
                  />
                )}
                {filter.type === 'text' && (
                  <Input
                    placeholder={filter.placeholder || filter.label}
                    value={(values[filter.id] as string) || ''}
                    onChange={(e) => handleFilterChange(filter.id, e.target.value)}
                    aria-label={filter.label}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Filter Toggle & Actions */}
          <div className="flex items-center gap-2 ml-auto">
            {/* Active Filter Count Badge */}
            {activeFilterCount > 0 && (
              <Badge variant="primary" size="sm">
                {activeFilterCount} active
              </Badge>
            )}

            {/* Expand/Collapse Button */}
            {filters.length > 3 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsExpanded(!isExpanded)}
                aria-expanded={isExpanded}
                aria-label={isExpanded ? 'Show fewer filters' : 'Show more filters'}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-4 h-4"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />
                </svg>
                {isExpanded ? 'Less' : 'More'}
              </Button>
            )}

            {/* Reset Button */}
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={handleReset} aria-label="Reset all filters">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Expanded Filters */}
        {isExpanded && filters.length > 3 && (
          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filters.slice(3).map((filter) => (
                <div key={filter.id}>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    {filter.label}
                  </label>
                  {filter.type === 'select' && filter.options && (
                    <Select
                      options={filter.options}
                      value={(values[filter.id] as string) || ''}
                      onChange={(val) => handleFilterChange(filter.id, val)}
                      aria-label={filter.label}
                    />
                  )}
                  {filter.type === 'text' && (
                    <Input
                      placeholder={filter.placeholder || filter.label}
                      value={(values[filter.id] as string) || ''}
                      onChange={(e) => handleFilterChange(filter.id, e.target.value)}
                      aria-label={filter.label}
                    />
                  )}
                  {filter.type === 'date-range' && (
                    <div className="flex items-center gap-2">
                      <Input
                        type="date"
                        value={((values[filter.id] as { from?: string; to?: string })?.from) || ''}
                        onChange={(e) => handleFilterChange(filter.id, {
                          ...((values[filter.id] as { from?: string; to?: string }) || {}),
                          from: e.target.value
                        })}
                        aria-label={`${filter.label} from`}
                      />
                      <span className="text-gray-400">-</span>
                      <Input
                        type="date"
                        value={((values[filter.id] as { from?: string; to?: string })?.to) || ''}
                        onChange={(e) => handleFilterChange(filter.id, {
                          ...((values[filter.id] as { from?: string; to?: string }) || {}),
                          to: e.target.value
                        })}
                        aria-label={`${filter.label} to`}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Saved Filters Section */}
      {(savedFilters.length > 0 || onSaveFilter) && (
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 rounded-b-lg">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm text-gray-500 dark:text-gray-400">Saved filters:</span>

            {savedFilters.map((filter) => (
              <div key={filter.id} className="inline-flex items-center gap-1">
                <button
                  onClick={() => onLoadSavedFilter?.(filter)}
                  className="px-2.5 py-1 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:border-primary hover:text-primary transition-colors"
                >
                  {filter.name}
                </button>
                {onDeleteSavedFilter && (
                  <button
                    onClick={() => onDeleteSavedFilter(filter.id)}
                    className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                    aria-label={`Delete ${filter.name} filter`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            ))}

            {/* Save Current Filter */}
            {onSaveFilter && activeFilterCount > 0 && (
              <>
                {showSaveDialog ? (
                  <div className="inline-flex items-center gap-2">
                    <Input
                      placeholder="Filter name..."
                      value={saveFilterName}
                      onChange={(e) => setSaveFilterName(e.target.value)}
                      className="w-32 h-8 text-sm"
                      onKeyDown={(e) => e.key === 'Enter' && handleSaveFilter()}
                      aria-label="Filter name"
                    />
                    <Button size="sm" onClick={handleSaveFilter} disabled={!saveFilterName.trim()}>
                      Save
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setShowSaveDialog(false)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowSaveDialog(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-sm text-primary hover:text-primary/80 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    Save current
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default FilterBar;
