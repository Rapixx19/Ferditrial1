import type { OnboardingFormData, Industry, ServiceEntry, StaffEntry } from '../types';
import { LANGUAGE_OPTIONS, TONE_OPTIONS } from '../constants';
import { NavigationButtons } from './navigation-buttons';

interface StepReviewProps {
  formData: OnboardingFormData;
  services: ServiceEntry[];
  staff: StaffEntry[];
  industries: Industry[];
  setStep: (step: number) => void;
  onBack: () => void;
  onSubmit: () => void;
  isLoading: boolean;
}

export function StepReview({
  formData,
  services,
  staff,
  industries,
  setStep,
  onBack,
  onSubmit,
  isLoading,
}: StepReviewProps) {
  const selectedLanguage = LANGUAGE_OPTIONS.find((l) => l.value === formData.language);
  const selectedTone = TONE_OPTIONS.find((t) => t.value === formData.tone);

  return (
    <div className="space-y-6">
      {/* Business Info Summary */}
      <div className="bg-slate-50 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Business Info</h3>
          <button
            onClick={() => setStep(1)}
            className="text-xs text-primary hover:underline"
          >
            Edit
          </button>
        </div>
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-gray-500 text-sm">Business Name</span>
            <span className="font-medium text-gray-900 text-sm">{formData.businessName}</span>
          </div>
          {formData.subdomain && (
            <div className="flex justify-between items-center">
              <span className="text-gray-500 text-sm">URL</span>
              <span className="font-medium text-primary text-sm">
                {formData.subdomain}.vecterai.com
              </span>
            </div>
          )}
          {formData.email && (
            <div className="flex justify-between items-center">
              <span className="text-gray-500 text-sm">Email</span>
              <span className="font-medium text-gray-900 text-sm">{formData.email}</span>
            </div>
          )}
          {formData.website && (
            <div className="flex justify-between items-center">
              <span className="text-gray-500 text-sm">Website</span>
              <span className="font-medium text-gray-900 text-sm">{formData.website}</span>
            </div>
          )}
          {formData.address && (
            <div className="flex justify-between items-center">
              <span className="text-gray-500 text-sm">Address</span>
              <span className="font-medium text-gray-900 text-sm">{formData.address}</span>
            </div>
          )}
          {formData.phoneNumber && (
            <div className="flex justify-between items-center">
              <span className="text-gray-500 text-sm">Phone</span>
              <span className="font-medium text-gray-900 text-sm">{formData.phoneNumber}</span>
            </div>
          )}
          {formData.transferNumber && (
            <div className="flex justify-between items-center">
              <span className="text-gray-500 text-sm">Transfer Number</span>
              <span className="font-medium text-gray-900 text-sm">{formData.transferNumber}</span>
            </div>
          )}
          {formData.timezone && (
            <div className="flex justify-between items-center">
              <span className="text-gray-500 text-sm">Timezone</span>
              <span className="font-medium text-gray-900 text-sm">{formData.timezone}</span>
            </div>
          )}
          {formData.businessHours && Object.keys(formData.businessHours).length > 0 && (
            <div>
              <span className="text-gray-500 text-sm block mb-1">Business Hours</span>
              <div className="space-y-1">
                {Object.entries(formData.businessHours).map(([day, hours]) => (
                  <div key={day} className="flex justify-between items-center text-sm">
                    <span className="text-gray-600 capitalize">{day}</span>
                    <span className="text-gray-900">{hours.open} - {hours.close}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Industry Summary */}
      <div className="bg-slate-50 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Industry</h3>
          <button
            onClick={() => setStep(2)}
            className="text-xs text-primary hover:underline"
          >
            Edit
          </button>
        </div>
        <p className="text-sm text-gray-700">
          {formData.industryId
            ? industries.find((i) => i.id === formData.industryId)?.name || formData.industryId
            : 'Not selected'}
        </p>
      </div>

      {/* AI Assistant Summary */}
      <div className="bg-slate-50 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">AI Assistant</h3>
          <button
            onClick={() => setStep(3)}
            className="text-xs text-primary hover:underline"
          >
            Edit
          </button>
        </div>
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-gray-500 text-sm">Language</span>
            <span className="font-medium text-gray-900 text-sm">
              {selectedLanguage?.label || 'English'}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-500 text-sm">Tone</span>
            <span className="font-medium text-gray-900 text-sm">
              {selectedTone?.label || 'Friendly'}
            </span>
          </div>
          {formData.greeting && (
            <div>
              <span className="text-gray-500 text-sm block mb-1">Greeting</span>
              <p className="text-sm text-gray-700 bg-white rounded-lg p-3 border border-gray-100 italic">
                &ldquo;{formData.greeting}&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Services Summary */}
      <div className="bg-slate-50 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Services</h3>
          <button
            onClick={() => setStep(4)}
            className="text-xs text-primary hover:underline"
          >
            Edit
          </button>
        </div>
        {services.filter((s) => s.name.trim()).length > 0 ? (
          <div className="space-y-2">
            {services
              .filter((s) => s.name.trim())
              .map((service, i) => (
                <div key={i} className="flex justify-between items-center text-sm">
                  <span className="text-gray-700">{service.name}</span>
                  <span className="text-gray-500">
                    {service.duration}min - ${service.price.toFixed(2)}
                  </span>
                </div>
              ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400">No services added</p>
        )}
      </div>

      {/* Staff Summary */}
      <div className="bg-slate-50 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Team</h3>
          <button
            onClick={() => setStep(5)}
            className="text-xs text-primary hover:underline"
          >
            Edit
          </button>
        </div>
        {staff.filter((s) => s.name.trim()).length > 0 ? (
          <div className="space-y-2">
            {staff
              .filter((s) => s.name.trim())
              .map((member, i) => (
                <div key={i} className="flex justify-between items-center text-sm">
                  <span className="text-gray-700">{member.name}</span>
                  <span className="text-gray-500">{member.role || 'Staff'}</span>
                </div>
              ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400">No team members added</p>
        )}
      </div>

      {/* What's included */}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-gray-700">What you get:</h4>
        <ul className="space-y-2">
          {[
            'AI-powered voice calls',
            'WhatsApp & SMS messaging',
            'Smart appointment scheduling',
            'Customer management',
            'Real-time analytics',
          ].map((feature, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
              <svg className="w-5 h-5 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {feature}
            </li>
          ))}
        </ul>
      </div>

      <NavigationButtons
        onBack={onBack}
        onNext={onSubmit}
        nextLabel="Create Business"
        isLoading={isLoading}
        loadingLabel="Creating..."
      />
    </div>
  );
}
