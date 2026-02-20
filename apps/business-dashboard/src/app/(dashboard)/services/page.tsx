'use client';

import { useState, useMemo } from 'react';
import { PageWrapper } from '@/components/layout';
// DashboardLayout is applied by the route layout - don't import it here
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { DataTable, Column } from '@/components/data-table/data-table';
import { cn, formatCurrency } from '@/lib/utils';
import {
  useServicesManagement,
  type ServiceWithDetails,
  type ServiceCategory,
} from '@/lib/hooks';
import { useToast } from '@/lib/hooks/use-toast';
import type { Staff, CreateServiceInput, UpdateServiceInput } from '@/types';

// =============================================================================
// CONSTANTS
// =============================================================================

// Category options
const categoryOptions = [
  { value: 'Consultation', label: 'Consultation' },
  { value: 'Treatment', label: 'Treatment' },
  { value: 'Follow-up', label: 'Follow-up' },
  { value: 'Examination', label: 'Examination' },
  { value: 'Cosmetic', label: 'Cosmetic' },
  { value: 'Preventive', label: 'Preventive' },
];

const statusFilterOptions = [
  { value: 'all', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const categoryFilterOptions = [
  { value: 'all', label: 'All Categories' },
  ...categoryOptions,
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatDurationDisplay(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${mins}m`;
}

function getCategoryBadgeVariant(
  category: string | null
): 'success' | 'info' | 'warning' | 'danger' | 'default' {
  const variants: Record<string, 'success' | 'info' | 'warning' | 'danger' | 'default'> = {
    Consultation: 'info',
    Treatment: 'success',
    'Follow-up': 'default',
    Examination: 'warning',
    Cosmetic: 'danger',
    Preventive: 'info',
  };
  return variants[category || ''] || 'default';
}

// =============================================================================
// STAT CARD COMPONENT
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

// =============================================================================
// SERVICE CARD COMPONENT (Grid View)
// =============================================================================

interface ServiceCardProps {
  service: ServiceWithDetails;
  staff: Staff[];
  onEdit: (service: ServiceWithDetails) => void;
  onDelete: (service: ServiceWithDetails) => void;
  onToggleActive: (service: ServiceWithDetails) => void;
  isTogglingActive?: boolean;
}

function ServiceCard({
  service,
  staff,
  onEdit,
  onDelete,
  onToggleActive,
  isTogglingActive,
}: ServiceCardProps) {
  const assignedStaff = staff.filter((s) => service.assignedStaffIds?.includes(s.id));

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-md transition-shadow group">
      {/* Header with color based on category */}
      <div
        className={cn(
          'h-2',
          service.category === 'Consultation' && 'bg-blue-500',
          service.category === 'Treatment' && 'bg-green-500',
          service.category === 'Follow-up' && 'bg-gray-400',
          service.category === 'Examination' && 'bg-yellow-500',
          service.category === 'Cosmetic' && 'bg-pink-500',
          service.category === 'Preventive' && 'bg-cyan-500',
          !service.category && 'bg-gray-300'
        )}
      />

      <div className="p-4">
        {/* Title row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-gray-900 truncate">{service.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={getCategoryBadgeVariant(service.category)} size="sm">
                {service.category || 'Uncategorized'}
              </Badge>
              <Badge variant={service.active ? 'success' : 'default'} size="sm">
                {service.active ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          </div>
          <div className="text-right">
            <span className="text-lg font-bold text-gray-900">
              {service.price !== null ? formatCurrency(service.price) : 'Free'}
            </span>
          </div>
        </div>

        {/* Description */}
        <p className="text-sm text-gray-500 mt-3 line-clamp-2">
          {service.description || 'No description provided'}
        </p>

        {/* Duration and buffer */}
        <div className="flex items-center gap-4 mt-4 text-sm text-gray-600">
          <div className="flex items-center gap-1">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{formatDurationDisplay(service.durationMinutes)}</span>
          </div>
          {(service.bufferBeforeMinutes > 0 || service.bufferAfterMinutes > 0) && (
            <div className="flex items-center gap-1 text-gray-400">
              <span>+{service.bufferBeforeMinutes + service.bufferAfterMinutes}m buffer</span>
            </div>
          )}
        </div>

        {/* Bookings count */}
        <div className="flex items-center gap-1 mt-2 text-sm text-gray-600">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-4 h-4"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
            />
          </svg>
          <span>{service.bookingsThisMonth || 0} bookings this month</span>
        </div>

        {/* Assigned staff */}
        {assignedStaff.length > 0 && (
          <div className="flex items-center gap-2 mt-3">
            <div className="flex -space-x-2">
              {assignedStaff.slice(0, 3).map((s) => (
                <div
                  key={s.id}
                  className="w-7 h-7 rounded-full bg-gray-200 border-2 border-white flex items-center justify-center text-xs font-medium text-gray-600"
                  title={s.name}
                >
                  {s.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </div>
              ))}
              {assignedStaff.length > 3 && (
                <div className="w-7 h-7 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center text-xs font-medium text-gray-500">
                  +{assignedStaff.length - 3}
                </div>
              )}
            </div>
            <span className="text-xs text-gray-500">{assignedStaff.length} staff assigned</span>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <Switch
            size="sm"
            checked={service.active}
            onChange={() => onToggleActive(service)}
            label=""
            disabled={isTogglingActive}
          />
          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button variant="ghost" size="sm" onClick={() => onEdit(service)}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
                />
              </svg>
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => onDelete(service)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
                />
              </svg>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SERVICE FORM INTERFACE
// =============================================================================

interface ServiceFormData {
  name: string;
  description: string;
  category: string;
  durationMinutes: number;
  price: number | null;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  requiresStaff: boolean;
  active: boolean;
  assignedStaffIds: string[];
}

const initialFormData: ServiceFormData = {
  name: '',
  description: '',
  category: '',
  durationMinutes: 30,
  price: null,
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 10,
  requiresStaff: true,
  active: true,
  assignedStaffIds: [],
};

// =============================================================================
// LOADING SKELETON COMPONENT
// =============================================================================

function ServiceCardSkeleton() {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden animate-pulse">
      <div className="h-2 bg-gray-200" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <div className="h-5 w-3/4 bg-gray-200 rounded" />
            <div className="flex items-center gap-2 mt-2">
              <div className="h-5 w-20 bg-gray-200 rounded" />
              <div className="h-5 w-16 bg-gray-200 rounded" />
            </div>
          </div>
          <div className="h-6 w-16 bg-gray-200 rounded" />
        </div>
        <div className="h-10 w-full bg-gray-200 rounded mt-3" />
        <div className="flex gap-4 mt-4">
          <div className="h-4 w-16 bg-gray-200 rounded" />
          <div className="h-4 w-20 bg-gray-200 rounded" />
        </div>
        <div className="h-4 w-32 bg-gray-200 rounded mt-2" />
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <div className="h-5 w-10 bg-gray-200 rounded" />
          <div className="flex gap-2">
            <div className="h-8 w-16 bg-gray-200 rounded" />
            <div className="h-8 w-8 bg-gray-200 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// MAIN PAGE COMPONENT
// =============================================================================

export default function ServicesPage() {
  const { toast } = useToast();

  // Use the real services management hook
  const {
    services,
    stats,
    staff,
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
    isCreating,
    isUpdating,
    isDeleting,
    isTogglingActive,
    error,
    refresh,
    createService,
    updateService,
    deleteService,
    toggleServiceActive,
  } = useServicesManagement();

  // Local UI state
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortColumn, setSortColumn] = useState<string>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceWithDetails | null>(null);
  const [deletingService, setDeletingService] = useState<ServiceWithDetails | null>(null);
  const [formData, setFormData] = useState<ServiceFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof ServiceFormData, string>>>({});

  // Sort services client-side for display
  const sortedServices = useMemo(() => {
    const result = [...services];

    result.sort((a, b) => {
      let aValue: string | number = '';
      let bValue: string | number = '';

      switch (sortColumn) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'category':
          aValue = (a.category || '').toLowerCase();
          bValue = (b.category || '').toLowerCase();
          break;
        case 'durationMinutes':
          aValue = a.durationMinutes;
          bValue = b.durationMinutes;
          break;
        case 'price':
          aValue = a.price || 0;
          bValue = b.price || 0;
          break;
        case 'bookingsThisMonth':
          aValue = a.bookingsThisMonth || 0;
          bValue = b.bookingsThisMonth || 0;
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
  }, [services, sortColumn, sortDirection]);

  // Handlers
  const handleAddService = () => {
    setEditingService(null);
    setFormData(initialFormData);
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleEditService = (service: ServiceWithDetails) => {
    setEditingService(service);
    setFormData({
      name: service.name,
      description: service.description || '',
      category: service.category || '',
      durationMinutes: service.durationMinutes,
      price: service.price,
      bufferBeforeMinutes: service.bufferBeforeMinutes,
      bufferAfterMinutes: service.bufferAfterMinutes,
      requiresStaff: service.requiresStaff,
      active: service.active,
      assignedStaffIds: service.assignedStaffIds || [],
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleDeleteService = (service: ServiceWithDetails) => {
    setDeletingService(service);
    setIsDeleteModalOpen(true);
  };

  const handleToggleActive = async (service: ServiceWithDetails) => {
    try {
      await toggleServiceActive(service.id);
      toast({
        type: 'success',
        title: service.active ? 'Service deactivated' : 'Service activated',
        description: `${service.name} has been ${service.active ? 'deactivated' : 'activated'}.`,
      });
    } catch (err) {
      toast({
        type: 'error',
        title: 'Failed to update service',
        description: err instanceof Error ? err.message : 'An error occurred',
      });
    }
  };

  const handleSort = (column: string, direction: 'asc' | 'desc') => {
    setSortColumn(column);
    setSortDirection(direction);
  };

  // Validate form
  const validateForm = (): boolean => {
    const errors: Partial<Record<keyof ServiceFormData, string>> = {};

    if (!formData.name.trim()) {
      errors.name = 'Service name is required';
    }
    if (formData.durationMinutes < 5) {
      errors.durationMinutes = 'Duration must be at least 5 minutes';
    }
    if (formData.price !== null && formData.price < 0) {
      errors.price = 'Price cannot be negative';
    }
    if (formData.price !== null && formData.price > 99999999.99) {
      errors.price = 'Price cannot exceed $99,999,999.99';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle form submission
  const handleSaveService = async () => {
    if (!validateForm()) return;

    try {
      if (editingService) {
        // Update existing service
        const updateData: UpdateServiceInput = {
          name: formData.name,
          description: formData.description || undefined,
          category: formData.category || undefined,
          durationMinutes: formData.durationMinutes,
          price: formData.price ?? undefined,
          bufferBeforeMinutes: formData.bufferBeforeMinutes,
          bufferAfterMinutes: formData.bufferAfterMinutes,
          requiresStaff: formData.requiresStaff,
          active: formData.active,
        };

        await updateService(editingService.id, updateData);

        toast({
          type: 'success',
          title: 'Service updated',
          description: `${formData.name} has been updated successfully.`,
        });
      } else {
        // Add new service
        const createData: CreateServiceInput = {
          name: formData.name,
          description: formData.description || undefined,
          category: formData.category || undefined,
          durationMinutes: formData.durationMinutes,
          price: formData.price ?? undefined,
          bufferBeforeMinutes: formData.bufferBeforeMinutes,
          bufferAfterMinutes: formData.bufferAfterMinutes,
          requiresStaff: formData.requiresStaff,
        };

        await createService(createData);

        toast({
          type: 'success',
          title: 'Service created',
          description: `${formData.name} has been created successfully.`,
        });
      }

      setIsModalOpen(false);
    } catch (err) {
      toast({
        type: 'error',
        title: editingService ? 'Failed to update service' : 'Failed to create service',
        description: err instanceof Error ? err.message : 'An error occurred',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingService) return;

    try {
      await deleteService(deletingService.id);

      toast({
        type: 'success',
        title: 'Service deleted',
        description: `${deletingService.name} has been deleted.`,
      });

      setIsDeleteModalOpen(false);
      setDeletingService(null);
    } catch (err) {
      toast({
        type: 'error',
        title: 'Failed to delete service',
        description: err instanceof Error ? err.message : 'An error occurred',
      });
    }
  };

  // Toggle staff selection
  const toggleStaffSelection = (staffId: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedStaffIds: prev.assignedStaffIds.includes(staffId)
        ? prev.assignedStaffIds.filter((id) => id !== staffId)
        : [...prev.assignedStaffIds, staffId],
    }));
  };

  // Define table columns
  const columns: Column<ServiceWithDetails>[] = [
    {
      key: 'name',
      header: 'Service',
      sortable: true,
      cell: (service) => (
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'w-2 h-8 rounded-full',
              service.category === 'Consultation' && 'bg-blue-500',
              service.category === 'Treatment' && 'bg-green-500',
              service.category === 'Follow-up' && 'bg-gray-400',
              service.category === 'Examination' && 'bg-yellow-500',
              service.category === 'Cosmetic' && 'bg-pink-500',
              service.category === 'Preventive' && 'bg-cyan-500',
              !service.category && 'bg-gray-300'
            )}
          />
          <div>
            <p className="font-medium text-gray-900">{service.name}</p>
            <p className="text-xs text-gray-500 line-clamp-1 max-w-xs">{service.description}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      cell: (service) => (
        <Badge variant={getCategoryBadgeVariant(service.category)} size="sm">
          {service.category || 'Uncategorized'}
        </Badge>
      ),
    },
    {
      key: 'durationMinutes',
      header: 'Duration',
      sortable: true,
      cell: (service) => (
        <span className="text-gray-600">{formatDurationDisplay(service.durationMinutes)}</span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      sortable: true,
      cell: (service) => (
        <span className="font-medium text-gray-900">
          {service.price !== null ? formatCurrency(service.price) : 'Free'}
        </span>
      ),
    },
    {
      key: 'active',
      header: 'Status',
      cell: (service) => (
        <Badge variant={service.active ? 'success' : 'default'} size="sm">
          {service.active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'bookingsThisMonth',
      header: 'Bookings',
      sortable: true,
      cell: (service) => <span className="text-gray-600">{service.bookingsThisMonth || 0}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (service) => (
        <div className="flex items-center justify-end gap-2">
          <Switch
            size="sm"
            checked={service.active}
            onChange={() => handleToggleActive(service)}
            disabled={isTogglingActive}
          />
          <Button variant="ghost" size="sm" onClick={() => handleEditService(service)}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
              />
            </svg>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={() => handleDeleteService(service)}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-4 h-4"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
              />
            </svg>
          </Button>
        </div>
      ),
    },
  ];

  // Show error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="text-red-500 mb-4">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-12 h-12"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
            />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Failed to load services</h2>
        <p className="text-gray-500 mb-4">{error.message}</p>
        <Button onClick={refresh}>Try Again</Button>
      </div>
    );
  }

  return (
    <PageWrapper>
    <div className="space-y-6">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Services</h1>
            <p className="text-gray-500 mt-1">Manage your service offerings and pricing</p>
          </div>
          <div className="flex items-center gap-3">
            {/* View toggle */}
            <div className="flex items-center bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={cn(
                  'p-1.5 rounded-md transition-colors',
                  viewMode === 'grid' ? 'bg-white shadow-sm' : 'text-gray-600'
                )}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-5 h-5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"
                  />
                </svg>
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={cn(
                  'p-1.5 rounded-md transition-colors',
                  viewMode === 'list' ? 'bg-white shadow-sm' : 'text-gray-600'
                )}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-5 h-5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z"
                  />
                </svg>
              </button>
            </div>
            <Button onClick={handleAddService}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
              </svg>
              Add Service
            </Button>
          </div>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Services"
            value={stats.total}
            color="bg-blue-100 text-blue-600"
            isLoading={isLoadingStats}
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0M12 12.75h.008v.008H12v-.008z"
                />
              </svg>
            }
          />
          <StatCard
            title="Active Services"
            value={stats.active}
            color="bg-green-100 text-green-600"
            isLoading={isLoadingStats}
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
          />
          <StatCard
            title="Average Price"
            value={formatCurrency(stats.avgPrice)}
            color="bg-yellow-100 text-yellow-600"
            isLoading={isLoadingStats}
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            }
          />
          <StatCard
            title="Bookings This Month"
            value={stats.totalBookings}
            color="bg-purple-100 text-purple-600"
            isLoading={isLoadingStats}
            icon={
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
                />
              </svg>
            }
          />
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 bg-white rounded-lg border border-gray-200 p-4">
          {/* Search */}
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search services..."
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
              leftIcon={
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-5 h-5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                  />
                </svg>
              }
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-40">
              <Select
                options={categoryFilterOptions}
                value={filters.category}
                onChange={(value) =>
                  updateFilters({ category: value as 'all' | ServiceCategory })
                }
              />
            </div>
            <div className="w-36">
              <Select
                options={statusFilterOptions}
                value={filters.status}
                onChange={(value) =>
                  updateFilters({ status: value as 'all' | 'active' | 'inactive' })
                }
              />
            </div>
            {(filters.category !== 'all' || filters.status !== 'all' || filters.search) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => updateFilters({ search: '', category: 'all', status: 'all' })}
              >
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {/* Results count */}
        <div className="text-sm text-gray-500">
          Showing {services.length} of {total} services
        </div>

        {/* Services grid or list */}
        {isLoading ? (
          viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <ServiceCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-8">
              <div className="animate-pulse space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-12 bg-gray-200 rounded" />
                ))}
              </div>
            </div>
          )
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sortedServices.length > 0 ? (
              sortedServices.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  staff={staff}
                  onEdit={handleEditService}
                  onDelete={handleDeleteService}
                  onToggleActive={handleToggleActive}
                  isTogglingActive={isTogglingActive}
                />
              ))
            ) : (
              <div className="col-span-full text-center py-12 text-gray-500">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-12 h-12 mx-auto mb-4 text-gray-300"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0M12 12.75h.008v.008H12v-.008z"
                  />
                </svg>
                <p>No services found</p>
                <p className="text-sm mt-1">
                  {filters.search || filters.category !== 'all' || filters.status !== 'all'
                    ? 'Try adjusting your filters'
                    : 'Add your first service to get started'}
                </p>
              </div>
            )}
          </div>
        ) : (
          <DataTable
            data={sortedServices}
            columns={columns}
            keyExtractor={(service) => service.id}
            sortColumn={sortColumn}
            sortDirection={sortDirection}
            onSort={handleSort}
            emptyMessage="No services found. Add your first service to get started."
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

        {/* Add/Edit Service Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={editingService ? 'Edit Service' : 'Add New Service'}
          description={
            editingService
              ? 'Update service details and configuration'
              : 'Enter service details to create a new offering'
          }
          size="lg"
        >
          <div className="space-y-4">
            {/* Name */}
            <Input
              label="Service Name"
              placeholder="Enter service name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              error={formErrors.name}
              required
            />

            {/* Description */}
            <Textarea
              label="Description"
              placeholder="Enter service description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
            />

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <Select
                options={[{ value: '', label: 'Select category' }, ...categoryOptions]}
                value={formData.category}
                onChange={(value) => setFormData({ ...formData, category: value })}
              />
            </div>

            {/* Duration and Price row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Duration (minutes)"
                type="number"
                placeholder="30"
                value={formData.durationMinutes.toString()}
                onChange={(e) =>
                  setFormData({ ...formData, durationMinutes: parseInt(e.target.value) || 0 })
                }
                error={formErrors.durationMinutes}
                required
                min={5}
              />
              <Input
                label="Price ($)"
                type="number"
                placeholder="0.00"
                value={formData.price?.toString() || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    price: e.target.value ? parseFloat(e.target.value) : null,
                  })
                }
                error={formErrors.price}
                min={0}
                step={0.01}
                hint="Leave empty for free service"
              />
            </div>

            {/* Buffer times */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Buffer before (minutes)"
                type="number"
                placeholder="0"
                value={formData.bufferBeforeMinutes.toString()}
                onChange={(e) =>
                  setFormData({ ...formData, bufferBeforeMinutes: parseInt(e.target.value) || 0 })
                }
                min={0}
                hint="Prep time before appointment"
              />
              <Input
                label="Buffer after (minutes)"
                type="number"
                placeholder="10"
                value={formData.bufferAfterMinutes.toString()}
                onChange={(e) =>
                  setFormData({ ...formData, bufferAfterMinutes: parseInt(e.target.value) || 0 })
                }
                min={0}
                hint="Cleanup time after appointment"
              />
            </div>

            {/* Staff assignment */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Assigned Staff
              </label>
              <div className="border border-gray-200 rounded-lg p-3 space-y-2 max-h-40 overflow-y-auto">
                {staff.map((staffMember) => (
                  <label
                    key={staffMember.id}
                    className="flex items-center gap-3 p-2 rounded-md hover:bg-gray-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={formData.assignedStaffIds.includes(staffMember.id)}
                      onChange={() => toggleStaffSelection(staffMember.id)}
                      className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">{staffMember.name}</p>
                      <p className="text-xs text-gray-500">{staffMember.role}</p>
                    </div>
                  </label>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {formData.assignedStaffIds.length} staff member(s) selected
              </p>
            </div>

            {/* Switches */}
            <div className="space-y-3 pt-2">
              <Switch
                checked={formData.requiresStaff}
                onChange={(checked) => setFormData({ ...formData, requiresStaff: checked })}
                label="Requires Staff"
                description="This service requires a staff member to be assigned"
              />
              <Switch
                checked={formData.active}
                onChange={(checked) => setFormData({ ...formData, active: checked })}
                label="Active"
                description="Inactive services cannot be booked by customers"
              />
            </div>
          </div>
          <ModalFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveService} isLoading={isCreating || isUpdating}>
              {editingService ? 'Save Changes' : 'Add Service'}
            </Button>
          </ModalFooter>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          title="Delete Service"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-gray-600">
              Are you sure you want to delete <strong>{deletingService?.name}</strong>? This action
              cannot be undone.
            </p>
            {(deletingService?.bookingsThisMonth || 0) > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                    className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                    />
                  </svg>
                  <p className="text-sm text-yellow-800">
                    This service has {deletingService?.bookingsThisMonth} bookings this month.
                    Existing appointments will not be affected.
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
              Delete Service
            </Button>
          </ModalFooter>
        </Modal>
      </div>
    </PageWrapper>
  );
}
