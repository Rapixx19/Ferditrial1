'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { toast } from '@/lib/hooks/use-toast';
import { authApi } from '@/lib/api/auth';

// ============================================================================
// TYPES
// ============================================================================

interface Industry {
  id: string;
  name: string;
  icon: string;
  description: string;
}

interface RegistrationData {
  // Step 1: Account
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  agreedToTerms: boolean;
  // Step 2: Business
  businessName: string;
  industryId: string;
  phone: string;
  address: string;
  // Step 3: AI Assistant
  language: 'en' | 'es' | 'de' | 'it';
  tone: 'professional' | 'friendly' | 'casual';
  greeting: string;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const INDUSTRIES: Industry[] = [
  { id: 'hair-salon', name: 'Hair Salon', icon: '💇', description: 'Haircuts, styling, coloring' },
  { id: 'barbershop', name: 'Barbershop', icon: '💈', description: "Men's grooming" },
  { id: 'spa-wellness', name: 'Spa & Wellness', icon: '🧖', description: 'Massage, facials, treatments' },
  { id: 'dental', name: 'Dental Clinic', icon: '🦷', description: 'Dentistry services' },
  { id: 'medical', name: 'Medical Practice', icon: '🏥', description: 'Healthcare services' },
  { id: 'fitness', name: 'Fitness Studio', icon: '💪', description: 'Training, classes' },
  { id: 'auto-repair', name: 'Auto Repair', icon: '🚗', description: 'Vehicle services' },
  { id: 'pet-grooming', name: 'Pet Grooming', icon: '🐕', description: 'Pet care services' },
  { id: 'photography', name: 'Photography', icon: '📷', description: 'Photo sessions' },
  { id: 'consulting', name: 'Consulting', icon: '💼', description: 'Professional services' },
  { id: 'restaurant', name: 'Restaurant', icon: '🍽️', description: 'Food & dining' },
  { id: 'other', name: 'Other', icon: '🏢', description: 'Custom setup' },
];

const LANGUAGES = [
  { id: 'en' as const, name: 'English', flag: '🇺🇸' },
  { id: 'es' as const, name: 'Spanish', flag: '🇪🇸' },
  { id: 'de' as const, name: 'German', flag: '🇩🇪' },
  { id: 'it' as const, name: 'Italian', flag: '🇮🇹' },
];

const TONES = [
  { id: 'professional' as const, name: 'Professional', description: 'Formal and courteous', icon: '👔' },
  { id: 'friendly' as const, name: 'Friendly', description: 'Warm and welcoming', icon: '😊' },
  { id: 'casual' as const, name: 'Casual', description: 'Relaxed and informal', icon: '🤙' },
];

const DEFAULT_GREETINGS: Record<string, string> = {
  en: 'Hello! Thank you for calling {businessName}. How can I help you today?',
  es: '¡Hola! Gracias por llamar a {businessName}. ¿En qué puedo ayudarle?',
  de: 'Hallo! Danke für Ihren Anruf bei {businessName}. Wie kann ich Ihnen helfen?',
  it: 'Ciao! Grazie per aver chiamato {businessName}. Come posso aiutarti?',
};

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

function StepIndicator({ currentStep, totalSteps: _totalSteps }: { currentStep: number; totalSteps: number }) {
  const steps = [
    { num: 1, label: 'Account' },
    { num: 2, label: 'Business' },
    { num: 3, label: 'AI Setup' },
    { num: 4, label: 'Launch' },
  ];

  return (
    <div className="flex items-center justify-center mb-8">
      {steps.map((step, index) => (
        <React.Fragment key={step.num}>
          <div className="flex flex-col items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                step.num < currentStep
                  ? 'bg-green-500 text-white'
                  : step.num === currentStep
                    ? 'bg-primary text-white ring-4 ring-primary/20'
                    : 'bg-gray-100 text-gray-400'
              }`}
            >
              {step.num < currentStep ? (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              ) : (
                step.num
              )}
            </div>
            <span className={`mt-2 text-xs font-medium ${step.num === currentStep ? 'text-primary' : 'text-gray-400'}`}>
              {step.label}
            </span>
          </div>
          {index < steps.length - 1 && (
            <div className={`w-12 h-0.5 mx-2 ${step.num < currentStep ? 'bg-green-500' : 'bg-gray-200'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

function PasswordStrength({ password }: { password: string }) {
  const strength = useMemo(() => {
    let score = 0;
    if (password.length >= 8) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
  }, [password]);

  if (!password) return null;

  const colors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-green-500'];
  const labels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'];

  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className={`h-1 flex-1 rounded-full ${i < strength ? colors[strength - 1] : 'bg-gray-200'}`} />
        ))}
      </div>
      <span className="text-xs text-gray-500">{labels[strength - 1] || 'Enter password'}</span>
    </div>
  );
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function RegistrationWizard() {
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [data, setData] = useState<RegistrationData>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    agreedToTerms: false,
    businessName: '',
    industryId: '',
    phone: '',
    address: '',
    language: 'en',
    tone: 'friendly',
    greeting: DEFAULT_GREETINGS.en,
  });

  const updateData = (updates: Partial<RegistrationData>) => {
    setData((prev) => ({ ...prev, ...updates }));
    // Clear related errors
    const errorKeys = Object.keys(updates);
    setErrors((prev) => {
      const newErrors = { ...prev };
      errorKeys.forEach((key) => delete newErrors[key]);
      return newErrors;
    });
  };

  // Update greeting when language or business name changes
  const updateGreeting = (lang: string, businessName: string) => {
    const template = DEFAULT_GREETINGS[lang] || DEFAULT_GREETINGS.en;
    return template.replace('{businessName}', businessName || 'your business');
  };

  // ============================================================================
  // VALIDATION
  // ============================================================================

  const validateStep = (stepNum: number): boolean => {
    const newErrors: Record<string, string> = {};

    if (stepNum === 1) {
      if (!data.firstName.trim()) newErrors.firstName = 'First name is required';
      if (!data.lastName.trim()) newErrors.lastName = 'Last name is required';
      if (!data.email.trim()) newErrors.email = 'Email is required';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) newErrors.email = 'Invalid email format';
      if (!data.password) newErrors.password = 'Password is required';
      else if (data.password.length < 8) newErrors.password = 'Password must be at least 8 characters';
      if (data.password !== data.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';
      if (!data.agreedToTerms) newErrors.agreedToTerms = 'You must agree to the terms';
    }

    if (stepNum === 2) {
      if (!data.businessName.trim()) newErrors.businessName = 'Business name is required';
      if (!data.industryId) newErrors.industryId = 'Please select an industry';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((prev) => Math.min(prev + 1, 4));
    }
  };

  const handleBack = () => {
    setStep((prev) => Math.max(prev - 1, 1));
  };

  // ============================================================================
  // SUBMIT
  // ============================================================================

  const handleSubmit = async () => {
    if (!validateStep(step)) return;

    setIsLoading(true);

    try {
      // Call combined registration + onboarding endpoint
      await authApi.registerWithOnboarding({
        // Account
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        password: data.password,
        // Business
        businessName: data.businessName,
        industryId: data.industryId || undefined,
        phone: data.phone || undefined,
        address: data.address || undefined,
        // AI
        language: data.language,
        tone: data.tone,
        greeting: data.greeting,
      });

      // Show success step with email verification instructions
      setStep(5);
    } catch (error) {
      toast.error('Registration failed', error instanceof Error ? error.message : 'Please try again');
    } finally {
      setIsLoading(false);
    }
  };

  // ============================================================================
  // STEP CONTENT
  // ============================================================================

  const renderStep = () => {
    switch (step) {
      // ========== STEP 1: ACCOUNT ==========
      case 1:
        return (
          <div className="space-y-5">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Create your account</h2>
              <p className="mt-1 text-gray-500">Let's get you started with VECTERAI</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">First Name</label>
                <input
                  type="text"
                  value={data.firstName}
                  onChange={(e) => updateData({ firstName: e.target.value })}
                  placeholder="John"
                  className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.firstName ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                />
                {errors.firstName && <p className="mt-1 text-xs text-red-600">{errors.firstName}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Last Name</label>
                <input
                  type="text"
                  value={data.lastName}
                  onChange={(e) => updateData({ lastName: e.target.value })}
                  placeholder="Smith"
                  className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.lastName ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                />
                {errors.lastName && <p className="mt-1 text-xs text-red-600">{errors.lastName}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Work Email</label>
              <input
                type="email"
                value={data.email}
                onChange={(e) => updateData({ email: e.target.value })}
                placeholder="you@company.com"
                className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.email ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={data.password}
                  onChange={(e) => updateData({ password: e.target.value })}
                  placeholder="Create a strong password"
                  className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary pr-12 ${errors.password ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
              <PasswordStrength password={data.password} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm Password</label>
              <input
                type="password"
                value={data.confirmPassword}
                onChange={(e) => updateData({ confirmPassword: e.target.value })}
                placeholder="Confirm your password"
                className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.confirmPassword ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
              />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-600">{errors.confirmPassword}</p>}
            </div>

            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={data.agreedToTerms}
                onChange={(e) => updateData({ agreedToTerms: e.target.checked })}
                className="mt-1 w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary/20"
              />
              <label className="text-sm text-gray-600">
                I agree to the{' '}
                <Link href="/terms" className="text-primary hover:underline">Terms</Link> and{' '}
                <Link href="/privacy" className="text-primary hover:underline">Privacy Policy</Link>
              </label>
            </div>
            {errors.agreedToTerms && <p className="text-xs text-red-600">{errors.agreedToTerms}</p>}
          </div>
        );

      // ========== STEP 2: BUSINESS ==========
      case 2:
        return (
          <div className="space-y-5">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Tell us about your business</h2>
              <p className="mt-1 text-gray-500">We'll customize your AI assistant for your industry</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Business Name</label>
              <input
                type="text"
                value={data.businessName}
                onChange={(e) => {
                  updateData({
                    businessName: e.target.value,
                    greeting: updateGreeting(data.language, e.target.value),
                  });
                }}
                placeholder="Downtown Hair Studio"
                className={`w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${errors.businessName ? 'border-red-300 bg-red-50' : 'border-gray-200'}`}
              />
              {errors.businessName && <p className="mt-1 text-xs text-red-600">{errors.businessName}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Select your industry</label>
              <div className="grid grid-cols-3 gap-3">
                {INDUSTRIES.map((industry) => (
                  <button
                    key={industry.id}
                    type="button"
                    onClick={() => updateData({ industryId: industry.id })}
                    className={`p-4 border-2 rounded-xl text-left transition-all hover:border-primary/50 ${
                      data.industryId === industry.id
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-gray-200'
                    }`}
                  >
                    <span className="text-2xl">{industry.icon}</span>
                    <p className="mt-2 font-medium text-sm text-gray-900">{industry.name}</p>
                    <p className="text-xs text-gray-500">{industry.description}</p>
                  </button>
                ))}
              </div>
              {errors.industryId && <p className="mt-2 text-xs text-red-600">{errors.industryId}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone (optional)</label>
                <input
                  type="tel"
                  value={data.phone}
                  onChange={(e) => updateData({ phone: e.target.value })}
                  placeholder="+1 (555) 123-4567"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Address (optional)</label>
                <input
                  type="text"
                  value={data.address}
                  onChange={(e) => updateData({ address: e.target.value })}
                  placeholder="123 Main St, City"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>
          </div>
        );

      // ========== STEP 3: AI SETUP ==========
      case 3:
        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Configure your AI assistant</h2>
              <p className="mt-1 text-gray-500">Customize how Lucie will interact with your customers</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Language</label>
              <div className="flex gap-3">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => {
                      updateData({
                        language: lang.id,
                        greeting: updateGreeting(lang.id, data.businessName),
                      });
                    }}
                    className={`flex-1 p-4 border-2 rounded-xl text-center transition-all hover:border-primary/50 ${
                      data.language === lang.id
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-gray-200'
                    }`}
                  >
                    <span className="text-2xl">{lang.flag}</span>
                    <p className="mt-2 font-medium text-gray-900">{lang.name}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Personality & Tone</label>
              <div className="flex gap-3">
                {TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => updateData({ tone: tone.id })}
                    className={`flex-1 p-4 border-2 rounded-xl text-center transition-all hover:border-primary/50 ${
                      data.tone === tone.id
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-gray-200'
                    }`}
                  >
                    <span className="text-2xl">{tone.icon}</span>
                    <p className="mt-2 font-medium text-gray-900">{tone.name}</p>
                    <p className="text-xs text-gray-500">{tone.description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Greeting Message</label>
              <textarea
                value={data.greeting}
                onChange={(e) => updateData({ greeting: e.target.value })}
                rows={3}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                placeholder="Hello! Thank you for calling..."
              />
              <p className="mt-1 text-xs text-gray-500">This is what Lucie will say when answering calls</p>
            </div>

            {/* Preview */}
            <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-white text-xl">🎤</span>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Lucie - AI Receptionist</p>
                  <p className="text-sm text-gray-500">Preview of your assistant</p>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-sm">
                <p className="text-gray-700 italic">"{data.greeting}"</p>
              </div>
            </div>
          </div>
        );

      // ========== STEP 4: REVIEW & LAUNCH ==========
      case 4: {
        const selectedIndustry = INDUSTRIES.find((i) => i.id === data.industryId);
        const selectedLanguage = LANGUAGES.find((l) => l.id === data.language);
        const selectedTone = TONES.find((t) => t.id === data.tone);

        return (
          <div className="space-y-6">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Ready to launch!</h2>
              <p className="mt-1 text-gray-500">Review your setup and start receiving AI-powered calls</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* Account */}
              <div className="bg-gray-50 rounded-xl p-5">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <span className="text-lg">👤</span> Account
                </h3>
                <div className="mt-3 space-y-1 text-sm">
                  <p className="text-gray-600">{data.firstName} {data.lastName}</p>
                  <p className="text-gray-500">{data.email}</p>
                </div>
              </div>

              {/* Business */}
              <div className="bg-gray-50 rounded-xl p-5">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <span className="text-lg">🏢</span> Business
                </h3>
                <div className="mt-3 space-y-1 text-sm">
                  <p className="text-gray-600 font-medium">{data.businessName}</p>
                  <p className="text-gray-500">{selectedIndustry?.icon} {selectedIndustry?.name}</p>
                </div>
              </div>

              {/* AI Assistant */}
              <div className="bg-gray-50 rounded-xl p-5 col-span-2">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <span className="text-lg">🤖</span> AI Assistant
                </h3>
                <div className="mt-3 space-y-1 text-sm">
                  <p className="text-gray-500">{selectedLanguage?.flag} {selectedLanguage?.name}</p>
                  <p className="text-gray-500">{selectedTone?.icon} {selectedTone?.name} tone</p>
                </div>
              </div>
            </div>

            {/* What happens next */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border border-green-200">
              <h3 className="font-semibold text-green-900 mb-3">What happens when you launch:</h3>
              <ul className="space-y-2">
                {[
                  'Your AI receptionist (Lucie) will be activated',
                  "You'll get a dedicated phone number for customers to call",
                  'Knowledge base seeded with industry-specific FAQs',
                  'Dashboard ready to manage appointments & customers',
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-green-800">
                    <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      }

      // ========== STEP 5: SUCCESS - CHECK EMAIL ==========
      case 5:
        return (
          <div className="text-center py-8">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Check Your Email</h2>
            <p className="text-gray-600 mb-6 max-w-md mx-auto">
              We&apos;ve sent a verification link to <strong>{data.email}</strong>. Please click the link to activate your account.
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800 max-w-md mx-auto mb-6">
              <p className="font-medium mb-1">Didn&apos;t receive the email?</p>
              <p>Check your spam folder or wait a few minutes for the email to arrive.</p>
            </div>
            <Link
              href="/login"
              className="inline-block px-6 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors"
            >
              Go to Login
            </Link>
          </div>
        );

      default:
        return null;
    }
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  // Don't show wizard chrome on success step
  if (step === 5) {
    return (
      <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100 max-w-3xl mx-auto">
        {renderStep()}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100 max-w-3xl mx-auto">
      <StepIndicator currentStep={step} totalSteps={4} />

      {renderStep()}

      {/* Navigation */}
      <div className="mt-8 flex items-center justify-between">
        {step > 1 ? (
          <button
            type="button"
            onClick={handleBack}
            disabled={isLoading}
            className="px-6 py-3 text-gray-600 hover:text-gray-900 font-medium transition-colors disabled:opacity-50"
          >
            ← Back
          </button>
        ) : (
          <div />
        )}

        {step < 4 ? (
          <button
            type="button"
            onClick={handleNext}
            className="px-8 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary/90 transition-colors"
          >
            Continue →
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isLoading}
            className="px-8 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {isLoading ? (
              <>
                <Spinner className="w-5 h-5" />
                Launching...
              </>
            ) : (
              <>
                🚀 Launch My AI Receptionist
              </>
            )}
          </button>
        )}
      </div>

      {/* Login link */}
      <p className="mt-6 text-center text-sm text-gray-500">
        Already have an account?{' '}
        <Link href="/login" className="text-primary font-semibold hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
