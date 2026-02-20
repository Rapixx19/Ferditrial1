'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useCreateTenant, useConfigureTenant, useProvisionAi } from '@/lib/hooks/use-admin-onboarding';

const STEPS = ['Business Info', 'Configuration', 'Phone & AI', 'Review & Create'];

const INDUSTRY_OPTIONS = [
  { value: '', label: 'Select Industry' },
  { value: 'salon', label: 'Hair Salon' },
  { value: 'dental', label: 'Dental Practice' },
  { value: 'spa', label: 'Wellness Spa' },
  { value: 'fitness', label: 'Fitness Studio' },
  { value: 'medical', label: 'Medical Practice' },
  { value: 'veterinary', label: 'Veterinary Clinic' },
  { value: 'other', label: 'Other' },
];

const TIER_OPTIONS = [
  { value: 'starter', label: 'Starter' },
  { value: 'professional', label: 'Professional' },
  { value: 'enterprise', label: 'Enterprise' },
];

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

export default function NewTenantPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [, setCreatedTenantId] = useState<string | null>(null);
  const [provisioningStatus, setProvisioningStatus] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  // Form state
  const [businessName, setBusinessName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [industryId, setIndustryId] = useState('');
  const [subscriptionTier, setSubscriptionTier] = useState('starter');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [timezone, setTimezone] = useState('');
  const [language, setLanguage] = useState('en');
  const [tone, setTone] = useState('professional');
  const [greeting, setGreeting] = useState('');
  const [transferNumber, setTransferNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [address, setAddress] = useState('');

  const [shouldProvisionAi, setShouldProvisionAi] = useState(true);

  const createTenant = useCreateTenant();
  const configureTenantHook = useConfigureTenant();
  const provisionAi = useProvisionAi();

  const canProceedStep0 = businessName.trim() && ownerEmail.trim() && ownerName.trim();

  const handleCreate = async () => {
    setFormError(null);
    try {
      // Step 1: Create tenant shell
      const tenant = await createTenant.execute({
        businessName,
        ownerEmail,
        ownerName,
        industryId: industryId || undefined,
        subscriptionTier,
        phoneNumber: phoneNumber || undefined,
      });

      setCreatedTenantId(tenant.id);

      // Step 2: Configure tenant
      await configureTenantHook.execute(tenant.id, {
        timezone: timezone || undefined,
        language: language || undefined,
        tone: tone || undefined,
        greeting: greeting || undefined,
        transferNumber: transferNumber || undefined,
        website: website || undefined,
        address: address || undefined,
      });

      // Step 3: Optionally provision AI
      if (shouldProvisionAi) {
        setProvisioningStatus('Provisioning AI assistant...');
        try {
          await provisionAi.execute(tenant.id);
          setProvisioningStatus('AI assistant provisioned successfully');
        } catch {
          setProvisioningStatus('AI provisioning failed (can be done later)');
        }
      }

      router.push(`/tenants/${tenant.id}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create tenant');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <Link href="/tenants" className="text-indigo-600 hover:text-indigo-500 text-sm">
          &larr; Back to Tenants
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">New Tenant</h1>
        <p className="text-gray-500">Create and configure a new business on the platform</p>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center gap-2">
        {STEPS.map((label, i) => (
          <div key={label} className="flex items-center gap-2">
            <button
              onClick={() => i < step ? setStep(i) : undefined}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                i === step
                  ? 'bg-indigo-600 text-white'
                  : i < step
                    ? 'bg-indigo-100 text-indigo-700 cursor-pointer hover:bg-indigo-200'
                    : 'bg-gray-100 text-gray-400'
              }`}
            >
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs border border-current">
                {i < step ? '\u2713' : i + 1}
              </span>
              {label}
            </button>
            {i < STEPS.length - 1 && <div className="w-8 h-px bg-gray-300" />}
          </div>
        ))}
      </div>

      {formError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {formError}
        </div>
      )}

      {/* Step 0: Business Info */}
      {step === 0 && (
        <Card>
          <CardTitle>Business Information</CardTitle>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Business Name *</label>
              <Input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Downtown Dental"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Owner Name *</label>
                <Input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="e.g. Jane Smith"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Owner Email *</label>
                <Input
                  type="email"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                  placeholder="e.g. jane@business.com"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Industry</label>
                <Select
                  value={industryId}
                  onChange={(e) => setIndustryId(e.target.value)}
                  options={INDUSTRY_OPTIONS}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Subscription Tier</label>
                <Select
                  value={subscriptionTier}
                  onChange={(e) => setSubscriptionTier(e.target.value)}
                  options={TIER_OPTIONS}
                />
              </div>
            </div>
          </div>
          <div className="mt-6 flex justify-end">
            <Button
              variant="primary"
              onClick={() => setStep(1)}
              disabled={!canProceedStep0}
            >
              Next: Configuration
            </Button>
          </div>
        </Card>
      )}

      {/* Step 1: Configuration */}
      {step === 1 && (
        <Card>
          <CardTitle>Configuration</CardTitle>
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Timezone</label>
                <Select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  options={TIMEZONE_OPTIONS}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Language</label>
                <Select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  options={LANGUAGE_OPTIONS}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tone</label>
                <Select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  options={TONE_OPTIONS}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Transfer Number</label>
                <Input
                  value={transferNumber}
                  onChange={(e) => setTransferNumber(e.target.value)}
                  placeholder="+1234567890"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Greeting</label>
              <textarea
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                rows={3}
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                placeholder="e.g. Hello! Thank you for calling Downtown Dental. How can I help you today?"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
                <Input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="123 Main St, City"
                />
              </div>
            </div>
          </div>
          <div className="mt-6 flex justify-between">
            <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
            <Button variant="primary" onClick={() => setStep(2)}>Next: Phone & AI</Button>
          </div>
        </Card>
      )}

      {/* Step 2: Phone & AI */}
      {step === 2 && (
        <Card>
          <CardTitle>Phone Number & AI Assistant</CardTitle>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number (optional)</label>
              <Input
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+1234567890 (leave empty to assign from pool)"
              />
              <p className="text-xs text-gray-500 mt-1">
                If left empty, a number will be assigned from the pool when provisioned.
              </p>
            </div>
            <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg">
              <input
                type="checkbox"
                id="provisionAi"
                checked={shouldProvisionAi}
                onChange={(e) => setShouldProvisionAi(e.target.checked)}
                className="h-4 w-4 text-indigo-600 rounded border-gray-300"
              />
              <label htmlFor="provisionAi" className="text-sm text-gray-700">
                <span className="font-medium">Provision AI Assistant</span>
                <br />
                <span className="text-gray-500">
                  Creates a VAPI assistant and imports the phone number. Can also be done later.
                </span>
              </label>
            </div>
          </div>
          <div className="mt-6 flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
            <Button variant="primary" onClick={() => setStep(3)}>Next: Review</Button>
          </div>
        </Card>
      )}

      {/* Step 3: Review & Create */}
      {step === 3 && (
        <Card>
          <CardTitle>Review & Create</CardTitle>
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500">Business Name</p>
                <p className="font-medium">{businessName}</p>
              </div>
              <div>
                <p className="text-gray-500">Owner</p>
                <p className="font-medium">{ownerName} ({ownerEmail})</p>
              </div>
              <div>
                <p className="text-gray-500">Industry</p>
                <p className="font-medium">
                  {INDUSTRY_OPTIONS.find((o) => o.value === industryId)?.label || 'Not specified'}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Subscription</p>
                <p className="font-medium capitalize">{subscriptionTier}</p>
              </div>
              <div>
                <p className="text-gray-500">Language</p>
                <p className="font-medium">
                  {LANGUAGE_OPTIONS.find((o) => o.value === language)?.label || language}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Tone</p>
                <p className="font-medium capitalize">{tone}</p>
              </div>
              <div>
                <p className="text-gray-500">Timezone</p>
                <p className="font-medium">{timezone || 'Not set'}</p>
              </div>
              <div>
                <p className="text-gray-500">Phone Number</p>
                <p className="font-medium">{phoneNumber || 'Auto-assign from pool'}</p>
              </div>
              {greeting && (
                <div className="col-span-2">
                  <p className="text-gray-500">Greeting</p>
                  <p className="font-medium">{greeting}</p>
                </div>
              )}
              <div>
                <p className="text-gray-500">Provision AI</p>
                <p className="font-medium">{shouldProvisionAi ? 'Yes' : 'No (manual later)'}</p>
              </div>
            </div>

            {provisioningStatus && (
              <div className="p-3 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg text-sm">
                {provisioningStatus}
              </div>
            )}
          </div>
          <div className="mt-6 flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
            <Button
              variant="primary"
              onClick={handleCreate}
              disabled={createTenant.isLoading || configureTenantHook.isLoading}
            >
              {createTenant.isLoading || configureTenantHook.isLoading
                ? 'Creating...'
                : 'Create Tenant'}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
