/**
 * Acceptance Criteria Gates Module
 *
 * Evaluates all acceptance criteria for production readiness.
 * Determines pass/fail status based on defined thresholds.
 */

import {
  EvaluatedSample,
  AcceptanceCriteria,
  DEFAULT_ACCEPTANCE_CRITERIA,
  GateResult,
  AccuracyMetrics,
  CalibrationMetrics,
  LatencyMetrics,
  ItEsConfusionMetrics,
  DifficultyStratifiedMetrics,
  DetectableLanguage,
} from '../types/evaluation.types.js';
import {
  computeShortInputAccuracy,
  computeNoisyTextAccuracy,
  computeCodeSwitchingAccuracy,
} from '../metrics/accuracy.metrics.js';
import { DIFFICULTY_BANDS } from '../types/evaluation.types.js';

/**
 * Evaluates all acceptance criteria gates
 */
export function evaluateAllGates(
  samples: EvaluatedSample[],
  accuracyMetrics: AccuracyMetrics,
  calibrationMetrics: CalibrationMetrics,
  latencyMetrics: LatencyMetrics,
  itEsConfusionMetrics: ItEsConfusionMetrics,
  difficultyMetrics: DifficultyStratifiedMetrics,
  memoryUsageMb: number = 0,
  criteria: AcceptanceCriteria = DEFAULT_ACCEPTANCE_CRITERIA,
): GateResult[] {
  const results: GateResult[] = [];

  // Accuracy gates
  results.push(
    evaluateGate(
      'Overall Accuracy',
      accuracyMetrics.overallAccuracy,
      criteria.overallAccuracy.threshold,
      criteria.overallAccuracy.blocker,
      'gte',
    ),
  );

  // Per-language accuracy (check all languages meet minimum)
  const minLanguageAccuracy = Math.min(
    ...Object.values(accuracyMetrics.perLanguageAccuracy),
  );
  results.push(
    evaluateGate(
      'Per-Language Accuracy (minimum)',
      minLanguageAccuracy,
      criteria.perLanguageAccuracy.threshold,
      criteria.perLanguageAccuracy.blocker,
      'gte',
    ),
  );

  // Short input accuracy
  const shortInputAcc = computeShortInputAccuracy(samples);
  results.push(
    evaluateGate(
      'Short Input Accuracy (<5 words)',
      shortInputAcc,
      criteria.shortInputAccuracy.threshold,
      criteria.shortInputAccuracy.blocker,
      'gte',
    ),
  );

  // IT-ES confusion rate (lower is better)
  results.push(
    evaluateGate(
      'IT-ES Confusion Rate',
      itEsConfusionMetrics.confusionRate,
      criteria.itEsConfusionRate.threshold,
      criteria.itEsConfusionRate.blocker,
      'lte',
    ),
  );

  // Hard samples accuracy
  const hardSamplesAcc = difficultyMetrics.perBandAccuracy.hard.accuracy;
  results.push(
    evaluateGate(
      'Hard Samples Accuracy (difficulty >0.6)',
      hardSamplesAcc,
      criteria.hardSamplesAccuracy.threshold,
      criteria.hardSamplesAccuracy.blocker,
      'gte',
    ),
  );

  // Calibration gates
  results.push(
    evaluateGate(
      'Expected Calibration Error (ECE)',
      calibrationMetrics.ece,
      criteria.expectedCalibrationError.threshold,
      criteria.expectedCalibrationError.blocker,
      'lte',
    ),
  );

  results.push(
    evaluateGate(
      'Overconfidence Rate',
      calibrationMetrics.overconfidenceRate,
      criteria.overconfidenceRate.threshold,
      criteria.overconfidenceRate.blocker,
      'lte',
    ),
  );

  results.push(
    evaluateGate(
      'High Confidence (>0.9) Accuracy',
      calibrationMetrics.highConfidenceAccuracy,
      criteria.highConfidenceAccuracy.threshold,
      criteria.highConfidenceAccuracy.blocker,
      'gte',
    ),
  );

  // Performance gates
  results.push(
    evaluateGate(
      'Latency p50',
      latencyMetrics.p50,
      criteria.latencyP50.threshold,
      criteria.latencyP50.blocker,
      'lte',
    ),
  );

  results.push(
    evaluateGate(
      'Latency p99',
      latencyMetrics.p99,
      criteria.latencyP99.threshold,
      criteria.latencyP99.blocker,
      'lte',
    ),
  );

  if (memoryUsageMb > 0) {
    results.push(
      evaluateGate(
        'Memory per Request',
        memoryUsageMb,
        criteria.memoryPerRequest.threshold,
        criteria.memoryPerRequest.blocker,
        'lte',
      ),
    );
  }

  // Robustness gates
  const noisyTextAcc = computeNoisyTextAccuracy(samples);
  results.push(
    evaluateGate(
      'Noisy Text Accuracy',
      noisyTextAcc,
      criteria.noisyTextAccuracy.threshold,
      criteria.noisyTextAccuracy.blocker,
      'gte',
    ),
  );

  // Missing diacritics (approximated through noisy text)
  results.push(
    evaluateGate(
      'Missing Diacritics Accuracy',
      noisyTextAcc, // Using noisy text as proxy
      criteria.missingDiacriticsAccuracy.threshold,
      criteria.missingDiacriticsAccuracy.blocker,
      'gte',
    ),
  );

  // Code-switching detection
  const codeSwitchAcc = computeCodeSwitchingAccuracy(samples);
  results.push(
    evaluateGate(
      'Code-Switching Detection Rate',
      codeSwitchAcc,
      criteria.codeSwitchingDetectionRate.threshold,
      criteria.codeSwitchingDetectionRate.blocker,
      'gte',
    ),
  );

  return results;
}

/**
 * Evaluates a single gate
 */
function evaluateGate(
  name: string,
  value: number,
  threshold: number,
  blocker: boolean,
  comparison: 'gte' | 'lte',
): GateResult {
  const passed = comparison === 'gte' ? value >= threshold : value <= threshold;

  return {
    name,
    passed,
    value,
    threshold,
    blocker,
  };
}

/**
 * Determines overall pass/fail status
 */
export function determineOverallStatus(gates: GateResult[]): 'pass' | 'fail' {
  // Fail if any blocker gate fails
  const blockerFailed = gates.some((g) => g.blocker && !g.passed);
  return blockerFailed ? 'fail' : 'pass';
}

/**
 * Gets all failed gates
 */
export function getFailedGates(gates: GateResult[]): GateResult[] {
  return gates.filter((g) => !g.passed);
}

/**
 * Gets all failed blocker gates
 */
export function getFailedBlockerGates(gates: GateResult[]): GateResult[] {
  return gates.filter((g) => !g.passed && g.blocker);
}

/**
 * Generates issues list from failed gates
 */
export function generateIssuesList(gates: GateResult[]): string[] {
  const issues: string[] = [];

  for (const gate of gates) {
    if (!gate.passed) {
      const blockerTag = gate.blocker ? '[BLOCKER] ' : '';
      const direction = gate.value > gate.threshold ? 'above' : 'below';
      issues.push(
        `${blockerTag}${gate.name}: ${formatValue(gate.value)} is ${direction} threshold ${formatValue(gate.threshold)}`,
      );
    }
  }

  return issues;
}

/**
 * Formats a value for display
 */
function formatValue(value: number): string {
  if (value >= 1) {
    return value.toFixed(2);
  }
  return `${(value * 100).toFixed(1)}%`;
}

/**
 * Sign-off checklist item
 */
export interface ChecklistItem {
  item: string;
  checked: boolean;
  notes?: string;
}

/**
 * Generates sign-off checklist
 */
export function generateSignOffChecklist(
  gates: GateResult[],
  linguistReviewed: boolean = false,
  itEsEdgeCasesDocumented: boolean = false,
  fallbackBehaviorDefined: boolean = false,
  loggingPipelineVerified: boolean = false,
  rollbackDocumented: boolean = false,
  abTestReady: boolean = false,
): ChecklistItem[] {
  const allBlockersPass = gates.filter((g) => g.blocker).every((g) => g.passed);

  return [
    {
      item: 'All blocker criteria pass',
      checked: allBlockersPass,
      notes: allBlockersPass ? undefined : `${getFailedBlockerGates(gates).length} blocker(s) failed`,
    },
    {
      item: 'Confusion matrix reviewed by linguist',
      checked: linguistReviewed,
    },
    {
      item: 'IT-ES edge cases documented',
      checked: itEsEdgeCasesDocumented,
    },
    {
      item: 'Fallback behavior for low-confidence defined',
      checked: fallbackBehaviorDefined,
    },
    {
      item: 'Production logging pipeline verified',
      checked: loggingPipelineVerified,
    },
    {
      item: 'Rollback procedure documented',
      checked: rollbackDocumented,
    },
    {
      item: 'A/B test framework ready',
      checked: abTestReady,
    },
  ];
}

/**
 * Formats gate results as a table
 */
export function formatGatesTable(gates: GateResult[]): string {
  let table = 'Acceptance Criteria Gates\n';
  table += '=' .repeat(70) + '\n';
  table += 'Gate                                  | Value    | Threshold | Status\n';
  table += '-'.repeat(70) + '\n';

  for (const gate of gates) {
    const status = gate.passed ? 'PASS' : gate.blocker ? 'FAIL*' : 'FAIL';
    const value = formatValue(gate.value).padStart(8);
    const threshold = formatValue(gate.threshold).padStart(9);

    table += `${gate.name.padEnd(37)} | ${value} | ${threshold} | ${status}\n`;
  }

  table += '-'.repeat(70) + '\n';
  table += '* = Blocker (must pass for production)\n';

  return table;
}

/**
 * Formats sign-off checklist as text
 */
export function formatSignOffChecklist(checklist: ChecklistItem[]): string {
  let output = 'Sign-off Checklist\n';
  output += '=' .repeat(50) + '\n';

  for (const item of checklist) {
    const check = item.checked ? '[x]' : '[ ]';
    output += `${check} ${item.item}`;
    if (item.notes) {
      output += ` (${item.notes})`;
    }
    output += '\n';
  }

  return output;
}

/**
 * Per-language gate evaluation
 */
export interface PerLanguageGateResult {
  language: DetectableLanguage;
  accuracy: number;
  passed: boolean;
  threshold: number;
}

/**
 * Evaluates per-language accuracy gates
 */
export function evaluatePerLanguageGates(
  accuracyMetrics: AccuracyMetrics,
  threshold: number = DEFAULT_ACCEPTANCE_CRITERIA.perLanguageAccuracy.threshold,
): PerLanguageGateResult[] {
  const results: PerLanguageGateResult[] = [];

  for (const [lang, accuracy] of Object.entries(accuracyMetrics.perLanguageAccuracy)) {
    results.push({
      language: lang as DetectableLanguage,
      accuracy,
      passed: accuracy >= threshold,
      threshold,
    });
  }

  return results;
}

/**
 * Evaluates difficulty band accuracy gates
 */
export interface DifficultyBandGateResult {
  band: string;
  accuracy: number;
  target: number;
  passed: boolean;
  sampleCount: number;
}

/**
 * Evaluates per-difficulty-band gates
 */
export function evaluateDifficultyBandGates(
  difficultyMetrics: DifficultyStratifiedMetrics,
): DifficultyBandGateResult[] {
  const results: DifficultyBandGateResult[] = [];

  for (const [band, data] of Object.entries(difficultyMetrics.perBandAccuracy)) {
    const target = DIFFICULTY_BANDS[band as keyof typeof DIFFICULTY_BANDS].accuracyTarget;

    results.push({
      band,
      accuracy: data.accuracy,
      target,
      passed: data.accuracy >= target,
      sampleCount: data.sampleCount,
    });
  }

  return results;
}

/**
 * Production readiness summary
 */
export interface ProductionReadinessSummary {
  ready: boolean;
  blockersPassed: number;
  blockersTotal: number;
  nonBlockersPassed: number;
  nonBlockersTotal: number;
  criticalIssues: string[];
  warnings: string[];
}

/**
 * Generates production readiness summary
 */
export function generateProductionReadinessSummary(
  gates: GateResult[],
): ProductionReadinessSummary {
  const blockers = gates.filter((g) => g.blocker);
  const nonBlockers = gates.filter((g) => !g.blocker);

  const blockersPassed = blockers.filter((g) => g.passed).length;
  const nonBlockersPassed = nonBlockers.filter((g) => g.passed).length;

  const criticalIssues: string[] = [];
  const warnings: string[] = [];

  for (const gate of gates) {
    if (!gate.passed) {
      const msg = `${gate.name}: ${formatValue(gate.value)} vs threshold ${formatValue(gate.threshold)}`;
      if (gate.blocker) {
        criticalIssues.push(msg);
      } else {
        warnings.push(msg);
      }
    }
  }

  return {
    ready: blockersPassed === blockers.length,
    blockersPassed,
    blockersTotal: blockers.length,
    nonBlockersPassed,
    nonBlockersTotal: nonBlockers.length,
    criticalIssues,
    warnings,
  };
}
