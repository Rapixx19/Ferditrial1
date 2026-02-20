'use client';

import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { DataTable, Column } from '@/components/data-table/data-table';
import { cn } from '@/lib/utils';
import {
  useLocationsManagement,
  type LocationWithDetails,
  type BusinessHours,
} from '@/lib/hooks';
import type { Staff, Service } from '@/types';

// =============================================================================
// Constants
// =============================================================================

const defaultBusinessHours: BusinessHours = {
  monday: { open: '09:00', close: '17:00' },
  tuesday: { open: '09:00', close: '17:00' },
  wednesday: { open: '09:00', close: '17:00' },
  thursday: { open: '09:00', close: '17:00' },
  friday: { open: '09:00', close: '17:00' },
  saturday: null,
  sunday: null,
};

const timezoneOptions = [
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Phoenix', label: 'Arizona (MST)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii (HST)' },
];

const statusFilterOptions = [
  { value: 'all', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

// =============================================================================
// Helper Components
// =============================================================================

function StatCard({
  title,
  value,
  icon,
  color,
  isLoading,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
  isLoading?: boolean;
}) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${color}`}>{icon}</div>
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          {isLoading ? (
            <div className="h-8 w-16 bg-gray-200 rounded animate-pulse" />
          ) : (
            <p className="text-2xl font-semibold text-gray-900">{value}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function formatBusinessHours(hours: BusinessHours | undefined): string {
  if (!hours) return 'Not set';

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase() as keyof BusinessHours;
  const todayHours = hours[today];

  if (!todayHours) return 'Closed today';
  return `${todayHours.open} - ${todayHours.close}`;
}

function parseAddress(address: string | null): { street: string; city: string; state: string; zip: string } {
  if (!address) return { street: '', city: '', state: '', zip: '' };

  // Try to parse common address formats
  const parts = address.split(',').map(p => p.trim());

  if (parts.length >= 3) {
    const street = parts.slice(0, -2).join(', ');
    const city = parts[parts.length - 2] || '';
    const stateZip = parts[parts.length - 1] || '';
    const stateZipMatch = stateZip.match(/([A-Z]{2})\s*(\d{5}(-\d{4})?)?/);

    return {
      street,
      city,
      state: stateZipMatch?.[1] || '',
      zip: stateZipMatch?.[2] || '',
    };
  }

  return { street: address, city: '', state: '', zip: '' };
}

function formatFullAddress(street: string, city: string, state: string, zip: string): string {
  const parts = [street, city, `${state} ${zip}`.trim()].filter(Boolean);
  return parts.join(', ');
}

// =============================================================================
// Location Card Component (Grid View)
// =============================================================================

interface LocationCardProps {
  location: LocationWithDetails;
  onEdit: (location: LocationWithDetails) => void;
  onViewDetail: (location: LocationWithDetails) => void;
}

function LocationCard({ location, onEdit, onViewDetail }: LocationCardProps) {
  const address = parseAddress(location.address);

  return (
    <div
      className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
      onClick={() => onViewDetail(location)}
    >
      {/* Map placeholder */}
      <div className="h-32 bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center relative">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="w-12 h-12 text-gray-300"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
          />
        </svg>
        <Badge
          variant={location.active ? 'success' : 'default'}
          size="sm"
          className="absolute top-2 right-2"
        >
          {location.active ? 'Active' : 'Inactive'}
        </Badge>
        {location.isDefault && (
          <Badge
            variant="primary"
            size="sm"
            className="absolute top-2 left-2"
          >
            Default
          </Badge>
        )}
      </div>

      <div className="p-4">
        {/* Name and address */}
        <div>
          <h3 className="font-semibold text-gray-900">{location.name}</h3>
          <p className="text-sm text-gray-500 mt-1">{address.street || 'No address'}</p>
          {(address.city || address.state) && (
            <p className="text-sm text-gray-500">{`${address.city}${address.city && address.state ? ', ' : ''}${address.state} ${address.zip}`.trim()}</p>
          )}
        </div>

        {/* Phone */}
        {location.phoneNumber && (
          <div className="flex items-center gap-2 mt-3 text-sm text-gray-600">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
            </svg>
            <span>{location.phoneNumber}</span>
          </div>
        )}

        {/* Stats row */}
        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200 text-sm text-gray-500">
          <div className="flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
            <span>{location.staffCount || 0} Staff</span>
          </div>
          <div className="flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0M12 12.75h.008v.008H12v-.008z" />
            </svg>
            <span>{location.serviceCount || 0} Services</span>
          </div>
        </div>

        {/* Hours */}
        <div className="flex items-center gap-2 mt-2 text-sm text-gray-500">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{formatBusinessHours(location.businessHours)}</span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 mt-4">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetail(location);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Hours
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(location);
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
            </svg>
            Edit
          </Button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Form Types
// =============================================================================

interface LocationFormData {
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  phoneNumber: string;
  email: string;
  timezone: string;
  businessHours: BusinessHours;
  active: boolean;
}

const initialFormData: LocationFormData = {
  name: '',
  street: '',
  city: '',
  state: '',
  zip: '',
  phoneNumber: '',
  email: '',
  timezone: 'America/Los_Angeles',
  businessHours: { ...defaultBusinessHours },
  active: true,
};

// =============================================================================
// Loading Skeleton
// =============================================================================

function LocationCardSkeleton() {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden animate-pulse">
      <div className="h-32 bg-gray-200" />
      <div className="p-4 space-y-3">
        <div className="h-5 bg-gray-200 rounded w-3/4" />
        <div className="h-4 bg-gray-200 rounded w-full" />
        <div className="h-4 bg-gray-200 rounded w-2/3" />
        <div className="flex gap-4 pt-4 border-t border-gray-200">
          <div className="h-4 bg-gray-200 rounded w-20" />
          <div className="h-4 bg-gray-200 rounded w-20" />
        </div>
        <div className="flex gap-2 mt-4">
          <div className="h-8 bg-gray-200 rounded flex-1" />
          <div className="h-8 bg-gray-200 rounded flex-1" />
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Main Component
// =============================================================================

export default function LocationsPage() {
  // Use the locations management hook
  const {
    locations,
    stats,
    page,
    limit,
    total,
    totalPages,
    setPage,
    setLimit,
    filters,
    updateFilters,
    isLoading,
    isLoadingStats,
    error,
    isCreating,
    isUpdating,
    isDeleting,
    refresh,
    createLocation,
    updateLocation,
    deleteLocation,
    toggleLocationActive,
    setDefaultLocation,
    getAssignedStaff,
    getAvailableServices,
  } = useLocationsManagement({ initialLimit: 10 });

  // View state
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Sorting state (for list view)
  const [sortColumn, setSortColumn] = useState<string>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationWithDetails | null>(null);
  const [formData, setFormData] = useState<LocationFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof LocationFormData, string>>>({});

  // Delete modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingLocation, setDeletingLocation] = useState<LocationWithDetails | null>(null);

  // Slide-over state for location detail
  const [selectedLocation, setSelectedLocation] = useState<LocationWithDetails | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // =============================================================================
  // Computed Values
  // =============================================================================

  const sortedLocations = useMemo(() => {
    const result = [...locations];

    // Sorting
    result.sort((a, b) => {
      let aValue: string | number = '';
      let bValue: string | number = '';

      switch (sortColumn) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'address':
          aValue = (a.address || '').toLowerCase();
          bValue = (b.address || '').toLowerCase();
          break;
        case 'staffCount':
          aValue = a.staffCount || 0;
          bValue = b.staffCount || 0;
          break;
        case 'serviceCount':
          aValue = a.serviceCount || 0;
          bValue = b.serviceCount || 0;
          break;
        default:
          return 0;
      }

      if (sortDirection === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return result;
  }, [locations, sortColumn, sortDirection]);

  // =============================================================================
  // Handlers
  // =============================================================================

  const handleAddLocation = () => {
    setEditingLocation(null);
    setFormData(initialFormData);
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleEditLocation = (location: LocationWithDetails) => {
    const address = parseAddress(location.address);
    setEditingLocation(location);
    setFormData({
      name: location.name,
      street: address.street,
      city: address.city,
      state: address.state,
      zip: address.zip,
      phoneNumber: location.phoneNumber || '',
      email: location.email || '',
      timezone: location.timezone || 'America/Los_Angeles',
      businessHours: location.businessHours || { ...defaultBusinessHours },
      active: location.active,
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleViewDetail = (location: LocationWithDetails) => {
    setSelectedLocation(location);
    setIsDetailOpen(true);
  };

  const handleDeleteLocation = (location: LocationWithDetails) => {
    setDeletingLocation(location);
    setIsDeleteModalOpen(true);
  };

  const handleToggleActive = async (location: LocationWithDetails) => {
    // Error handling done in hook - UI remains unchanged on failure
    await toggleLocationActive(location.id);
  };

  const handleSetDefault = async (location: LocationWithDetails) => {
    // Error handling done in hook - UI remains unchanged on failure
    await setDefaultLocation(location.id);
  };

  const validateForm = (): boolean => {
    const errors: Partial<Record<keyof LocationFormData, string>> = {};

    if (!formData.name.trim()) {
      errors.name = 'Location name is required';
    }
    if (!formData.street.trim()) {
      errors.street = 'Street address is required';
    }
    if (!formData.city.trim()) {
      errors.city = 'City is required';
    }
    if (!formData.state.trim()) {
      errors.state = 'State is required';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveLocation = async () => {
    if (!validateForm()) return;

    const fullAddress = formatFullAddress(formData.street, formData.city, formData.state, formData.zip);

    try {
      if (editingLocation) {
        await updateLocation(editingLocation.id, {
          name: formData.name,
          address: fullAddress,
          phone: formData.phoneNumber || undefined,
          email: formData.email || undefined,
          timezone: formData.timezone,
          businessHours: formData.businessHours,
          active: formData.active,
        });
      } else {
        await createLocation({
          name: formData.name,
          address: fullAddress,
          phone: formData.phoneNumber || undefined,
          email: formData.email || undefined,
          timezone: formData.timezone,
          businessHours: formData.businessHours,
          active: formData.active,
        });
      }
      setIsModalOpen(false);
    } catch {
      // Error handling done in hook
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingLocation) return;

    try {
      await deleteLocation(deletingLocation.id);
      setIsDeleteModalOpen(false);
      setDeletingLocation(null);
    } catch {
      // Error handling done in hook
    }
  };

  const handleSort = (column: string, direction: 'asc' | 'desc') => {
    setSortColumn(column);
    setSortDirection(direction);
  };

  const toggleBusinessDay = (day: keyof BusinessHours, enabled: boolean) => {
    setFormData((prev) => ({
      ...prev,
      businessHours: {
        ...prev.businessHours,
        [day]: enabled ? { open: '09:00', close: '17:00' } : null,
      },
    }));
  };

  const updateBusinessHoursTime = (day: keyof BusinessHours, field: 'open' | 'close', value: string) => {
    setFormData((prev) => ({
      ...prev,
      businessHours: {
        ...prev.businessHours,
        [day]: prev.businessHours[day]
          ? { ...prev.businessHours[day], [field]: value }
          : { open: '09:00', close: '17:00', [field]: value },
      },
    }));
  };

  // =============================================================================
  // Table Columns
  // =============================================================================

  const columns: Column<LocationWithDetails>[] = [
    {
      key: 'name',
      header: 'Location',
      sortable: true,
      cell: (location) => (
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-10 h-10 rounded-lg flex items-center justify-center',
            location.active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
          )}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium text-gray-900">{location.name}</p>
              {location.isDefault && (
                <Badge variant="primary" size="sm">Default</Badge>
              )}
            </div>
            <p className="text-sm text-gray-500 line-clamp-1">{location.address || 'No address'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'phoneNumber',
      header: 'Phone',
      cell: (location) => <span className="text-gray-600">{location.phoneNumber || '-'}</span>,
    },
    {
      key: 'staffCount',
      header: 'Staff',
      sortable: true,
      cell: (location) => <span className="text-gray-600">{location.staffCount || 0}</span>,
    },
    {
      key: 'serviceCount',
      header: 'Services',
      sortable: true,
      cell: (location) => <span className="text-gray-600">{location.serviceCount || 0}</span>,
    },
    {
      key: 'hours',
      header: 'Hours',
      cell: (location) => (
        <span className="text-sm text-gray-600">
          {formatBusinessHours(location.businessHours)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (location) => (
        <Badge variant={location.active ? 'success' : 'default'} size="sm">
          {location.active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (location) => (
        <div className="flex items-center justify-end gap-2">
          <Switch
            size="sm"
            checked={location.active}
            onChange={() => handleToggleActive(location)}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleViewDetail(location);
            }}
            title="View Details"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleEditLocation(location);
            }}
            title="Edit"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
            </svg>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={(e) => {
              e.stopPropagation();
              handleDeleteLocation(location);
            }}
            title="Delete"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
          </Button>
        </div>
      ),
    },
  ];

  // =============================================================================
  // Render
  // =============================================================================

  return (
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Locations</h1>
            <p className="text-gray-500 mt-1">Manage your business locations</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Refresh Button */}
            <Button variant="outline" onClick={refresh} disabled={isLoading}>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={cn("w-5 h-5", isLoading && "animate-spin")}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
            </Button>
            {/* View Toggle */}
            <div className="flex items-center bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={cn(
                  'p-1.5 rounded-md transition-colors',
                  viewMode === 'grid' ? 'bg-white shadow-sm' : 'text-gray-600'
                )}
                title="Grid View"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                </svg>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={cn(
                  'p-1.5 rounded-md transition-colors',
                  viewMode === 'list' ? 'bg-white shadow-sm' : 'text-gray-600'
                )}
                title="List View"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                </svg>
              </button>
            </div>
            <Button onClick={handleAddLocation}>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              Add Location
            </Button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2 text-red-800">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
              <span>Failed to load locations: {error.message}</span>
              <Button variant="ghost" size="sm" onClick={refresh} className="ml-auto">
                Retry
              </Button>
            </div>
          </div>
        )}

        {/* Stats Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Locations"
            value={stats.total}
            color="bg-blue-100 text-blue-600"
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
            }
          />
          <StatCard
            title="Active Locations"
            value={stats.active}
            color="bg-green-100 text-green-600"
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
          <StatCard
            title="Total Staff"
            value={stats.totalStaff}
            color="bg-purple-100 text-purple-600"
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
              </svg>
            }
          />
          <StatCard
            title="Services Available"
            value={stats.totalServices}
            color="bg-yellow-100 text-yellow-600"
            isLoading={isLoadingStats}
            icon={
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0M12 12.75h.008v.008H12v-.008z" />
              </svg>
            }
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4 bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex-1 min-w-[200px] max-w-md">
            <Input
              placeholder="Search locations..."
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
              leftIcon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                </svg>
              }
            />
          </div>
          <div className="w-40">
            <Select
              options={statusFilterOptions}
              value={filters.status}
              onChange={(value) => updateFilters({ status: value as 'all' | 'active' | 'inactive' })}
            />
          </div>
          {(filters.status !== 'all' || filters.search) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => updateFilters({ search: '', status: 'all' })}
            >
              Clear filters
            </Button>
          )}
        </div>

        {/* Content */}
        {isLoading ? (
          /* Loading State */
          viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <LocationCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-8">
              <div className="animate-pulse space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-16 bg-gray-200 rounded" />
                ))}
              </div>
            </div>
          )
        ) : viewMode === 'grid' ? (
          /* Grid View */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {locations.length === 0 ? (
              <div className="col-span-full text-center py-12 text-gray-500">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-12 h-12 mx-auto mb-4 text-gray-300">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
                <p>No locations found</p>
                <p className="text-sm mt-1">
                  {filters.search || filters.status !== 'all'
                    ? 'Try adjusting your filters'
                    : 'Add your first location to get started'}
                </p>
              </div>
            ) : (
              sortedLocations.map((location) => (
                <LocationCard
                  key={location.id}
                  location={location}
                  onEdit={handleEditLocation}
                  onViewDetail={handleViewDetail}
                />
              ))
            )}
          </div>
        ) : (
          /* List View */
          <DataTable
            data={sortedLocations}
            columns={columns}
            keyExtractor={(location) => location.id}
            sortColumn={sortColumn}
            sortDirection={sortDirection}
            onSort={handleSort}
            onRowClick={handleViewDetail}
            emptyMessage="No locations found. Add your first location to get started."
            pagination={{
              page,
              limit,
              total,
              totalPages,
              onPageChange: setPage,
              onLimitChange: setLimit,
            }}
          />
        )}

        {/* Add/Edit Location Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={editingLocation ? 'Edit Location' : 'Add New Location'}
          description={
            editingLocation
              ? 'Update location details and business hours'
              : 'Enter location details to add a new business location'
          }
          size="xl"
        >
          <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
            {/* Basic Information */}
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-3">Basic Information</h4>
              <Input
                label="Location Name"
                placeholder="e.g., Main Office, Downtown Branch"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                error={formErrors.name}
                required
              />
            </div>

            {/* Address */}
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-3">Address</h4>
              <div className="space-y-4">
                <Input
                  label="Street Address"
                  placeholder="123 Main St, Suite 100"
                  value={formData.street}
                  onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                  error={formErrors.street}
                  required
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="col-span-2">
                    <Input
                      label="City"
                      placeholder="San Francisco"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      error={formErrors.city}
                      required
                    />
                  </div>
                  <Input
                    label="State"
                    placeholder="CA"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    error={formErrors.state}
                    required
                  />
                  <Input
                    label="ZIP Code"
                    placeholder="94102"
                    value={formData.zip}
                    onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-3">Contact Information</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Phone Number"
                  type="tel"
                  placeholder="+1 (555) 123-4567"
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                />
                <Input
                  label="Email"
                  type="email"
                  placeholder="location@business.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
              <div className="mt-4">
                <Select
                  label="Timezone"
                  options={timezoneOptions}
                  value={formData.timezone}
                  onChange={(value) => setFormData({ ...formData, timezone: value })}
                />
              </div>
            </div>

            {/* Business Hours */}
            <div>
              <h4 className="text-sm font-medium text-gray-900 mb-3">Business Hours</h4>
              <div className="space-y-3">
                {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const).map((day) => (
                  <div key={day} className="flex items-center gap-4">
                    <div className="w-28">
                      <Switch
                        checked={formData.businessHours[day] !== null}
                        onChange={(checked) => toggleBusinessDay(day, checked)}
                        label={day.charAt(0).toUpperCase() + day.slice(1)}
                        size="sm"
                      />
                    </div>
                    {formData.businessHours[day] && (
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          value={formData.businessHours[day]?.open || '09:00'}
                          onChange={(e) => updateBusinessHoursTime(day, 'open', e.target.value)}
                          className="px-2 py-1.5 border border-gray-200 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                        <span className="text-gray-500">to</span>
                        <input
                          type="time"
                          value={formData.businessHours[day]?.close || '17:00'}
                          onChange={(e) => updateBusinessHoursTime(day, 'close', e.target.value)}
                          className="px-2 py-1.5 border border-gray-200 rounded text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                        />
                      </div>
                    )}
                    {!formData.businessHours[day] && (
                      <span className="text-sm text-gray-400">Closed</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Active Status */}
            <div>
              <Switch
                checked={formData.active}
                onChange={(checked) => setFormData({ ...formData, active: checked })}
                label="Active Status"
                description="Inactive locations are hidden from booking"
              />
            </div>
          </div>

          <ModalFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveLocation} isLoading={isCreating || isUpdating}>
              {editingLocation ? 'Save Changes' : 'Add Location'}
            </Button>
          </ModalFooter>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          title="Delete Location"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-gray-600">
              Are you sure you want to delete <strong>{deletingLocation?.name}</strong>? This action cannot be undone.
            </p>
            {(deletingLocation?.staffCount || 0) > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                  </svg>
                  <p className="text-sm text-yellow-800">
                    This location has {deletingLocation?.staffCount} staff member(s) assigned. They will need to be reassigned.
                  </p>
                </div>
              </div>
            )}
          </div>
          <ModalFooter>
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmDelete} isLoading={isDeleting}>
              Delete Location
            </Button>
          </ModalFooter>
        </Modal>

        {/* Location Detail Slide-over */}
        {isDetailOpen && selectedLocation && (
          <div className="fixed inset-0 z-50 flex justify-end">
            {/* Overlay */}
            <div
              className="fixed inset-0 bg-black/50 transition-opacity"
              onClick={() => setIsDetailOpen(false)}
            />

            {/* Slide-over Panel */}
            <div className="relative z-50 w-full max-w-lg bg-white shadow-xl overflow-y-auto">
              {/* Header */}
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Location Details</h2>
                <button
                  onClick={() => setIsDetailOpen(false)}
                  className="p-1 text-gray-400 hover:text-gray-600 transition-colors rounded-lg hover:bg-gray-100"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-6">
                {/* Location Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className={cn(
                      'w-12 h-12 rounded-lg flex items-center justify-center',
                      selectedLocation.active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
                    )}>
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                      </svg>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xl font-semibold text-gray-900">{selectedLocation.name}</h3>
                        {selectedLocation.isDefault && (
                          <Badge variant="primary" size="sm">Default</Badge>
                        )}
                      </div>
                      <Badge variant={selectedLocation.active ? 'success' : 'default'} size="sm" className="mt-1">
                        {selectedLocation.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Address & Contact */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Contact Information</h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-start gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-gray-400 mt-0.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                      </svg>
                      <span className="text-gray-600">{selectedLocation.address || 'No address'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-gray-400">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                      </svg>
                      <span className="text-gray-600">{selectedLocation.phoneNumber || 'No phone number'}</span>
                    </div>
                    {selectedLocation.email && (
                      <div className="flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-gray-400">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                        </svg>
                        <span className="text-gray-600">{selectedLocation.email}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-gray-400">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-gray-600">
                        {timezoneOptions.find(t => t.value === selectedLocation.timezone)?.label || selectedLocation.timezone || 'No timezone'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Business Hours */}
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Business Hours</h4>
                  <div className="space-y-2 text-sm">
                    {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const).map((day) => {
                      const hours = selectedLocation.businessHours?.[day];
                      return (
                        <div key={day} className="flex justify-between">
                          <span className="text-gray-600 capitalize">{day}</span>
                          <span className={hours ? 'text-gray-900' : 'text-gray-400'}>
                            {hours ? `${hours.open} - ${hours.close}` : 'Closed'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Assigned Staff */}
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-3">
                    Assigned Staff ({selectedLocation.staffCount || 0})
                  </h4>
                  {getAssignedStaff(selectedLocation.id).length > 0 ? (
                    <div className="space-y-2">
                      {getAssignedStaff(selectedLocation.id).map((staff: Staff) => (
                        <div key={staff.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-medium text-gray-600">
                            {staff.name.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-900">{staff.name}</p>
                            <p className="text-xs text-gray-500">{staff.role}</p>
                          </div>
                          {staff.active && (
                            <Badge variant="success" size="sm">Active</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-4 bg-gray-50 rounded-lg">
                      No staff assigned to this location
                    </p>
                  )}
                </div>

                {/* Available Services */}
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-3">
                    Available Services ({selectedLocation.serviceCount || 0})
                  </h4>
                  {getAvailableServices(selectedLocation).length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {getAvailableServices(selectedLocation).map((service: Service) => (
                        <Badge key={service.id} variant="primary" size="md">
                          {service.name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-4 bg-gray-50 rounded-lg">
                      No services available at this location
                    </p>
                  )}
                </div>

                {/* Stats */}
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Location Stats</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-2xl font-semibold text-gray-900">{selectedLocation.staffCount || 0}</p>
                      <p className="text-xs text-gray-500">Staff Members</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3 text-center">
                      <p className="text-2xl font-semibold text-gray-900">{selectedLocation.serviceCount || 0}</p>
                      <p className="text-xs text-gray-500">Services</p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-3 pt-4 border-t border-gray-200">
                  {!selectedLocation.isDefault && (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        handleSetDefault(selectedLocation);
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                      </svg>
                      Set as Default Location
                    </Button>
                  )}
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setIsDetailOpen(false);
                        handleEditLocation(selectedLocation);
                      }}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                      </svg>
                      Edit Location
                    </Button>
                    <Button
                      className="flex-1"
                      onClick={() => {
                        setIsDetailOpen(false);
                        handleToggleActive(selectedLocation);
                      }}
                    >
                      {selectedLocation.active ? (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                          </svg>
                          Deactivate
                        </>
                      ) : (
                        <>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Activate
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
  );
}
