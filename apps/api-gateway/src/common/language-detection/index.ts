/**
 * Language Detection Evaluation Framework
 *
 * A comprehensive framework for evaluating language detection (EN, DE, IT, ES)
 * before vector search operations. Includes metrics computation, calibration
 * analysis, IT-ES confusion analysis, difficulty scoring, and acceptance criteria.
 *
 * @example
 * ```typescript
 * import {
 *   EvaluationRunner,
 *   generateBalancedTestSet,
 *   generateReport,
 *   DEFAULT_ACCEPTANCE_CRITERIA,
 * } from './language-detection';
 *
 * // Create test data
 * const testSet = generateBalancedTestSet();
 *
 * // Run evaluation
 * const runner = new EvaluationRunner(myDetector, {
 *   modelVersion: '1.0.0',
 *   testSetVersion: 'v1',
 * });
 *
 * const results = await runner.runEvaluation(testSet);
 *
 * // Generate report
 * const report = generateReport(results, 'markdown');
 * console.log(report);
 *
 * // Check if ready for production
 * if (results.overallStatus === 'pass') {
 *   console.log('Ready for production!');
 * }
 * ```
 */

// Types
export * from './types/evaluation.types.js';

// Metrics
export {
  computeAccuracyMetrics,
  computeClassificationMetrics,
  computePerLanguageClassificationMetrics,
  computeLatencyMetrics,
  computeShortInputAccuracy,
  computeNoisyTextAccuracy,
  computeCodeSwitchingAccuracy,
  computeAccuracyByLength,
} from './metrics/accuracy.metrics.js';

export {
  buildConfusionMatrix,
  getConfusionPair,
  extractKeyConfusionPairs,
  computePairwiseConfusionRate,
  getTopConfusedPairs,
  getLanguageErrorDistributions,
  formatConfusionMatrixAsTable,
  normalizeConfusionMatrix,
  analyzeSystematicErrors,
} from './metrics/confusion-matrix.js';

export {
  computeCalibrationMetrics,
  createCalibrationBins,
  computeECE,
  computeOverconfidenceRate,
  computeHighConfidenceAccuracy,
  computeConfidenceDistribution,
  formatReliabilityDiagram,
  identifyCalibrationIssues,
} from './metrics/calibration.js';

export {
  computeVectorSimilarityMetrics,
  cosineDistance,
  cosineSimilarity,
  extractEmbeddingsFromSamples,
  analyzeSeparation,
  formatVectorSimilarityTable,
} from './metrics/vector-similarity.js';

// Analysis
export {
  computeItEsConfusionMetrics,
  analyzeConfusedSamples,
  detectFeatures,
  generateItEsTestCases,
  evaluateFallbackStrategy,
  generateItEsRecommendations,
  formatItEsConfusionReport,
  IT_ES_DISTINCTIVE_FEATURES,
} from './analysis/it-es-confusion.analysis.js';

export {
  computeDifficultyFactors,
  computeDifficultyScore,
  computeSampleDifficulty,
  getDifficultyBand,
  computeDifficultyStratifiedMetrics,
  enrichSamplesWithDifficulty,
  getSamplesByDifficultyBand,
  formatDifficultyReport,
  computeDifficultyDistribution,
} from './analysis/difficulty-scoring.js';

// Logging
export {
  createProductionLogEntry,
  createSampledProductionLogEntry,
  createOfflineTestLogEntry,
  shouldSample,
  hashInput,
  RollingMetricsWindow,
  MonitoringService,
  generateDailyReport,
  formatDailyReport,
  MONITORING_THRESHOLDS,
} from './logging/evaluation-logger.js';

// Gates
export {
  evaluateAllGates,
  determineOverallStatus,
  getFailedGates,
  getFailedBlockerGates,
  generateIssuesList,
  generateSignOffChecklist,
  formatGatesTable,
  formatSignOffChecklist,
  evaluatePerLanguageGates,
  evaluateDifficultyBandGates,
  generateProductionReadinessSummary,
} from './gates/acceptance-criteria.js';

// Runner
export {
  EvaluationRunner,
  quickEvaluate,
  evaluateSingleSample,
  evaluateSubset,
} from './runner/evaluation-runner.js';

export type { LanguageDetector, EvaluationRunnerOptions } from './runner/evaluation-runner.js';

export {
  generateReport,
  generateTextReport,
  generateJsonReport,
  generateMarkdownReport,
  generateSummaryReport,
  generateComparisonReport,
} from './runner/report-generator.js';

// Data
export {
  generateSamplesForCategory,
  generateBalancedTestSet,
  generateMinimalTestSet,
  generateItEsTestSet,
  shuffleSamples,
  splitSamples,
  filterByLanguage,
  filterByCategory,
  computeTestSetStats,
  loadSamplesFromJson,
  exportSamplesToJson,
} from './data/test-data-generator.js';

// Utils
export {
  isSharedLanguage,
  isDetectableLanguage,
  toSupportedLanguage,
  toDetectableLanguage,
  getFallbackLanguage,
  getLanguageInfo,
  enrichWithSupportInfo,
  SHARED_LANGUAGES,
  LANGUAGE_INFO,
} from './utils/language-bridge.js';

export type { SharedLanguage, DetectionWithSupportInfo } from './utils/language-bridge.js';
