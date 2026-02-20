import { Injectable } from '@nestjs/common';
import {
  SupportedLanguage,
  LanguageConfig,
  Translations,
  LANGUAGE_CONFIGS,
  DEFAULT_LANGUAGE,
  isValidLanguage,
  getLanguageConfig,
} from './language.types.js';
import { TRANSLATIONS } from './translations/index.js';
import {
  VoiceProviderConfig,
  getVoiceProviderConfig,
  getElevenLabsVoice,
  getElevenLabsModel,
} from './voice-providers.config.js';

type CommandType = keyof Translations['commands'];
type MessageKey = keyof Translations['messages'];
type VoiceKey = keyof Translations['voice'];
type VapiToolKey = keyof Translations['vapiTools'];
type SmsKey = keyof Translations['sms'];

@Injectable()
export class LanguageService {
  /**
   * Get the translations for a language
   */
  getTranslations(lang: string | null | undefined): Translations {
    const validLang = this.validateLanguage(lang);
    return TRANSLATIONS[validLang];
  }

  /**
   * Get a translated message with variable substitution
   */
  getMessage(
    lang: string | null | undefined,
    key: MessageKey,
    variables?: Record<string, string>,
  ): string {
    const translations = this.getTranslations(lang);
    let message = translations.messages[key] || TRANSLATIONS[DEFAULT_LANGUAGE].messages[key] || key;

    if (variables) {
      message = this.interpolate(message, variables);
    }

    return message;
  }

  /**
   * Get a voice prompt with variable substitution
   */
  getVoicePrompt(
    lang: string | null | undefined,
    key: VoiceKey,
    variables?: Record<string, string>,
  ): string {
    const translations = this.getTranslations(lang);
    let message = translations.voice[key] || TRANSLATIONS[DEFAULT_LANGUAGE].voice[key] || key;

    if (variables) {
      message = this.interpolate(message, variables);
    }

    return message;
  }

  /**
   * Get a VAPI tool message with variable substitution
   */
  getVapiToolMessage(
    lang: string | null | undefined,
    key: VapiToolKey,
    variables?: Record<string, string>,
  ): string {
    const translations = this.getTranslations(lang);
    let message =
      translations.vapiTools[key] || TRANSLATIONS[DEFAULT_LANGUAGE].vapiTools[key] || key;

    if (variables) {
      message = this.interpolate(message, variables);
    }

    return message;
  }

  /**
   * Get an SMS message with variable substitution
   */
  getSmsMessage(
    lang: string | null | undefined,
    key: SmsKey,
    variables?: Record<string, string>,
  ): string {
    const translations = this.getTranslations(lang);
    let message = translations.sms[key] || TRANSLATIONS[DEFAULT_LANGUAGE].sms[key] || key;

    if (variables) {
      message = this.interpolate(message, variables);
    }

    return message;
  }

  /**
   * Get command keywords for a specific command type
   */
  getCommands(lang: string | null | undefined, commandType: CommandType): string[] {
    const translations = this.getTranslations(lang);
    return (
      translations.commands[commandType] ||
      TRANSLATIONS[DEFAULT_LANGUAGE].commands[commandType] ||
      []
    );
  }

  /**
   * Check if text matches any of the command keywords
   */
  matchesCommand(text: string, lang: string | null | undefined, commandType: CommandType): boolean {
    const commands = this.getCommands(lang, commandType);
    const normalizedText = text.toLowerCase().trim();
    return commands.some((cmd) => normalizedText.includes(cmd.toLowerCase()));
  }

  /**
   * Get day-related keywords
   */
  getDays(lang: string | null | undefined): {
    today: string;
    tomorrow: string;
    weekdays: string[];
    weekdaysShort: string[];
  } {
    const translations = this.getTranslations(lang);
    return translations.days;
  }

  /**
   * Get month names
   */
  getMonths(lang: string | null | undefined): string[] {
    const translations = this.getTranslations(lang);
    return translations.months;
  }

  /**
   * Get time-related keywords
   */
  getTimeKeywords(lang: string | null | undefined): {
    morning: string;
    afternoon: string;
    evening: string;
  } {
    const translations = this.getTranslations(lang);
    return translations.timeKeywords;
  }

  /**
   * Get time of day greetings (Good morning, etc.)
   */
  getTimeOfDay(lang: string | null | undefined): {
    morning: string;
    afternoon: string;
    evening: string;
  } {
    const translations = this.getTranslations(lang);
    return translations.timeOfDay;
  }

  /**
   * Get the current time of day greeting word
   */
  getCurrentTimeOfDay(lang: string | null | undefined): string {
    const hour = new Date().getHours();
    const timeOfDay = this.getTimeOfDay(lang);

    if (hour < 12) {
      return timeOfDay.morning;
    } else if (hour < 17) {
      return timeOfDay.afternoon;
    } else {
      return timeOfDay.evening;
    }
  }

  /**
   * Get language configuration
   */
  getConfig(lang: string | null | undefined): LanguageConfig {
    return getLanguageConfig(lang);
  }

  /**
   * Get voice provider configuration for a language
   */
  getVoiceConfig(lang: string | null | undefined): VoiceProviderConfig {
    const validLang = this.validateLanguage(lang);
    return getVoiceProviderConfig(validLang);
  }

  /**
   * Get ElevenLabs voice ID for a language
   */
  getElevenLabsVoice(
    lang: string | null | undefined,
    gender: 'male' | 'female' = 'female',
  ): string {
    const validLang = this.validateLanguage(lang);
    return getElevenLabsVoice(validLang, gender);
  }

  /**
   * Get ElevenLabs model for a language
   */
  getElevenLabsModel(lang: string | null | undefined): string {
    const validLang = this.validateLanguage(lang);
    return getElevenLabsModel(validLang);
  }

  /**
   * Format a date according to the language locale
   */
  formatDate(date: Date, lang: string | null | undefined): string {
    const config = this.getConfig(lang);
    return date.toLocaleDateString(config.locale, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  /**
   * Format a date in short format
   */
  formatDateShort(date: Date, lang: string | null | undefined): string {
    const config = this.getConfig(lang);
    return date.toLocaleDateString(config.locale, {
      month: 'short',
      day: 'numeric',
    });
  }

  /**
   * Format a time according to the language locale
   */
  formatTime(date: Date, lang: string | null | undefined): string {
    const config = this.getConfig(lang);
    return date.toLocaleTimeString(config.locale, {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  /**
   * Format date and time together
   */
  formatDateTime(date: Date, lang: string | null | undefined): string {
    const config = this.getConfig(lang);
    return date.toLocaleString(config.locale, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  /**
   * Check if a language code is valid/supported
   */
  isSupported(lang: string | null | undefined): lang is SupportedLanguage {
    return isValidLanguage(lang);
  }

  /**
   * Validate and return a supported language, falling back to default
   */
  validateLanguage(lang: string | null | undefined): SupportedLanguage {
    if (isValidLanguage(lang)) {
      return lang;
    }
    return DEFAULT_LANGUAGE;
  }

  /**
   * Get all supported languages
   */
  getSupportedLanguages(): LanguageConfig[] {
    return Object.values(LANGUAGE_CONFIGS);
  }

  /**
   * Interpolate variables into a string
   * Supports {variableName} syntax
   */
  private interpolate(template: string, variables: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (match, key) => {
      return variables[key] !== undefined ? variables[key] : match;
    });
  }
}
