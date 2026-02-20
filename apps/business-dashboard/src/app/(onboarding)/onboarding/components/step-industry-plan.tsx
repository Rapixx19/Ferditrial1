import type { OnboardingFormData, Industry } from '../types';
import { Spinner } from './spinner';
import { NavigationButtons } from './navigation-buttons';

interface StepIndustryPlanProps {
  formData: OnboardingFormData;
  setFormData: React.Dispatch<React.SetStateAction<OnboardingFormData>>;
  industries: Industry[];
  industriesLoading: boolean;
  onNext: () => void;
  onBack: () => void;
}

export function StepIndustryPlan({
  formData,
  setFormData,
  industries,
  industriesLoading,
  onNext,
  onBack,
}: StepIndustryPlanProps) {
  return (
    <div className="space-y-6">
      {/* Industry Selection */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Select your industry</h3>
        <p className="text-xs text-gray-500 mb-4">
          This helps us optimize your AI assistant with industry-specific knowledge and responses.
        </p>
        {industriesLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner className="w-6 h-6 text-primary" />
            <span className="ml-3 text-sm text-gray-500">Loading industries...</span>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {industries.map((industry) => (
                <button
                  key={industry.id}
                  onClick={() => setFormData((prev) => ({ ...prev, industryId: industry.id }))}
                  className={`p-4 rounded-xl border-2 text-left transition-all hover:shadow-md ${
                    formData.industryId === industry.id
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="font-medium text-sm text-gray-900">{industry.name}</div>
                  {industry.description && (
                    <div className="text-xs text-gray-500 mt-1 line-clamp-2">
                      {industry.description}
                    </div>
                  )}
                </button>
              ))}
            </div>

            {!formData.industryId && (
              <p className="text-xs text-gray-400 text-center mt-3">
                You can skip this step and configure your industry later
              </p>
            )}
          </>
        )}
      </div>

      <NavigationButtons
        onBack={onBack}
        onNext={onNext}
        nextLabel={formData.industryId ? 'Continue' : 'Skip'}
      />
    </div>
  );
}
