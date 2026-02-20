import { apiClient, isDemoMode } from './client';

// =============================================================================
// Types
// =============================================================================

export interface QaScenario {
  id: string;
  name: string;
  utterances: string[];
  expectedIntent: string;
  expectedSentiment: string;
}

export interface QaScenarioResult {
  scenarioId: string;
  scenarioName: string;
  passed: boolean;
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
  processingTimeMs: number;
  errors?: string[];
}

export interface QaSimulationResult {
  tenantId: string;
  scenarios: QaScenarioResult[];
  overallPassRate: number;
  averageConfidence: number;
  meetsThreshold: boolean;
  threshold: number;
  timestamp: string;
}

// =============================================================================
// Demo Data
// =============================================================================

const demoScenarios: QaScenario[] = [
  {
    id: 'new-booking',
    name: 'New Appointment Booking',
    utterances: ['Hi, I would like to book an appointment'],
    expectedIntent: 'booking.new',
    expectedSentiment: 'positive',
  },
  {
    id: 'cancellation',
    name: 'Appointment Cancellation',
    utterances: ['I need to cancel my appointment'],
    expectedIntent: 'booking.cancel',
    expectedSentiment: 'neutral',
  },
  {
    id: 'escalation',
    name: 'Frustrated Customer Escalation',
    utterances: ['I want to speak to a manager'],
    expectedIntent: 'escalation.speak_to_human',
    expectedSentiment: 'frustrated',
  },
  {
    id: 'rescheduling',
    name: 'Appointment Rescheduling',
    utterances: ['I need to change my appointment time'],
    expectedIntent: 'booking.reschedule',
    expectedSentiment: 'neutral',
  },
  {
    id: 'service-inquiry',
    name: 'Service Information Inquiry',
    utterances: ['What services do you offer?'],
    expectedIntent: 'info.services',
    expectedSentiment: 'positive',
  },
  {
    id: 'emergency',
    name: 'Emergency Request',
    utterances: ['I have an emergency!'],
    expectedIntent: 'escalation.emergency',
    expectedSentiment: 'frustrated',
  },
  {
    id: 'returning-customer',
    name: 'Happy Returning Customer',
    utterances: ['I loved my last appointment'],
    expectedIntent: 'booking.new',
    expectedSentiment: 'positive',
  },
  {
    id: 'confused-customer',
    name: 'Confused Customer',
    utterances: ['I am not sure what I need'],
    expectedIntent: 'info.consultation',
    expectedSentiment: 'neutral',
  },
];

// =============================================================================
// API Functions
// =============================================================================

const BASE = '/api/v1/admin/onboarding';

export async function getAvailableScenarios(): Promise<QaScenario[]> {
  if (isDemoMode) {
    return demoScenarios;
  }
  return apiClient.get(`${BASE}/qa-scenarios`);
}

export async function runQaSimulation(
  tenantId: string,
  scenarioIds?: string[],
  accuracyThreshold?: number,
): Promise<QaSimulationResult> {
  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 2000));
    const results: QaScenarioResult[] = demoScenarios.map((s) => ({
      scenarioId: s.id,
      scenarioName: s.name,
      passed: Math.random() > 0.15,
      intentAnalysis: {
        detected: s.expectedIntent,
        expected: s.expectedIntent,
        match: Math.random() > 0.1,
        confidence: 0.85 + Math.random() * 0.1,
      },
      sentimentAnalysis: {
        detected: s.expectedSentiment,
        expected: s.expectedSentiment,
        match: Math.random() > 0.1,
        confidence: 0.85 + Math.random() * 0.1,
      },
      overallConfidence: 0.85 + Math.random() * 0.1,
      processingTimeMs: 100 + Math.random() * 200,
    }));
    const passedCount = results.filter((r) => r.passed).length;
    return {
      tenantId,
      scenarios: results,
      overallPassRate: (passedCount / results.length) * 100,
      averageConfidence: results.reduce((s, r) => s + r.overallConfidence, 0) / results.length,
      meetsThreshold: (passedCount / results.length) * 100 >= (accuracyThreshold || 85),
      threshold: accuracyThreshold || 85,
      timestamp: new Date().toISOString(),
    };
  }
  return apiClient.post(`${BASE}/tenants/${tenantId}/qa-simulate`, {
    scenarioIds,
    accuracyThreshold,
  });
}
