import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fetchWithRetry } from '../common/utils/retry.js';

interface VoiceSettings {
  stability: number;
  similarity_boost: number;
  style?: number;
  use_speaker_boost?: boolean;
}

interface TextToSpeechOptions {
  text: string;
  voiceId?: string;
  modelId?: string;
  voiceSettings?: VoiceSettings;
}

/** ElevenLabs voice data from API */
interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category?: string;
  labels?: Record<string, string>;
  preview_url?: string;
}

@Injectable()
export class ElevenLabsService {
  private readonly logger = new Logger(ElevenLabsService.name);
  private readonly apiKey: string | undefined;
  private readonly baseUrl = 'https://api.elevenlabs.io/v1';

  // Default voice IDs from ElevenLabs
  private readonly defaultVoices = {
    rachel: '21m00Tcm4TlvDq8ikWAM', // Female, American
    drew: '29vD33N1CtxCmqQRPOHJ', // Male, American
    clyde: '2EiwWnXFnvU5JabPnv8n', // Male, American
    domi: 'AZnzlk1XvdvUeBnXmlld', // Female, American
    bella: 'EXAVITQu4vr4xnSDxMaL', // Female, American
    antoni: 'ErXwobaYiN019PkySvjV', // Male, American
    elli: 'MF3mGyEYCl7XYWbV9V6O', // Female, American
    josh: 'TxGEqnHWrfWFTfGW9XjX', // Male, American
    arnold: 'VR6AewLTigWG4xSOukaG', // Male, American
    adam: 'pNInz6obpgDQGcFmaJgB', // Male, American (deep)
    sam: 'yoZ06aMxZJJ28mfd3POQ', // Male, American
  };

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('ELEVENLABS_API_KEY');
    if (!this.apiKey) {
      this.logger.warn('ElevenLabs API key not configured - voice synthesis disabled');
    }
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }

  /**
   * Convert text to speech and return audio buffer
   */
  async textToSpeech(options: TextToSpeechOptions): Promise<Buffer | null> {
    if (!this.apiKey) {
      this.logger.warn('ElevenLabs not configured, skipping TTS');
      return null;
    }

    const {
      text,
      voiceId = this.defaultVoices.rachel,
      modelId = 'eleven_turbo_v2_5', // Fast, low latency model
      voiceSettings = {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0.5,
        use_speaker_boost: true,
      },
    } = options;

    try {
      const response = await fetchWithRetry(
        `${this.baseUrl}/text-to-speech/${voiceId}`,
        {
          method: 'POST',
          headers: {
            Accept: 'audio/mpeg',
            'Content-Type': 'application/json',
            'xi-api-key': this.apiKey,
          },
          body: JSON.stringify({
            text,
            model_id: modelId,
            voice_settings: voiceSettings,
          }),
          // SECURITY: 30 second timeout to prevent hanging requests
          signal: AbortSignal.timeout(30000),
        },
        {
          maxRetries: 3,
          initialDelayMs: 1000,
          logger: this.logger,
          operationName: 'ElevenLabs TTS',
        },
      );

      if (!response.ok) {
        const error = await response.text();
        this.logger.error(`ElevenLabs API error: ${response.status} - ${error}`);
        return null;
      }

      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error) {
      this.logger.error(`ElevenLabs TTS failed: ${error}`);
      return null;
    }
  }

  /**
   * Stream text to speech (for real-time responses)
   */
  async textToSpeechStream(options: TextToSpeechOptions): Promise<ReadableStream | null> {
    if (!this.apiKey) {
      return null;
    }

    const { text, voiceId = this.defaultVoices.rachel, modelId = 'eleven_turbo_v2_5' } = options;

    try {
      const response = await fetchWithRetry(
        `${this.baseUrl}/text-to-speech/${voiceId}/stream`,
        {
          method: 'POST',
          headers: {
            Accept: 'audio/mpeg',
            'Content-Type': 'application/json',
            'xi-api-key': this.apiKey,
          },
          body: JSON.stringify({
            text,
            model_id: modelId,
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
          }),
          // SECURITY: 30 second timeout to prevent hanging requests
          signal: AbortSignal.timeout(30000),
        },
        {
          maxRetries: 2, // Fewer retries for streaming to reduce latency
          initialDelayMs: 500,
          logger: this.logger,
          operationName: 'ElevenLabs TTS Stream',
        },
      );

      if (!response.ok || !response.body) {
        return null;
      }

      return response.body;
    } catch (error) {
      this.logger.error(`ElevenLabs stream failed: ${error}`);
      return null;
    }
  }

  /**
   * Get available voices
   */
  async getVoices(): Promise<ElevenLabsVoice[]> {
    if (!this.apiKey) {
      return [];
    }

    try {
      const response = await fetchWithRetry(
        `${this.baseUrl}/voices`,
        {
          headers: {
            'xi-api-key': this.apiKey,
          },
          // SECURITY: 30 second timeout to prevent hanging requests
          signal: AbortSignal.timeout(30000),
        },
        {
          maxRetries: 3,
          initialDelayMs: 1000,
          logger: this.logger,
          operationName: 'ElevenLabs Get Voices',
        },
      );

      if (!response.ok) {
        return [];
      }

      const data = (await response.json()) as { voices?: ElevenLabsVoice[] };
      return data.voices || [];
    } catch (error) {
      this.logger.error(`Failed to get voices: ${error}`);
      return [];
    }
  }

  /**
   * Get default voice ID for a tenant (can be customized per tenant)
   */
  getDefaultVoiceId(gender: 'male' | 'female' = 'female'): string {
    return gender === 'female' ? this.defaultVoices.rachel : this.defaultVoices.josh;
  }
}
