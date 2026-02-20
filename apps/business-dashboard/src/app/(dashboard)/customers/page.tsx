'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PageWrapper } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { DataTable, Column } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { useCustomers, useDebounce, toast } from '@/lib/hooks';
import { getCustomerErrorMessage } from '@/lib/error-utils';
import type { CustomerWithDetails, CustomersFilterState } from '@/lib/hooks';

export default function CustomersPage() {
  const router = useRouter();

  const {
    customers,
    stats,
    allTags,
    page,
    total,
    totalPages,
    setPage,
    filters,
    updateFilters,
    resetFilters,
    isLoading,
    error,
    createCustomer,
    deleteCustomer,
    toggleVip,
  } = useCustomers({ initialLimit: 10 });

  // Debounced search
  const [searchInput, setSearchInput] = useState(filters.search);
  const debouncedSearch = useDebounce(searchInput, 300);

  useEffect(() => {
    if (debouncedSearch !== filters.search) {
      updateFilters({ search: debouncedSearch });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Create customer modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', tags: '' });
  const [isSaving, setIsSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<CustomerWithDetails | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Tag filter options
  const tagFilterOptions = useMemo(() => {
    return [
      { value: '', label: 'All Tags' },
      ...allTags.map((tag) => ({ value: tag, label: tag })),
    ];
  }, [allTags]);

  const handleCreateCustomer = async () => {
    if (!formData.name.trim() && !formData.email.trim() && !formData.phone.trim()) {
      toast.error('Validation Error', 'At least one of name, email, or phone is required.');
      return;
    }

    setIsSaving(true);
    try {
      const tags = formData.tags
        .split(',')
        .map((t) => t.trim())
        .filter((t) => t);
      await createCustomer({
        name: formData.name || undefined,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        tags,
      });
      toast.success('Customer Created', 'The customer has been added successfully.');
      setIsCreateOpen(false);
      setFormData({ name: '', email: '', phone: '', tags: '' });
    } catch {
      toast.error('Error', 'Failed to create customer. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = (customer: CustomerWithDetails, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTarget(customer);
  };

  const handleDeleteConfirmed = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteCustomer(deleteTarget.id);
      toast.success('Customer Deleted', `${deleteTarget.displayName} has been removed.`);
      setDeleteTarget(null);
    } catch (err) {
      const errorMessage = getCustomerErrorMessage(err, 'delete');
      toast.error('Error', errorMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleVip = async (customer: CustomerWithDetails, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await toggleVip(customer.id);
      toast.success(
        customer.vip ? 'VIP Removed' : 'VIP Added',
        `${customer.displayName} has been ${customer.vip ? 'removed from' : 'marked as'} VIP.`,
      );
    } catch {
      toast.error('Error', 'Failed to update VIP status.');
    }
  };

  const formatLastContact = (dateString: string | null) => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const columns: Column<CustomerWithDetails>[] = [
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      cell: (customer) => (
        <div>
          <p className="font-medium text-gray-900">{customer.displayName}</p>
          {customer.email && <p className="text-sm text-gray-500">{customer.email}</p>}
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      cell: (customer) => <span className="text-gray-600">{customer.email || '-'}</span>,
    },
    {
      key: 'phone',
      header: 'Phone',
      cell: (customer) => <span className="text-gray-600">{customer.phone || '-'}</span>,
    },
    {
      key: 'tags',
      header: 'Tags',
      cell: (customer) => (
        <div className="flex flex-wrap gap-1">
          {customer.tags.length === 0 && <span className="text-gray-400 text-sm">No tags</span>}
          {customer.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="default" size="sm">
              {tag}
            </Badge>
          ))}
          {customer.tags.length > 3 && (
            <Badge variant="default" size="sm">
              +{customer.tags.length - 3}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'vip',
      header: 'VIP',
      cell: (customer) => (
        <button
          onClick={(e) => handleToggleVip(customer, e)}
          className="focus:outline-none"
          title={customer.vip ? 'Remove VIP' : 'Mark as VIP'}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill={customer.vip ? 'currentColor' : 'none'}
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className={`w-5 h-5 ${customer.vip ? 'text-yellow-500' : 'text-gray-300 hover:text-yellow-400'}`}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
            />
          </svg>
        </button>
      ),
    },
    {
      key: 'lastContact',
      header: 'Last Contact',
      sortable: true,
      cell: (customer) => (
        <span className="text-gray-500 text-sm">{formatLastContact(customer.updatedAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (customer) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/customers/${customer.id}`);
            }}
            title="View"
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
                d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.64 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.64 0-8.573-3.007-9.963-7.178z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => handleDeleteClick(customer, e)}
            aria-label={`Delete ${customer.displayName}`}
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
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

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Guests</h1>
            <p className="text-gray-500 mt-1">Manage your guest database</p>
          </div>
          <Button onClick={() => setIsCreateOpen(true)}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-5 h-5 mr-1"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Guest
          </Button>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
            {error.message}
          </div>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoading ? (
            <>
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-white rounded-lg border border-gray-200 p-4">
                  <div className="animate-pulse">
                    <div className="h-4 w-20 bg-gray-200 rounded mb-2" />
                    <div className="h-8 w-12 bg-gray-200 rounded" />
                  </div>
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">Total Guests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.total}</p>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">VIP Guests</p>
                <p className="text-2xl font-semibold text-yellow-600">{stats.vip}</p>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">New This Month</p>
                <p className="text-2xl font-semibold text-green-600">{stats.newThisMonth}</p>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">Active Conversations</p>
                <p className="text-2xl font-semibold text-purple-600">
                  {stats.activeConversations}
                </p>
              </div>
            </>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search by name, email, or phone..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            <div className="w-36">
              <Select
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'vip', label: 'VIP' },
                  { value: 'regular', label: 'Regular' },
                ]}
                value={filters.vip}
                onChange={(value) => updateFilters({ vip: value as CustomersFilterState['vip'] })}
              />
            </div>
            {allTags.length > 0 && (
              <div className="w-40">
                <Select
                  options={tagFilterOptions}
                  value={filters.tags[0] || ''}
                  onChange={(value) => updateFilters({ tags: value ? [value] : [] })}
                />
              </div>
            )}
            {(filters.search || filters.vip !== 'all' || filters.tags.length > 0) && (
              <Button variant="ghost" onClick={resetFilters}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Data table */}
        {isLoading ? (
          <div className="bg-white rounded-lg border border-gray-200 p-8">
            <div className="animate-pulse space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex gap-4">
                  <div className="h-4 w-1/4 bg-gray-200 rounded" />
                  <div className="h-4 w-1/4 bg-gray-200 rounded" />
                  <div className="h-4 w-1/6 bg-gray-200 rounded" />
                  <div className="h-4 w-1/6 bg-gray-200 rounded" />
                </div>
              ))}
            </div>
          </div>
        ) : customers.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
            <EmptyState
              icon={
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-8 h-8"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                  />
                </svg>
              }
              title="No guests yet"
              description="Add your first customer to start building your client list."
              action={{
                label: 'Add Guest',
                onClick: () => setIsCreateOpen(true),
              }}
            />
          </div>
        ) : (
          <DataTable
            data={customers}
            columns={columns}
            keyExtractor={(customer) => customer.id}
            onRowClick={(customer) => router.push(`/customers/${customer.id}`)}
            isLoading={isLoading}
            emptyMessage="No guests found."
            pagination={{
              page,
              limit: 10,
              total,
              totalPages,
              onPageChange: setPage,
            }}
          />
        )}

        {/* Pagination controls */}
        {!isLoading && customers.length > 0 && totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">
              Showing {(page - 1) * 10 + 1} to {Math.min(page * 10, total)} of {total} customers
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page <= 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}

        {/* Create customer modal */}
        <Modal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          title="Add New Customer"
          description="Enter the customer details below."
          size="lg"
        >
          <div className="space-y-4">
            <Input
              label="Name"
              placeholder="Enter customer name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              placeholder="Enter email address"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />
            <Input
              label="Phone"
              type="tel"
              placeholder="Enter phone number"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
            <Input
              label="Tags"
              placeholder="Enter tags separated by commas"
              value={formData.tags}
              onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
              hint="e.g., Premium, Loyal, Enterprise"
            />
          </div>
          <ModalFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateCustomer} isLoading={isSaving}>
              Add Guest
            </Button>
          </ModalFooter>
        </Modal>

        {/* Delete confirmation dialog */}
        <ConfirmationDialog
          isOpen={deleteTarget !== null}
          onClose={() => setDeleteTarget(null)}
          title="Delete Customer"
          message={`Are you sure you want to delete ${deleteTarget?.displayName}?`}
          description="This action cannot be undone. All associated data will be permanently removed."
          confirmText="Delete"
          cancelText="Cancel"
          variant="danger"
          onConfirm={handleDeleteConfirmed}
          isLoading={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}
