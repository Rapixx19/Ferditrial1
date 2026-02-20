import { SupportedLanguage, Translations, DEFAULT_LANGUAGE } from '../language.types.js';
import { EN_TRANSLATIONS } from './en.js';
import { ES_TRANSLATIONS } from './es.js';
import { DE_TRANSLATIONS } from './de.js';
import { IT_TRANSLATIONS } from './it.js';

/**
 * All translations indexed by language code
 */
export const TRANSLATIONS: Record<SupportedLanguage, Translations> = {
  en: EN_TRANSLATIONS,
  es: ES_TRANSLATIONS,
  de: DE_TRANSLATIONS,
  it: IT_TRANSLATIONS,
};

/**
 * Get translations for a specific language with fallback to English
 */
export function getTranslations(lang: SupportedLanguage): Translations {
  return TRANSLATIONS[lang] || TRANSLATIONS[DEFAULT_LANGUAGE];
}

export { EN_TRANSLATIONS, ES_TRANSLATIONS, DE_TRANSLATIONS, IT_TRANSLATIONS };
