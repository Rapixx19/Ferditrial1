'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { onboardingApi } from '@/lib/api';
import { apiClient } from '@/lib/api/client';
import { useAuth } from '@/lib/hooks';
import { toast } from '@/lib/hooks/use-toast';
import type { OnboardingFormData, Industry, ServiceEntry, StaffEntry } from './types';
import { TOTAL_STEPS, STEP_HEADERS, FALLBACK_INDUSTRIES } from './constants';
import {
  Spinner,
  StepIndicator,
  StepBusinessInfo,
  StepIndustryPlan,
  StepAiAssistant,
  StepServices,
  StepStaff,
  StepReview,
} from './components';

export default function OnboardingPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(true);

  // Form data
  const [formData, setFormData] = useState<OnboardingFormData>({
    businessName: '',
    subdomain: '',
    industryId: '',
    phoneNumber: '',
    businessHours: {
      monday: { open: '09:00', close: '17:00' },
      tuesday: { open: '09:00', close: '17:00' },
      wednesday: { open: '09:00', close: '17:00' },
      thursday: { open: '09:00', close: '17:00' },
      friday: { open: '09:00', close: '17:00' },
    },
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    transferNumber: '',
    address: '',
    email: '',
    website: '',
    language: 'en',
    greeting: '',
    tone: 'friendly',
  });

  // Extended form state
  const [services, setServices] = useState<ServiceEntry[]>([]);
  const [staff, setStaff] = useState<StaffEntry[]>([]);

  // Industry data
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [industriesLoading, setIndustriesLoading] = useState(false);

  // Check onboarding status on mount
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const status = await onboardingApi.getStatus();
        if (status.hasCompletedOnboarding) {
          router.push('/dashboard');
          return;
        }
      } catch {
        // Silently fail - user may not be logged in yet or status endpoint unavailable
      } finally {
        setIsCheckingStatus(false);
      }
    };

    checkStatus();
  }, [router]);

  // Fetch industries when reaching step 2
  useEffect(() => {
    if (step === 2 && industries.length === 0) {
      const fetchIndustries = async () => {
        setIndustriesLoading(true);
        try {
          const response = await apiClient.get<{ data: Industry[] } | Industry[]>('/api/industries');
          const list = Array.isArray(response) ? response : response.data;
          if (list && list.length > 0) {
            setIndustries(list);
          } else {
            setIndustries(FALLBACK_INDUSTRIES);
          }
        } catch {
          // API unavailable - use fallback industries
          setIndustries(FALLBACK_INDUSTRIES);
        } finally {
          setIndustriesLoading(false);
        }
      };

      fetchIndustries();
    }
  }, [step, industries.length]);

  // Navigation
  const handleNext = () => {
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      // Complete onboarding (creates tenant)
      const result = await onboardingApi.complete({
        businessName: formData.businessName,
        subdomain: formData.subdomain || undefined,
        industryId: formData.industryId || undefined,
        phoneNumber: formData.phoneNumber || undefined,
        businessHours: formData.businessHours,
        timezone: formData.timezone || undefined,
        transferNumber: formData.transferNumber || undefined,
        address: formData.address || undefined,
        email: formData.email || undefined,
        website: formData.website || undefined,
        language: formData.language || undefined,
        greeting: formData.greeting || undefined,
        tone: formData.tone || undefined,
      });

      // Bulk-create services if any were added
      const validServices = services.filter((s) => s.name.trim());
      if (validServices.length > 0) {
        try {
          for (const service of validServices) {
            await apiClient.post('/api/services', {
              name: service.name,
              duration: service.duration,
              price: service.price,
            });
          }
        } catch {
          // Non-critical - services can be added later from dashboard
        }
      }

      // Bulk-create staff if any were added
      const validStaff = staff.filter((s) => s.name.trim() && s.email.trim());
      if (validStaff.length > 0) {
        try {
          for (const member of validStaff) {
            await apiClient.post('/api/staff', {
              name: member.name,
              role: member.role || 'staff',
              email: member.email,
            });
          }
        } catch {
          // Non-critical - staff can be added later from dashboard
        }
      }

      toast.success('Welcome to VecteraAI!', result.message);

      // Refresh auth to get updated user info
      await refreshUser();

      // Redirect to dashboard
      router.push('/dashboard');
    } catch (error) {
      toast.error(
        'Setup failed',
        error instanceof Error ? error.message : 'Please try again'
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (isCheckingStatus) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Spinner className="w-8 h-8 text-primary" />
      </div>
    );
  }

  const headerInfo = STEP_HEADERS[step];

  return (
    <div className="max-w-2xl mx-auto">
      {/* Welcome Header */}
      <div className="text-center mb-10">
        <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-8 h-8 text-primary"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
            />
          </svg>
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">{headerInfo.title}</h1>
        <p className="text-gray-500">{headerInfo.subtitle}</p>
      </div>

      <StepIndicator currentStep={step} totalSteps={TOTAL_STEPS} />

      {/* Form Card */}
      <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
        {step === 1 && (
          <StepBusinessInfo
            formData={formData}
            setFormData={setFormData}
            onNext={handleNext}
          />
        )}

        {step === 2 && (
          <StepIndustryPlan
            formData={formData}
            setFormData={setFormData}
            industries={industries}
            industriesLoading={industriesLoading}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}

        {step === 3 && (
          <StepAiAssistant
            formData={formData}
            setFormData={setFormData}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}

        {step === 4 && (
          <StepServices
            services={services}
            setServices={setServices}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}

        {step === 5 && (
          <StepStaff
            staff={staff}
            setStaff={setStaff}
            onNext={handleNext}
            onBack={handleBack}
          />
        )}

        {step === 6 && (
          <StepReview
            formData={formData}
            services={services}
            staff={staff}
            industries={industries}
            setStep={setStep}
            onBack={handleBack}
            onSubmit={handleSubmit}
            isLoading={isLoading}
          />
        )}
      </div>

      {/* Help link */}
      <p className="text-center mt-6 text-sm text-gray-400">
        Need help setting up?{' '}
        <a href="mailto:support@vecterai.com" className="text-primary hover:underline">
          Contact our team
        </a>
      </p>
    </div>
  );
}
