'use client';

/**
 * Widget Dashboard Page
 *
 * Purpose: Manage widget installation settings
 * Features:
 *   - View/copy embed script
 *   - Manage allowed domains
 *   - Enable/disable widget
 *   - Configure widget theme
 */

import { useState } from 'react';
import { PageWrapper } from '@/components/layout';
import { useWidget } from '@/lib/hooks/use-widget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';

const themeOptions = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'auto', label: 'Auto (System)' },
];

function WidgetSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="animate-pulse">
            <div className="h-6 w-48 bg-gray-200 rounded mb-2" />
            <div className="h-4 w-72 bg-gray-200 rounded" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="animate-pulse">
            <div className="h-24 w-full bg-gray-200 rounded" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function WidgetPage() {
  const {
    installation,
    isLoading,
    isSaving,
    error,
    updateInstallation,
    addDomain,
    removeDomain,
    toggleActive,
    setTheme,
    pendingDomains,
    pendingIsActive,
    pendingTheme,
    hasChanges,
  } = useWidget();

  const [newDomain, setNewDomain] = useState('');
  const [domainError, setDomainError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleAddDomain = () => {
    const domain = newDomain.trim();

    if (!domain) {
      setDomainError('Please enter a domain');
      return;
    }

    // Basic validation
    const domainRegex = /^(\*\.)?[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*$/;
    // Also allow full URLs
    let isValid = domainRegex.test(domain);

    if (!isValid) {
      try {
        const url = new URL(domain.startsWith('http') ? domain : `https://${domain}`);
        isValid = !!url.hostname;
      } catch {
        isValid = false;
      }
    }

    if (!isValid) {
      setDomainError('Invalid domain format');
      return;
    }

    if (pendingDomains.includes(domain)) {
      setDomainError('Domain already added');
      return;
    }

    addDomain(domain);
    setNewDomain('');
    setDomainError(null);
  };

  const handleSave = async () => {
    const success = await updateInstallation({
      allowedDomains: pendingDomains,
      isActive: pendingIsActive,
      theme: pendingTheme,
    });

    if (success) {
      // Show success toast or feedback
    }
  };

  const handleCopyScript = async () => {
    if (installation?.embedScript) {
      await navigator.clipboard.writeText(installation.embedScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <PageWrapper>
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Widget</h1>
            <p className="text-gray-500 mt-1">Manage your chat widget settings</p>
          </div>
          <WidgetSkeleton />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Widget</h1>
          <p className="text-gray-500 mt-1">
            Embed the chat widget on your website to let customers interact with your AI assistant
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-600 text-sm">{error}</p>
          </div>
        )}

        {/* Installation Script */}
        <Card>
          <CardHeader>
            <CardTitle>Installation Script</CardTitle>
            <CardDescription>
              Add this script to your website to enable the chat widget. Place it just before the
              closing &lt;/body&gt; tag.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <pre className="bg-gray-900 text-gray-100 rounded-lg p-4 text-sm overflow-x-auto whitespace-pre-wrap">
                <code>{installation?.embedScript || 'Widget not configured yet. Save your configuration to generate the embed script.'}</code>
              </pre>
              <Button
                variant="outline"
                size="sm"
                className="absolute top-2 right-2"
                onClick={handleCopyScript}
                disabled={!installation?.embedScript}
              >
                {copied ? 'Copied!' : 'Copy'}
              </Button>
            </div>

            {/* Installation Instructions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="text-sm font-medium text-blue-900 mb-2">Installation Instructions</h4>
              <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
                <li>Copy the script above</li>
                <li>Paste it into your website&apos;s HTML, just before the closing <code className="bg-blue-100 px-1 rounded">&lt;/body&gt;</code> tag</li>
                <li>Make sure the domain where you install the widget is in your allowed domains list below</li>
                <li>Save and reload your website to see the chat widget</li>
              </ol>
            </div>
          </CardContent>
        </Card>

        {/* Widget Status */}
        <Card>
          <CardHeader>
            <CardTitle>Widget Status</CardTitle>
            <CardDescription>Enable or disable the widget on your website</CardDescription>
          </CardHeader>
          <CardContent>
            <Switch
              label={pendingIsActive ? 'Widget Enabled' : 'Widget Disabled'}
              description={
                pendingIsActive
                  ? 'The widget is active and will appear on allowed domains'
                  : 'The widget is disabled and will not appear on any website'
              }
              checked={pendingIsActive}
              onChange={toggleActive}
            />
          </CardContent>
        </Card>

        {/* Allowed Domains */}
        <Card>
          <CardHeader>
            <CardTitle>Allowed Domains</CardTitle>
            <CardDescription>
              Specify which domains can use your widget. Use *.example.com for subdomains.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Add domain input */}
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  placeholder="example.com or *.example.com"
                  value={newDomain}
                  onChange={(e) => {
                    setNewDomain(e.target.value);
                    setDomainError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDomain();
                    }
                  }}
                  error={domainError || undefined}
                />
              </div>
              <Button onClick={handleAddDomain}>Add Domain</Button>
            </div>

            {/* Domain list */}
            {pendingDomains.length > 0 ? (
              <div className="space-y-2">
                {pendingDomains.map((domain) => (
                  <div
                    key={domain}
                    className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-2"
                  >
                    <span className="text-sm font-mono text-gray-700">{domain}</span>
                    <button
                      type="button"
                      onClick={() => removeDomain(domain)}
                      className="text-red-500 hover:text-red-700 text-sm"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <p className="text-sm">No domains configured</p>
                <p className="text-xs mt-1">Add at least one domain to enable the widget</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Widget Theme */}
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Customize how the widget looks on your website</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              label="Theme"
              options={themeOptions}
              value={pendingTheme}
              onChange={setTheme}
            />
          </CardContent>
        </Card>

        {/* Save Button */}
        <div className="flex justify-end gap-3">
          {hasChanges && (
            <p className="text-sm text-amber-600 self-center">You have unsaved changes</p>
          )}
          <Button onClick={handleSave} isLoading={isSaving} disabled={!hasChanges}>
            Save Configuration
          </Button>
        </div>
      </div>
    </PageWrapper>
  );
}
