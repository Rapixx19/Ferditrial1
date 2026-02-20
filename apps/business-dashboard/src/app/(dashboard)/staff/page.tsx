'use client';

import { useState } from 'react';
import { PageWrapper } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { DataTable, Column } from '@/components/data-table/data-table';
import { useStaffManagement } from '@/lib/hooks/use-staff-management';

// =============================================================================
// TYPES
// =============================================================================

interface StaffFormData {
  name: string;
  role: string;
  email: string;
  phone: string;
  specialties: string;
  active: boolean;
}

const initialFormData: StaffFormData = {
  name: '',
  role: '',
  email: '',
  phone: '',
  specialties: '',
  active: true,
};

const roleOptions = [
  { value: '', label: 'All Roles' },
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'staff', label: 'Staff' },
  { value: 'therapist', label: 'Therapist' },
  { value: 'receptionist', label: 'Receptionist' },
];

// =============================================================================
// SKELETON COMPONENT
// =============================================================================

function TableSkeleton() {
  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      <div className="p-4 space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-gray-200 animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-32 bg-gray-200 animate-pulse rounded" />
              <div className="h-3 w-48 bg-gray-200 animate-pulse rounded" />
            </div>
            <div className="h-6 w-16 bg-gray-200 animate-pulse rounded-full" />
            <div className="h-8 w-20 bg-gray-200 animate-pulse rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function StaffPage() {
  const {
    staff,
    isLoading,
    isCreating,
    isUpdating,
    isDeleting,
    createStaff,
    updateStaff,
    deleteStaff,
    toggleStaffActive,
    filters,
    updateFilters,
  } = useStaffManagement();

  const isMutating = isCreating || isUpdating || isDeleting;

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<(typeof staff)[0] | null>(null);
  const [formData, setFormData] = useState<StaffFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof StaffFormData, string>>>({});

  // Delete confirmation state
  const [staffToDelete, setStaffToDelete] = useState<(typeof staff)[0] | null>(null);

  // =============================================================================
  // HANDLERS
  // =============================================================================

  const handleAddStaff = () => {
    setEditingStaff(null);
    setFormData(initialFormData);
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleEditStaff = (member: (typeof staff)[0]) => {
    setEditingStaff(member);
    setFormData({
      name: member.name,
      role: member.role || '',
      email: member.email || '',
      phone: member.phone || '',
      specialties: (member.specialties || []).join(', '),
      active: member.active,
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const validateForm = (): boolean => {
    const errors: Partial<Record<keyof StaffFormData, string>> = {};

    if (!formData.name.trim()) {
      errors.name = 'Name is required';
    }
    if (!formData.role.trim()) {
      errors.role = 'Role is required';
    }
    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Invalid email format';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveStaff = async () => {
    if (!validateForm()) return;

    const specialtiesArray = formData.specialties
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: formData.name.trim(),
      role: formData.role,
      email: formData.email.trim(),
      phone: formData.phone.trim() || undefined,
      specialties: specialtiesArray.length > 0 ? specialtiesArray : undefined,
      active: formData.active,
    };

    if (editingStaff) {
      await updateStaff(editingStaff.id, payload);
    } else {
      await createStaff(payload);
    }

    setIsModalOpen(false);
  };

  const handleDeleteConfirm = async () => {
    if (!staffToDelete) return;
    await deleteStaff(staffToDelete.id);
    setStaffToDelete(null);
  };

  const handleToggleActive = async (member: (typeof staff)[0]) => {
    await toggleStaffActive(member.id);
  };

  // =============================================================================
  // TABLE COLUMNS
  // =============================================================================

  const columns: Column<(typeof staff)[0]>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (member) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-medium text-gray-600">
              {member.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .toUpperCase()
                .slice(0, 2)}
            </span>
          </div>
          <span className="font-medium text-gray-900">{member.name}</span>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      cell: (member) => <span className="text-gray-600 capitalize">{member.role}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      cell: (member) => <span className="text-gray-600">{member.email}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (member) => (
        <Badge variant={member.active ? 'success' : 'default'} size="sm">
          {member.active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'specialties',
      header: 'Specialties',
      cell: (member) => {
        const specialties = member.specialties || [];
        if (specialties.length === 0) return <span className="text-gray-400">-</span>;
        return (
          <span className="text-sm text-gray-600">
            {specialties.length} {specialties.length === 1 ? 'specialty' : 'specialties'}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (member) => (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleEditStaff(member);
            }}
            title="Edit"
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
                d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10"
              />
            </svg>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleActive(member);
            }}
            title={member.active ? 'Deactivate' : 'Activate'}
          >
            {member.active ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4 text-orange-500"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-4 h-4 text-green-500"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setStaffToDelete(member);
            }}
            title="Delete"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-4 h-4 text-red-500"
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

  // =============================================================================
  // RENDER
  // =============================================================================

  return (
    <PageWrapper>
      <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
          <p className="text-gray-500 mt-1">Manage your team members</p>
        </div>
        <Button onClick={handleAddStaff}>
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
          Add Staff Member
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-4 bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <Input
            placeholder="Search by name or email..."
            value={filters.search || ''}
            onChange={(e) => updateFilters({ search: e.target.value })}
          />
        </div>
        <div className="w-40">
          <Select
            options={roleOptions}
            value={filters.role || ''}
            onChange={(value) => updateFilters({ role: value || undefined })}
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.status === 'active'}
            onChange={(e) => updateFilters({ status: e.target.checked ? 'active' : 'all' })}
            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className="text-sm text-gray-700">Active only</span>
        </label>
      </div>

      {/* DataTable */}
      {isLoading ? (
        <TableSkeleton />
      ) : staff.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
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
              d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
            />
          </svg>
          <h3 className="text-lg font-medium text-gray-900 mb-1">No staff members</h3>
          <p className="text-sm text-gray-500 mb-4">
            Get started by adding your first staff member.
          </p>
          <Button onClick={handleAddStaff}>Add Staff Member</Button>
        </div>
      ) : (
        <DataTable
          data={staff}
          columns={columns}
          keyExtractor={(member) => member.id}
          emptyMessage="No staff members match your filters."
        />
      )}

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStaff ? 'Edit Staff Member' : 'Add Staff Member'}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Name"
            placeholder="Full name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={formErrors.name}
            required
          />
          <Select
            label="Role"
            options={[
              { value: '', label: 'Select a role' },
              { value: 'admin', label: 'Admin' },
              { value: 'manager', label: 'Manager' },
              { value: 'staff', label: 'Staff' },
              { value: 'therapist', label: 'Therapist' },
              { value: 'receptionist', label: 'Receptionist' },
            ]}
            value={formData.role}
            onChange={(value) => setFormData({ ...formData, role: value })}
            error={formErrors.role}
            required
          />
          <Input
            label="Email"
            type="email"
            placeholder="email@example.com"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            error={formErrors.email}
            required
          />
          <Input
            label="Phone"
            type="tel"
            placeholder="+1 (555) 000-0000"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
          />
          <Input
            label="Specialties"
            placeholder="e.g. Massage, Physical Therapy, Chiropractic"
            value={formData.specialties}
            onChange={(e) => setFormData({ ...formData, specialties: e.target.value })}
            hint="Separate multiple specialties with commas"
          />
          {/* Specialties tags preview */}
          {formData.specialties.trim() && (
            <div className="flex flex-wrap gap-1">
              {formData.specialties
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .map((specialty, idx) => (
                  <Badge key={idx} variant="default" size="sm">
                    {specialty}
                  </Badge>
                ))}
            </div>
          )}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.active}
              onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Active</span>
          </label>
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200">
          <Button variant="outline" onClick={() => setIsModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSaveStaff} disabled={isMutating}>
            {isMutating ? 'Saving...' : editingStaff ? 'Save Changes' : 'Add Staff Member'}
          </Button>
        </div>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={!!staffToDelete}
        onClose={() => setStaffToDelete(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Staff Member"
        message={`Are you sure you want to delete ${staffToDelete?.name}? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={isMutating}
      />
      </div>
    </PageWrapper>
  );
}
