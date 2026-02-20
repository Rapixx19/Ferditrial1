export type ToneOption = 'professional' | 'friendly' | 'casual';
export type LanguageOption = 'en' | 'es' | 'de' | 'it';

export interface OnboardingFormData {
  businessName: string;
  subdomain: string;
  industryId: string;
  phoneNumber: string;
  businessHours: Record<string, { open: string; close: string }>;
  timezone: string;
  transferNumber: string;
  address: string;
  email: string;
  website: string;
  language: LanguageOption;
  greeting: string;
  tone: ToneOption;
}

export interface Industry {
  id: string;
  name: string;
  description?: string;
  icon?: string;
}

export interface ServiceEntry {
  name: string;
  duration: number;
  price: number;
}

export interface StaffEntry {
  name: string;
  role: string;
  email: string;
}

export interface StepProps {
  formData: OnboardingFormData;
  setFormData: React.Dispatch<React.SetStateAction<OnboardingFormData>>;
  onNext: () => void;
  onBack: () => void;
}
