'use client';

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalFooter } from '@/components/ui/modal';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { DataTable, Column } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { PageWrapper } from '@/components/layout';
import { AudioPlayer } from '@/components/ui/audio-player';
import { useCalls, useCallDetail } from '@/lib/hooks';
import { useRealtime, useCallEvents, CallEventData } from '@/lib/hooks/use-realtime';
import type { CallWithDetails, CallsFilterState, TranscriptMessage } from '@/lib/hooks';

function formatDuration(seconds: number | null): string {
  if (!seconds || seconds === 0) return '0m 0s';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  if (diffDays === 0) return `Today, ${timeStr}`;
  if (diffDays === 1) return `Yesterday, ${timeStr}`;
  if (diffDays < 7) return `${diffDays}d ago, ${timeStr}`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + `, ${timeStr}`;
}

function CallDetailModal({ callId, onClose }: { callId: string; onClose: () => void }) {
  const { call, transcript, isLoading } = useCallDetail(callId);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-6 w-48 bg-gray-200 rounded" />
        <div className="h-20 w-full bg-gray-200 rounded" />
        <div className="h-32 w-full bg-gray-200 rounded" />
      </div>
    );
  }

  if (!call) {
    return <p className="text-center text-gray-500 py-8">Call not found.</p>;
  }

  return (
    <div className="space-y-6">
      {/* Call info header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            {call.customer?.name || 'Unknown Caller'}
          </h3>
          <p className="text-gray-500">{call.phoneNumber}</p>
        </div>
        <Badge
          variant={
            call.status === 'completed'
              ? 'success'
              : call.status === 'missed'
                ? 'danger'
                : 'warning'
          }
        >
          {call.status}
        </Badge>
      </div>

      {/* Metadata grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
        <div>
          <p className="text-xs text-gray-500 uppercase">Direction</p>
          <p className="font-medium capitalize">{call.direction || 'Unknown'}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 uppercase">Duration</p>
          <p className="font-medium">{formatDuration(call.durationSeconds)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 uppercase">Sentiment</p>
          {call.sentiment ? (
            <Badge
              variant={
                call.sentiment === 'positive'
                  ? 'success'
                  : call.sentiment === 'negative'
                    ? 'danger'
                    : 'default'
              }
              size="sm"
            >
              {call.sentiment}
            </Badge>
          ) : (
            <span className="text-gray-400">-</span>
          )}
        </div>
        <div>
          <p className="text-xs text-gray-500 uppercase">Cost</p>
          <p className="font-medium">{call.vapiCost ? `$${call.vapiCost.toFixed(2)}` : '-'}</p>
        </div>
      </div>

      {/* Call Recording */}
      {call.recordingUrl && (
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-2">Call Recording</h4>
          <AudioPlayer src={call.recordingUrl} title="Listen to recording" />
        </div>
      )}

      {/* Customer info */}
      {call.customer && (
        <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
          <p className="text-sm font-medium text-blue-800">Customer</p>
          <p className="text-blue-700">{call.customer.name}</p>
          {call.customer.email && <p className="text-sm text-blue-600">{call.customer.email}</p>}
          {call.customer.phone && <p className="text-sm text-blue-600">{call.customer.phone}</p>}
        </div>
      )}

      {/* AI Summary */}
      {call.vapiSummary && (
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-2">AI Summary</h4>
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
            <p className="text-gray-700">{call.vapiSummary}</p>
          </div>
        </div>
      )}

      {/* Transcript */}
      <div>
        <h4 className="text-sm font-medium text-gray-700 mb-2">Transcript</h4>
        {transcript.length === 0 ? (
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 text-center text-gray-500">
            No transcript available
          </div>
        ) : (
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 max-h-64 overflow-y-auto space-y-3">
            {transcript.map((msg: TranscriptMessage, idx: number) => (
              <div
                key={idx}
                className={`flex gap-3 ${msg.role === 'assistant' ? '' : 'flex-row-reverse'}`}
              >
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 ${
                    msg.role === 'assistant'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {msg.role === 'assistant' ? 'AI' : 'C'}
                </div>
                <div
                  className={`max-w-[80%] p-3 rounded-lg text-sm ${
                    msg.role === 'assistant'
                      ? 'bg-blue-50 text-gray-800'
                      : 'bg-white border border-gray-200 text-gray-800'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ModalFooter>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </div>
  );
}

// Live call indicator component with pulsing animation
function LiveIndicator({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
      </span>
      {label && <span className="text-xs font-medium text-green-600">{label}</span>}
    </span>
  );
}

export default function CallsPage() {
  const {
    calls,
    stats,
    page,
    totalPages,
    setPage,
    filters,
    updateFilters,
    isLoading,
    error,
    refresh,
  } = useCalls();

  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);

  // Track live calls (in progress)
  const [liveCalls, setLiveCalls] = useState<Map<string, CallEventData>>(new Map());

  // Track recently updated calls for visual feedback
  const [recentlyUpdated, setRecentlyUpdated] = useState<Set<string>>(new Set());

  // Realtime connection status
  const { isConnected } = useRealtime();

  // Handle call events from WebSocket
  const handleCallStarted = useCallback(
    (data: CallEventData) => {
      setLiveCalls((prev) => {
        const next = new Map(prev);
        next.set(data.callId, data);
        return next;
      });
      // Refresh the calls list to show the new call
      refresh();
    },
    [refresh],
  );

  const handleCallEnded = useCallback(
    (data: CallEventData) => {
      setLiveCalls((prev) => {
        const next = new Map(prev);
        next.delete(data.callId);
        return next;
      });
      // Mark as recently updated for visual feedback
      setRecentlyUpdated((prev) => new Set(prev).add(data.callId));
      setTimeout(() => {
        setRecentlyUpdated((prev) => {
          const next = new Set(prev);
          next.delete(data.callId);
          return next;
        });
      }, 3000);
      // Refresh to get updated call data
      refresh();
    },
    [refresh],
  );

  const handleCallUpdated = useCallback((data: CallEventData) => {
    // Mark as recently updated for visual feedback
    setRecentlyUpdated((prev) => new Set(prev).add(data.callId));
    setTimeout(() => {
      setRecentlyUpdated((prev) => {
        const next = new Set(prev);
        next.delete(data.callId);
        return next;
      });
    }, 3000);
    // Update live call data if it's an active call
    setLiveCalls((prev) => {
      if (prev.has(data.callId)) {
        const next = new Map(prev);
        next.set(data.callId, data);
        return next;
      }
      return prev;
    });
  }, []);

  // Subscribe to call events
  useCallEvents(
    {
      onStarted: handleCallStarted,
      onEnded: handleCallEnded,
      onUpdated: handleCallUpdated,
    },
    [handleCallStarted, handleCallEnded, handleCallUpdated],
  );

  const columns: Column<CallWithDetails>[] = [
    {
      key: 'status_indicator',
      header: '',
      cell: (call) => {
        const isLive = liveCalls.has(call.id);
        const wasUpdated = recentlyUpdated.has(call.id);

        if (isLive) {
          return <LiveIndicator />;
        }
        if (wasUpdated) {
          return (
            <span className="relative flex h-2 w-2">
              <span className="animate-pulse inline-flex h-full w-full rounded-full bg-blue-400" />
            </span>
          );
        }
        return null;
      },
    },
    {
      key: 'createdAt',
      header: 'Date/Time',
      sortable: true,
      cell: (call) => {
        const isLive = liveCalls.has(call.id);
        return (
          <span className={`text-sm ${isLive ? 'text-green-600 font-medium' : 'text-gray-600'}`}>
            {isLive ? 'Now' : formatDateTime(call.createdAt)}
          </span>
        );
      },
    },
    {
      key: 'phone',
      header: 'Phone Number',
      cell: (call) => {
        const isLive = liveCalls.has(call.id);
        const wasUpdated = recentlyUpdated.has(call.id);
        return (
          <span
            className={`font-mono text-sm ${isLive ? 'text-green-700 font-medium' : wasUpdated ? 'text-blue-700' : 'text-gray-900'}`}
          >
            {call.phoneNumber}
          </span>
        );
      },
    },
    {
      key: 'direction',
      header: 'Direction',
      cell: (call) => (
        <Badge variant={call.direction === 'inbound' ? 'info' : 'success'} size="sm">
          {call.direction === 'inbound' ? 'Inbound' : 'Outbound'}
        </Badge>
      ),
    },
    {
      key: 'duration',
      header: 'Duration',
      sortable: true,
      cell: (call) => {
        const isLive = liveCalls.has(call.id);
        if (isLive) {
          return (
            <span className="inline-flex items-center gap-1.5 text-green-600 text-sm font-medium">
              <LiveIndicator />
              In Progress
            </span>
          );
        }
        return (
          <span className="text-gray-600 text-sm">{formatDuration(call.durationSeconds)}</span>
        );
      },
    },
    {
      key: 'outcome',
      header: 'Outcome',
      cell: (call) => {
        const isLive = liveCalls.has(call.id);
        if (isLive) {
          return (
            <Badge variant="info" size="sm" className="animate-pulse">
              Active
            </Badge>
          );
        }
        const variant =
          call.status === 'completed'
            ? 'success'
            : call.status === 'missed'
              ? 'danger'
              : call.status === 'voicemail'
                ? 'warning'
                : 'default';
        return (
          <Badge variant={variant} size="sm">
            {call.status}
          </Badge>
        );
      },
    },
    {
      key: 'intent',
      header: 'Intent',
      cell: (call) => (
        <span className="text-gray-600 text-sm capitalize">
          {call.intent?.replace(/_/g, ' ') || '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (call) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedCallId(call.id);
          }}
          title="View Details"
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
      ),
    },
  ];

  // Count of active live calls
  const liveCallsCount = liveCalls.size;

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">Calls</h1>
              {isConnected && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-50 border border-green-200">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
                  </span>
                  <span className="text-xs font-medium text-green-700">Live</span>
                </span>
              )}
            </div>
            <p className="text-gray-500 mt-1">View and analyze AI voice calls</p>
          </div>
          {liveCallsCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg">
              <LiveIndicator />
              <span className="text-sm font-medium text-blue-700">
                {liveCallsCount} active call{liveCallsCount !== 1 ? 's' : ''} in progress
              </span>
            </div>
          )}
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
                    <div className="h-8 w-16 bg-gray-200 rounded" />
                  </div>
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">Total Calls</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.total}</p>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">Avg Duration</p>
                <p className="text-2xl font-semibold text-purple-600">
                  {formatDuration(stats.avgDuration)}
                </p>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">Completed %</p>
                <p className="text-2xl font-semibold text-green-600">{stats.completedPercent}%</p>
              </div>
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <p className="text-sm text-gray-500">Missed Calls</p>
                <p className="text-2xl font-semibold text-red-600">{stats.missed}</p>
              </div>
            </>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search by name or phone..."
              value={filters.search}
              onChange={(e) => updateFilters({ search: e.target.value })}
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            <div className="w-36">
              <Select
                options={[
                  { value: 'all', label: 'All Directions' },
                  { value: 'inbound', label: 'Inbound' },
                  { value: 'outbound', label: 'Outbound' },
                ]}
                value={filters.direction}
                onChange={(value) =>
                  updateFilters({ direction: value as CallsFilterState['direction'] })
                }
              />
            </div>
            <div className="w-36">
              <Select
                options={[
                  { value: 'all', label: 'All Outcomes' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'missed', label: 'Missed' },
                  { value: 'voicemail', label: 'Voicemail' },
                ]}
                value={filters.status}
                onChange={(value) => updateFilters({ status: value as CallsFilterState['status'] })}
              />
            </div>
          </div>
        </div>

        {/* Data table */}
        {isLoading ? (
          <div className="bg-white rounded-lg border border-gray-200 p-8">
            <div className="animate-pulse space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex gap-4">
                  <div className="h-4 w-1/5 bg-gray-200 rounded" />
                  <div className="h-4 w-1/5 bg-gray-200 rounded" />
                  <div className="h-4 w-1/6 bg-gray-200 rounded" />
                  <div className="h-4 w-1/6 bg-gray-200 rounded" />
                  <div className="h-4 w-1/6 bg-gray-200 rounded" />
                </div>
              ))}
            </div>
          </div>
        ) : calls.length === 0 ? (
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
                    d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
                  />
                </svg>
              }
              title="No call history"
              description="Your AI receptionist's call history will appear here once calls start coming in."
            />
          </div>
        ) : (
          <DataTable
            data={calls}
            columns={columns}
            keyExtractor={(call) => call.id}
            onRowClick={(call) => setSelectedCallId(call.id)}
            emptyMessage="No calls match your filters."
            pagination={{
              page,
              limit: 10,
              total: calls.length,
              totalPages,
              onPageChange: setPage,
            }}
          />
        )}

        {/* Call detail modal */}
        <Modal
          isOpen={!!selectedCallId}
          onClose={() => setSelectedCallId(null)}
          title="Call Details"
          size="lg"
        >
          {selectedCallId && (
            <CallDetailModal callId={selectedCallId} onClose={() => setSelectedCallId(null)} />
          )}
        </Modal>
      </div>
    </PageWrapper>
  );
}
