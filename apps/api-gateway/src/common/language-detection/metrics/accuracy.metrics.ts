/**
 * Accuracy Metrics Computation Module
 *
 * Computes core accuracy metrics for language detection evaluation:
 * - Overall accuracy
 * - Per-language accuracy
 * - Per-category accuracy
 * - Precision, Recall, F1 scores
 */

import {
  EvaluatedSample,
  DetectableLanguage,
  TestCategory,
  AccuracyMetrics,
  ClassificationMetrics,
  PerLanguageClassificationMetrics,
  DETECTABLE_LANGUAGES,
  LatencyMetrics,
} from '../types/evaluation.types.js';

/**
 * Computes overall and per-language/category accuracy metrics
 */
export function computeAccuracyMetrics(samples: EvaluatedSample[]): AccuracyMetrics {
  if (samples.length === 0) {
    return {
      overallAccuracy: 0,
      perLanguageAccuracy: { en: 0, de: 0, it: 0, es: 0 },
      perCategoryAccuracy: {} as Record<TestCategory, number>,
      totalSamples: 0,
      correctPredictions: 0,
    };
  }

  const totalSamples = samples.length;
  const correctPredictions = samples.filter((s) => s.correct).length;
  const overallAccuracy = correctPredictions / totalSamples;

  // Per-language accuracy
  const perLanguageAccuracy = computePerLanguageAccuracy(samples);

  // Per-category accuracy
  const perCategoryAccuracy = computePerCategoryAccuracy(samples);

  return {
    overallAccuracy,
    perLanguageAccuracy,
    perCategoryAccuracy,
    totalSamples,
    correctPredictions,
  };
}

/**
 * Computes accuracy for each language
 */
function computePerLanguageAccuracy(
  samples: EvaluatedSample[],
): Record<DetectableLanguage, number> {
  const result: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };

  for (const lang of DETECTABLE_LANGUAGES) {
    const langSamples = samples.filter((s) => s.sample.groundTruth === lang);
    if (langSamples.length === 0) {
      result[lang] = 0;
      continue;
    }
    const correct = langSamples.filter((s) => s.correct).length;
    result[lang] = correct / langSamples.length;
  }

  return result;
}

/**
 * Computes accuracy for each test category
 */
function computePerCategoryAccuracy(samples: EvaluatedSample[]): Record<TestCategory, number> {
  const categories = new Set(samples.map((s) => s.sample.category));
  const result: Record<string, number> = {};

  for (const category of categories) {
    const catSamples = samples.filter((s) => s.sample.category === category);
    if (catSamples.length === 0) {
      result[category] = 0;
      continue;
    }
    const correct = catSamples.filter((s) => s.correct).length;
    result[category] = correct / catSamples.length;
  }

  return result as Record<TestCategory, number>;
}

/**
 * Computes classification metrics (precision, recall, F1) for a single language
 */
export function computeClassificationMetrics(
  samples: EvaluatedSample[],
  targetLanguage: DetectableLanguage,
): ClassificationMetrics {
  let truePositives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  for (const sample of samples) {
    const predicted = sample.result.detectedLanguage;
    const actual = sample.sample.groundTruth;

    if (predicted === targetLanguage && actual === targetLanguage) {
      truePositives++;
    } else if (predicted === targetLanguage && actual !== targetLanguage) {
      falsePositives++;
    } else if (predicted !== targetLanguage && actual === targetLanguage) {
      falseNegatives++;
    }
  }

  const precision = truePositives + falsePositives > 0 ? truePositives / (truePositives + falsePositives) : 0;

  const recall = truePositives + falseNegatives > 0 ? truePositives / (truePositives + falseNegatives) : 0;

  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    precision,
    recall,
    f1,
    truePositives,
    falsePositives,
    falseNegatives,
  };
}

/**
 * Computes classification metrics for all languages
 */
export function computePerLanguageClassificationMetrics(
  samples: EvaluatedSample[],
): PerLanguageClassificationMetrics {
  const en = computeClassificationMetrics(samples, 'en');
  const de = computeClassificationMetrics(samples, 'de');
  const it = computeClassificationMetrics(samples, 'it');
  const es = computeClassificationMetrics(samples, 'es');

  // Macro F1: average of per-language F1 scores
  const macroF1 = (en.f1 + de.f1 + it.f1 + es.f1) / 4;

  // Weighted F1: weighted by actual class distribution
  const langCounts: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };
  for (const sample of samples) {
    langCounts[sample.sample.groundTruth]++;
  }
  const totalSamples = samples.length;

  const weightedF1 =
    totalSamples > 0
      ? (en.f1 * langCounts.en +
          de.f1 * langCounts.de +
          it.f1 * langCounts.it +
          es.f1 * langCounts.es) /
        totalSamples
      : 0;

  return {
    en,
    de,
    it,
    es,
    macroF1,
    weightedF1,
  };
}

/**
 * Computes latency metrics from evaluated samples
 */
export function computeLatencyMetrics(samples: EvaluatedSample[]): LatencyMetrics {
  if (samples.length === 0) {
    return {
      p50: 0,
      p95: 0,
      p99: 0,
      mean: 0,
      min: 0,
      max: 0,
    };
  }

  const latencies = samples.map((s) => s.result.latencyMs).sort((a, b) => a - b);
  const n = latencies.length;

  const percentile = (p: number): number => {
    const index = Math.ceil((p / 100) * n) - 1;
    return latencies[Math.max(0, Math.min(index, n - 1))];
  };

  const sum = latencies.reduce((acc, val) => acc + val, 0);

  return {
    p50: percentile(50),
    p95: percentile(95),
    p99: percentile(99),
    mean: sum / n,
    min: latencies[0],
    max: latencies[n - 1],
  };
}

/**
 * Computes accuracy for short inputs (< 5 words)
 */
export function computeShortInputAccuracy(samples: EvaluatedSample[]): number {
  const shortSamples = samples.filter((s) => {
    const wordCount = s.sample.inputText.trim().split(/\s+/).length;
    return wordCount < 5;
  });

  if (shortSamples.length === 0) {
    return 0;
  }

  const correct = shortSamples.filter((s) => s.correct).length;
  return correct / shortSamples.length;
}

/**
 * Computes accuracy for noisy text samples
 */
export function computeNoisyTextAccuracy(samples: EvaluatedSample[]): number {
  const noisySamples = samples.filter((s) => s.sample.category === 'noisy_text');

  if (noisySamples.length === 0) {
    return 0;
  }

  const correct = noisySamples.filter((s) => s.correct).length;
  return correct / noisySamples.length;
}

/**
 * Computes accuracy for code-switching samples
 */
export function computeCodeSwitchingAccuracy(samples: EvaluatedSample[]): number {
  const codeSwitchSamples = samples.filter((s) => s.sample.category === 'code_switching');

  if (codeSwitchSamples.length === 0) {
    return 0;
  }

  const correct = codeSwitchSamples.filter((s) => s.correct).length;
  return correct / codeSwitchSamples.length;
}

/**
 * Computes accuracy by text length buckets
 */
export function computeAccuracyByLength(
  samples: EvaluatedSample[],
): Record<string, { accuracy: number; count: number }> {
  const buckets: Record<string, EvaluatedSample[]> = {
    '1-10': [],
    '11-50': [],
    '51-100': [],
    '101-200': [],
    '200+': [],
  };

  for (const sample of samples) {
    const len = sample.sample.inputText.length;
    if (len <= 10) buckets['1-10'].push(sample);
    else if (len <= 50) buckets['11-50'].push(sample);
    else if (len <= 100) buckets['51-100'].push(sample);
    else if (len <= 200) buckets['101-200'].push(sample);
    else buckets['200+'].push(sample);
  }

  const result: Record<string, { accuracy: number; count: number }> = {};

  for (const [bucket, bucketSamples] of Object.entries(buckets)) {
    if (bucketSamples.length === 0) {
      result[bucket] = { accuracy: 0, count: 0 };
    } else {
      const correct = bucketSamples.filter((s) => s.correct).length;
      result[bucket] = {
        accuracy: correct / bucketSamples.length,
        count: bucketSamples.length,
      };
    }
  }

  return result;
}
