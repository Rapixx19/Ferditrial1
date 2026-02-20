'use client';

import { useState, useEffect } from 'react';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useProvisionAi } from '@/lib/hooks/use-admin-onboarding';
import { useTenantAiConfig } from '@/lib/hooks/use-tenant-ai-config';
import type { Tenant } from '@/types';

interface AiAssistantTabProps {
  tenant: Tenant;
  onUpdated: () => void;
}

const AVAILABLE_TOOLS = [
  { id: 'booking', label: 'Appointment Booking' },
  { id: 'cancellation', label: 'Cancellation' },
  { id: 'rescheduling', label: 'Rescheduling' },
  { id: 'info', label: 'Information Inquiry' },
  { id: 'escalation', label: 'Escalation' },
  { id: 'messaging', label: 'SMS/WhatsApp Messaging' },
];

export function AiAssistantTab({ tenant, onUpdated }: AiAssistantTabProps) {
  const provisionAi = useProvisionAi();
  const aiConfig = useTenantAiConfig(tenant.id);

  const [systemPrompt, setSystemPrompt] = useState('');
  const [voiceId, setVoiceId] = useState('');
  const [enabledTools, setEnabledTools] = useState<string[]>([
    'booking', 'cancellation', 'rescheduling', 'info', 'escalation',
  ]);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    aiConfig.fetchConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Intentionally fetch only on mount
  }, []);

  useEffect(() => {
    if (aiConfig.config) {
      setSystemPrompt(aiConfig.config.systemPromptOverride || '');
      setVoiceId(aiConfig.config.voiceId || '');
      if (aiConfig.config.toolsEnabled) {
        setEnabledTools(aiConfig.config.toolsEnabled);
      }
    }
  }, [aiConfig.config]);

  const handleProvision = async () => {
    try {
      await provisionAi.execute(tenant.id);
      onUpdated();
    } catch {
      // Error handled by hook
    }
  };

  const toggleTool = (toolId: string) => {
    setEnabledTools((prev) =>
      prev.includes(toolId) ? prev.filter((t) => t !== toolId) : [...prev, toolId],
    );
  };

  const handleSaveConfig = async () => {
    setSaveMessage(null);
    try {
      await aiConfig.saveConfig({
        systemPromptOverride: systemPrompt || undefined,
        voiceId: voiceId || undefined,
        toolsEnabled: enabledTools,
      });
      setSaveMessage('AI configuration saved');
      onUpdated();
    } catch {
      // Error handled by hook
    }
  };

  const hasAssistant = !!tenant.vapiAssistantId;

  return (
    <div className="space-y-6">
      {/* Provisioning Status */}
      <Card>
        <CardTitle>AI Assistant Status</CardTitle>
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">VAPI Assistant:</span>
            {hasAssistant ? (
              <Badge variant="success">Provisioned</Badge>
            ) : (
              <Badge variant="warning">Not provisioned</Badge>
            )}
          </div>
          {hasAssistant && (
            <div>
              <span className="text-sm text-gray-500">Assistant ID: </span>
              <code className="text-xs bg-gray-100 px-2 py-1 rounded">{tenant.vapiAssistantId}</code>
            </div>
          )}
          {!hasAssistant && (
            <Button
              variant="primary"
              onClick={handleProvision}
              disabled={provisionAi.isLoading}
            >
              {provisionAi.isLoading ? 'Provisioning...' : 'Provision AI Assistant'}
            </Button>
          )}
          {provisionAi.error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
              {provisionAi.error}
            </div>
          )}
        </div>
      </Card>

      {/* Configuration (only if provisioned) */}
      {hasAssistant && (
        <Card>
          <CardTitle>AI Configuration</CardTitle>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                System Prompt Override
              </label>
              <textarea
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                rows={6}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="Leave empty to use default system prompt..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Voice ID</label>
              <Input
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                placeholder="e.g. alloy, echo, shimmer"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Enabled Tools</label>
              <div className="grid grid-cols-2 gap-2">
                {AVAILABLE_TOOLS.map((tool) => (
                  <label key={tool.id} className="flex items-center gap-2 p-2 rounded hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enabledTools.includes(tool.id)}
                      onChange={() => toggleTool(tool.id)}
                      className="h-4 w-4 text-indigo-600 rounded border-gray-300"
                    />
                    <span className="text-sm text-gray-700">{tool.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {aiConfig.error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {aiConfig.error}
              </div>
            )}
            {saveMessage && (
              <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
                {saveMessage}
              </div>
            )}
          </div>
          <div className="mt-6 flex justify-end">
            <Button variant="primary" onClick={handleSaveConfig} disabled={aiConfig.isSaving}>
              {aiConfig.isSaving ? 'Saving...' : 'Save AI Config'}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
