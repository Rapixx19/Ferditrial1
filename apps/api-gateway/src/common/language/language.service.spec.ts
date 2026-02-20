import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { LanguageService } from './language.service.js';
import { LANGUAGE_CONFIGS, DEFAULT_LANGUAGE } from './language.types.js';

describe('LanguageService', () => {
  let service: LanguageService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LanguageService],
    }).compile();

    service = module.get<LanguageService>(LanguageService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateLanguage', () => {
    it('should return the language when valid', () => {
      expect(service.validateLanguage('en')).toBe('en');
      expect(service.validateLanguage('es')).toBe('es');
      expect(service.validateLanguage('de')).toBe('de');
    });

    it('should return default language for null', () => {
      expect(service.validateLanguage(null)).toBe(DEFAULT_LANGUAGE);
    });

    it('should return default language for undefined', () => {
      expect(service.validateLanguage(undefined)).toBe(DEFAULT_LANGUAGE);
    });

    it('should return default language for unsupported language', () => {
      expect(service.validateLanguage('fr')).toBe(DEFAULT_LANGUAGE);
      expect(service.validateLanguage('invalid')).toBe(DEFAULT_LANGUAGE);
    });
  });

  describe('isSupported', () => {
    it('should return true for supported languages', () => {
      expect(service.isSupported('en')).toBe(true);
      expect(service.isSupported('es')).toBe(true);
      expect(service.isSupported('de')).toBe(true);
    });

    it('should return false for unsupported languages', () => {
      expect(service.isSupported('fr')).toBe(false);
      expect(service.isSupported(null)).toBe(false);
      expect(service.isSupported(undefined)).toBe(false);
    });
  });

  describe('getTranslations', () => {
    it('should return English translations by default', () => {
      const translations = service.getTranslations(null);

      expect(translations).toBeDefined();
      expect(translations.messages).toBeDefined();
      expect(translations.commands).toBeDefined();
      expect(translations.voice).toBeDefined();
    });

    it('should return Spanish translations', () => {
      const translations = service.getTranslations('es');

      expect(translations).toBeDefined();
      expect(translations.messages).toBeDefined();
    });

    it('should return German translations', () => {
      const translations = service.getTranslations('de');

      expect(translations).toBeDefined();
      expect(translations.messages).toBeDefined();
    });
  });

  describe('getMessage', () => {
    it('should return a translated message', () => {
      const message = service.getMessage('en', 'greeting');

      expect(typeof message).toBe('string');
      expect(message.length).toBeGreaterThan(0);
    });

    it('should interpolate variables', () => {
      const message = service.getMessage('en', 'greetingWithName', {
        name: 'John',
      });

      expect(message).toContain('John');
    });

    it('should fall back to English for unsupported languages', () => {
      const message = service.getMessage('fr', 'greeting');

      expect(typeof message).toBe('string');
      expect(message.length).toBeGreaterThan(0);
    });
  });

  describe('getVoicePrompt', () => {
    it('should return a voice prompt', () => {
      const prompt = service.getVoicePrompt('en', 'greeting');

      expect(typeof prompt).toBe('string');
      expect(prompt.length).toBeGreaterThan(0);
    });

    it('should interpolate variables in voice prompt', () => {
      const prompt = service.getVoicePrompt('en', 'greeting', {
        businessName: 'Test Salon',
      });

      expect(typeof prompt).toBe('string');
    });
  });

  describe('getVapiToolMessage', () => {
    it('should return a VAPI tool message', () => {
      const message = service.getVapiToolMessage('en', 'checkingAvailability');

      expect(typeof message).toBe('string');
      expect(message.length).toBeGreaterThan(0);
    });
  });

  describe('getSmsMessage', () => {
    it('should return an SMS message', () => {
      const message = service.getSmsMessage('en', 'appointmentConfirmation');

      expect(typeof message).toBe('string');
      expect(message.length).toBeGreaterThan(0);
    });

    it('should interpolate variables in SMS message', () => {
      const message = service.getSmsMessage('en', 'appointmentConfirmation', {
        businessName: 'Test Salon',
        date: '2025-01-20',
        time: '10:00 AM',
      });

      expect(typeof message).toBe('string');
    });
  });

  describe('getCommands', () => {
    it('should return command keywords for confirm', () => {
      const commands = service.getCommands('en', 'confirm');

      expect(Array.isArray(commands)).toBe(true);
      expect(commands.length).toBeGreaterThan(0);
    });

    it('should return command keywords for cancel', () => {
      const commands = service.getCommands('en', 'cancel');

      expect(Array.isArray(commands)).toBe(true);
    });

    it('should return Spanish commands', () => {
      const commands = service.getCommands('es', 'confirm');

      expect(Array.isArray(commands)).toBe(true);
      expect(commands.length).toBeGreaterThan(0);
    });
  });

  describe('matchesCommand', () => {
    it('should match confirm command', () => {
      const result = service.matchesCommand('yes', 'en', 'confirm');

      expect(result).toBe(true);
    });

    it('should be case-insensitive', () => {
      const result = service.matchesCommand('YES', 'en', 'confirm');

      expect(result).toBe(true);
    });

    it('should not match unrelated text', () => {
      const result = service.matchesCommand('hello world', 'en', 'confirm');

      expect(result).toBe(false);
    });
  });

  describe('getDays', () => {
    it('should return day-related keywords', () => {
      const days = service.getDays('en');

      expect(days.today).toBeDefined();
      expect(days.tomorrow).toBeDefined();
      expect(Array.isArray(days.weekdays)).toBe(true);
      expect(days.weekdays.length).toBe(7);
      expect(Array.isArray(days.weekdaysShort)).toBe(true);
    });

    it('should return German day names', () => {
      const days = service.getDays('de');

      expect(days.today).toBeDefined();
      expect(days.tomorrow).toBeDefined();
    });
  });

  describe('getMonths', () => {
    it('should return 12 months', () => {
      const months = service.getMonths('en');

      expect(months).toHaveLength(12);
    });
  });

  describe('getTimeKeywords', () => {
    it('should return time keywords', () => {
      const keywords = service.getTimeKeywords('en');

      expect(keywords.morning).toBeDefined();
      expect(keywords.afternoon).toBeDefined();
      expect(keywords.evening).toBeDefined();
    });
  });

  describe('getTimeOfDay', () => {
    it('should return time of day greetings', () => {
      const timeOfDay = service.getTimeOfDay('en');

      expect(timeOfDay.morning).toBeDefined();
      expect(timeOfDay.afternoon).toBeDefined();
      expect(timeOfDay.evening).toBeDefined();
    });
  });

  describe('getCurrentTimeOfDay', () => {
    it('should return a greeting string', () => {
      const greeting = service.getCurrentTimeOfDay('en');

      expect(typeof greeting).toBe('string');
      expect(greeting.length).toBeGreaterThan(0);
    });
  });

  describe('getConfig', () => {
    it('should return language config for English', () => {
      const config = service.getConfig('en');

      expect(config).toEqual(LANGUAGE_CONFIGS.en);
      expect(config.code).toBe('en');
      expect(config.locale).toBe('en-US');
    });

    it('should return language config for Spanish', () => {
      const config = service.getConfig('es');

      expect(config.code).toBe('es');
      expect(config.locale).toBe('es-ES');
    });

    it('should return default config for unsupported language', () => {
      const config = service.getConfig('fr');

      expect(config.code).toBe(DEFAULT_LANGUAGE);
    });
  });

  describe('getVoiceConfig', () => {
    it('should return voice provider config for English', () => {
      const voiceConfig = service.getVoiceConfig('en');

      expect(voiceConfig.twilio).toBeDefined();
      expect(voiceConfig.deepgram).toBeDefined();
      expect(voiceConfig.elevenLabs).toBeDefined();
    });

    it('should return voice provider config for Spanish', () => {
      const voiceConfig = service.getVoiceConfig('es');

      expect(voiceConfig.twilio.language).toBe('es-ES');
    });
  });

  describe('getElevenLabsVoice', () => {
    it('should return female voice by default', () => {
      const voiceId = service.getElevenLabsVoice('en');

      expect(typeof voiceId).toBe('string');
      expect(voiceId.length).toBeGreaterThan(0);
    });

    it('should return male voice when specified', () => {
      const voiceId = service.getElevenLabsVoice('en', 'male');

      expect(typeof voiceId).toBe('string');
      expect(voiceId.length).toBeGreaterThan(0);
    });
  });

  describe('getElevenLabsModel', () => {
    it('should return turbo model for English', () => {
      const model = service.getElevenLabsModel('en');

      expect(model).toBe('eleven_turbo_v2_5');
    });

    it('should return multilingual model for non-English', () => {
      expect(service.getElevenLabsModel('es')).toBe('eleven_multilingual_v2');
      expect(service.getElevenLabsModel('de')).toBe('eleven_multilingual_v2');
    });
  });

  describe('formatDate', () => {
    it('should format date according to English locale', () => {
      const date = new Date('2025-01-20T10:00:00Z');
      const formatted = service.formatDate(date, 'en');

      expect(typeof formatted).toBe('string');
      expect(formatted.length).toBeGreaterThan(0);
    });

    it('should format date according to German locale', () => {
      const date = new Date('2025-01-20T10:00:00Z');
      const formatted = service.formatDate(date, 'de');

      expect(typeof formatted).toBe('string');
    });
  });

  describe('formatDateShort', () => {
    it('should return short date format', () => {
      const date = new Date('2025-01-20T10:00:00Z');
      const formatted = service.formatDateShort(date, 'en');

      expect(typeof formatted).toBe('string');
    });
  });

  describe('formatTime', () => {
    it('should format time according to locale', () => {
      const date = new Date('2025-01-20T10:30:00Z');
      const formatted = service.formatTime(date, 'en');

      expect(typeof formatted).toBe('string');
    });
  });

  describe('formatDateTime', () => {
    it('should format date and time together', () => {
      const date = new Date('2025-01-20T10:30:00Z');
      const formatted = service.formatDateTime(date, 'en');

      expect(typeof formatted).toBe('string');
      expect(formatted.length).toBeGreaterThan(0);
    });
  });

  describe('getSupportedLanguages', () => {
    it('should return all supported language configs', () => {
      const languages = service.getSupportedLanguages();

      expect(Array.isArray(languages)).toBe(true);
      expect(languages.length).toBe(4); // en, es, de, it

      const codes = languages.map((l) => l.code);
      expect(codes).toContain('en');
      expect(codes).toContain('es');
      expect(codes).toContain('de');
      expect(codes).toContain('it');
    });
  });
});
