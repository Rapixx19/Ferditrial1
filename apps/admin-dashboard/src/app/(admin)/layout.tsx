'use client';

import { useRequireAdminAuth } from '@/lib/hooks/use-admin-auth';
import { AdminLayout } from '@/components/layout/admin-layout';

export default function AdminGroupLayout({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useRequireAdminAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <AdminLayout>{children}</AdminLayout>;
}
