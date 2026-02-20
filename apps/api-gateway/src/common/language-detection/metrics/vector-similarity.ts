/**
 * Vector Similarity Gap Analysis Module
 *
 * Measures separation quality in embedding space between languages.
 * Critical for ensuring IT-ES separation ratio >= 1.5
 */

import {
  EvaluatedSample,
  DetectableLanguage,
  LanguagePairSimilarity,
  VectorSimilarityMetrics,
  DETECTABLE_LANGUAGES,
} from '../types/evaluation.types.js';

/**
 * Language pair combinations for analysis
 */
const LANGUAGE_PAIRS: [DetectableLanguage, DetectableLanguage][] = [
  ['en', 'de'],
  ['en', 'it'],
  ['en', 'es'],
  ['de', 'it'],
  ['de', 'es'],
  ['it', 'es'],
];

/**
 * Embedding with language label
 */
interface LabeledEmbedding {
  language: DetectableLanguage;
  vector: number[];
}

/**
 * Computes vector similarity metrics from samples with embeddings
 */
export function computeVectorSimilarityMetrics(
  embeddings: LabeledEmbedding[],
): VectorSimilarityMetrics {
  if (embeddings.length === 0) {
    return {
      pairs: [],
      itEsSeparationRatio: 0,
    };
  }

  // Group embeddings by language
  const embeddingsByLang = groupEmbeddingsByLanguage(embeddings);

  // Compute centroids for each language
  const centroids = computeLanguageCentroids(embeddingsByLang);

  // Compute intra-language variances
  const variances = computeIntraLanguageVariances(embeddingsByLang, centroids);

  // Compute pair-wise metrics
  const pairs: LanguagePairSimilarity[] = [];

  for (const [lang1, lang2] of LANGUAGE_PAIRS) {
    const centroid1 = centroids.get(lang1);
    const centroid2 = centroids.get(lang2);

    if (!centroid1 || !centroid2) {
      pairs.push({
        pair: `${lang1.toUpperCase()}-${lang2.toUpperCase()}`,
        interCentroidDistance: 0,
        separationRatio: 0,
      });
      continue;
    }

    const interCentroidDistance = cosineDistance(centroid1, centroid2);
    const avgVariance = ((variances.get(lang1) ?? 0) + (variances.get(lang2) ?? 0)) / 2;
    const separationRatio = avgVariance > 0 ? interCentroidDistance / avgVariance : 0;

    pairs.push({
      pair: `${lang1.toUpperCase()}-${lang2.toUpperCase()}`,
      interCentroidDistance,
      separationRatio,
    });
  }

  // Find IT-ES separation ratio
  const itEsPair = pairs.find((p) => p.pair === 'IT-ES');
  const itEsSeparationRatio = itEsPair?.separationRatio ?? 0;

  return {
    pairs,
    itEsSeparationRatio,
  };
}

/**
 * Groups embeddings by language
 */
function groupEmbeddingsByLanguage(
  embeddings: LabeledEmbedding[],
): Map<DetectableLanguage, number[][]> {
  const grouped = new Map<DetectableLanguage, number[][]>();

  for (const lang of DETECTABLE_LANGUAGES) {
    grouped.set(lang, []);
  }

  for (const embedding of embeddings) {
    const vectors = grouped.get(embedding.language);
    if (vectors) {
      vectors.push(embedding.vector);
    }
  }

  return grouped;
}

/**
 * Computes centroid (mean) for each language's embeddings
 */
function computeLanguageCentroids(
  embeddingsByLang: Map<DetectableLanguage, number[][]>,
): Map<DetectableLanguage, number[]> {
  const centroids = new Map<DetectableLanguage, number[]>();

  for (const [lang, vectors] of embeddingsByLang) {
    if (vectors.length === 0) continue;

    const dim = vectors[0].length;
    const centroid = new Array(dim).fill(0);

    for (const vector of vectors) {
      for (let i = 0; i < dim; i++) {
        centroid[i] += vector[i];
      }
    }

    for (let i = 0; i < dim; i++) {
      centroid[i] /= vectors.length;
    }

    centroids.set(lang, centroid);
  }

  return centroids;
}

/**
 * Computes average intra-language variance for each language
 */
function computeIntraLanguageVariances(
  embeddingsByLang: Map<DetectableLanguage, number[][]>,
  centroids: Map<DetectableLanguage, number[]>,
): Map<DetectableLanguage, number> {
  const variances = new Map<DetectableLanguage, number>();

  for (const [lang, vectors] of embeddingsByLang) {
    const centroid = centroids.get(lang);
    if (!centroid || vectors.length === 0) {
      variances.set(lang, 0);
      continue;
    }

    // Average distance from centroid
    let totalDistance = 0;
    for (const vector of vectors) {
      totalDistance += cosineDistance(vector, centroid);
    }

    variances.set(lang, totalDistance / vectors.length);
  }

  return variances;
}

/**
 * Computes cosine distance between two vectors (1 - cosine similarity)
 */
export function cosineDistance(vec1: number[], vec2: number[]): number {
  if (vec1.length !== vec2.length || vec1.length === 0) {
    return 1; // Maximum distance for incompatible vectors
  }

  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;

  for (let i = 0; i < vec1.length; i++) {
    dotProduct += vec1[i] * vec2[i];
    norm1 += vec1[i] * vec1[i];
    norm2 += vec2[i] * vec2[i];
  }

  const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
  if (denominator === 0) {
    return 1;
  }

  const cosineSimilarity = dotProduct / denominator;
  return 1 - cosineSimilarity;
}

/**
 * Computes cosine similarity between two vectors
 */
export function cosineSimilarity(vec1: number[], vec2: number[]): number {
  return 1 - cosineDistance(vec1, vec2);
}

/**
 * Extracts embeddings from evaluated samples (if available)
 */
export function extractEmbeddingsFromSamples(
  samples: EvaluatedSample[],
  getEmbedding: (text: string) => number[] | undefined,
): LabeledEmbedding[] {
  const embeddings: LabeledEmbedding[] = [];

  for (const sample of samples) {
    const vector = getEmbedding(sample.sample.inputText);
    if (vector) {
      embeddings.push({
        language: sample.sample.groundTruth,
        vector,
      });
    }
  }

  return embeddings;
}

/**
 * Analyzes separation quality and identifies problematic pairs
 */
export interface SeparationAnalysis {
  wellSeparated: LanguagePairSimilarity[];
  poorlySeparated: LanguagePairSimilarity[];
  criticalIssues: string[];
}

/**
 * Analyzes separation quality
 */
export function analyzeSeparation(
  metrics: VectorSimilarityMetrics,
  minSeparationRatio: number = 1.5,
): SeparationAnalysis {
  const wellSeparated: LanguagePairSimilarity[] = [];
  const poorlySeparated: LanguagePairSimilarity[] = [];
  const criticalIssues: string[] = [];

  for (const pair of metrics.pairs) {
    if (pair.separationRatio >= minSeparationRatio) {
      wellSeparated.push(pair);
    } else {
      poorlySeparated.push(pair);
    }
  }

  // Check IT-ES specifically (critical metric)
  if (metrics.itEsSeparationRatio < minSeparationRatio) {
    criticalIssues.push(
      `IT-ES separation ratio (${metrics.itEsSeparationRatio.toFixed(2)}) is below target (${minSeparationRatio}). ` +
        `This may cause high mutual confusion between Italian and Spanish.`,
    );
  }

  // Check for very low separation
  for (const pair of poorlySeparated) {
    if (pair.separationRatio < 1.0) {
      criticalIssues.push(
        `${pair.pair} has very low separation ratio (${pair.separationRatio.toFixed(2)}). ` +
          `Languages may be nearly indistinguishable in embedding space.`,
      );
    }
  }

  return {
    wellSeparated,
    poorlySeparated,
    criticalIssues,
  };
}

/**
 * Formats vector similarity metrics as a table
 */
export function formatVectorSimilarityTable(metrics: VectorSimilarityMetrics): string {
  let table = 'Vector Similarity Analysis\n';
  table += '=' .repeat(60) + '\n';
  table += 'Language Pair | Inter-Centroid Dist | Separation Ratio\n';
  table += '-'.repeat(60) + '\n';

  for (const pair of metrics.pairs) {
    const isCritical = pair.pair === 'IT-ES';
    const marker = isCritical ? ' (critical)' : '';

    table += `${pair.pair.padEnd(13)} | `;
    table += `${pair.interCentroidDistance.toFixed(4).padStart(18)} | `;
    table += `${pair.separationRatio.toFixed(2)}${marker}\n`;
  }

  return table;
}
