'use client';

import { useState, useCallback } from 'react';
import type { OnboardingFormData, LanguageOption } from '../types';
import { LANGUAGE_OPTIONS, TONE_OPTIONS, DEFAULT_GREETINGS } from '../constants';
import { NavigationButtons } from './navigation-buttons';

interface StepAiAssistantProps {
  formData: OnboardingFormData;
  setFormData: React.Dispatch<React.SetStateAction<OnboardingFormData>>;
  onNext: () => void;
  onBack: () => void;
}

export function StepAiAssistant({ formData, setFormData, onNext, onBack }: StepAiAssistantProps) {
  const [greetingEdited, setGreetingEdited] = useState(false);

  const getDefaultGreeting = useCallback(
    (lang: LanguageOption) => {
      return DEFAULT_GREETINGS[lang].replace('{businessName}', formData.businessName || 'your business');
    },
    [formData.businessName],
  );

  const handleLanguageChange = (lang: LanguageOption) => {
    setFormData((prev) => {
      const updates: Partial<OnboardingFormData> = { language: lang };
      if (!greetingEdited) {
        updates.greeting = DEFAULT_GREETINGS[lang].replace('{businessName}', prev.businessName || 'your business');
      }
      return { ...prev, ...updates };
    });
  };

  const handleGreetingChange = (value: string) => {
    setGreetingEdited(true);
    setFormData((prev) => ({ ...prev, greeting: value }));
  };

  const resetGreeting = () => {
    setGreetingEdited(false);
    setFormData((prev) => ({
      ...prev,
      greeting: getDefaultGreeting(prev.language),
    }));
  };

  const languageLabel = LANGUAGE_OPTIONS.find((l) => l.value === formData.language)?.label || 'English';

  return (
    <div className="space-y-6">
      {/* Language */}
      <div>
        <label htmlFor="language" className="block text-sm font-medium text-gray-700 mb-2">
          Assistant Language
        </label>
        <select
          id="language"
          value={formData.language}
          onChange={(e) => handleLanguageChange(e.target.value as LanguageOption)}
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all bg-white"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Tone */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Conversation Tone
        </label>
        <div className="grid grid-cols-3 gap-3">
          {TONE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFormData((prev) => ({ ...prev, tone: opt.value as OnboardingFormData['tone'] }))}
              className={`p-4 rounded-xl border-2 text-left transition-all hover:shadow-md ${
                formData.tone === opt.value
                  ? 'border-primary bg-primary/5 shadow-sm'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-medium text-sm text-gray-900">{opt.label}</div>
              <div className="text-xs text-gray-500 mt-1">{opt.description}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Greeting Message */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="greeting" className="block text-sm font-medium text-gray-700">
            Greeting Message
          </label>
          {greetingEdited && (
            <button
              onClick={resetGreeting}
              className="text-xs text-primary hover:underline"
            >
              Reset to default
            </button>
          )}
        </div>
        <textarea
          id="greeting"
          value={formData.greeting || getDefaultGreeting(formData.language)}
          onChange={(e) => handleGreetingChange(e.target.value)}
          maxLength={500}
          rows={3}
          className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
          placeholder="Enter a custom greeting for your AI assistant..."
        />
        <p className="mt-1 text-xs text-gray-400 text-right">
          {(formData.greeting || getDefaultGreeting(formData.language)).length}/500
        </p>
      </div>

      {/* Voice Info Card */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
        <div className="flex gap-3">
          <svg className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
          </svg>
          <div>
            <p className="text-sm font-medium text-blue-900">Voice Configuration</p>
            <p className="text-xs text-blue-700 mt-1">
              Your AI assistant will use a natural-sounding voice optimized for {languageLabel}.
              You can customize the voice in Settings after setup.
            </p>
          </div>
        </div>
      </div>

      <NavigationButtons onBack={onBack} onNext={onNext} />
    </div>
  );
}
