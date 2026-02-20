/**
 * Evaluation Runner Module
 *
 * Orchestrates the complete evaluation process across all phases:
 * 1. Baseline Establishment
 * 2. Robustness Testing
 * 3. Calibration Analysis
 * 4. Vector Space Analysis
 * 5. Production Simulation
 * 6. Sign-off
 */

import {
  EvaluationSample,
  EvaluatedSample,
  LanguageDetectionResult,
  EvaluationResults,
  EvaluationPhase,
  EvaluationExecutionStatus,
  AcceptanceCriteria,
  DEFAULT_ACCEPTANCE_CRITERIA,
  ConfusionPair,
} from '../types/evaluation.types.js';
import {
  computeAccuracyMetrics,
  computePerLanguageClassificationMetrics,
  computeLatencyMetrics,
} from '../metrics/accuracy.metrics.js';
import { buildConfusionMatrix, getConfusionPair } from '../metrics/confusion-matrix.js';
import { computeCalibrationMetrics } from '../metrics/calibration.js';
import { computeVectorSimilarityMetrics } from '../metrics/vector-similarity.js';
import { computeItEsConfusionMetrics } from '../analysis/it-es-confusion.analysis.js';
import {
  computeDifficultyStratifiedMetrics,
  enrichSamplesWithDifficulty,
  computeSampleDifficulty,
} from '../analysis/difficulty-scoring.js';
import {
  evaluateAllGates,
  determineOverallStatus,
  generateIssuesList,
} from '../gates/acceptance-criteria.js';

/**
 * Language detector interface
 */
export interface LanguageDetector {
  detect(text: string): Promise<LanguageDetectionResult>;
  getEmbedding?(text: string): Promise<number[]>;
}

/**
 * Evaluation runner options
 */
export interface EvaluationRunnerOptions {
  /** Model version identifier */
  modelVersion: string;
  /** Test set version identifier */
  testSetVersion: string;
  /** Acceptance criteria to use */
  criteria?: AcceptanceCriteria;
  /** Whether to compute vector similarity metrics */
  computeVectorMetrics?: boolean;
  /** Progress callback */
  onProgress?: (status: EvaluationExecutionStatus) => void;
  /** Batch size for parallel processing */
  batchSize?: number;
}

/**
 * Main evaluation runner class
 */
export class EvaluationRunner {
  private detector: LanguageDetector;
  private options: Required<EvaluationRunnerOptions>;
  private status: EvaluationExecutionStatus;

  constructor(detector: LanguageDetector, options: EvaluationRunnerOptions) {
    this.detector = detector;
    this.options = {
      modelVersion: options.modelVersion,
      testSetVersion: options.testSetVersion,
      criteria: options.criteria ?? DEFAULT_ACCEPTANCE_CRITERIA,
      computeVectorMetrics: options.computeVectorMetrics ?? false,
      onProgress: options.onProgress ?? (() => { /* noop */ }),
      batchSize: options.batchSize ?? 100,
    };
    this.status = {
      currentPhase: 'baseline_establishment',
      completedPhases: [],
      progress: 0,
      errors: [],
    };
  }

  /**
   * Runs the complete evaluation
   */
  async runEvaluation(samples: EvaluationSample[]): Promise<EvaluationResults> {
    // Enrich samples with difficulty scores
    const enrichedSamples = enrichSamplesWithDifficulty(samples);

    // Phase 1: Run detection on all samples
    this.updatePhase('baseline_establishment');
    const evaluatedSamples = await this.evaluateSamples(enrichedSamples);

    // Phase 2: Compute all metrics
    this.updatePhase('robustness_testing');
    const accuracy = computeAccuracyMetrics(evaluatedSamples);
    const classification = computePerLanguageClassificationMetrics(evaluatedSamples);
    const confusionMatrix = buildConfusionMatrix(evaluatedSamples);

    // Phase 3: Calibration analysis
    this.updatePhase('calibration_analysis');
    const calibration = computeCalibrationMetrics(evaluatedSamples);

    // IT-ES confusion analysis
    const itEsConfusion = computeItEsConfusionMetrics(evaluatedSamples);

    // Difficulty-stratified metrics
    const difficultyStratified = computeDifficultyStratifiedMetrics(evaluatedSamples);

    // Latency metrics
    const latency = computeLatencyMetrics(evaluatedSamples);

    // Phase 4: Vector space analysis (optional)
    this.updatePhase('vector_space_analysis');
    let vectorSimilarity;
    if (this.options.computeVectorMetrics && this.detector.getEmbedding) {
      const embeddings = await this.computeEmbeddings(enrichedSamples);
      vectorSimilarity = computeVectorSimilarityMetrics(embeddings);
    }

    // Phase 5: Production simulation (latency already captured)
    this.updatePhase('production_simulation');

    // Phase 6: Gate evaluation
    this.updatePhase('sign_off');
    const gates = evaluateAllGates(
      evaluatedSamples,
      accuracy,
      calibration,
      latency,
      itEsConfusion,
      difficultyStratified,
      0, // Memory not measured in this context
      this.options.criteria,
    );

    const overallStatus = determineOverallStatus(gates);
    const issues = generateIssuesList(gates);

    // Mark complete
    this.status.completedPhases.push('sign_off');
    this.status.progress = 100;
    this.options.onProgress(this.status);

    return {
      metadata: {
        date: new Date(),
        modelVersion: this.options.modelVersion,
        testSetVersion: this.options.testSetVersion,
        totalSamples: samples.length,
      },
      accuracy,
      classification,
      confusionMatrix,
      calibration,
      itEsConfusion,
      difficultyStratified,
      latency,
      vectorSimilarity,
      gates,
      overallStatus,
      issues,
    };
  }

  /**
   * Evaluates all samples against the detector
   */
  private async evaluateSamples(samples: EvaluationSample[]): Promise<EvaluatedSample[]> {
    const results: EvaluatedSample[] = [];
    const totalBatches = Math.ceil(samples.length / this.options.batchSize);

    for (let i = 0; i < samples.length; i += this.options.batchSize) {
      const batch = samples.slice(i, i + this.options.batchSize);
      const batchResults = await Promise.all(
        batch.map(async (sample) => {
          try {
            const startTime = performance.now();
            const result = await this.detector.detect(sample.inputText);
            const endTime = performance.now();

            // Ensure latency is captured
            if (!result.latencyMs) {
              result.latencyMs = endTime - startTime;
            }

            const correct = result.detectedLanguage === sample.groundTruth;
            let errorType: ConfusionPair | undefined;

            if (!correct) {
              errorType = getConfusionPair(sample.groundTruth, result.detectedLanguage);
            }

            return {
              sample,
              result,
              correct,
              errorType,
            };
          } catch (error) {
            this.status.errors.push(
              `Error evaluating sample ${sample.id}: ${error instanceof Error ? error.message : 'Unknown error'}`,
            );
            // Return a failed evaluation
            return {
              sample,
              result: {
                detectedLanguage: 'en' as const,
                confidence: 0,
                allScores: { en: 0, de: 0, it: 0, es: 0 },
                latencyMs: 0,
              },
              correct: false,
              errorType: getConfusionPair(sample.groundTruth, 'en'),
            };
          }
        }),
      );

      results.push(...batchResults);

      // Update progress
      const currentBatch = Math.floor(i / this.options.batchSize) + 1;
      this.status.progress = Math.floor((currentBatch / totalBatches) * 30); // 30% for baseline
      this.options.onProgress(this.status);
    }

    return results;
  }

  /**
   * Computes embeddings for vector similarity analysis
   */
  private async computeEmbeddings(
    samples: EvaluationSample[],
  ): Promise<{ language: EvaluationSample['groundTruth']; vector: number[] }[]> {
    if (!this.detector.getEmbedding) {
      return [];
    }

    const embeddings: { language: EvaluationSample['groundTruth']; vector: number[] }[] = [];

    for (let i = 0; i < samples.length; i += this.options.batchSize) {
      const batch = samples.slice(i, i + this.options.batchSize);
      const batchEmbeddings = await Promise.all(
        batch.map(async (sample) => {
          try {
            const vector = await this.detector.getEmbedding!(sample.inputText);
            return {
              language: sample.groundTruth,
              vector,
            };
          } catch {
            return null;
          }
        }),
      );

      embeddings.push(
        ...batchEmbeddings.filter(
          (e): e is { language: EvaluationSample['groundTruth']; vector: number[] } =>
            e !== null,
        ),
      );
    }

    return embeddings;
  }

  /**
   * Updates the current phase
   */
  private updatePhase(phase: EvaluationPhase): void {
    if (this.status.currentPhase !== phase) {
      this.status.completedPhases.push(this.status.currentPhase);
    }
    this.status.currentPhase = phase;

    // Update progress based on phase
    const phaseProgress: Record<EvaluationPhase, number> = {
      baseline_establishment: 0,
      robustness_testing: 30,
      calibration_analysis: 50,
      vector_space_analysis: 65,
      production_simulation: 80,
      sign_off: 90,
    };

    this.status.progress = phaseProgress[phase];
    this.options.onProgress(this.status);
  }

  /**
   * Gets the current status
   */
  getStatus(): EvaluationExecutionStatus {
    return { ...this.status };
  }
}

/**
 * Quick evaluation function for simple use cases
 */
export async function quickEvaluate(
  detector: LanguageDetector,
  samples: EvaluationSample[],
  modelVersion: string = '1.0.0',
): Promise<EvaluationResults> {
  const runner = new EvaluationRunner(detector, {
    modelVersion,
    testSetVersion: 'v1',
  });

  return runner.runEvaluation(samples);
}

/**
 * Evaluates a single sample (useful for debugging)
 */
export async function evaluateSingleSample(
  detector: LanguageDetector,
  sample: EvaluationSample,
): Promise<EvaluatedSample> {
  const startTime = performance.now();
  const result = await detector.detect(sample.inputText);
  result.latencyMs = performance.now() - startTime;

  const correct = result.detectedLanguage === sample.groundTruth;
  let errorType: ConfusionPair | undefined;

  if (!correct) {
    errorType = getConfusionPair(sample.groundTruth, result.detectedLanguage);
  }

  return {
    sample: {
      ...sample,
      difficultyScore: sample.difficultyScore ?? computeSampleDifficulty(sample),
    },
    result,
    correct,
    errorType,
  };
}

/**
 * Runs evaluation on a subset of samples (for testing)
 */
export async function evaluateSubset(
  detector: LanguageDetector,
  samples: EvaluationSample[],
  subsetSize: number,
  modelVersion: string = '1.0.0',
): Promise<EvaluationResults> {
  // Random subset
  const shuffled = [...samples].sort(() => Math.random() - 0.5);
  const subset = shuffled.slice(0, subsetSize);

  const runner = new EvaluationRunner(detector, {
    modelVersion,
    testSetVersion: 'v1-subset',
  });

  return runner.runEvaluation(subset);
}
