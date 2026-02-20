'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useVapiNumbers, PhoneNumberStatus, PhoneProvider } from '@/lib/hooks/use-vapi-numbers';
import { formatDate } from '@/lib/utils';

export default function VapiNumbersPage() {
  const [statusFilter, setStatusFilter] = useState<PhoneNumberStatus | ''>('');
  const [providerFilter, setProviderFilter] = useState<PhoneProvider | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNumber, setSelectedNumber] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);

  const {
    phoneNumbers,
    stats,
    isLoading,
    error,
    assignNumber,
    releaseNumber,
  } = useVapiNumbers({
    status: statusFilter || undefined,
    provider: providerFilter || undefined,
    search: searchQuery || undefined,
  });

  const getStatusBadge = (status: PhoneNumberStatus) => {
    const config: Record<PhoneNumberStatus, { variant: 'success' | 'info' | 'warning'; label: string }> = {
      available: { variant: 'success', label: 'Available' },
      assigned: { variant: 'info', label: 'Assigned' },
      cooling_off: { variant: 'warning', label: 'Cooling Off' },
    };
    return <Badge variant={config[status].variant}>{config[status].label}</Badge>;
  };

  const getProviderBadge = (provider: PhoneProvider) => {
    const config: Record<PhoneProvider, { variant: 'primary' | 'default' | 'info'; label: string }> = {
      vapi: { variant: 'primary', label: 'VAPI' },
      twilio: { variant: 'info', label: 'Twilio' },
      vonage: { variant: 'default', label: 'Vonage' },
    };
    return <Badge variant={config[provider].variant}>{config[provider].label}</Badge>;
  };

  const handleRelease = async (phoneNumberId: string) => {
    if (confirm('Are you sure you want to release this phone number? It will enter a cooling-off period.')) {
      await releaseNumber(phoneNumberId);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">VAPI Numbers</h1>
          <p className="text-gray-500">Manage phone numbers across the platform</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-2" />
              <div className="h-8 bg-gray-200 rounded w-3/4" />
            </Card>
          ))}
        </div>
        <Card className="animate-pulse">
          <div className="h-64 bg-gray-200 rounded" />
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">VAPI Numbers</h1>
          <p className="text-gray-500">Manage phone numbers across the platform</p>
        </div>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">VAPI Numbers</h1>
        <p className="text-gray-500">Manage phone numbers across the platform</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-indigo-100 rounded-lg flex items-center justify-center">
              <PhoneIcon className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Numbers</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.total || 0}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-green-100 rounded-lg flex items-center justify-center">
              <CheckIcon className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Available</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.available || 0}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <LinkIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Assigned</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.assigned || 0}</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-yellow-100 rounded-lg flex items-center justify-center">
              <ClockIcon className="h-6 w-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">Cooling Off</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.coolingOff || 0}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
            <input
              type="text"
              placeholder="Search by phone number or tenant..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div className="w-full md:w-48">
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as PhoneNumberStatus | '')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">All Statuses</option>
              <option value="available">Available</option>
              <option value="assigned">Assigned</option>
              <option value="cooling_off">Cooling Off</option>
            </select>
          </div>
          <div className="w-full md:w-48">
            <label className="block text-sm font-medium text-gray-700 mb-1">Provider</label>
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value as PhoneProvider | '')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">All Providers</option>
              <option value="vapi">VAPI</option>
              <option value="twilio">Twilio</option>
              <option value="vonage">Vonage</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Phone Numbers Table */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Phone Number</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Provider</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Status</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Assigned To</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Assigned Date</th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {phoneNumbers.map((phone) => (
                <tr key={phone.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <span className="font-mono text-sm">{phone.phoneNumber}</span>
                  </td>
                  <td className="py-3 px-4">{getProviderBadge(phone.provider)}</td>
                  <td className="py-3 px-4">{getStatusBadge(phone.status)}</td>
                  <td className="py-3 px-4">
                    {phone.tenantName ? (
                      <span className="text-sm text-gray-900">{phone.tenantName}</span>
                    ) : (
                      <span className="text-sm text-gray-400">-</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {phone.assignedAt ? (
                      <span className="text-sm text-gray-600">{formatDate(phone.assignedAt)}</span>
                    ) : phone.coolingOffUntil ? (
                      <span className="text-sm text-yellow-600">
                        Until {formatDate(phone.coolingOffUntil)}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400">-</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex gap-2">
                      {phone.status === 'available' && (
                        <button
                          onClick={() => {
                            setSelectedNumber(phone.id);
                            setShowAssignModal(true);
                          }}
                          className="text-sm text-indigo-600 hover:text-indigo-800"
                        >
                          Assign
                        </button>
                      )}
                      {phone.status === 'assigned' && (
                        <button
                          onClick={() => handleRelease(phone.id)}
                          className="text-sm text-red-600 hover:text-red-800"
                        >
                          Release
                        </button>
                      )}
                      <button className="text-sm text-gray-600 hover:text-gray-800">
                        History
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {phoneNumbers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">
                    No phone numbers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Assign Modal */}
      {showAssignModal && (
        <AssignModal
          phoneNumberId={selectedNumber!}
          onClose={() => {
            setShowAssignModal(false);
            setSelectedNumber(null);
          }}
          onAssign={assignNumber}
        />
      )}
    </div>
  );
}

function AssignModal({
  phoneNumberId,
  onClose,
  onAssign,
}: {
  phoneNumberId: string;
  onClose: () => void;
  onAssign: (phoneNumberId: string, tenantId: string) => Promise<boolean>;
}) {
  const [tenantId, setTenantId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;

    setIsSubmitting(true);
    const success = await onAssign(phoneNumberId, tenantId);
    setIsSubmitting(false);

    if (success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-md p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Assign Phone Number</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tenant ID
            </label>
            <input
              type="text"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              placeholder="Enter tenant ID..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              required
            />
            <p className="mt-1 text-xs text-gray-500">
              Enter the ID of the tenant to assign this number to
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !tenantId}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Assigning...' : 'Assign'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Icons
function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
  );
}

function LinkIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}
