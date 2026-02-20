/**
 * Evaluation Logging Strategy Module
 *
 * Implements logging for both production (real-time) and offline testing scenarios.
 * Follows the logging strategy defined in the evaluation framework.
 */

import { createHash } from 'crypto';
import {
  DetectableLanguage,
  ProductionLogEntry,
  SampledProductionLogEntry,
  OfflineTestLogEntry,
  ConfusionPair,
  EvaluatedSample,
  LanguageDetectionResult,
  ItEsConfusionMetrics,
  CalibrationMetrics,
} from '../types/evaluation.types.js';
import { getConfusionPair } from '../metrics/confusion-matrix.js';

/**
 * Production sampling rate (1%)
 */
const PRODUCTION_SAMPLE_RATE = 0.01;

/**
 * Alert thresholds for monitoring
 */
export const MONITORING_THRESHOLDS = {
  /** Accuracy drop threshold (5%) */
  accuracyDropThreshold: 0.05,
  /** Latency p99 threshold (10ms) */
  latencyP99Threshold: 10,
  /** IT-ES confusion rate threshold (5%) */
  itEsConfusionThreshold: 0.05,
  /** Confidence calibration drift threshold */
  calibrationDriftThreshold: 0.1,
} as const;

/**
 * Logger interface for dependency injection
 */
export interface EvaluationLoggerInterface {
  logProduction(entry: ProductionLogEntry): void;
  logSampledProduction(entry: SampledProductionLogEntry): void;
  logOfflineTest(entry: OfflineTestLogEntry): void;
  flush(): Promise<void>;
}

/**
 * Creates a production log entry
 */
export function createProductionLogEntry(
  inputText: string,
  result: LanguageDetectionResult,
): ProductionLogEntry {
  return {
    timestamp: new Date(),
    inputHash: hashInput(inputText),
    inputLength: inputText.length,
    detectedLang: result.detectedLanguage,
    confidence: result.confidence,
    latencyMs: result.latencyMs,
  };
}

/**
 * Creates a sampled production log entry (includes more detail)
 */
export function createSampledProductionLogEntry(
  inputText: string,
  result: LanguageDetectionResult,
  difficultyScore: number,
): SampledProductionLogEntry {
  return {
    ...createProductionLogEntry(inputText, result),
    inputText,
    allScores: result.allScores,
    difficultyScore,
  };
}

/**
 * Creates an offline test log entry
 */
export function createOfflineTestLogEntry(
  evaluatedSample: EvaluatedSample,
  embeddingVector?: number[],
): OfflineTestLogEntry {
  const { sample, result, correct } = evaluatedSample;

  let errorType: ConfusionPair | undefined;
  if (!correct) {
    errorType = getConfusionPair(sample.groundTruth, result.detectedLanguage);
  }

  return {
    inputText: sample.inputText,
    groundTruth: sample.groundTruth,
    predicted: result.detectedLanguage,
    allScores: result.allScores,
    confidence: result.confidence,
    correct,
    difficultyScore: sample.difficultyScore ?? 0,
    category: sample.category,
    embeddingVector,
    errorType,
  };
}

/**
 * Determines if a request should be sampled for detailed logging
 */
export function shouldSample(sampleRate: number = PRODUCTION_SAMPLE_RATE): boolean {
  return Math.random() < sampleRate;
}

/**
 * Hashes input text for privacy-preserving logging
 */
export function hashInput(text: string): string {
  return createHash('sha256').update(text).digest('hex').substring(0, 16);
}

/**
 * Monitoring alert types
 */
export type AlertType =
  | 'accuracy_drop'
  | 'latency_spike'
  | 'it_es_confusion_high'
  | 'calibration_drift';

/**
 * Monitoring alert
 */
export interface MonitoringAlert {
  type: AlertType;
  severity: 'warning' | 'critical';
  message: string;
  value: number;
  threshold: number;
  timestamp: Date;
}

/**
 * Rolling window for real-time monitoring
 */
export class RollingMetricsWindow {
  private entries: ProductionLogEntry[] = [];
  private readonly windowSizeMs: number;
  private readonly maxEntries: number;

  constructor(windowSizeMs: number = 3600000, maxEntries: number = 10000) {
    // Default 1 hour window
    this.windowSizeMs = windowSizeMs;
    this.maxEntries = maxEntries;
  }

  /**
   * Adds an entry to the rolling window
   */
  add(entry: ProductionLogEntry): void {
    this.entries.push(entry);
    this.prune();
  }

  /**
   * Removes old entries outside the window
   */
  private prune(): void {
    const cutoff = new Date(Date.now() - this.windowSizeMs);
    this.entries = this.entries.filter((e) => e.timestamp >= cutoff);

    // Also enforce max entries limit
    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(-this.maxEntries);
    }
  }

  /**
   * Gets current entries in the window
   */
  getEntries(): ProductionLogEntry[] {
    this.prune();
    return [...this.entries];
  }

  /**
   * Computes current window accuracy (requires ground truth, so returns null in production)
   * This is a placeholder - in production, accuracy would need to be computed differently
   */
  getLatencyP99(): number {
    this.prune();
    if (this.entries.length === 0) return 0;

    const latencies = this.entries.map((e) => e.latencyMs).sort((a, b) => a - b);
    const p99Index = Math.ceil(latencies.length * 0.99) - 1;
    return latencies[Math.max(0, p99Index)];
  }

  /**
   * Gets average confidence
   */
  getAverageConfidence(): number {
    this.prune();
    if (this.entries.length === 0) return 0;

    const sum = this.entries.reduce((acc, e) => acc + e.confidence, 0);
    return sum / this.entries.length;
  }

  /**
   * Gets language distribution
   */
  getLanguageDistribution(): Record<DetectableLanguage, number> {
    this.prune();
    const dist: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };

    for (const entry of this.entries) {
      dist[entry.detectedLang]++;
    }

    const total = this.entries.length;
    if (total > 0) {
      for (const lang of Object.keys(dist) as DetectableLanguage[]) {
        dist[lang] = dist[lang] / total;
      }
    }

    return dist;
  }
}

/**
 * Monitoring service for real-time alerts
 */
export class MonitoringService {
  private baselineAccuracy: number = 0;
  private baselineCalibration: number = 0;
  private alerts: MonitoringAlert[] = [];
  private readonly window: RollingMetricsWindow;

  constructor(window?: RollingMetricsWindow) {
    this.window = window ?? new RollingMetricsWindow();
  }

  /**
   * Sets baseline metrics from initial evaluation
   */
  setBaseline(accuracy: number, calibrationEce: number): void {
    this.baselineAccuracy = accuracy;
    this.baselineCalibration = calibrationEce;
  }

  /**
   * Records a production detection result
   */
  recordDetection(entry: ProductionLogEntry): void {
    this.window.add(entry);
  }

  /**
   * Checks for latency alerts
   */
  checkLatencyAlert(): MonitoringAlert | null {
    const p99 = this.window.getLatencyP99();

    if (p99 > MONITORING_THRESHOLDS.latencyP99Threshold) {
      const alert: MonitoringAlert = {
        type: 'latency_spike',
        severity: p99 > MONITORING_THRESHOLDS.latencyP99Threshold * 2 ? 'critical' : 'warning',
        message: `Latency p99 (${p99.toFixed(1)}ms) exceeds threshold (${MONITORING_THRESHOLDS.latencyP99Threshold}ms)`,
        value: p99,
        threshold: MONITORING_THRESHOLDS.latencyP99Threshold,
        timestamp: new Date(),
      };
      this.alerts.push(alert);
      return alert;
    }

    return null;
  }

  /**
   * Checks for accuracy drop (requires periodic evaluation with labeled data)
   */
  checkAccuracyDrop(currentAccuracy: number): MonitoringAlert | null {
    if (this.baselineAccuracy === 0) return null;

    const drop = this.baselineAccuracy - currentAccuracy;

    if (drop > MONITORING_THRESHOLDS.accuracyDropThreshold) {
      const alert: MonitoringAlert = {
        type: 'accuracy_drop',
        severity: drop > MONITORING_THRESHOLDS.accuracyDropThreshold * 2 ? 'critical' : 'warning',
        message: `Accuracy dropped ${(drop * 100).toFixed(1)}% from baseline`,
        value: currentAccuracy,
        threshold: this.baselineAccuracy - MONITORING_THRESHOLDS.accuracyDropThreshold,
        timestamp: new Date(),
      };
      this.alerts.push(alert);
      return alert;
    }

    return null;
  }

  /**
   * Checks IT-ES confusion rate
   */
  checkItEsConfusion(confusionMetrics: ItEsConfusionMetrics): MonitoringAlert | null {
    if (confusionMetrics.confusionRate > MONITORING_THRESHOLDS.itEsConfusionThreshold) {
      const alert: MonitoringAlert = {
        type: 'it_es_confusion_high',
        severity:
          confusionMetrics.confusionRate > MONITORING_THRESHOLDS.itEsConfusionThreshold * 2
            ? 'critical'
            : 'warning',
        message: `IT-ES confusion rate (${(confusionMetrics.confusionRate * 100).toFixed(1)}%) exceeds threshold`,
        value: confusionMetrics.confusionRate,
        threshold: MONITORING_THRESHOLDS.itEsConfusionThreshold,
        timestamp: new Date(),
      };
      this.alerts.push(alert);
      return alert;
    }

    return null;
  }

  /**
   * Checks calibration drift
   */
  checkCalibrationDrift(currentCalibration: CalibrationMetrics): MonitoringAlert | null {
    if (this.baselineCalibration === 0) return null;

    const drift = Math.abs(currentCalibration.ece - this.baselineCalibration);

    if (drift > MONITORING_THRESHOLDS.calibrationDriftThreshold) {
      const alert: MonitoringAlert = {
        type: 'calibration_drift',
        severity: drift > MONITORING_THRESHOLDS.calibrationDriftThreshold * 2 ? 'critical' : 'warning',
        message: `Calibration ECE drifted by ${(drift * 100).toFixed(1)}% from baseline`,
        value: currentCalibration.ece,
        threshold: this.baselineCalibration + MONITORING_THRESHOLDS.calibrationDriftThreshold,
        timestamp: new Date(),
      };
      this.alerts.push(alert);
      return alert;
    }

    return null;
  }

  /**
   * Gets all active alerts
   */
  getAlerts(): MonitoringAlert[] {
    return [...this.alerts];
  }

  /**
   * Clears alerts
   */
  clearAlerts(): void {
    this.alerts = [];
  }
}

/**
 * Daily report data structure
 */
export interface DailyReport {
  date: Date;
  totalRequests: number;
  languageDistribution: Record<DetectableLanguage, number>;
  averageLatency: number;
  latencyP99: number;
  averageConfidence: number;
  alerts: MonitoringAlert[];
}

/**
 * Generates a daily summary report
 */
export function generateDailyReport(
  entries: ProductionLogEntry[],
  alerts: MonitoringAlert[],
): DailyReport {
  const totalRequests = entries.length;

  // Language distribution
  const langCounts: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };
  for (const entry of entries) {
    langCounts[entry.detectedLang]++;
  }
  const languageDistribution: Record<DetectableLanguage, number> = {
    en: totalRequests > 0 ? langCounts.en / totalRequests : 0,
    de: totalRequests > 0 ? langCounts.de / totalRequests : 0,
    it: totalRequests > 0 ? langCounts.it / totalRequests : 0,
    es: totalRequests > 0 ? langCounts.es / totalRequests : 0,
  };

  // Latency stats
  const latencies = entries.map((e) => e.latencyMs).sort((a, b) => a - b);
  const averageLatency =
    totalRequests > 0 ? latencies.reduce((sum, l) => sum + l, 0) / totalRequests : 0;
  const p99Index = Math.ceil(latencies.length * 0.99) - 1;
  const latencyP99 = latencies.length > 0 ? latencies[Math.max(0, p99Index)] : 0;

  // Confidence stats
  const averageConfidence =
    totalRequests > 0
      ? entries.reduce((sum, e) => sum + e.confidence, 0) / totalRequests
      : 0;

  return {
    date: new Date(),
    totalRequests,
    languageDistribution,
    averageLatency,
    latencyP99,
    averageConfidence,
    alerts: alerts.filter(
      (a) => a.timestamp >= new Date(Date.now() - 24 * 60 * 60 * 1000),
    ),
  };
}

/**
 * Formats daily report as string
 */
export function formatDailyReport(report: DailyReport): string {
  let output = 'Daily Language Detection Report\n';
  output += '=' .repeat(50) + '\n';
  output += `Date: ${report.date.toISOString().split('T')[0]}\n\n`;

  output += 'VOLUME\n';
  output += '-'.repeat(30) + '\n';
  output += `Total Requests: ${report.totalRequests}\n\n`;

  output += 'LANGUAGE DISTRIBUTION\n';
  output += '-'.repeat(30) + '\n';
  for (const [lang, pct] of Object.entries(report.languageDistribution)) {
    output += `${lang.toUpperCase()}: ${(pct * 100).toFixed(1)}%\n`;
  }
  output += '\n';

  output += 'PERFORMANCE\n';
  output += '-'.repeat(30) + '\n';
  output += `Average Latency: ${report.averageLatency.toFixed(2)}ms\n`;
  output += `Latency p99: ${report.latencyP99.toFixed(2)}ms\n`;
  output += `Average Confidence: ${(report.averageConfidence * 100).toFixed(1)}%\n\n`;

  if (report.alerts.length > 0) {
    output += 'ALERTS\n';
    output += '-'.repeat(30) + '\n';
    for (const alert of report.alerts) {
      output += `[${alert.severity.toUpperCase()}] ${alert.type}: ${alert.message}\n`;
    }
  } else {
    output += 'No alerts in the past 24 hours.\n';
  }

  return output;
}
