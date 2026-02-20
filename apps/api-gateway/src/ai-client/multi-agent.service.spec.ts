import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import {
  MultiAgentService,
  AgentType,
  ConsensusMethod,
  ParallelTask,
  AgentConfig,
  MultiAgentAnalysisRequest,
} from './multi-agent.service.js';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('MultiAgentService', () => {
  let service: MultiAgentService;

  beforeEach(async () => {
    mockFetch.mockReset();

    const mockConfigService = {
      get: jest.fn().mockImplementation((key: string, defaultValue: string) => {
        if (key === 'AI_NLP_SERVICE_URL') return 'http://localhost:3003';
        return defaultValue;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MultiAgentService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<MultiAgentService>(MultiAgentService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('executeParallelAgents', () => {
    it('should execute multiple agents in parallel and return consensus', async () => {
      const tasks: ParallelTask<{ value: string; confidence: number }>[] = [
        {
          id: 'agent-1',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: {
            type: AgentType.INTENT_CLASSIFIER,
            weight: 1.0,
            minConfidence: 0.7,
            timeoutMs: 5000,
            required: true,
            fallbackEnabled: true,
          },
          execute: async () => ({ value: 'booking.new', confidence: 0.95 }),
        },
        {
          id: 'agent-2',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: {
            type: AgentType.INTENT_CLASSIFIER,
            weight: 1.0,
            minConfidence: 0.7,
            timeoutMs: 5000,
            required: true,
            fallbackEnabled: true,
          },
          execute: async () => ({ value: 'booking.new', confidence: 0.9 }),
        },
      ];

      const result = await service.executeParallelAgents(tasks);

      expect(result).toBeDefined();
      expect(result.agentResults).toHaveLength(2);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.consensusMethod).toBe(ConsensusMethod.WEIGHTED_AVERAGE);
    });

    it('should handle agent timeouts gracefully', async () => {
      const tasks: ParallelTask<{ value: string; confidence: number }>[] = [
        {
          id: 'fast-agent',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: {
            type: AgentType.INTENT_CLASSIFIER,
            weight: 1.0,
            minConfidence: 0.7,
            timeoutMs: 5000,
            required: true,
            fallbackEnabled: true,
          },
          execute: async () => ({ value: 'booking.new', confidence: 0.95 }),
        },
        {
          id: 'slow-agent',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: {
            type: AgentType.INTENT_CLASSIFIER,
            weight: 1.0,
            minConfidence: 0.7,
            timeoutMs: 50, // Very short timeout
            required: false, // Not required
            fallbackEnabled: true,
          },
          execute: async () => {
            await new Promise((resolve) => setTimeout(resolve, 200));
            return { value: 'booking.new', confidence: 0.9 };
          },
        },
      ];

      const result = await service.executeParallelAgents(tasks);

      // Should still succeed with at least one result
      expect(result).toBeDefined();
      expect(result.agentResults.length).toBeGreaterThanOrEqual(1);
    });

    it('should throw error when required agents fail', async () => {
      const tasks: ParallelTask<{ value: string; confidence: number }>[] = [
        {
          id: 'failing-agent',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: {
            type: AgentType.INTENT_CLASSIFIER,
            weight: 1.0,
            minConfidence: 0.7,
            timeoutMs: 100,
            required: true, // Required
            fallbackEnabled: false,
          },
          execute: async () => {
            throw new Error('Agent failed');
          },
        },
      ];

      await expect(service.executeParallelAgents(tasks)).rejects.toThrow(
        'Required agents failed to complete',
      );
    });

    it('should use highest confidence consensus method', async () => {
      const tasks: ParallelTask<{ intent: string; confidence: number }>[] = [
        {
          id: 'agent-1',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'booking.cancel', confidence: 0.7 }),
        },
        {
          id: 'agent-2',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'booking.new', confidence: 0.95 }),
        },
      ];

      const result = await service.executeParallelAgents(tasks, ConsensusMethod.HIGHEST_CONFIDENCE);

      expect(result.finalResult.intent).toBe('booking.new');
      expect(result.confidence).toBe(0.95);
    });

    it('should use majority vote consensus method', async () => {
      const tasks: ParallelTask<{ sentiment: string; confidence: number }>[] = [
        {
          id: 'agent-1',
          agentType: AgentType.SENTIMENT_ANALYZER,
          config: createDefaultConfig(),
          execute: async () => ({ sentiment: 'positive', confidence: 0.8 }),
        },
        {
          id: 'agent-2',
          agentType: AgentType.SENTIMENT_ANALYZER,
          config: createDefaultConfig(),
          execute: async () => ({ sentiment: 'positive', confidence: 0.85 }),
        },
        {
          id: 'agent-3',
          agentType: AgentType.SENTIMENT_ANALYZER,
          config: createDefaultConfig(),
          execute: async () => ({ sentiment: 'neutral', confidence: 0.9 }),
        },
      ];

      const result = await service.executeParallelAgents(tasks, ConsensusMethod.MAJORITY_VOTE);

      expect(result.finalResult.sentiment).toBe('positive');
      expect(result.agreementRate).toBeCloseTo(2 / 3, 2);
    });

    it('should respect agent weights in weighted average consensus', async () => {
      const tasks: ParallelTask<{ value: string; confidence: number }>[] = [
        {
          id: 'primary-agent',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: { ...createDefaultConfig(), weight: 2.0 },
          execute: async () => ({ value: 'booking.new', confidence: 0.9 }),
        },
        {
          id: 'secondary-agent',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: { ...createDefaultConfig(), weight: 1.0 },
          execute: async () => ({ value: 'booking.cancel', confidence: 0.85 }),
        },
      ];

      const result = await service.executeParallelAgents(tasks, ConsensusMethod.WEIGHTED_AVERAGE);

      // Primary agent with higher weight should win
      expect(result.finalResult.value).toBe('booking.new');
    });
  });

  describe('analyze', () => {
    beforeEach(() => {
      // Mock successful API responses
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'booking.new',
                category: 'booking',
                confidence: 0.92,
                requires_human: false,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'positive',
                confidence: 0.88,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [{ type: 'date', value: 'tomorrow', confidence: 0.95 }],
                raw_entities: { date: 'tomorrow' },
                confidence: 0.9,
              }),
          });
        }
        if (url.includes('generate-response')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                response: 'I can help you book an appointment.',
                requires_confirmation: false,
                confidence: 0.91,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });
    });

    it('should perform full multi-agent analysis', async () => {
      const request: MultiAgentAnalysisRequest = {
        text: 'I would like to book an appointment for tomorrow',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.85,
      };

      const result = await service.analyze(request);

      expect(result).toBeDefined();
      expect(result.intent).toBeDefined();
      expect(result.sentiment).toBeDefined();
      expect(result.entities).toBeDefined();
      expect(result.overallConfidence).toBeGreaterThan(0);
    });

    it('should meet 90% accuracy threshold with high confidence responses', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'booking.new',
                category: 'booking',
                confidence: 0.95,
                requires_human: false,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'positive',
                confidence: 0.94,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence: 0.93,
              }),
          });
        }
        if (url.includes('generate-response')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                response: 'I can help you book.',
                requires_confirmation: false,
                confidence: 0.92,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'I want to book an appointment',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.9,
      };

      const result = await service.analyze(request);

      expect(result.meetsAccuracyThreshold).toBe(true);
      expect(result.overallConfidence).toBeGreaterThanOrEqual(0.9);
    });

    it('should retry when below accuracy threshold', async () => {
      let callCount = 0;
      mockFetch.mockImplementation((url: string) => {
        callCount++;
        const confidence = callCount > 6 ? 0.95 : 0.75; // Increase confidence after retries

        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'booking.new',
                category: 'booking',
                confidence,
                requires_human: false,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'positive',
                confidence,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence,
              }),
          });
        }
        if (url.includes('generate-response')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                response: 'Test response',
                requires_confirmation: false,
                confidence,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'Book appointment',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.9,
        maxRetries: 3,
      };

      const result = await service.analyze(request);

      // Should have made multiple attempts
      expect(callCount).toBeGreaterThan(6);
      expect(result).toBeDefined();
    });

    it('should return best result after max retries even if below threshold', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'unknown',
                category: 'unknown',
                confidence: 0.6,
                requires_human: false,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'neutral',
                confidence: 0.55,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence: 0.5,
              }),
          });
        }
        if (url.includes('generate-response')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                response: 'Default response',
                requires_confirmation: false,
                confidence: 0.5,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'gibberish text',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.95,
        maxRetries: 2,
      };

      const result = await service.analyze(request);

      expect(result).toBeDefined();
      expect(result.meetsAccuracyThreshold).toBe(false);
      expect(result.overallConfidence).toBeLessThan(0.95);
    });

    it('should skip response generation when requiresHuman is true', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'escalation.speak_to_human',
                category: 'escalation',
                confidence: 0.95,
                requires_human: true,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'frustrated',
                confidence: 0.9,
                escalation_risk: true,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence: 0.85,
              }),
          });
        }
        if (url.includes('generate-response')) {
          throw new Error('Should not call response generation');
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'I want to speak to a human',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.85,
      };

      const result = await service.analyze(request);

      expect(result.intent.finalResult.requiresHuman).toBe(true);
      expect(result.suggestedResponse).toBeUndefined();
    });

    it('should handle API failures with fallback', async () => {
      mockFetch.mockImplementation(() => {
        return Promise.resolve({
          ok: false,
          status: 500,
        });
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'Book an appointment',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.5, // Low threshold to accept fallback
      };

      const result = await service.analyze(request);

      // Should use fallback classification
      expect(result).toBeDefined();
      expect(result.intent.finalResult.intent).toBe('booking.new');
      expect(result.intent.confidence).toBeLessThan(0.8); // Fallback has lower confidence
    });
  });

  describe('validation', () => {
    it('should fail validation when escalation intent has positive sentiment', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'escalation.speak_to_human',
                category: 'escalation',
                confidence: 0.95,
                requires_human: true,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'positive', // Inconsistent with escalation
                confidence: 0.9,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence: 0.85,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'I want to speak to someone',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.9,
      };

      const result = await service.analyze(request);

      expect(result.validationPassed).toBe(false);
    });

    it('should pass validation with consistent results', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'booking.new',
                category: 'booking',
                confidence: 0.95,
                requires_human: false,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'positive',
                confidence: 0.92,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence: 0.9,
              }),
          });
        }
        if (url.includes('generate-response')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                response: 'I can help you book.',
                requires_confirmation: false,
                confidence: 0.91,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'I want to book an appointment',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.9,
      };

      const result = await service.analyze(request);

      expect(result.validationPassed).toBe(true);
    });
  });

  describe('consensus methods', () => {
    it('should correctly calculate agreement rate', async () => {
      // Use 'intent' field since getResultKey looks for that
      const tasks: ParallelTask<{ intent: string; confidence: number }>[] = [
        {
          id: 'agent-1',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'booking.new', confidence: 0.9 }),
        },
        {
          id: 'agent-2',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'booking.new', confidence: 0.85 }),
        },
        {
          id: 'agent-3',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'info.general', confidence: 0.8 }),
        },
      ];

      const result = await service.executeParallelAgents(tasks, ConsensusMethod.MAJORITY_VOTE);

      expect(result.agreementRate).toBeCloseTo(2 / 3, 2);
    });

    it('should handle unanimous consensus', async () => {
      // Use 'intent' field since getResultKey looks for that
      const tasks: ParallelTask<{ intent: string; confidence: number }>[] = [
        {
          id: 'agent-1',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'booking.new', confidence: 0.9 }),
        },
        {
          id: 'agent-2',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'booking.new', confidence: 0.88 }),
        },
        {
          id: 'agent-3',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ intent: 'booking.new', confidence: 0.92 }),
        },
      ];

      const result = await service.executeParallelAgents(tasks, ConsensusMethod.UNANIMOUS);

      expect(result.agreementRate).toBe(1.0);
      expect(result.finalResult.intent).toBe('booking.new');
    });

    it('should penalize confidence when unanimous consensus fails', async () => {
      const tasks: ParallelTask<{ category: string; confidence: number }>[] = [
        {
          id: 'agent-1',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ category: 'booking', confidence: 0.9 }),
        },
        {
          id: 'agent-2',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => ({ category: 'info', confidence: 0.85 }),
        },
      ];

      const result = await service.executeParallelAgents(tasks, ConsensusMethod.UNANIMOUS);

      // Confidence should be penalized (multiplied by 0.5)
      const avgConfidence = (0.9 + 0.85) / 2;
      expect(result.confidence).toBeCloseTo(avgConfidence * 0.5, 2);
    });
  });

  describe('parallel execution performance', () => {
    it('should execute agents truly in parallel', async () => {
      const startTime = Date.now();
      const delayMs = 100;

      const tasks: ParallelTask<{ value: number; confidence: number }>[] = [
        {
          id: 'agent-1',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            return { value: 1, confidence: 0.9 };
          },
        },
        {
          id: 'agent-2',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            return { value: 2, confidence: 0.9 };
          },
        },
        {
          id: 'agent-3',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
            return { value: 3, confidence: 0.9 };
          },
        },
      ];

      await service.executeParallelAgents(tasks);

      const elapsed = Date.now() - startTime;

      // If truly parallel, should take ~100ms, not ~300ms
      expect(elapsed).toBeLessThan(delayMs * 2);
    });

    it('should track processing time for each agent', async () => {
      const tasks: ParallelTask<{ value: number; confidence: number }>[] = [
        {
          id: 'fast-agent',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => {
            await new Promise((resolve) => setTimeout(resolve, 10));
            return { value: 1, confidence: 0.9 };
          },
        },
        {
          id: 'slow-agent',
          agentType: AgentType.INTENT_CLASSIFIER,
          config: createDefaultConfig(),
          execute: async () => {
            await new Promise((resolve) => setTimeout(resolve, 50));
            return { value: 2, confidence: 0.9 };
          },
        },
      ];

      const result = await service.executeParallelAgents(tasks);

      const fastAgent = result.agentResults.find((r) => r.agentId === 'fast-agent');
      const slowAgent = result.agentResults.find((r) => r.agentId === 'slow-agent');

      expect(fastAgent?.processingTimeMs).toBeLessThan(slowAgent?.processingTimeMs || 0);
    });
  });

  describe('fallback behavior', () => {
    it('should use fallback intent classification when API fails', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const request: MultiAgentAnalysisRequest = {
        text: 'I want to book an appointment tomorrow',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.5,
      };

      const result = await service.analyze(request);

      expect(result.intent.finalResult.intent).toBe('booking.new');
      expect(result.intent.finalResult.category).toBe('booking');
      expect(result.intent.confidence).toBe(0.6); // Fallback confidence
    });

    it('should correctly identify cancel intent in fallback', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const request: MultiAgentAnalysisRequest = {
        text: 'I need to cancel my appointment',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.5,
      };

      const result = await service.analyze(request);

      expect(result.intent.finalResult.intent).toBe('booking.cancel');
    });

    it('should identify escalation intent in fallback', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));

      const request: MultiAgentAnalysisRequest = {
        text: 'I want to speak to a human person',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.5,
      };

      const result = await service.analyze(request);

      expect(result.intent.finalResult.intent).toBe('escalation.speak_to_human');
      expect(result.intent.finalResult.requiresHuman).toBe(true);
    });
  });

  describe('accuracy threshold', () => {
    it('should use default 90% accuracy threshold', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'booking.new',
                category: 'booking',
                confidence: 0.89, // Just below 90%
                requires_human: false,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'positive',
                confidence: 0.89,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence: 0.89,
              }),
          });
        }
        if (url.includes('generate-response')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                response: 'Test',
                requires_confirmation: false,
                confidence: 0.89,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'Book appointment',
        tenantId: 'tenant-123',
        // No requiredAccuracy specified - should use default 90%
      };

      const result = await service.analyze(request);

      expect(result.meetsAccuracyThreshold).toBe(false);
    });

    it('should allow custom accuracy threshold', async () => {
      mockFetch.mockImplementation((url: string) => {
        if (url.includes('classify-intent')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                intent: 'booking.new',
                category: 'booking',
                confidence: 0.85,
                requires_human: false,
              }),
          });
        }
        if (url.includes('analyze-sentiment')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                sentiment: 'positive',
                confidence: 0.85,
                escalation_risk: false,
              }),
          });
        }
        if (url.includes('extract-entities')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                entities: [],
                raw_entities: {},
                confidence: 0.85,
              }),
          });
        }
        if (url.includes('generate-response')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                response: 'Test',
                requires_confirmation: false,
                confidence: 0.85,
              }),
          });
        }
        return Promise.reject(new Error('Unknown endpoint'));
      });

      const request: MultiAgentAnalysisRequest = {
        text: 'Book appointment',
        tenantId: 'tenant-123',
        requiredAccuracy: 0.8, // Custom threshold
      };

      const result = await service.analyze(request);

      expect(result.meetsAccuracyThreshold).toBe(true);
    });
  });
});

// Helper function to create default agent config
function createDefaultConfig(): AgentConfig {
  return {
    type: AgentType.INTENT_CLASSIFIER,
    weight: 1.0,
    minConfidence: 0.7,
    timeoutMs: 5000,
    required: true,
    fallbackEnabled: true,
  };
}
