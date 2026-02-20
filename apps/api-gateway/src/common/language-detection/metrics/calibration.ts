/**
 * Confidence Calibration Analysis Module
 *
 * Computes calibration metrics to ensure confidence scores correlate with actual correctness:
 * - Expected Calibration Error (ECE)
 * - Reliability diagrams
 * - Overconfidence rate
 */

import { EvaluatedSample, CalibrationBin, CalibrationMetrics } from '../types/evaluation.types.js';

/**
 * Default number of bins for calibration analysis
 */
const DEFAULT_NUM_BINS = 10;

/**
 * High confidence threshold for overconfidence analysis
 */
const HIGH_CONFIDENCE_THRESHOLD = 0.8;

/**
 * Very high confidence threshold
 */
const VERY_HIGH_CONFIDENCE_THRESHOLD = 0.9;

/**
 * Computes Expected Calibration Error (ECE) and related metrics
 */
export function computeCalibrationMetrics(
  samples: EvaluatedSample[],
  numBins: number = DEFAULT_NUM_BINS,
): CalibrationMetrics {
  if (samples.length === 0) {
    return {
      ece: 0,
      bins: [],
      overconfidenceRate: 0,
      highConfidenceAccuracy: 0,
    };
  }

  // Create bins
  const bins = createCalibrationBins(samples, numBins);

  // Compute ECE (weighted average of gaps)
  const ece = computeECE(bins, samples.length);

  // Compute overconfidence rate
  const overconfidenceRate = computeOverconfidenceRate(samples);

  // Compute high confidence accuracy
  const highConfidenceAccuracy = computeHighConfidenceAccuracy(samples);

  return {
    ece,
    bins,
    overconfidenceRate,
    highConfidenceAccuracy,
  };
}

/**
 * Creates calibration bins from samples
 */
export function createCalibrationBins(
  samples: EvaluatedSample[],
  numBins: number,
): CalibrationBin[] {
  const binSize = 1.0 / numBins;
  const bins: CalibrationBin[] = [];

  for (let i = 0; i < numBins; i++) {
    const lowerBound = i * binSize;
    const upperBound = (i + 1) * binSize;

    // Get samples in this bin
    const binSamples = samples.filter((s) => {
      const conf = s.result.confidence;
      // Include lower bound, exclude upper bound (except for last bin)
      if (i === numBins - 1) {
        return conf >= lowerBound && conf <= upperBound;
      }
      return conf >= lowerBound && conf < upperBound;
    });

    const count = binSamples.length;
    let avgConfidence = 0;
    let actualAccuracy = 0;

    if (count > 0) {
      avgConfidence = binSamples.reduce((sum, s) => sum + s.result.confidence, 0) / count;
      actualAccuracy = binSamples.filter((s) => s.correct).length / count;
    }

    const gap = Math.abs(avgConfidence - actualAccuracy);

    bins.push({
      range: `${lowerBound.toFixed(1)}-${upperBound.toFixed(1)}`,
      lowerBound,
      upperBound,
      count,
      avgConfidence,
      actualAccuracy,
      gap,
    });
  }

  return bins;
}

/**
 * Computes Expected Calibration Error from bins
 */
export function computeECE(bins: CalibrationBin[], totalSamples: number): number {
  if (totalSamples === 0) {
    return 0;
  }

  let ece = 0;
  for (const bin of bins) {
    if (bin.count > 0) {
      const weight = bin.count / totalSamples;
      ece += weight * bin.gap;
    }
  }

  return ece;
}

/**
 * Computes overconfidence rate (% of wrong predictions with high confidence)
 */
export function computeOverconfidenceRate(samples: EvaluatedSample[]): number {
  const wrongSamples = samples.filter((s) => !s.correct);

  if (wrongSamples.length === 0) {
    return 0;
  }

  const overconfidentWrong = wrongSamples.filter(
    (s) => s.result.confidence > HIGH_CONFIDENCE_THRESHOLD,
  ).length;

  return overconfidentWrong / samples.length;
}

/**
 * Computes accuracy for samples with very high confidence (>0.9)
 */
export function computeHighConfidenceAccuracy(samples: EvaluatedSample[]): number {
  const highConfSamples = samples.filter(
    (s) => s.result.confidence > VERY_HIGH_CONFIDENCE_THRESHOLD,
  );

  if (highConfSamples.length === 0) {
    return 0;
  }

  const correct = highConfSamples.filter((s) => s.correct).length;
  return correct / highConfSamples.length;
}

/**
 * Detailed confidence distribution analysis
 */
export interface ConfidenceDistribution {
  /** Mean confidence */
  mean: number;
  /** Median confidence */
  median: number;
  /** Standard deviation */
  stdDev: number;
  /** Confidence histogram */
  histogram: { range: string; count: number; percentage: number }[];
  /** Mean confidence for correct predictions */
  meanCorrect: number;
  /** Mean confidence for incorrect predictions */
  meanIncorrect: number;
}

/**
 * Computes detailed confidence distribution
 */
export function computeConfidenceDistribution(
  samples: EvaluatedSample[],
): ConfidenceDistribution {
  if (samples.length === 0) {
    return {
      mean: 0,
      median: 0,
      stdDev: 0,
      histogram: [],
      meanCorrect: 0,
      meanIncorrect: 0,
    };
  }

  const confidences = samples.map((s) => s.result.confidence).sort((a, b) => a - b);
  const n = confidences.length;

  // Mean
  const mean = confidences.reduce((sum, c) => sum + c, 0) / n;

  // Median
  const median = n % 2 === 0 ? (confidences[n / 2 - 1] + confidences[n / 2]) / 2 : confidences[Math.floor(n / 2)];

  // Standard deviation
  const squaredDiffs = confidences.map((c) => Math.pow(c - mean, 2));
  const variance = squaredDiffs.reduce((sum, sd) => sum + sd, 0) / n;
  const stdDev = Math.sqrt(variance);

  // Histogram
  const histogram = createConfidenceHistogram(samples);

  // Mean confidence for correct/incorrect
  const correctSamples = samples.filter((s) => s.correct);
  const incorrectSamples = samples.filter((s) => !s.correct);

  const meanCorrect =
    correctSamples.length > 0
      ? correctSamples.reduce((sum, s) => sum + s.result.confidence, 0) / correctSamples.length
      : 0;

  const meanIncorrect =
    incorrectSamples.length > 0
      ? incorrectSamples.reduce((sum, s) => sum + s.result.confidence, 0) / incorrectSamples.length
      : 0;

  return {
    mean,
    median,
    stdDev,
    histogram,
    meanCorrect,
    meanIncorrect,
  };
}

/**
 * Creates confidence histogram
 */
function createConfidenceHistogram(
  samples: EvaluatedSample[],
): { range: string; count: number; percentage: number }[] {
  const bins = [
    { range: '0.0-0.5', min: 0, max: 0.5 },
    { range: '0.5-0.6', min: 0.5, max: 0.6 },
    { range: '0.6-0.7', min: 0.6, max: 0.7 },
    { range: '0.7-0.8', min: 0.7, max: 0.8 },
    { range: '0.8-0.9', min: 0.8, max: 0.9 },
    { range: '0.9-1.0', min: 0.9, max: 1.0 },
  ];

  const total = samples.length;

  return bins.map((bin) => {
    const count = samples.filter((s) => {
      const conf = s.result.confidence;
      if (bin.max === 1.0) {
        return conf >= bin.min && conf <= bin.max;
      }
      return conf >= bin.min && conf < bin.max;
    }).length;

    return {
      range: bin.range,
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    };
  });
}

/**
 * Formats reliability diagram as ASCII for reports
 */
export function formatReliabilityDiagram(bins: CalibrationBin[]): string {
  let diagram = 'Reliability Diagram\n';
  diagram += '=' .repeat(50) + '\n';
  diagram += 'Confidence  | Accuracy  | Count | Gap\n';
  diagram += '-'.repeat(50) + '\n';

  for (const bin of bins) {
    if (bin.count > 0) {
      diagram += `${bin.range.padEnd(11)} | `;
      diagram += `${(bin.actualAccuracy * 100).toFixed(1).padStart(5)}%    | `;
      diagram += `${bin.count.toString().padStart(5)} | `;
      diagram += `${(bin.gap * 100).toFixed(1)}%\n`;
    }
  }

  return diagram;
}

/**
 * Analyzes calibration issues and provides recommendations
 */
export interface CalibrationIssue {
  type: 'overconfident' | 'underconfident' | 'poorly_calibrated';
  severity: 'low' | 'medium' | 'high';
  description: string;
  recommendation: string;
}

/**
 * Identifies calibration issues
 */
export function identifyCalibrationIssues(metrics: CalibrationMetrics): CalibrationIssue[] {
  const issues: CalibrationIssue[] = [];

  // Check ECE
  if (metrics.ece > 0.1) {
    issues.push({
      type: 'poorly_calibrated',
      severity: 'high',
      description: `High Expected Calibration Error: ${(metrics.ece * 100).toFixed(1)}%`,
      recommendation:
        'Consider temperature scaling or Platt scaling to improve calibration',
    });
  } else if (metrics.ece > 0.05) {
    issues.push({
      type: 'poorly_calibrated',
      severity: 'medium',
      description: `Moderate Expected Calibration Error: ${(metrics.ece * 100).toFixed(1)}%`,
      recommendation: 'Review confidence computation, consider calibration post-processing',
    });
  }

  // Check overconfidence
  if (metrics.overconfidenceRate > 0.1) {
    issues.push({
      type: 'overconfident',
      severity: 'high',
      description: `High overconfidence rate: ${(metrics.overconfidenceRate * 100).toFixed(1)}% of predictions are wrong but confident`,
      recommendation:
        'Reduce model confidence on uncertain predictions, add confidence penalty',
    });
  } else if (metrics.overconfidenceRate > 0.05) {
    issues.push({
      type: 'overconfident',
      severity: 'medium',
      description: `Moderate overconfidence rate: ${(metrics.overconfidenceRate * 100).toFixed(1)}%`,
      recommendation: 'Review high-confidence predictions for patterns',
    });
  }

  // Check high confidence accuracy
  if (metrics.highConfidenceAccuracy < 0.95) {
    issues.push({
      type: 'overconfident',
      severity: 'high',
      description: `High confidence (>0.9) predictions only ${(metrics.highConfidenceAccuracy * 100).toFixed(1)}% accurate`,
      recommendation:
        'High confidence should correlate with high accuracy. Review confidence threshold.',
    });
  } else if (metrics.highConfidenceAccuracy < 0.97) {
    issues.push({
      type: 'overconfident',
      severity: 'medium',
      description: `High confidence accuracy at ${(metrics.highConfidenceAccuracy * 100).toFixed(1)}% (target: 97%)`,
      recommendation: 'Slight overconfidence detected in high-confidence predictions',
    });
  }

  // Check for underconfidence in high accuracy bins
  for (const bin of metrics.bins) {
    if (bin.count > 10 && bin.actualAccuracy > bin.avgConfidence + 0.1) {
      issues.push({
        type: 'underconfident',
        severity: 'low',
        description: `Underconfident in bin ${bin.range}: accuracy ${(bin.actualAccuracy * 100).toFixed(1)}% vs confidence ${(bin.avgConfidence * 100).toFixed(1)}%`,
        recommendation: 'Model could express higher confidence for accurate predictions',
      });
    }
  }

  return issues;
}
