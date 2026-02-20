/**
 * Language Bridge Utilities
 *
 * Provides utilities to bridge between the evaluation framework's DetectableLanguage
 * and the main application's SupportedLanguage types.
 */

import { DetectableLanguage, DETECTABLE_LANGUAGES } from '../types/evaluation.types.js';
import { SupportedLanguage } from '../../language/language.types.js';

/**
 * Languages supported by both systems
 */
export const SHARED_LANGUAGES = ['en', 'de', 'es', 'it'] as const;
export type SharedLanguage = (typeof SHARED_LANGUAGES)[number];

/**
 * Checks if a DetectableLanguage is also a SupportedLanguage
 */
export function isSharedLanguage(lang: DetectableLanguage): lang is SharedLanguage {
  return SHARED_LANGUAGES.includes(lang as SharedLanguage);
}

/**
 * Checks if a language code is a valid DetectableLanguage
 */
export function isDetectableLanguage(lang: string): lang is DetectableLanguage {
  return DETECTABLE_LANGUAGES.includes(lang as DetectableLanguage);
}

/**
 * Converts a DetectableLanguage to SupportedLanguage if possible
 * Returns undefined for languages not supported by the main app
 */
export function toSupportedLanguage(lang: DetectableLanguage): SupportedLanguage | undefined {
  if (isSharedLanguage(lang)) {
    return lang as SupportedLanguage;
  }
  return undefined;
}

/**
 * Converts a SupportedLanguage to DetectableLanguage
 * All SupportedLanguages are also DetectableLanguages
 */
export function toDetectableLanguage(lang: SupportedLanguage): DetectableLanguage {
  return lang as DetectableLanguage;
}

/**
 * Gets the fallback language for unsupported languages
 * All detectable languages are now fully supported
 */
export function getFallbackLanguage(lang: DetectableLanguage): SupportedLanguage {
  if (isSharedLanguage(lang)) {
    return lang;
  }

  // Default fallback to English for any future unsupported languages
  return 'en';
}

/**
 * Language mapping information for UI display
 */
export const LANGUAGE_INFO: Record<
  DetectableLanguage,
  { name: string; nativeName: string; supported: boolean }
> = {
  en: { name: 'English', nativeName: 'English', supported: true },
  de: { name: 'German', nativeName: 'Deutsch', supported: true },
  it: { name: 'Italian', nativeName: 'Italiano', supported: true },
  es: { name: 'Spanish', nativeName: 'Español', supported: true },
};

/**
 * Gets language info for a DetectableLanguage
 */
export function getLanguageInfo(lang: DetectableLanguage): {
  name: string;
  nativeName: string;
  supported: boolean;
} {
  return LANGUAGE_INFO[lang];
}

/**
 * Result type for language detection with support information
 */
export interface DetectionWithSupportInfo {
  detectedLanguage: DetectableLanguage;
  isFullySupported: boolean;
  fallbackLanguage?: SupportedLanguage;
  confidence: number;
}

/**
 * Enriches a language detection result with support information
 */
export function enrichWithSupportInfo(
  detectedLanguage: DetectableLanguage,
  confidence: number,
): DetectionWithSupportInfo {
  const isFullySupported = isSharedLanguage(detectedLanguage);

  return {
    detectedLanguage,
    isFullySupported,
    fallbackLanguage: isFullySupported ? undefined : getFallbackLanguage(detectedLanguage),
    confidence,
  };
}
