'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Modal } from '@/components/ui/modal';
import {
  useAdminUsers,
  PLATFORM_ROLES,
  TENANT_ROLES,
  ALL_ROLES,
  type CreateUserInput,
} from '@/lib/hooks/use-admin-users';
import { formatRelativeTime } from '@/lib/utils';

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState<CreateUserInput>({
    email: '',
    password: '',
    role: 'staff_viewer',
    name: '',
    tenantId: '',
  });
  const [isCreating, setIsCreating] = useState(false);

  const { users, meta, isLoading, createUser, deactivateUser, activateUser } = useAdminUsers({
    page,
    limit: 10,
    search,
    role,
  });

  const handleDeactivate = async (id: string) => {
    if (confirm('Are you sure you want to deactivate this user?')) {
      await deactivateUser(id);
    }
  };

  const handleActivate = async (id: string) => {
    await activateUser(id);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    try {
      await createUser({
        ...createForm,
        tenantId: createForm.tenantId || undefined,
      });
      setShowCreateModal(false);
      setCreateForm({ email: '', password: '', role: 'staff_viewer', name: '', tenantId: '' });
    } catch {
      // Error handled in hook
    } finally {
      setIsCreating(false);
    }
  };

  const isPlatformRole = (roleValue: string) =>
    PLATFORM_ROLES.some((r) => r.value === roleValue);

  const selectedRoleInfo = ALL_ROLES.find((r) => r.value === createForm.role);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users</h1>
          <p className="text-gray-500">Manage all users across the platform</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          + Create User
        </Button>
      </div>

      {/* Create User Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New User"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email *
            </label>
            <Input
              type="email"
              required
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              placeholder="user@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Name
            </label>
            <Input
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              placeholder="John Doe"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password *
            </label>
            <Input
              type="password"
              required
              minLength={8}
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              placeholder="Min 8 chars, uppercase, lowercase, number"
            />
            <p className="text-xs text-gray-500 mt-1">
              Must contain uppercase, lowercase, number, and special character
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Role *
            </label>
            <Select
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
              options={[
                { value: '', label: '-- Select Role --', disabled: true },
                { value: 'divider-platform', label: '── Platform Roles ──', disabled: true },
                ...PLATFORM_ROLES.map((r) => ({
                  value: r.value,
                  label: `${r.label} (Level ${r.level})`,
                })),
                { value: 'divider-tenant', label: '── Tenant Roles ──', disabled: true },
                ...TENANT_ROLES.map((r) => ({
                  value: r.value,
                  label: `${r.label} (Level ${r.level})`,
                })),
              ]}
            />
            {selectedRoleInfo && (
              <p className="text-xs text-gray-500 mt-1">{selectedRoleInfo.description}</p>
            )}
          </div>

          {!isPlatformRole(createForm.role) && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tenant ID *
              </label>
              <Input
                required={!isPlatformRole(createForm.role)}
                value={createForm.tenantId}
                onChange={(e) => setCreateForm({ ...createForm, tenantId: e.target.value })}
                placeholder="Tenant UUID"
              />
              <p className="text-xs text-gray-500 mt-1">
                Required for tenant roles. Get from Tenants page.
              </p>
            </div>
          )}

          {isPlatformRole(createForm.role) && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
              <p className="text-sm text-yellow-800">
                <strong>Platform Role:</strong> This user will have access across all tenants.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating}>
              {isCreating ? 'Creating...' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Filters */}
      <Card>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Search by name, email, or tenant..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Roles' },
              { value: 'divider-platform', label: '── Platform ──', disabled: true },
              ...PLATFORM_ROLES.map((r) => ({ value: r.value, label: r.label })),
              { value: 'divider-tenant', label: '── Tenant ──', disabled: true },
              ...TENANT_ROLES.map((r) => ({ value: r.value, label: r.label })),
            ]}
          />
        </div>
      </Card>

      {/* Users Table */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">User</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Role</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Tenant</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">MFA</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Last Login</th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center">
                    <div className="flex justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600" />
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-500">
                    No users found
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium text-gray-900">{user.name}</p>
                        <p className="text-sm text-gray-500">{user.email}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={user.role} />
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {user.tenantName || <span className="text-gray-400">-</span>}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={user.active ? 'success' : 'danger'}>
                        {user.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      {user.mfaEnabled ? (
                        <Badge variant="success" size="sm">Enabled</Badge>
                      ) : (
                        <Badge variant="default" size="sm">Disabled</Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {user.lastLogin ? formatRelativeTime(user.lastLogin) : 'Never'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex justify-end gap-2">
                        {user.active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleDeactivate(user.id)}
                          >
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-green-600 hover:text-green-700 hover:bg-green-50"
                            onClick={() => handleActivate(user.id)}
                          >
                            Activate
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              Showing {(page - 1) * meta.limit + 1} to {Math.min(page * meta.limit, meta.total)} of {meta.total}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={page === meta.totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
