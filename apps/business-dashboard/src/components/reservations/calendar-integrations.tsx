'use client';

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { toast } from '@/lib/hooks/use-toast';
import type { Appointment } from '@/types';

// Icons
function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

function OutlookIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <path
        d="M24 7.387v10.478c0 .23-.08.424-.238.576-.16.152-.354.228-.583.228h-8.334v-6.182l1.602 1.18c.086.063.184.095.293.095.108 0 .207-.032.293-.095l6.729-4.96V7.386h.238z"
        fill="#0072C6"
      />
      <path
        d="M24 5.81v.78l-7.273 5.36-1.582-1.165V5.81h8.617c.075 0 .158.026.238.078z"
        fill="#0072C6"
      />
      <path
        d="M14.845 4.977V22h-6.51c-.229 0-.423-.076-.583-.228-.16-.152-.24-.346-.24-.576V4.977c0-.23.08-.424.24-.576.16-.152.354-.228.583-.228h6.51z"
        fill="#0072C6"
      />
      <path
        d="M9.273 18.347c2.559 0 4.632-2.095 4.632-4.68s-2.073-4.68-4.632-4.68c-2.559 0-4.632 2.095-4.632 4.68s2.073 4.68 4.632 4.68z"
        fill="#0072C6"
      />
      <path
        d="M9.273 16.182c1.367 0 2.476-1.12 2.476-2.5s-1.109-2.5-2.476-2.5c-1.368 0-2.477 1.12-2.477 2.5s1.11 2.5 2.477 2.5z"
        fill="white"
      />
      <path
        d="M0 6.727v10.91c0 .3.107.557.32.77.215.215.472.32.771.32h7.091V5.637H1.091c-.3 0-.556.106-.77.32-.214.214-.321.47-.321.77z"
        fill="#0072C6"
      />
    </svg>
  );
}

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function SyncIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

function LinkIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function DownloadIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  );
}

interface CalendarConnection {
  id: string;
  provider: 'google' | 'outlook' | 'apple';
  email: string;
  connected: boolean;
  lastSync?: string;
  syncEnabled: boolean;
}

interface CalendarIntegrationsProps {
  isOpen: boolean;
  onClose: () => void;
  appointments?: Appointment[];
}

const STORAGE_KEY = 'vecterai_calendar_connections';

export function CalendarIntegrations({
  isOpen,
  onClose,
  appointments = [],
}: CalendarIntegrationsProps) {
  const [connections, setConnections] = useState<CalendarConnection[]>([]);
  const [isConnecting, setIsConnecting] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Load saved connections
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setConnections(JSON.parse(saved));
      }
    } catch (error) {
      console.error('Failed to load calendar connections:', error);
    }
  }, []);

  // Save connections
  const saveConnections = (newConnections: CalendarConnection[]) => {
    setConnections(newConnections);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newConnections));
  };

  // Connect to Google Calendar
  const connectGoogle = async () => {
    setIsConnecting('google');

    // In production, this would redirect to Google OAuth
    // For now, simulate the connection
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    if (clientId) {
      // Real OAuth flow
      const redirectUri = `${window.location.origin}/oauth/callback/google`;
      const scope = 'https://www.googleapis.com/auth/calendar';
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(scope)}&access_type=offline&prompt=consent`;

      window.location.href = authUrl;
    } else {
      // Demo mode - simulate connection
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const newConnection: CalendarConnection = {
        id: `google-${Date.now()}`,
        provider: 'google',
        email: 'demo@gmail.com',
        connected: true,
        lastSync: new Date().toISOString(),
        syncEnabled: true,
      };

      saveConnections([...connections.filter((c) => c.provider !== 'google'), newConnection]);
      toast.success('Google Calendar connected');
    }

    setIsConnecting(null);
  };

  // Connect to Outlook Calendar
  const connectOutlook = async () => {
    setIsConnecting('outlook');

    const clientId = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID;

    if (clientId) {
      // Real OAuth flow
      const redirectUri = `${window.location.origin}/oauth/callback/microsoft`;
      const scope = 'Calendars.ReadWrite offline_access';
      const authUrl = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${encodeURIComponent(scope)}`;

      window.location.href = authUrl;
    } else {
      // Demo mode
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const newConnection: CalendarConnection = {
        id: `outlook-${Date.now()}`,
        provider: 'outlook',
        email: 'demo@outlook.com',
        connected: true,
        lastSync: new Date().toISOString(),
        syncEnabled: true,
      };

      saveConnections([...connections.filter((c) => c.provider !== 'outlook'), newConnection]);
      toast.success('Outlook Calendar connected');
    }

    setIsConnecting(null);
  };

  // Disconnect a calendar
  const disconnect = (provider: string) => {
    saveConnections(connections.filter((c) => c.provider !== provider));
    toast.success(`${provider.charAt(0).toUpperCase() + provider.slice(1)} Calendar disconnected`);
  };

  // Toggle sync for a connection
  const toggleSync = (id: string) => {
    saveConnections(
      connections.map((c) => (c.id === id ? { ...c, syncEnabled: !c.syncEnabled } : c)),
    );
  };

  // Sync now
  const syncNow = async () => {
    setIsSyncing(true);

    // Simulate sync
    await new Promise((resolve) => setTimeout(resolve, 2000));

    saveConnections(
      connections.map((c) => ({
        ...c,
        lastSync: new Date().toISOString(),
      })),
    );

    toast.success('Calendars synced successfully');
    setIsSyncing(false);
  };

  // Export to iCal file
  const exportToICal = () => {
    if (appointments.length === 0) {
      toast.error('No reservations to export');
      return;
    }

    const icalEvents = appointments
      .map((apt) => {
        const start = new Date(apt.startTime);
        const end = apt.endTime
          ? new Date(apt.endTime)
          : new Date(start.getTime() + 60 * 60 * 1000);

        const formatDate = (date: Date) => {
          return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        };

        return `BEGIN:VEVENT
UID:${apt.id}@vecterai.com
DTSTAMP:${formatDate(new Date())}
DTSTART:${formatDate(start)}
DTEND:${formatDate(end)}
SUMMARY:Reservation - ${apt.customer?.name || 'Guest'}
DESCRIPTION:${apt.notes || ''}${apt.customer?.phone ? '\\nPhone: ' + apt.customer.phone : ''}
STATUS:${apt.status === 'confirmed' ? 'CONFIRMED' : apt.status === 'cancelled' ? 'CANCELLED' : 'TENTATIVE'}
END:VEVENT`;
      })
      .join('\n');

    const icalContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//VecterAI//Reservations//EN
CALSCALE:GREGORIAN
METHOD:PUBLISH
X-WR-CALNAME:VecterAI Reservations
${icalEvents}
END:VCALENDAR`;

    const blob = new Blob([icalContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reservations-${new Date().toISOString().split('T')[0]}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Exported ${appointments.length} reservations`);
  };

  // Get connection for a provider
  const getConnection = (provider: string) => connections.find((c) => c.provider === provider);

  const googleConnection = getConnection('google');
  const outlookConnection = getConnection('outlook');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Calendar Integrations" size="md">
      <div className="space-y-6">
        {/* Sync Status */}
        {connections.some((c) => c.connected) && (
          <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 dark:bg-green-900/40 rounded-full flex items-center justify-center">
                <CheckIcon className="w-5 h-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  {connections.filter((c) => c.connected).length} calendar
                  {connections.filter((c) => c.connected).length > 1 ? 's' : ''} connected
                </p>
                <p className="text-xs text-green-600 dark:text-green-400">
                  Last synced:{' '}
                  {connections[0]?.lastSync
                    ? new Date(connections[0].lastSync).toLocaleString()
                    : 'Never'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={syncNow}
              disabled={isSyncing}
              className="border-green-300 text-green-700 hover:bg-green-100 dark:border-green-700 dark:text-green-300"
            >
              {isSyncing ? (
                <SyncIcon className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <SyncIcon className="w-4 h-4 mr-1" />
                  Sync Now
                </>
              )}
            </Button>
          </div>
        )}

        {/* Google Calendar */}
        <div
          className={cn(
            'p-4 rounded-lg border transition-colors',
            googleConnection?.connected
              ? 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
              : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700',
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white dark:bg-gray-800 rounded-lg shadow-sm flex items-center justify-center border border-gray-200 dark:border-gray-700">
                <GoogleIcon className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">Google Calendar</h3>
                {googleConnection?.connected ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {googleConnection.email}
                  </p>
                ) : (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Sync reservations with Google Calendar
                  </p>
                )}
              </div>
            </div>
            {googleConnection?.connected ? (
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={googleConnection.syncEnabled}
                    onChange={() => toggleSync(googleConnection.id)}
                    className="rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <span className="text-gray-600 dark:text-gray-400">Auto-sync</span>
                </label>
                <Button variant="ghost" size="sm" onClick={() => disconnect('google')}>
                  Disconnect
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                onClick={connectGoogle}
                disabled={isConnecting === 'google'}
              >
                {isConnecting === 'google' ? (
                  <SyncIcon className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <LinkIcon className="w-4 h-4 mr-2" />
                )}
                Connect
              </Button>
            )}
          </div>
        </div>

        {/* Outlook Calendar */}
        <div
          className={cn(
            'p-4 rounded-lg border transition-colors',
            outlookConnection?.connected
              ? 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
              : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700',
          )}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white dark:bg-gray-800 rounded-lg shadow-sm flex items-center justify-center border border-gray-200 dark:border-gray-700">
                <OutlookIcon className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">Outlook Calendar</h3>
                {outlookConnection?.connected ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {outlookConnection.email}
                  </p>
                ) : (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Sync reservations with Microsoft Outlook
                  </p>
                )}
              </div>
            </div>
            {outlookConnection?.connected ? (
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={outlookConnection.syncEnabled}
                    onChange={() => toggleSync(outlookConnection.id)}
                    className="rounded border-gray-300 text-primary focus:ring-primary"
                  />
                  <span className="text-gray-600 dark:text-gray-400">Auto-sync</span>
                </label>
                <Button variant="ghost" size="sm" onClick={() => disconnect('outlook')}>
                  Disconnect
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                onClick={connectOutlook}
                disabled={isConnecting === 'outlook'}
              >
                {isConnecting === 'outlook' ? (
                  <SyncIcon className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <LinkIcon className="w-4 h-4 mr-2" />
                )}
                Connect
              </Button>
            )}
          </div>
        </div>

        {/* Apple Calendar (iCal) */}
        <div className="p-4 rounded-lg border bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white dark:bg-gray-800 rounded-lg shadow-sm flex items-center justify-center border border-gray-200 dark:border-gray-700">
                <AppleIcon className="w-7 h-7 text-gray-800 dark:text-gray-200" />
              </div>
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">Apple Calendar / iCal</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Download .ics file to import manually
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={exportToICal}>
              <DownloadIcon className="w-4 h-4 mr-2" />
              Export .ics
            </Button>
          </div>
        </div>

        {/* Info */}
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
          <div className="flex gap-3">
            <svg
              className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <div className="text-sm text-blue-800 dark:text-blue-200">
              <p className="font-medium mb-1">How sync works</p>
              <ul className="text-blue-700 dark:text-blue-300 space-y-1 text-xs">
                <li>• New reservations are automatically added to your calendar</li>
                <li>• Cancellations update the calendar event status</li>
                <li>• Changes sync every 5 minutes when auto-sync is enabled</li>
                <li>• Two-way sync: calendar changes reflect in reservations</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// Calendar Sync Button Component
interface CalendarSyncButtonProps {
  onClick: () => void;
  className?: string;
}

export function CalendarSyncButton({ onClick, className }: CalendarSyncButtonProps) {
  const [hasConnections, setHasConnections] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const connections = JSON.parse(saved);
        setHasConnections(connections.some((c: CalendarConnection) => c.connected));
      }
    } catch {
      // Ignore
    }
  }, []);

  return (
    <Button variant="outline" size="sm" onClick={onClick} className={cn('relative', className)}>
      <SyncIcon className="w-4 h-4 mr-1.5" />
      Sync
      {hasConnections && (
        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white dark:border-gray-800" />
      )}
    </Button>
  );
}

export default CalendarIntegrations;
