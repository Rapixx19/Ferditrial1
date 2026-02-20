/**
 * Language Detection Evaluation Framework Types
 *
 * This module defines all types and interfaces for evaluating language detection
 * (English, German, Italian, Spanish) before vector search operations.
 */

/**
 * Supported languages for detection (EN, DE, IT, ES)
 */
export type DetectableLanguage = 'en' | 'de' | 'it' | 'es';

/**
 * Array of all detectable languages
 */
export const DETECTABLE_LANGUAGES: DetectableLanguage[] = ['en', 'de', 'it', 'es'];

/**
 * Language detection result from the detector
 */
export interface LanguageDetectionResult {
  /** Detected language code */
  detectedLanguage: DetectableLanguage;
  /** Confidence score for the detected language (0-1) */
  confidence: number;
  /** All language scores */
  allScores: LanguageScores;
  /** Detection latency in milliseconds */
  latencyMs: number;
  /** Difficulty score of the input (0-1, higher = harder) */
  difficultyScore?: number;
}

/**
 * Language probability scores
 */
export interface LanguageScores {
  en: number;
  de: number;
  it: number;
  es: number;
}

/**
 * Test sample for evaluation
 */
export interface EvaluationSample {
  /** Unique identifier for the sample */
  id: string;
  /** Input text to detect */
  inputText: string;
  /** Ground truth language */
  groundTruth: DetectableLanguage;
  /** Test category */
  category: TestCategory;
  /** Optional difficulty score (computed if not provided) */
  difficultyScore?: number;
  /** Optional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Test data categories
 */
export type TestCategory =
  | 'clean_text'
  | 'short_inputs'
  | 'very_short'
  | 'noisy_text'
  | 'cognates'
  | 'code_switching'
  | 'domain_specific'
  | 'proper_nouns_heavy';

/**
 * Category definitions with minimum sample requirements
 */
export const TEST_CATEGORY_DEFINITIONS: Record<
  TestCategory,
  { description: string; minSamplesPerLanguage: number }
> = {
  clean_text: {
    description: 'Well-formed sentences, 50-200 chars, no errors',
    minSamplesPerLanguage: 500,
  },
  short_inputs: {
    description: '1-5 words, typical search queries',
    minSamplesPerLanguage: 300,
  },
  very_short: {
    description: 'Single words, 2-10 characters',
    minSamplesPerLanguage: 200,
  },
  noisy_text: {
    description: 'Typos, missing accents, informal spelling',
    minSamplesPerLanguage: 200,
  },
  cognates: {
    description: 'Words identical/similar across languages',
    minSamplesPerLanguage: 150,
  },
  code_switching: {
    description: 'Mixed-language sentences',
    minSamplesPerLanguage: 150,
  },
  domain_specific: {
    description: 'Technical/medical/legal terminology',
    minSamplesPerLanguage: 100,
  },
  proper_nouns_heavy: {
    description: 'Text with many names/places',
    minSamplesPerLanguage: 100,
  },
};

/**
 * Evaluated sample result
 */
export interface EvaluatedSample {
  /** Original sample */
  sample: EvaluationSample;
  /** Detection result */
  result: LanguageDetectionResult;
  /** Whether prediction was correct */
  correct: boolean;
  /** Error type if incorrect */
  errorType?: ConfusionPair;
}

/**
 * Confusion pair for error classification
 */
export type ConfusionPair =
  | 'en_de'
  | 'en_it'
  | 'en_es'
  | 'de_en'
  | 'de_it'
  | 'de_es'
  | 'it_en'
  | 'it_de'
  | 'it_es'
  | 'es_en'
  | 'es_de'
  | 'es_it';

/**
 * Core accuracy metrics
 */
export interface AccuracyMetrics {
  /** Overall accuracy (correct / total) */
  overallAccuracy: number;
  /** Per-language accuracy */
  perLanguageAccuracy: Record<DetectableLanguage, number>;
  /** Per-category accuracy */
  perCategoryAccuracy: Record<TestCategory, number>;
  /** Total samples evaluated */
  totalSamples: number;
  /** Correct predictions */
  correctPredictions: number;
}

/**
 * Precision, Recall, F1 metrics for a single language
 */
export interface ClassificationMetrics {
  precision: number;
  recall: number;
  f1: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
}

/**
 * Per-language classification metrics
 */
export interface PerLanguageClassificationMetrics {
  en: ClassificationMetrics;
  de: ClassificationMetrics;
  it: ClassificationMetrics;
  es: ClassificationMetrics;
  /** Macro F1 (average of per-language F1) */
  macroF1: number;
  /** Weighted F1 (weighted by class distribution) */
  weightedF1: number;
}

/**
 * Confusion matrix structure
 */
export interface ConfusionMatrix {
  /** Matrix[actual][predicted] = count */
  matrix: Record<DetectableLanguage, Record<DetectableLanguage, number>>;
  /** Total samples per actual language */
  actualTotals: Record<DetectableLanguage, number>;
  /** Total samples per predicted language */
  predictedTotals: Record<DetectableLanguage, number>;
}

/**
 * Calibration bin for ECE calculation
 */
export interface CalibrationBin {
  /** Bin range (e.g., "0.9-1.0") */
  range: string;
  /** Lower bound of bin */
  lowerBound: number;
  /** Upper bound of bin */
  upperBound: number;
  /** Number of predictions in this bin */
  count: number;
  /** Average confidence in this bin */
  avgConfidence: number;
  /** Actual accuracy in this bin */
  actualAccuracy: number;
  /** Gap between confidence and accuracy */
  gap: number;
}

/**
 * Confidence calibration metrics
 */
export interface CalibrationMetrics {
  /** Expected Calibration Error */
  ece: number;
  /** Calibration bins */
  bins: CalibrationBin[];
  /** Overconfidence rate (wrong predictions with confidence > 0.8) */
  overconfidenceRate: number;
  /** High confidence (>0.9) accuracy */
  highConfidenceAccuracy: number;
}

/**
 * Vector similarity metrics for language pair separation
 */
export interface LanguagePairSimilarity {
  /** Language pair */
  pair: string;
  /** Inter-centroid cosine distance */
  interCentroidDistance: number;
  /** Separation ratio (inter-gap / avg intra-variance) */
  separationRatio: number;
}

/**
 * Vector similarity analysis results
 */
export interface VectorSimilarityMetrics {
  /** Per-pair similarity metrics */
  pairs: LanguagePairSimilarity[];
  /** IT-ES separation ratio (critical metric) */
  itEsSeparationRatio: number;
}

/**
 * IT-ES confusion specific metrics
 */
export interface ItEsConfusionMetrics {
  /** IT-ES confusion rate */
  confusionRate: number;
  /** Asymmetry index */
  asymmetryIndex: number;
  /** Italian predicted as Spanish count */
  itPredictedAsEs: number;
  /** Spanish predicted as Italian count */
  esPredictedAsIt: number;
  /** Total IT samples */
  totalIt: number;
  /** Total ES samples */
  totalEs: number;
}

/**
 * Difficulty score factors and weights
 */
export interface DifficultyFactors {
  /** Length score (0-1, higher = longer text) */
  lengthScore: number;
  /** Distinctive markers score (0-1, higher = more markers) */
  markerScore: number;
  /** Cognate density (0-1, higher = more cognates) */
  cognateDensity: number;
  /** Noise level (0-1, higher = more noise) */
  noiseLevel: number;
  /** Code-switch count density */
  switchDensity: number;
}

/**
 * Difficulty scoring weights
 */
export const DIFFICULTY_WEIGHTS = {
  length: 0.25,
  markers: 0.3,
  cognates: 0.2,
  noise: 0.15,
  codeSwitch: 0.1,
} as const;

/**
 * Difficulty bands for stratified evaluation
 */
export type DifficultyBand = 'easy' | 'medium' | 'hard' | 'very_hard';

/**
 * Difficulty band definitions
 */
export const DIFFICULTY_BANDS: Record<
  DifficultyBand,
  { minScore: number; maxScore: number; accuracyTarget: number }
> = {
  easy: { minScore: 0.0, maxScore: 0.3, accuracyTarget: 0.98 },
  medium: { minScore: 0.3, maxScore: 0.6, accuracyTarget: 0.94 },
  hard: { minScore: 0.6, maxScore: 0.8, accuracyTarget: 0.85 },
  very_hard: { minScore: 0.8, maxScore: 1.0, accuracyTarget: 0.7 },
};

/**
 * Difficulty-stratified metrics
 */
export interface DifficultyStratifiedMetrics {
  /** Per-band accuracy */
  perBandAccuracy: Record<DifficultyBand, { accuracy: number; sampleCount: number }>;
  /** Difficulty-weighted accuracy */
  difficultyWeightedAccuracy: number;
}

/**
 * Latency metrics
 */
export interface LatencyMetrics {
  /** P50 latency in ms */
  p50: number;
  /** P95 latency in ms */
  p95: number;
  /** P99 latency in ms */
  p99: number;
  /** Mean latency in ms */
  mean: number;
  /** Min latency in ms */
  min: number;
  /** Max latency in ms */
  max: number;
}

/**
 * Production log entry (always logged)
 */
export interface ProductionLogEntry {
  timestamp: Date;
  inputHash: string;
  inputLength: number;
  detectedLang: DetectableLanguage;
  confidence: number;
  latencyMs: number;
}

/**
 * Sampled production log entry (1% sampling)
 */
export interface SampledProductionLogEntry extends ProductionLogEntry {
  inputText: string;
  allScores: LanguageScores;
  difficultyScore: number;
}

/**
 * Offline test log entry (full logging)
 */
export interface OfflineTestLogEntry {
  inputText: string;
  groundTruth: DetectableLanguage;
  predicted: DetectableLanguage;
  allScores: LanguageScores;
  confidence: number;
  correct: boolean;
  difficultyScore: number;
  category: TestCategory;
  embeddingVector?: number[];
  errorType?: ConfusionPair;
}

/**
 * Acceptance criteria thresholds
 */
export interface AcceptanceCriteria {
  // Accuracy gates
  overallAccuracy: { threshold: number; blocker: boolean };
  perLanguageAccuracy: { threshold: number; blocker: boolean };
  shortInputAccuracy: { threshold: number; blocker: boolean };
  itEsConfusionRate: { threshold: number; blocker: boolean };
  hardSamplesAccuracy: { threshold: number; blocker: boolean };

  // Calibration gates
  expectedCalibrationError: { threshold: number; blocker: boolean };
  overconfidenceRate: { threshold: number; blocker: boolean };
  highConfidenceAccuracy: { threshold: number; blocker: boolean };

  // Performance gates
  latencyP50: { threshold: number; blocker: boolean };
  latencyP99: { threshold: number; blocker: boolean };
  memoryPerRequest: { threshold: number; blocker: boolean };

  // Robustness gates
  noisyTextAccuracy: { threshold: number; blocker: boolean };
  missingDiacriticsAccuracy: { threshold: number; blocker: boolean };
  codeSwitchingDetectionRate: { threshold: number; blocker: boolean };
}

/**
 * Default acceptance criteria from the plan
 */
export const DEFAULT_ACCEPTANCE_CRITERIA: AcceptanceCriteria = {
  // Accuracy gates
  overallAccuracy: { threshold: 0.95, blocker: true },
  perLanguageAccuracy: { threshold: 0.92, blocker: true },
  shortInputAccuracy: { threshold: 0.88, blocker: true },
  itEsConfusionRate: { threshold: 0.03, blocker: true },
  hardSamplesAccuracy: { threshold: 0.75, blocker: false },

  // Calibration gates
  expectedCalibrationError: { threshold: 0.05, blocker: true },
  overconfidenceRate: { threshold: 0.05, blocker: true },
  highConfidenceAccuracy: { threshold: 0.97, blocker: true },

  // Performance gates
  latencyP50: { threshold: 2, blocker: true },
  latencyP99: { threshold: 5, blocker: true },
  memoryPerRequest: { threshold: 1, blocker: true }, // MB

  // Robustness gates
  noisyTextAccuracy: { threshold: 0.88, blocker: true },
  missingDiacriticsAccuracy: { threshold: 0.85, blocker: false },
  codeSwitchingDetectionRate: { threshold: 0.8, blocker: false },
};

/**
 * Gate evaluation result
 */
export interface GateResult {
  name: string;
  passed: boolean;
  value: number;
  threshold: number;
  blocker: boolean;
}

/**
 * Complete evaluation results
 */
export interface EvaluationResults {
  /** Evaluation metadata */
  metadata: {
    date: Date;
    modelVersion: string;
    testSetVersion: string;
    totalSamples: number;
  };

  /** Core accuracy metrics */
  accuracy: AccuracyMetrics;

  /** Per-language classification metrics */
  classification: PerLanguageClassificationMetrics;

  /** Confusion matrix */
  confusionMatrix: ConfusionMatrix;

  /** Calibration metrics */
  calibration: CalibrationMetrics;

  /** IT-ES confusion analysis */
  itEsConfusion: ItEsConfusionMetrics;

  /** Difficulty-stratified metrics */
  difficultyStratified: DifficultyStratifiedMetrics;

  /** Latency metrics */
  latency: LatencyMetrics;

  /** Vector similarity metrics (optional) */
  vectorSimilarity?: VectorSimilarityMetrics;

  /** Gate evaluation results */
  gates: GateResult[];

  /** Overall pass/fail status */
  overallStatus: 'pass' | 'fail';

  /** Issues found */
  issues: string[];
}

/**
 * Evaluation phase
 */
export type EvaluationPhase =
  | 'baseline_establishment'
  | 'robustness_testing'
  | 'calibration_analysis'
  | 'vector_space_analysis'
  | 'production_simulation'
  | 'sign_off';

/**
 * Evaluation execution status
 */
export interface EvaluationExecutionStatus {
  currentPhase: EvaluationPhase;
  completedPhases: EvaluationPhase[];
  progress: number; // 0-100
  errors: string[];
}
