/**
 * Language Detection Evaluation Service
 *
 * NestJS service for running language detection evaluations and monitoring.
 */

import { Injectable, Logger } from '@nestjs/common';
import {
  EvaluationSample,
  EvaluationResults,
  EvaluatedSample,
  LanguageDetectionResult,
  DetectableLanguage,
  ProductionLogEntry,
  AcceptanceCriteria,
  DEFAULT_ACCEPTANCE_CRITERIA,
} from './types/evaluation.types.js';
import {
  EvaluationRunner,
  LanguageDetector,
  quickEvaluate,
  evaluateSingleSample,
} from './runner/evaluation-runner.js';
import {
  generateReport,
  generateSummaryReport,
  generateComparisonReport,
} from './runner/report-generator.js';
import {
  generateBalancedTestSet,
  generateMinimalTestSet,
  generateItEsTestSet,
  computeTestSetStats,
} from './data/test-data-generator.js';
import {
  MonitoringService,
  createProductionLogEntry,
  createSampledProductionLogEntry,
  shouldSample,
  generateDailyReport,
  formatDailyReport,
} from './logging/evaluation-logger.js';
import { computeSampleDifficulty } from './analysis/difficulty-scoring.js';

/**
 * Simple language detector for testing (uses basic heuristics)
 * In production, replace with actual ML-based detector
 */
export class SimpleLanguageDetector implements LanguageDetector {
  async detect(text: string): Promise<LanguageDetectionResult> {
    const startTime = performance.now();

    const scores = this.computeLanguageScores(text);
    const detectedLanguage = this.getTopLanguage(scores);
    const confidence = scores[detectedLanguage];

    const latencyMs = performance.now() - startTime;

    return {
      detectedLanguage,
      confidence,
      allScores: scores,
      latencyMs,
    };
  }

  private computeLanguageScores(text: string): Record<DetectableLanguage, number> {
    const lowerText = text.toLowerCase();

    // Simple heuristic-based scoring
    let enScore = 0.1;
    let deScore = 0.1;
    let itScore = 0.1;
    let esScore = 0.1;

    // English markers
    if (/\b(the|and|is|are|was|were|have|has|will|would)\b/.test(lowerText)) {
      enScore += 0.4;
    }

    // German markers
    if (/[äöüß]/.test(lowerText)) {
      deScore += 0.5;
    }
    if (/\b(der|die|das|und|ist|sind|haben|werden)\b/.test(lowerText)) {
      deScore += 0.4;
    }

    // Italian markers
    if (/\b(il|la|lo|gli|le|che|non|sono|essere)\b/.test(lowerText)) {
      itScore += 0.4;
    }
    if (/zione\b|gli|gn[aeiou]/.test(lowerText)) {
      itScore += 0.3;
    }

    // Spanish markers
    if (/ñ|¿|¡/.test(lowerText)) {
      esScore += 0.5;
    }
    if (/\b(el|la|los|las|que|no|es|son|estar)\b/.test(lowerText)) {
      esScore += 0.4;
    }
    if (/ción\b/.test(lowerText)) {
      esScore += 0.3;
    }

    // Normalize scores
    const total = enScore + deScore + itScore + esScore;
    return {
      en: enScore / total,
      de: deScore / total,
      it: itScore / total,
      es: esScore / total,
    };
  }

  private getTopLanguage(scores: Record<DetectableLanguage, number>): DetectableLanguage {
    let maxLang: DetectableLanguage = 'en';
    let maxScore = 0;

    for (const [lang, score] of Object.entries(scores)) {
      if (score > maxScore) {
        maxScore = score;
        maxLang = lang as DetectableLanguage;
      }
    }

    return maxLang;
  }
}

/**
 * Language Detection Evaluation Service
 */
@Injectable()
export class LanguageDetectionEvaluationService {
  private readonly logger = new Logger(LanguageDetectionEvaluationService.name);
  private readonly monitoringService: MonitoringService;
  private readonly productionLogs: ProductionLogEntry[] = [];
  private detector: LanguageDetector;
  private criteria: AcceptanceCriteria;

  constructor() {
    this.monitoringService = new MonitoringService();
    this.detector = new SimpleLanguageDetector();
    this.criteria = DEFAULT_ACCEPTANCE_CRITERIA;
  }

  /**
   * Sets the language detector to use
   */
  setDetector(detector: LanguageDetector): void {
    this.detector = detector;
  }

  /**
   * Sets custom acceptance criteria
   */
  setCriteria(criteria: AcceptanceCriteria): void {
    this.criteria = criteria;
  }

  /**
   * Runs a full evaluation with the balanced test set
   */
  async runFullEvaluation(modelVersion: string = '1.0.0'): Promise<EvaluationResults> {
    this.logger.log('Starting full evaluation...');

    const testSet = generateBalancedTestSet();
    const stats = computeTestSetStats(testSet);
    this.logger.log(`Test set: ${stats.totalSamples} samples`);

    const runner = new EvaluationRunner(this.detector, {
      modelVersion,
      testSetVersion: 'balanced-v1',
      criteria: this.criteria,
      onProgress: (status) => {
        this.logger.log(`Phase: ${status.currentPhase}, Progress: ${status.progress}%`);
      },
    });

    const results = await runner.runEvaluation(testSet);

    this.logger.log(`Evaluation complete. Status: ${results.overallStatus}`);
    this.logger.log(`Overall accuracy: ${(results.accuracy.overallAccuracy * 100).toFixed(1)}%`);

    // Set baseline for monitoring
    this.monitoringService.setBaseline(results.accuracy.overallAccuracy, results.calibration.ece);

    return results;
  }

  /**
   * Runs a quick evaluation with minimal test set
   */
  async runQuickEvaluation(modelVersion: string = '1.0.0'): Promise<EvaluationResults> {
    this.logger.log('Starting quick evaluation...');

    const testSet = generateMinimalTestSet();

    return quickEvaluate(this.detector, testSet, modelVersion);
  }

  /**
   * Runs IT-ES focused evaluation
   */
  async runItEsEvaluation(modelVersion: string = '1.0.0'): Promise<EvaluationResults> {
    this.logger.log('Starting IT-ES focused evaluation...');

    const testSet = generateItEsTestSet();

    return quickEvaluate(this.detector, testSet, modelVersion);
  }

  /**
   * Evaluates a single text sample
   */
  async evaluateText(
    text: string,
    groundTruth?: DetectableLanguage,
  ): Promise<EvaluatedSample | LanguageDetectionResult> {
    if (groundTruth) {
      const sample: EvaluationSample = {
        id: 'single',
        inputText: text,
        groundTruth,
        category: 'clean_text',
      };
      return evaluateSingleSample(this.detector, sample);
    }

    return this.detector.detect(text);
  }

  /**
   * Records a production detection for monitoring
   */
  recordProductionDetection(text: string, result: LanguageDetectionResult): void {
    const entry = createProductionLogEntry(text, result);
    this.productionLogs.push(entry);
    this.monitoringService.recordDetection(entry);

    // Sample 1% for detailed logging
    if (shouldSample()) {
      const difficultyScore = computeSampleDifficulty({
        id: 'prod',
        inputText: text,
        groundTruth: result.detectedLanguage, // Assuming detection is correct for difficulty
        category: 'clean_text',
      });
      // In production, send sampled entry to logging system
      createSampledProductionLogEntry(text, result, difficultyScore);
      this.logger.debug(`Sampled detection: ${result.detectedLanguage} (${result.confidence.toFixed(2)})`);
    }

    // Check for alerts
    const latencyAlert = this.monitoringService.checkLatencyAlert();
    if (latencyAlert) {
      this.logger.warn(`Alert: ${latencyAlert.message}`);
    }
  }

  /**
   * Generates evaluation report in specified format
   */
  generateReport(results: EvaluationResults, format: 'text' | 'json' | 'markdown' = 'text'): string {
    return generateReport(results, format);
  }

  /**
   * Generates a summary report
   */
  generateSummary(results: EvaluationResults): string {
    return generateSummaryReport(results);
  }

  /**
   * Generates daily monitoring report
   */
  generateDailyMonitoringReport(): string {
    const alerts = this.monitoringService.getAlerts();
    const report = generateDailyReport(this.productionLogs, alerts);
    return formatDailyReport(report);
  }

  /**
   * Compares two evaluation results
   */
  compareEvaluations(baseline: EvaluationResults, current: EvaluationResults): string {
    return generateComparisonReport(baseline, current);
  }

  /**
   * Gets current monitoring alerts
   */
  getAlerts() {
    return this.monitoringService.getAlerts();
  }

  /**
   * Clears monitoring alerts
   */
  clearAlerts(): void {
    this.monitoringService.clearAlerts();
  }

  /**
   * Gets test set statistics
   */
  getTestSetStats() {
    const balanced = generateBalancedTestSet();
    return {
      balanced: computeTestSetStats(balanced),
      minimal: computeTestSetStats(generateMinimalTestSet()),
      itEs: computeTestSetStats(generateItEsTestSet()),
    };
  }
}
