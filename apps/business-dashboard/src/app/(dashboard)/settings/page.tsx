'use client';

import { useState } from 'react';
import { PageWrapper } from '@/components/layout';
import { useSettings } from '@/lib/hooks/use-settings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';


const tabs = [
  { id: 'general', label: 'General' },
  { id: 'preferences', label: 'Preferences' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'messages', label: 'Messages' },
  { id: 'ai', label: 'AI Assistant' },
] as const;

type TabId = typeof tabs[number]['id'];

const timezoneOptions = [
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'Europe/London', label: 'London (GMT)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET)' },
  { value: 'Europe/Paris', label: 'Paris (CET)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST)' },
];

const languageOptions = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'it', label: 'Italian' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'nl', label: 'Dutch' },
];

const personalityOptions = [
  { value: 'professional', label: 'Professional' },
  { value: 'friendly', label: 'Friendly' },
  { value: 'casual', label: 'Casual' },
  { value: 'formal', label: 'Formal' },
];

const aiLanguageOptions = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'es-ES', label: 'Spanish (Spain)' },
  { value: 'es-MX', label: 'Spanish (Mexico)' },
  { value: 'fr-FR', label: 'French' },
  { value: 'de-DE', label: 'German' },
  { value: 'it-IT', label: 'Italian' },
  { value: 'pt-BR', label: 'Portuguese (Brazil)' },
];

const messageTemplateCategories = [
  {
    id: 'reservation_confirmation',
    label: 'Reservation Confirmation',
    description: 'Sent when a reservation is confirmed',
    icon: '✓',
    defaultTemplate: 'Hi {{customer_name}}, your reservation at {{business_name}} is confirmed for {{date}} at {{time}} for {{party_size}} guests.',
    variables: ['customer_name', 'business_name', 'date', 'time', 'party_size'],
  },
  {
    id: 'reservation_reminder',
    label: 'Reservation Reminder',
    description: 'Sent before the reservation',
    icon: '🔔',
    defaultTemplate: 'Reminder: Your reservation at {{business_name}} is tomorrow, {{date}} at {{time}}. Reply CANCEL to cancel.',
    variables: ['customer_name', 'business_name', 'date', 'time', 'party_size'],
  },
  {
    id: 'reservation_cancellation',
    label: 'Cancellation Confirmation',
    description: 'Sent when a reservation is cancelled',
    icon: '✗',
    defaultTemplate: 'Hi {{customer_name}}, your reservation at {{business_name}} for {{date}} has been cancelled.',
    variables: ['customer_name', 'business_name', 'date', 'time'],
  },
  {
    id: 'order_confirmation',
    label: 'Order Confirmation',
    description: 'Sent when an order is placed',
    icon: '🛒',
    defaultTemplate: 'Hi {{customer_name}}, your order #{{order_number}} has been received. Ready time: {{ready_time}}.',
    variables: ['customer_name', 'business_name', 'order_number', 'ready_time'],
  },
  {
    id: 'order_ready',
    label: 'Order Ready',
    description: 'Sent when order is ready',
    icon: '🍽️',
    defaultTemplate: 'Your order #{{order_number}} from {{business_name}} is ready for pickup!',
    variables: ['customer_name', 'business_name', 'order_number'],
  },
];

const defaultMessageTemplates: Record<string, { content: string; enabled: boolean; channel: 'sms' | 'email' | 'both' }> = {
  reservation_confirmation: { content: messageTemplateCategories[0].defaultTemplate, enabled: true, channel: 'sms' },
  reservation_reminder: { content: messageTemplateCategories[1].defaultTemplate, enabled: true, channel: 'sms' },
  reservation_cancellation: { content: messageTemplateCategories[2].defaultTemplate, enabled: true, channel: 'sms' },
  order_confirmation: { content: messageTemplateCategories[3].defaultTemplate, enabled: true, channel: 'sms' },
  order_ready: { content: messageTemplateCategories[4].defaultTemplate, enabled: true, channel: 'sms' },
};

function SettingsSkeleton() {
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 w-24 bg-gray-200 rounded mb-2" />
                <div className="h-10 w-full bg-gray-200 rounded" />
              </div>
            ))}
          </div>
        </CardContent>
        <CardFooter>
          <div className="animate-pulse">
            <div className="h-10 w-32 bg-gray-200 rounded" />
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  const {
    isLoading,
    isSaving,
    generalSettings,
    preferencesSettings,
    notificationSettings,
    aiSettings,
    setGeneralSettings,
    setPreferencesSettings,
    setNotificationSettings,
    setAiSettings,
    saveGeneralSettings,
    savePreferencesSettings,
    saveNotificationSettings,
    saveAiSettings,
  } = useSettings();

  const [activeTab, setActiveTab] = useState<TabId>('general');
  const [messageTemplates, setMessageTemplates] = useState(defaultMessageTemplates);
  const [editingTemplate, setEditingTemplate] = useState<string | null>(null);
  const [isSavingMessages, setIsSavingMessages] = useState(false);
  const [reminderHours, setReminderHours] = useState('24');

  const handleSaveGeneral = async () => {
    await saveGeneralSettings(generalSettings);
  };

  const handleSavePreferences = async () => {
    await savePreferencesSettings(preferencesSettings);
  };

  const handleSaveNotifications = async () => {
    await saveNotificationSettings(notificationSettings);
  };

  const handleSaveAi = async () => {
    await saveAiSettings(aiSettings);
  };

  const handleSaveMessages = async () => {
    setIsSavingMessages(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setEditingTemplate(null);
    } finally {
      setIsSavingMessages(false);
    }
  };

  const handleTemplateChange = (templateId: string, field: 'content' | 'enabled' | 'channel', value: string | boolean) => {
    setMessageTemplates(prev => ({
      ...prev,
      [templateId]: { ...prev[templateId], [field]: value },
    }));
  };

  const handleResetTemplate = (templateId: string) => {
    const category = messageTemplateCategories.find(c => c.id === templateId);
    if (category) {
      setMessageTemplates(prev => ({
        ...prev,
        [templateId]: { ...prev[templateId], content: category.defaultTemplate },
      }));
    }
  };

  const renderGeneralTab = () => {
    if (isLoading) return <SettingsSkeleton />;

    return (
      <Card>
        <CardHeader>
          <CardTitle>Business Information</CardTitle>
          <CardDescription>Your business details and contact information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Business Name"
              value={generalSettings.businessName}
              onChange={(e) => setGeneralSettings({ ...generalSettings, businessName: e.target.value })}
            />
            <Input
              label="Phone"
              type="tel"
              value={generalSettings.phone}
              onChange={(e) => setGeneralSettings({ ...generalSettings, phone: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={generalSettings.email}
              onChange={(e) => setGeneralSettings({ ...generalSettings, email: e.target.value })}
            />
            <Select
              label="Timezone"
              options={timezoneOptions}
              value={preferencesSettings.timezone}
              onChange={(value) => setPreferencesSettings({ ...preferencesSettings, timezone: value })}
            />
            <Select
              label="Language"
              options={languageOptions}
              value={preferencesSettings.language}
              onChange={(value) => setPreferencesSettings({ ...preferencesSettings, language: value })}
            />
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveGeneral} isLoading={isSaving}>
            Save Changes
          </Button>
        </CardFooter>
      </Card>
    );
  };

  const renderPreferencesTab = () => {
    if (isLoading) return <SettingsSkeleton />;

    return (
      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
          <CardDescription>Configure appointment and notification preferences</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Switch
            label="Appointment Reminders"
            description="Automatically send reminders before appointments"
            checked={notificationSettings.appointments}
            onChange={(checked) => setNotificationSettings({ ...notificationSettings, appointments: checked })}
          />
          <Switch
            label="Auto-Confirm Appointments"
            description="Automatically confirm new appointment bookings"
            checked={aiSettings.autoBooking}
            onChange={(checked) => setAiSettings({ ...aiSettings, autoBooking: checked })}
          />
          <div>
            <p className="text-sm font-medium text-gray-700 mb-3">Notification Channels</p>
            <div className="space-y-3 pl-1">
              <Switch
                label="Email"
                checked={notificationSettings.emailEnabled}
                onChange={(checked) => setNotificationSettings({ ...notificationSettings, emailEnabled: checked })}
              />
              <Switch
                label="SMS"
                checked={notificationSettings.smsEnabled}
                onChange={(checked) => setNotificationSettings({ ...notificationSettings, smsEnabled: checked })}
              />
              <Switch
                label="Push Notifications"
                checked={notificationSettings.pushEnabled}
                onChange={(checked) => setNotificationSettings({ ...notificationSettings, pushEnabled: checked })}
              />
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSavePreferences} isLoading={isSaving}>
            Save Changes
          </Button>
        </CardFooter>
      </Card>
    );
  };

  const renderNotificationsTab = () => {
    if (isLoading) return <SettingsSkeleton />;

    return (
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Choose which notifications you receive and when</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <Switch
              label="Email Notifications"
              description="Receive notifications via email"
              checked={notificationSettings.emailEnabled}
              onChange={(checked) => setNotificationSettings({ ...notificationSettings, emailEnabled: checked })}
            />
            <Switch
              label="SMS Notifications"
              description="Receive notifications via text message"
              checked={notificationSettings.smsEnabled}
              onChange={(checked) => setNotificationSettings({ ...notificationSettings, smsEnabled: checked })}
            />
            <Switch
              label="Push Notifications"
              description="Receive browser push notifications"
              checked={notificationSettings.pushEnabled}
              onChange={(checked) => setNotificationSettings({ ...notificationSettings, pushEnabled: checked })}
            />
          </div>

          <div className="border-t border-gray-200 pt-6">
            <p className="text-sm font-medium text-gray-700 mb-4">Quiet Hours</p>
            <Switch
              label="Enable Quiet Hours"
              description="Pause non-urgent notifications during these hours"
              checked={notificationSettings.quietHoursEnabled}
              onChange={(checked) => setNotificationSettings({ ...notificationSettings, quietHoursEnabled: checked })}
            />
            {notificationSettings.quietHoursEnabled && (
              <div className="grid grid-cols-2 gap-4 mt-4">
                <Input
                  label="Start Time"
                  type="time"
                  value={notificationSettings.quietHoursStart}
                  onChange={(e) => setNotificationSettings({ ...notificationSettings, quietHoursStart: e.target.value })}
                />
                <Input
                  label="End Time"
                  type="time"
                  value={notificationSettings.quietHoursEnd}
                  onChange={(e) => setNotificationSettings({ ...notificationSettings, quietHoursEnd: e.target.value })}
                />
              </div>
            )}
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveNotifications} isLoading={isSaving}>
            Save Changes
          </Button>
        </CardFooter>
      </Card>
    );
  };

  const renderAiTab = () => {
    if (isLoading) return <SettingsSkeleton />;

    return (
      <Card>
        <CardHeader>
          <CardTitle>AI Assistant</CardTitle>
          <CardDescription>Configure your voice AI assistant settings</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Switch
            label="Enable AI Assistant"
            description="Allow the AI to handle incoming calls and messages"
            checked={aiSettings.autoBooking}
            onChange={(checked) => setAiSettings({ ...aiSettings, autoBooking: checked })}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Voice ID"
              placeholder="Enter voice persona ID"
              value={aiSettings.voicePersona}
              onChange={(e) => setAiSettings({ ...aiSettings, voicePersona: e.target.value })}
            />
            <Select
              label="Personality"
              options={personalityOptions}
              value={aiSettings.voicePersona}
              onChange={(value) => setAiSettings({ ...aiSettings, voicePersona: value })}
            />
            <Select
              label="Language"
              options={aiLanguageOptions}
              value={aiSettings.language}
              onChange={(value) => setAiSettings({ ...aiSettings, language: value })}
            />
          </div>

          <Textarea
            label="Greeting Message"
            rows={3}
            value={aiSettings.greetingMessage}
            onChange={(e) => setAiSettings({ ...aiSettings, greetingMessage: e.target.value })}
            hint="The message your AI assistant uses when greeting callers"
          />

          <Textarea
            label="After Hours Message"
            rows={3}
            value={aiSettings.afterHoursMessage}
            onChange={(e) => setAiSettings({ ...aiSettings, afterHoursMessage: e.target.value })}
            hint="Message played when calls come in outside business hours"
          />
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveAi} isLoading={isSaving}>
            Save Changes
          </Button>
        </CardFooter>
      </Card>
    );
  };

  const renderMessagesTab = () => {
    if (isLoading) return <SettingsSkeleton />;

    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Automatic Messages</CardTitle>
            <CardDescription>
              Customize the messages sent automatically to your guests. Use variables like {'{{customer_name}}'} to personalize.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {messageTemplateCategories.map((category) => {
              const template = messageTemplates[category.id];
              const isEditing = editingTemplate === category.id;

              return (
                <div key={category.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{category.icon}</span>
                      <div>
                        <h4 className="font-medium text-gray-900">{category.label}</h4>
                        <p className="text-sm text-gray-500">{category.description}</p>
                      </div>
                    </div>
                    <Switch
                      checked={template?.enabled ?? true}
                      onChange={(checked) => handleTemplateChange(category.id, 'enabled', checked)}
                    />
                  </div>

                  {template?.enabled && (
                    <>
                      <div className="mb-3">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Send via</label>
                        <div className="flex gap-4">
                          {(['sms', 'email', 'both'] as const).map((channel) => (
                            <label key={channel} className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name={`channel-${category.id}`}
                                value={channel}
                                checked={template?.channel === channel}
                                onChange={() => handleTemplateChange(category.id, 'channel', channel)}
                                className="text-blue-600 focus:ring-blue-500"
                              />
                              <span className="text-sm text-gray-700 capitalize">
                                {channel === 'both' ? 'SMS & Email' : channel.toUpperCase()}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-3">
                          <Textarea
                            label="Message Template"
                            rows={3}
                            value={template?.content ?? ''}
                            onChange={(e) => handleTemplateChange(category.id, 'content', e.target.value)}
                          />
                          <div className="flex flex-wrap gap-2">
                            <span className="text-xs text-gray-500">Variables:</span>
                            {category.variables.map((v) => (
                              <code key={v} className="text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">
                                {`{{${v}}}`}
                              </code>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => setEditingTemplate(null)}>Done</Button>
                            <Button size="sm" variant="outline" onClick={() => handleResetTemplate(category.id)}>
                              Reset
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="w-full text-left bg-gray-50 rounded-md p-3 text-sm text-gray-700 hover:bg-gray-100"
                          onClick={() => setEditingTemplate(category.id)}
                        >
                          <p className="whitespace-pre-wrap">{template?.content}</p>
                          <p className="text-xs text-blue-600 mt-2">Click to edit</p>
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </CardContent>
          <CardFooter>
            <Button onClick={handleSaveMessages} isLoading={isSavingMessages}>
              Save Message Templates
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reminder Timing</CardTitle>
            <CardDescription>Configure when reminder messages are sent</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label="Reservation Reminder"
                options={[
                  { value: '24', label: '24 hours before' },
                  { value: '12', label: '12 hours before' },
                  { value: '6', label: '6 hours before' },
                  { value: '2', label: '2 hours before' },
                ]}
                value={reminderHours}
                onChange={(value) => setReminderHours(value)}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* Page header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-gray-500 mt-1">Manage your business settings and preferences</p>
        </div>

        {/* Tab navigation */}
        <div className="border-b border-gray-200">
          <nav className="flex gap-6 overflow-x-auto" aria-label="Settings tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab content */}
        <div>
          {activeTab === 'general' && renderGeneralTab()}
          {activeTab === 'preferences' && renderPreferencesTab()}
          {activeTab === 'notifications' && renderNotificationsTab()}
          {activeTab === 'messages' && renderMessagesTab()}
          {activeTab === 'ai' && renderAiTab()}
        </div>
      </div>
    </PageWrapper>
  );
}
