import { SupportedLanguage } from './language.types.js';

/**
 * Voice configuration for different providers
 */
export interface VoiceProviderConfig {
  twilio: {
    language: string;
    voice: string;
  };
  deepgram: {
    language: string;
    model: string;
  };
  elevenLabs: {
    voiceId: string;
    model: string;
  };
}

/**
 * ElevenLabs voice IDs for different languages
 * Using multilingual voices that support the target language
 */
export const ELEVENLABS_VOICES: Record<SupportedLanguage, { female: string; male: string }> = {
  en: {
    female: '21m00Tcm4TlvDq8ikWAM', // Rachel - American English
    male: 'TxGEqnHWrfWFTfGW9XjX', // Josh - American English
  },
  es: {
    female: 'XrExE9yKIg1WjnnlVkGX', // Matilda - Multilingual (Spanish)
    male: 'TX3LPaxmHKxFdv7VOQHJ', // Liam - Multilingual (Spanish)
  },
  de: {
    female: 'XrExE9yKIg1WjnnlVkGX', // Matilda - Multilingual (German)
    male: 'TX3LPaxmHKxFdv7VOQHJ', // Liam - Multilingual (German)
  },
  it: {
    female: 'XrExE9yKIg1WjnnlVkGX', // Matilda - Multilingual (Italian)
    male: 'TX3LPaxmHKxFdv7VOQHJ', // Liam - Multilingual (Italian)
  },
};

/**
 * Voice provider configurations for each supported language
 */
export const VOICE_PROVIDER_CONFIGS: Record<SupportedLanguage, VoiceProviderConfig> = {
  en: {
    twilio: {
      language: 'en-US',
      voice: 'Polly.Joanna-Neural',
    },
    deepgram: {
      language: 'en',
      model: 'nova-2',
    },
    elevenLabs: {
      voiceId: ELEVENLABS_VOICES.en.female,
      model: 'eleven_turbo_v2_5',
    },
  },
  es: {
    twilio: {
      language: 'es-ES',
      voice: 'Polly.Lucia-Neural',
    },
    deepgram: {
      language: 'es',
      model: 'nova-2',
    },
    elevenLabs: {
      voiceId: ELEVENLABS_VOICES.es.female,
      model: 'eleven_multilingual_v2',
    },
  },
  de: {
    twilio: {
      language: 'de-DE',
      voice: 'Polly.Vicki-Neural',
    },
    deepgram: {
      language: 'de',
      model: 'nova-2',
    },
    elevenLabs: {
      voiceId: ELEVENLABS_VOICES.de.female,
      model: 'eleven_multilingual_v2',
    },
  },
  it: {
    twilio: {
      language: 'it-IT',
      voice: 'Polly.Bianca-Neural',
    },
    deepgram: {
      language: 'it',
      model: 'nova-2',
    },
    elevenLabs: {
      voiceId: ELEVENLABS_VOICES.it.female,
      model: 'eleven_multilingual_v2',
    },
  },
};

/**
 * Get voice provider config for a language
 */
export function getVoiceProviderConfig(lang: SupportedLanguage): VoiceProviderConfig {
  return VOICE_PROVIDER_CONFIGS[lang] || VOICE_PROVIDER_CONFIGS.en;
}

/**
 * Get ElevenLabs voice ID for a language and gender
 */
export function getElevenLabsVoice(
  lang: SupportedLanguage,
  gender: 'male' | 'female' = 'female',
): string {
  const voices = ELEVENLABS_VOICES[lang] || ELEVENLABS_VOICES.en;
  return voices[gender];
}

/**
 * Get ElevenLabs model for a language
 * Use multilingual model for non-English languages
 */
export function getElevenLabsModel(lang: SupportedLanguage): string {
  return lang === 'en' ? 'eleven_turbo_v2_5' : 'eleven_multilingual_v2';
}
