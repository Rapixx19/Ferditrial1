import type { Industry, LanguageOption } from './types';

export const TOTAL_STEPS = 6;

export const STEP_HEADERS: Record<number, { title: string; subtitle: string }> = {
  1: { title: "Let's set up your business", subtitle: 'Tell us about your business to get started' },
  2: { title: 'Industry', subtitle: 'Select your industry for optimized AI responses' },
  3: { title: 'AI Assistant', subtitle: 'Configure your AI assistant language and personality' },
  4: { title: 'Add your services', subtitle: 'What services does your business offer?' },
  5: { title: 'Add your team', subtitle: 'Who will be using the platform?' },
  6: { title: 'Review & launch', subtitle: 'Make sure everything looks good before we get started' },
};

export const FALLBACK_INDUSTRIES: Industry[] = [
  { id: 'restaurant', name: 'Restaurant', description: 'Dine-in, delivery, takeout & reservations' },
  { id: 'hair-salon', name: 'Hair Salon', description: 'Haircuts, styling, coloring' },
  { id: 'barbershop', name: 'Barbershop', description: "Men's grooming and haircuts" },
  { id: 'nail-salon', name: 'Nail Salon', description: 'Manicures, pedicures, nail art' },
  { id: 'spa-wellness', name: 'Spa & Wellness', description: 'Massage, facials, body treatments' },
  { id: 'dental', name: 'Dental Clinic', description: 'General and cosmetic dentistry' },
  { id: 'medical', name: 'Medical Practice', description: 'General practice, specialists' },
  { id: 'fitness', name: 'Fitness Studio', description: 'Personal training, classes' },
  { id: 'auto-repair', name: 'Auto Repair', description: 'Vehicle maintenance and repairs' },
  { id: 'pet-grooming', name: 'Pet Grooming', description: 'Pet care and grooming services' },
  { id: 'photography', name: 'Photography', description: 'Photo sessions and events' },
  { id: 'consulting', name: 'Consulting', description: 'Business and professional consulting' },
  { id: 'other', name: 'Other', description: 'Custom industry setup' },
];

export const LANGUAGE_OPTIONS: { value: LanguageOption; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'de', label: 'German' },
  { value: 'it', label: 'Italian' },
];

export const TONE_OPTIONS: { value: string; label: string; description: string }[] = [
  { value: 'professional', label: 'Professional', description: 'Formal, courteous, and efficient communication' },
  { value: 'friendly', label: 'Friendly', description: 'Warm, welcoming, and conversational style' },
  { value: 'casual', label: 'Casual', description: 'Relaxed, informal, and approachable manner' },
];

export const DEFAULT_GREETINGS: Record<LanguageOption, string> = {
  en: 'Hello! Thank you for calling {businessName}. How can I help you today?',
  es: '¡Hola! Gracias por llamar a {businessName}. ¿En qué puedo ayudarle hoy?',
  de: 'Hallo! Vielen Dank für Ihren Anruf bei {businessName}. Wie kann ich Ihnen heute helfen?',
  it: 'Ciao! Grazie per aver chiamato {businessName}. Come posso aiutarti oggi?',
};
