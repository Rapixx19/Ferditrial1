'use client';

import { useRealtimeStatus } from '@/lib/hooks';

// Compact badge version for header
export function ConnectionStatusBadge() {
  const { status } = useRealtimeStatus();

  if (status === 'connected') {
    return (
      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-50 border border-green-200">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 animate-ping" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
        </span>
        <span className="text-xs font-medium text-green-700">Live</span>
      </div>
    );
  }

  if (status === 'connecting') {
    return (
      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-50 border border-yellow-200">
        <span className="h-1.5 w-1.5 rounded-full bg-yellow-500 animate-pulse" />
        <span className="text-xs font-medium text-yellow-700">Connecting</span>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        <span className="text-xs font-medium text-red-700">Offline</span>
      </div>
    );
  }

  // Disconnected - show nothing or subtle indicator
  return null;
}
