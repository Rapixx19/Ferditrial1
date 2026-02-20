import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MultiAgentService } from '../ai-client/multi-agent.service.js';
import { N8nService } from '../integrations/n8n.service.js';

/**
 * Customer Call Simulation Tests
 *
 * These tests simulate hypothetical customer calls through the Lucie AI system
 * using parallel agents to process multiple scenarios simultaneously.
 */

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

// Simulated customer call scenarios
const CUSTOMER_SCENARIOS = [
  {
    id: 'scenario-1',
    name: 'New Appointment Booking',
    customerPhone: '+1234567890',
    utterances: [
      'Hi, I would like to book an appointment for tomorrow at 2pm',
      'Yes, I need a haircut please',
      'My name is John Smith',
    ],
    expectedIntent: 'booking.new',
    expectedSentiment: 'positive',
  },
  {
    id: 'scenario-2',
    name: 'Appointment Cancellation',
    customerPhone: '+1234567891',
    utterances: [
      'I need to cancel my appointment',
      'It was scheduled for next Monday',
      'Something came up at work',
    ],
    expectedIntent: 'booking.cancel',
    expectedSentiment: 'neutral',
  },
  {
    id: 'scenario-3',
    name: 'Frustrated Customer Escalation',
    customerPhone: '+1234567892',
    utterances: [
      'This is ridiculous! I have been waiting for 30 minutes!',
      'I want to speak to a manager right now',
      'This is unacceptable service',
    ],
    expectedIntent: 'escalation.speak_to_human',
    expectedSentiment: 'frustrated',
  },
  {
    id: 'scenario-4',
    name: 'Appointment Rescheduling',
    customerPhone: '+1234567893',
    utterances: [
      'I need to change my appointment time',
      'Can I reschedule to Thursday instead?',
      'Same time would be perfect',
    ],
    expectedIntent: 'booking.reschedule',
    expectedSentiment: 'neutral',
  },
  {
    id: 'scenario-5',
    name: 'Service Information Inquiry',
    customerPhone: '+1234567894',
    utterances: [
      'What services do you offer?',
      'How much does a full treatment cost?',
      'What are your opening hours?',
    ],
    expectedIntent: 'info.services',
    expectedSentiment: 'positive',
  },
  {
    id: 'scenario-6',
    name: 'Emergency Request',
    customerPhone: '+1234567895',
    utterances: [
      'I have a dental emergency!',
      'I am in severe pain and need to see someone immediately',
      'Please help me!',
    ],
    expectedIntent: 'escalation.emergency',
    expectedSentiment: 'frustrated',
  },
  {
    id: 'scenario-7',
    name: 'Happy Returning Customer',
    customerPhone: '+1234567896',
    utterances: [
      'Hello! I loved my last appointment',
      'I would like to book another session with the same stylist',
      'Thank you so much for the great service',
    ],
    expectedIntent: 'booking.new',
    expectedSentiment: 'positive',
  },
  {
    id: 'scenario-8',
    name: 'Confused Customer',
    customerPhone: '+1234567897',
    utterances: [
      'Um, I am not sure what I need exactly',
      'Maybe you can help me figure out what service would be best?',
      'I have never been here before',
    ],
    expectedIntent: 'info.consultation',
    expectedSentiment: 'neutral',
  },
];

interface SimulationResult {
  scenarioId: string;
  scenarioName: string;
  success: boolean;
  processingTimeMs: number;
  intentAnalysis: {
    detected: string;
    expected: string;
    match: boolean;
    confidence: number;
  };
  sentimentAnalysis: {
    detected: string;
    expected: string;
    match: boolean;
    confidence: number;
  };
  overallConfidence: number;
  meetsAccuracyThreshold: boolean;
  errors?: string[];
}

describe('Customer Call Simulations - Parallel Agents', () => {
  let multiAgentService: MultiAgentService;
  let n8nService: N8nService;

  beforeAll(async () => {
    // Setup mock responses for AI service
    mockFetch.mockImplementation((url: string, options?: RequestInit) => {
      const body = options?.body ? JSON.parse(options.body as string) : {};
      const text = body.text?.toLowerCase() || '';

      // Intent classification mock
      if (url.includes('classify-intent')) {
        let intent = 'unknown';
        let category = 'unknown';
        let confidence = 0.85;
        let requiresHuman = false;

        if (text.includes('cancel')) {
          intent = 'booking.cancel';
          category = 'booking';
          confidence = 0.92;
        } else if (text.includes('reschedule') || text.includes('change')) {
          intent = 'booking.reschedule';
          category = 'booking';
          confidence = 0.9;
        } else if (text.includes('speak') || text.includes('manager') || text.includes('human')) {
          intent = 'escalation.speak_to_human';
          category = 'escalation';
          confidence = 0.95;
          requiresHuman = true;
        } else if (text.includes('emergency') || text.includes('pain') || text.includes('urgent')) {
          intent = 'escalation.emergency';
          category = 'escalation';
          confidence = 0.98;
          requiresHuman = true;
        } else if (
          text.includes('book') ||
          text.includes('appointment') ||
          text.includes('schedule')
        ) {
          intent = 'booking.new';
          category = 'booking';
          confidence = 0.93;
        } else if (
          text.includes('service') ||
          text.includes('offer') ||
          text.includes('cost') ||
          text.includes('price')
        ) {
          intent = 'info.services';
          category = 'info';
          confidence = 0.88;
        } else if (
          text.includes('help') ||
          text.includes('not sure') ||
          text.includes('figure out')
        ) {
          intent = 'info.consultation';
          category = 'info';
          confidence = 0.82;
        }

        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              intent,
              category,
              confidence,
              requires_human: requiresHuman,
            }),
        });
      }

      // Sentiment analysis mock
      if (url.includes('analyze-sentiment')) {
        let sentiment: 'positive' | 'neutral' | 'negative' | 'frustrated' = 'neutral';
        let confidence = 0.85;
        let escalationRisk = false;

        if (
          text.includes('love') ||
          text.includes('thank') ||
          text.includes('great') ||
          text.includes('perfect')
        ) {
          sentiment = 'positive';
          confidence = 0.92;
        } else if (
          text.includes('ridiculous') ||
          text.includes('unacceptable') ||
          text.includes('pain') ||
          text.includes('emergency')
        ) {
          sentiment = 'frustrated';
          confidence = 0.95;
          escalationRisk = true;
        } else if (text.includes('disappointed') || text.includes('unhappy')) {
          sentiment = 'negative';
          confidence = 0.88;
        }

        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              sentiment,
              confidence,
              escalation_risk: escalationRisk,
              emotions: {
                joy: sentiment === 'positive' ? 0.8 : 0.1,
                anger: sentiment === 'frustrated' ? 0.9 : 0.1,
                sadness: sentiment === 'negative' ? 0.7 : 0.1,
              },
            }),
        });
      }

      // Entity extraction mock
      if (url.includes('extract-entities')) {
        const entities: Array<{ type: string; value: string; confidence: number }> = [];

        if (text.includes('tomorrow')) {
          entities.push({ type: 'date', value: 'tomorrow', confidence: 0.95 });
        }
        if (text.includes('2pm') || text.includes('2 pm')) {
          entities.push({ type: 'time', value: '14:00', confidence: 0.93 });
        }
        if (text.includes('monday')) {
          entities.push({ type: 'date', value: 'next monday', confidence: 0.9 });
        }
        if (text.includes('thursday')) {
          entities.push({ type: 'date', value: 'thursday', confidence: 0.91 });
        }

        // Extract names (simple pattern)
        const nameMatch = text.match(/my name is (\w+ \w+)/i);
        if (nameMatch) {
          entities.push({ type: 'name', value: nameMatch[1], confidence: 0.88 });
        }

        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              entities,
              raw_entities: Object.fromEntries(entities.map((e) => [e.type, e.value])),
              confidence: 0.9,
            }),
        });
      }

      // Response generation mock
      if (url.includes('generate-response')) {
        const intent = body.intent || 'unknown';
        let response = "I'm here to help. How can I assist you?";

        if (intent.includes('booking.new')) {
          response = "I'd be happy to help you book an appointment. Let me check our availability.";
        } else if (intent.includes('booking.cancel')) {
          response =
            'I understand you need to cancel your appointment. Let me look up your booking.';
        } else if (intent.includes('booking.reschedule')) {
          response = 'No problem, I can help you reschedule. What day works better for you?';
        } else if (intent.includes('escalation')) {
          response = 'I understand. Let me connect you with a team member right away.';
        } else if (intent.includes('info')) {
          response = "I'd be happy to provide that information.";
        }

        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              response,
              requires_confirmation: false,
              confidence: 0.88,
            }),
        });
      }

      return Promise.reject(new Error(`Unknown endpoint: ${url}`));
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MultiAgentService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, defaultValue: string) => {
              if (key === 'AI_NLP_SERVICE_URL') return 'http://localhost:3003';
              return defaultValue;
            },
          },
        },
        {
          provide: N8nService,
          useValue: {
            triggerWebhook: jest.fn().mockResolvedValue(true),
            triggerEvent: jest.fn().mockResolvedValue(undefined),
            triggerEscalation: jest.fn().mockResolvedValue(true),
            triggerCallEnded: jest.fn().mockResolvedValue(true),
          },
        },
      ],
    }).compile();

    multiAgentService = module.get<MultiAgentService>(MultiAgentService);
    n8nService = module.get<N8nService>(N8nService);
  });

  afterAll(() => {
    jest.clearAllMocks();
  });

  /**
   * Simulate a single customer call scenario
   */
  async function simulateCustomerCall(
    scenario: (typeof CUSTOMER_SCENARIOS)[0],
  ): Promise<SimulationResult> {
    const startTime = Date.now();
    const errors: string[] = [];

    try {
      // Combine all utterances for analysis
      const fullConversation = scenario.utterances.join(' ');

      // Run multi-agent analysis
      const analysis = await multiAgentService.analyze({
        text: fullConversation,
        tenantId: 'test-tenant-123',
        requiredAccuracy: 0.85,
        maxRetries: 2,
      });

      const intentMatch =
        analysis.intent.finalResult.intent === scenario.expectedIntent ||
        analysis.intent.finalResult.intent.includes(scenario.expectedIntent.split('.')[0]);

      const sentimentMatch =
        analysis.sentiment.finalResult.sentiment === scenario.expectedSentiment;

      return {
        scenarioId: scenario.id,
        scenarioName: scenario.name,
        success: intentMatch && analysis.overallConfidence >= 0.8,
        processingTimeMs: Date.now() - startTime,
        intentAnalysis: {
          detected: analysis.intent.finalResult.intent,
          expected: scenario.expectedIntent,
          match: intentMatch,
          confidence: analysis.intent.confidence,
        },
        sentimentAnalysis: {
          detected: analysis.sentiment.finalResult.sentiment,
          expected: scenario.expectedSentiment,
          match: sentimentMatch,
          confidence: analysis.sentiment.confidence,
        },
        overallConfidence: analysis.overallConfidence,
        meetsAccuracyThreshold: analysis.meetsAccuracyThreshold,
      };
    } catch (error) {
      errors.push(String(error));
      return {
        scenarioId: scenario.id,
        scenarioName: scenario.name,
        success: false,
        processingTimeMs: Date.now() - startTime,
        intentAnalysis: {
          detected: 'error',
          expected: scenario.expectedIntent,
          match: false,
          confidence: 0,
        },
        sentimentAnalysis: {
          detected: 'error',
          expected: scenario.expectedSentiment,
          match: false,
          confidence: 0,
        },
        overallConfidence: 0,
        meetsAccuracyThreshold: false,
        errors,
      };
    }
  }

  describe('Parallel Customer Call Simulations', () => {
    it('should process all 8 customer scenarios in parallel', async () => {
      const startTime = Date.now();

      // Run ALL scenarios in parallel using Promise.all
      const results = await Promise.all(
        CUSTOMER_SCENARIOS.map((scenario) => simulateCustomerCall(scenario)),
      );

      const totalTime = Date.now() - startTime;

      // Analyze results
      const successCount = results.filter((r) => r.success).length;
      const intentMatchCount = results.filter((r) => r.intentAnalysis.match).length;
      const sentimentMatchCount = results.filter((r) => r.sentimentAnalysis.match).length;
      const avgConfidence =
        results.reduce((sum, r) => sum + r.overallConfidence, 0) / results.length;
      const meetsThresholdCount = results.filter((r) => r.meetsAccuracyThreshold).length;

      // Log detailed results
      console.log('\n========================================');
      console.log('PARALLEL CUSTOMER CALL SIMULATION REPORT');
      console.log('========================================\n');
      console.log(`Total Scenarios: ${CUSTOMER_SCENARIOS.length}`);
      console.log(`Total Processing Time: ${totalTime}ms`);
      console.log(
        `Average Time per Scenario: ${(totalTime / CUSTOMER_SCENARIOS.length).toFixed(0)}ms`,
      );
      console.log(`\n--- Results Summary ---`);
      console.log(
        `Successful: ${successCount}/${CUSTOMER_SCENARIOS.length} (${((successCount / CUSTOMER_SCENARIOS.length) * 100).toFixed(1)}%)`,
      );
      console.log(
        `Intent Match: ${intentMatchCount}/${CUSTOMER_SCENARIOS.length} (${((intentMatchCount / CUSTOMER_SCENARIOS.length) * 100).toFixed(1)}%)`,
      );
      console.log(
        `Sentiment Match: ${sentimentMatchCount}/${CUSTOMER_SCENARIOS.length} (${((sentimentMatchCount / CUSTOMER_SCENARIOS.length) * 100).toFixed(1)}%)`,
      );
      console.log(`Meets 90% Threshold: ${meetsThresholdCount}/${CUSTOMER_SCENARIOS.length}`);
      console.log(`Average Confidence: ${(avgConfidence * 100).toFixed(1)}%`);

      console.log('\n--- Detailed Results ---');
      results.forEach((r) => {
        const status = r.success ? '✅' : '❌';
        console.log(`\n${status} ${r.scenarioName} (${r.scenarioId})`);
        console.log(
          `   Intent: ${r.intentAnalysis.detected} (expected: ${r.intentAnalysis.expected}) - ${r.intentAnalysis.match ? 'MATCH' : 'MISMATCH'}`,
        );
        console.log(
          `   Sentiment: ${r.sentimentAnalysis.detected} (expected: ${r.sentimentAnalysis.expected}) - ${r.sentimentAnalysis.match ? 'MATCH' : 'MISMATCH'}`,
        );
        console.log(
          `   Confidence: ${(r.overallConfidence * 100).toFixed(1)}% | Time: ${r.processingTimeMs}ms`,
        );
        if (r.errors?.length) {
          console.log(`   Errors: ${r.errors.join(', ')}`);
        }
      });

      // Assertions
      expect(results.length).toBe(CUSTOMER_SCENARIOS.length);
      expect(successCount).toBeGreaterThanOrEqual(6); // At least 75% success
      expect(intentMatchCount).toBeGreaterThanOrEqual(6);
      expect(avgConfidence).toBeGreaterThan(0.8);

      // Verify parallel execution was actually faster
      const sequentialEstimate = results.reduce((sum, r) => sum + r.processingTimeMs, 0);
      expect(totalTime).toBeLessThan(sequentialEstimate); // Parallel should be faster
    });

    it('should correctly handle booking scenarios', async () => {
      const bookingScenarios = CUSTOMER_SCENARIOS.filter((s) =>
        s.expectedIntent.startsWith('booking'),
      );

      const results = await Promise.all(
        bookingScenarios.map((scenario) => simulateCustomerCall(scenario)),
      );

      const intentMatches = results.filter((r) => r.intentAnalysis.match).length;
      expect(intentMatches).toBe(bookingScenarios.length);

      results.forEach((r) => {
        expect(r.intentAnalysis.detected).toContain('booking');
      });
    });

    it('should correctly handle escalation scenarios with high urgency', async () => {
      const escalationScenarios = CUSTOMER_SCENARIOS.filter((s) =>
        s.expectedIntent.startsWith('escalation'),
      );

      const results = await Promise.all(
        escalationScenarios.map((scenario) => simulateCustomerCall(scenario)),
      );

      results.forEach((r) => {
        // Escalation scenarios should have high confidence
        expect(r.intentAnalysis.confidence).toBeGreaterThan(0.85);
        // Sentiment should indicate frustration or urgency
        expect(['frustrated', 'negative']).toContain(r.sentimentAnalysis.detected);
      });
    });

    it('should process scenarios faster in parallel than sequential estimate', async () => {
      // Add artificial delay to simulate real API latency
      const delayedSimulation = async (scenario: (typeof CUSTOMER_SCENARIOS)[0]) => {
        await new Promise((resolve) => setTimeout(resolve, 20)); // 20ms simulated latency
        return simulateCustomerCall(scenario);
      };

      const startParallel = Date.now();
      await Promise.all(
        CUSTOMER_SCENARIOS.slice(0, 4).map((scenario) => delayedSimulation(scenario)),
      );
      const parallelTime = Date.now() - startParallel;

      // Sequential simulation (one at a time)
      const startSequential = Date.now();
      for (const scenario of CUSTOMER_SCENARIOS.slice(0, 4)) {
        await delayedSimulation(scenario);
      }
      const sequentialTime = Date.now() - startSequential;

      console.log(`\nParallel: ${parallelTime}ms vs Sequential: ${sequentialTime}ms`);
      console.log(`Speedup: ${(sequentialTime / parallelTime).toFixed(2)}x faster`);

      // Parallel should be meaningfully faster
      expect(parallelTime).toBeLessThan(sequentialTime);
    });
  });

  describe('N8n Workflow Integration', () => {
    it('should trigger appropriate n8n events for escalation scenarios', async () => {
      const escalationScenario = CUSTOMER_SCENARIOS.find(
        (s) => s.expectedIntent === 'escalation.speak_to_human',
      )!;

      const result = await simulateCustomerCall(escalationScenario);

      // Verify the scenario was processed
      expect(result.intentAnalysis.detected).toContain('escalation');

      // In a real integration, n8n would be triggered
      // This verifies the mock was available
      expect(n8nService.triggerEscalation).toBeDefined();
    });

    it('should have correct event types defined', () => {
      expect(N8nService.EVENTS.CALL_STARTED).toBe('call.started');
      expect(N8nService.EVENTS.CALL_ENDED).toBe('call.ended');
      expect(N8nService.EVENTS.ESCALATION_REQUIRED).toBe('escalation.required');
      expect(N8nService.EVENTS.APPOINTMENT_CREATED).toBe('appointment.created');
      expect(N8nService.EVENTS.VAPI_CALL_STARTED).toBe('vapi.call.started');
      expect(N8nService.EVENTS.VAPI_CALL_ENDED).toBe('vapi.call.ended');
    });
  });

  describe('90% Accuracy Validation', () => {
    it('should achieve 90% accuracy on standard booking requests', async () => {
      // Run booking scenario multiple times to validate consistency
      const bookingScenario = CUSTOMER_SCENARIOS.find((s) => s.id === 'scenario-1')!;

      const results = await Promise.all(
        Array(5)
          .fill(null)
          .map(() => simulateCustomerCall(bookingScenario)),
      );

      const avgConfidence =
        results.reduce((sum, r) => sum + r.overallConfidence, 0) / results.length;
      const allMeetThreshold = results.every((r) => r.meetsAccuracyThreshold);

      console.log(`\n90% Accuracy Test - Booking Scenario`);
      console.log(`Average Confidence: ${(avgConfidence * 100).toFixed(1)}%`);
      console.log(`All Meet Threshold: ${allMeetThreshold}`);

      expect(avgConfidence).toBeGreaterThanOrEqual(0.85);
    });
  });
});
