'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterConfig {
  key: string;
  label: string;
  options: FilterOption[];
  placeholder?: string;
}

export interface FilterBarProps {
  filters: FilterConfig[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onClear?: () => void;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  className?: string;
  showClearButton?: boolean;
}

export function FilterBar({
  filters,
  values,
  onChange,
  onClear,
  searchPlaceholder = 'Search...',
  searchValue = '',
  onSearchChange,
  className,
  showClearButton = true,
}: FilterBarProps) {
  const hasActiveFilters = Object.values(values).some((v) => v) || searchValue;

  return (
    <div className={cn('bg-white rounded-xl border border-gray-200 shadow-sm p-4', className)}>
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Search input */}
        {onSearchChange && (
          <div className="flex-1 min-w-0">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary placeholder:text-gray-400"
              />
              {searchValue && (
                <button
                  onClick={() => onSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Filter selects */}
        <div className="flex flex-wrap items-center gap-3">
          {filters.map((filter) => (
            <div key={filter.key} className="min-w-[160px]">
              <FilterSelect
                label={filter.label}
                options={filter.options}
                value={values[filter.key] || ''}
                onChange={(value) => onChange(filter.key, value)}
                placeholder={filter.placeholder}
              />
            </div>
          ))}

          {/* Clear button */}
          {showClearButton && hasActiveFilters && onClear && (
            <Button variant="ghost" size="sm" onClick={onClear} className="text-gray-500">
              <CloseIcon className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Active filters pills */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-100">
          <span className="text-xs text-gray-500">Active filters:</span>
          {searchValue && (
            <FilterPill label={`Search: ${searchValue}`} onRemove={() => onSearchChange?.('')} />
          )}
          {filters.map((filter) => {
            const value = values[filter.key];
            if (!value) return null;
            const option = filter.options.find((o) => o.value === value);
            return (
              <FilterPill
                key={filter.key}
                label={`${filter.label}: ${option?.label || value}`}
                onRemove={() => onChange(filter.key, '')}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// Individual filter select component
interface FilterSelectProps {
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

function FilterSelect({ label, options, value, onChange, placeholder }: FilterSelectProps) {
  return (
    <div className="relative">
      <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm transition-colors appearance-none bg-white cursor-pointer',
          'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary',
          'pr-8',
          !value && 'text-gray-400'
        )}
      >
        <option value="">{placeholder || `All ${label}`}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="absolute right-3 bottom-2.5 h-4 w-4 text-gray-400 pointer-events-none" />
    </div>
  );
}

// Filter pill component
function FilterPill({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary text-xs font-medium rounded-full">
      {label}
      <button onClick={onRemove} className="p-0.5 hover:bg-primary/20 rounded-full transition-colors">
        <CloseIcon className="h-3 w-3" />
      </button>
    </span>
  );
}

// Compact filter bar for simple use cases
export interface SimpleFilterBarProps {
  searchPlaceholder?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  children?: React.ReactNode;
  className?: string;
}

export function SimpleFilterBar({
  searchPlaceholder = 'Search...',
  searchValue,
  onSearchChange,
  children,
  className,
}: SimpleFilterBarProps) {
  return (
    <div className={cn('flex flex-col sm:flex-row gap-4', className)}>
      <div className="flex-1 relative">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder={searchPlaceholder}
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary placeholder:text-gray-400 bg-white"
        />
      </div>
      {children && <div className="flex items-center gap-3">{children}</div>}
    </div>
  );
}

// Date range filter component
export interface DateRangeFilterProps {
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  className?: string;
}

export function DateRangeFilter({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  className,
}: DateRangeFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const presets = [
    { label: 'Today', start: new Date().toISOString().split('T')[0], end: new Date().toISOString().split('T')[0] },
    { label: 'Last 7 days', start: getDateOffset(-7), end: new Date().toISOString().split('T')[0] },
    { label: 'Last 30 days', start: getDateOffset(-30), end: new Date().toISOString().split('T')[0] },
    { label: 'This month', start: getMonthStart(), end: new Date().toISOString().split('T')[0] },
    { label: 'Last month', start: getLastMonthStart(), end: getLastMonthEnd() },
  ];

  return (
    <div className={cn('relative', className)}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg text-sm transition-colors bg-white',
          'hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary/20',
          (startDate || endDate) && 'border-primary/30 bg-primary/5'
        )}
      >
        <CalendarIcon className="h-4 w-4 text-gray-400" />
        <span className={startDate || endDate ? 'text-gray-900' : 'text-gray-400'}>
          {startDate && endDate
            ? `${formatShortDate(startDate)} - ${formatShortDate(endDate)}`
            : startDate
            ? `From ${formatShortDate(startDate)}`
            : endDate
            ? `Until ${formatShortDate(endDate)}`
            : 'Date range'}
        </span>
        <ChevronDownIcon className="h-4 w-4 text-gray-400" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border border-gray-200 shadow-lg z-20 p-4">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Start date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => onStartDateChange(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">End date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => onEndDateChange(e.target.value)}
                    className="w-full px-2 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>
              <div className="border-t border-gray-100 pt-3">
                <p className="text-xs font-medium text-gray-500 mb-2">Quick select</p>
                <div className="flex flex-wrap gap-1">
                  {presets.map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => {
                        onStartDateChange(preset.start);
                        onEndDateChange(preset.end);
                      }}
                      className="px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onStartDateChange('');
                    onEndDateChange('');
                  }}
                >
                  Clear
                </Button>
                <Button size="sm" onClick={() => setIsOpen(false)}>
                  Apply
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// Helper functions
function getDateOffset(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
}

function getMonthStart(): string {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().split('T')[0];
}

function getLastMonthStart(): string {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth() - 1, 1).toISOString().split('T')[0];
}

function getLastMonthEnd(): string {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 0).toISOString().split('T')[0];
}

function formatShortDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Icons
function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function ChevronDownIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}
