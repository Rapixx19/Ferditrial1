import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ElevenLabsService } from './elevenlabs.service.js';

describe('ElevenLabsService', () => {
  let service: ElevenLabsService;
  let configService: jest.Mocked<ConfigService>;
  let mockFetch: jest.Mock;

  const mockApiKey = 'test-elevenlabs-api-key';

  beforeEach(async () => {
    mockFetch = jest.fn();
    global.fetch = mockFetch;

    const mockConfigService = {
      get: jest.fn((key: string) => {
        if (key === 'ELEVENLABS_API_KEY') return mockApiKey;
        return undefined;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ElevenLabsService,
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<ElevenLabsService>(ElevenLabsService);
    configService = module.get(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('isConfigured', () => {
    it('should return true when API key is configured', () => {
      expect(service.isConfigured()).toBe(true);
    });

    it('should return false when API key is not configured', async () => {
      const mockConfigServiceNoKey = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ElevenLabsService,
          { provide: ConfigService, useValue: mockConfigServiceNoKey },
        ],
      }).compile();

      const unconfiguredService = module.get<ElevenLabsService>(ElevenLabsService);
      expect(unconfiguredService.isConfigured()).toBe(false);
    });
  });

  describe('textToSpeech', () => {
    it('should convert text to speech and return audio buffer', async () => {
      const audioData = new ArrayBuffer(1024);
      mockFetch.mockResolvedValue({
        ok: true,
        arrayBuffer: jest.fn().mockResolvedValue(audioData),
      });

      const result = await service.textToSpeech({
        text: 'Hello, world!',
      });

      expect(result).toBeInstanceOf(Buffer);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/text-to-speech/'),
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'xi-api-key': mockApiKey,
            'Content-Type': 'application/json',
          }),
        }),
      );
    });

    it('should use custom voice ID when provided', async () => {
      const audioData = new ArrayBuffer(512);
      mockFetch.mockResolvedValue({
        ok: true,
        arrayBuffer: jest.fn().mockResolvedValue(audioData),
      });

      await service.textToSpeech({
        text: 'Hello',
        voiceId: 'custom-voice-id',
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/text-to-speech/custom-voice-id'),
        expect.any(Object),
      );
    });

    it('should use custom model ID when provided', async () => {
      const audioData = new ArrayBuffer(512);
      mockFetch.mockResolvedValue({
        ok: true,
        arrayBuffer: jest.fn().mockResolvedValue(audioData),
      });

      await service.textToSpeech({
        text: 'Hello',
        modelId: 'eleven_multilingual_v2',
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining('eleven_multilingual_v2'),
        }),
      );
    });

    it('should use custom voice settings when provided', async () => {
      const audioData = new ArrayBuffer(512);
      mockFetch.mockResolvedValue({
        ok: true,
        arrayBuffer: jest.fn().mockResolvedValue(audioData),
      });

      const customSettings = {
        stability: 0.8,
        similarity_boost: 0.9,
        style: 0.7,
        use_speaker_boost: false,
      };

      await service.textToSpeech({
        text: 'Hello',
        voiceSettings: customSettings,
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          body: expect.stringContaining('"stability":0.8'),
        }),
      );
    });

    it('should return null when API key is not configured', async () => {
      const mockConfigServiceNoKey = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ElevenLabsService,
          { provide: ConfigService, useValue: mockConfigServiceNoKey },
        ],
      }).compile();

      const unconfiguredService = module.get<ElevenLabsService>(ElevenLabsService);
      const result = await unconfiguredService.textToSpeech({ text: 'Hello' });

      expect(result).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should return null when API returns error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        text: jest.fn().mockResolvedValue('Bad request'),
      });

      const result = await service.textToSpeech({ text: 'Hello' });

      expect(result).toBeNull();
    });

    it('should return null when fetch throws error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.textToSpeech({ text: 'Hello' });

      expect(result).toBeNull();
    });
  });

  describe('textToSpeechStream', () => {
    it('should return a readable stream when successful', async () => {
      const mockStream = new ReadableStream();
      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
      });

      const result = await service.textToSpeechStream({
        text: 'Hello, streaming!',
      });

      expect(result).toBe(mockStream);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/text-to-speech/'),
        expect.objectContaining({
          method: 'POST',
        }),
      );
    });

    it('should use stream endpoint', async () => {
      const mockStream = new ReadableStream();
      mockFetch.mockResolvedValue({
        ok: true,
        body: mockStream,
      });

      await service.textToSpeechStream({ text: 'Hello' });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/stream'),
        expect.any(Object),
      );
    });

    it('should return null when API key is not configured', async () => {
      const mockConfigServiceNoKey = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ElevenLabsService,
          { provide: ConfigService, useValue: mockConfigServiceNoKey },
        ],
      }).compile();

      const unconfiguredService = module.get<ElevenLabsService>(ElevenLabsService);
      const result = await unconfiguredService.textToSpeechStream({ text: 'Hello' });

      expect(result).toBeNull();
    });

    it('should return null when response is not ok', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        body: null,
      });

      const result = await service.textToSpeechStream({ text: 'Hello' });

      expect(result).toBeNull();
    });

    it('should return null when response body is null', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        body: null,
      });

      const result = await service.textToSpeechStream({ text: 'Hello' });

      expect(result).toBeNull();
    });

    it('should return null when fetch throws error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.textToSpeechStream({ text: 'Hello' });

      expect(result).toBeNull();
    });
  });

  describe('getVoices', () => {
    it('should return list of voices', async () => {
      const mockVoices = [
        { voice_id: 'voice-1', name: 'Rachel' },
        { voice_id: 'voice-2', name: 'Josh' },
      ];
      mockFetch.mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue({ voices: mockVoices }),
      });

      const result = await service.getVoices();

      expect(result).toEqual(mockVoices);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/voices'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'xi-api-key': mockApiKey,
          }),
        }),
      );
    });

    it('should return empty array when API key is not configured', async () => {
      const mockConfigServiceNoKey = {
        get: jest.fn(() => undefined),
      };

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ElevenLabsService,
          { provide: ConfigService, useValue: mockConfigServiceNoKey },
        ],
      }).compile();

      const unconfiguredService = module.get<ElevenLabsService>(ElevenLabsService);
      const result = await unconfiguredService.getVoices();

      expect(result).toEqual([]);
    });

    it('should return empty array when API returns error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
      });

      const result = await service.getVoices();

      expect(result).toEqual([]);
    });

    it('should return empty array when voices is undefined', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue({}),
      });

      const result = await service.getVoices();

      expect(result).toEqual([]);
    });

    it('should return empty array when fetch throws error', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const result = await service.getVoices();

      expect(result).toEqual([]);
    });
  });

  describe('getDefaultVoiceId', () => {
    it('should return female voice ID by default', () => {
      const voiceId = service.getDefaultVoiceId();

      expect(voiceId).toBe('21m00Tcm4TlvDq8ikWAM'); // Rachel
    });

    it('should return female voice ID when gender is female', () => {
      const voiceId = service.getDefaultVoiceId('female');

      expect(voiceId).toBe('21m00Tcm4TlvDq8ikWAM'); // Rachel
    });

    it('should return male voice ID when gender is male', () => {
      const voiceId = service.getDefaultVoiceId('male');

      expect(voiceId).toBe('TxGEqnHWrfWFTfGW9XjX'); // Josh
    });
  });
});
