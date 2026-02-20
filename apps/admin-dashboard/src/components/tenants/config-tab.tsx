'use client';

import { useState, useEffect } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useConfigureTenant } from '@/lib/hooks/use-admin-onboarding';
import type { Tenant } from '@/types';

interface ConfigTabProps {
  tenant: Tenant;
  onUpdated: () => void;
}

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'German' },
  { value: 'es', label: 'Spanish' },
];

const TONE_OPTIONS = [
  { value: 'professional', label: 'Professional' },
  { value: 'friendly', label: 'Friendly' },
  { value: 'casual', label: 'Casual' },
];

const TIMEZONE_OPTIONS = [
  { value: '', label: 'Select Timezone' },
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'Europe/London', label: 'London (GMT)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET)' },
  { value: 'Europe/Paris', label: 'Paris (CET)' },
];

export function ConfigTab({ tenant, onUpdated }: ConfigTabProps) {
  const settings = tenant.settings as Record<string, unknown>;
  const { execute, isLoading, error } = useConfigureTenant();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [timezone, setTimezone] = useState((settings?.timezone as string) || '');
  const [language, setLanguage] = useState((settings?.language as string) || 'en');
  const [tone, setTone] = useState((settings?.tone as string) || 'professional');
  const [greeting, setGreeting] = useState((settings?.greeting as string) || '');
  const [transferNumber, setTransferNumber] = useState((settings?.transferNumber as string) || '');
  const [website, setWebsite] = useState((settings?.website as string) || '');
  const [address, setAddress] = useState((settings?.address as string) || '');

  useEffect(() => {
    setSaveMessage(null);
  }, [timezone, language, tone, greeting, transferNumber, website, address]);

  const handleSave = async () => {
    setSaveMessage(null);
    try {
      await execute(tenant.id, {
        timezone: timezone || undefined,
        language: language || undefined,
        tone: tone || undefined,
        greeting: greeting || undefined,
        transferNumber: transferNumber || undefined,
        website: website || undefined,
        address: address || undefined,
      });
      setSaveMessage('Configuration saved successfully');
      onUpdated();
    } catch {
      // Error is set by the hook
    }
  };

  return (
    <Card>
      <CardTitle>Tenant Configuration</CardTitle>
      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Timezone</label>
            <Select value={timezone} onChange={(e) => setTimezone(e.target.value)} options={TIMEZONE_OPTIONS} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Language</label>
            <Select value={language} onChange={(e) => setLanguage(e.target.value)} options={LANGUAGE_OPTIONS} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tone</label>
            <Select value={tone} onChange={(e) => setTone(e.target.value)} options={TONE_OPTIONS} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Transfer Number</label>
            <Input value={transferNumber} onChange={(e) => setTransferNumber(e.target.value)} placeholder="+1234567890" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Greeting</label>
          <textarea
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            rows={3}
            value={greeting}
            onChange={(e) => setGreeting(e.target.value)}
            placeholder="e.g. Hello! Thank you for calling..."
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://example.com" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="123 Main St, City" />
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
        )}
        {saveMessage && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">{saveMessage}</div>
        )}
      </div>
      <div className="mt-6 flex justify-end">
        <Button variant="primary" onClick={handleSave} disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Save Configuration'}
        </Button>
      </div>
    </Card>
  );
}
