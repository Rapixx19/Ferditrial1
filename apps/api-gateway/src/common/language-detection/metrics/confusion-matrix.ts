/**
 * Confusion Matrix Computation Module
 *
 * Generates and analyzes confusion matrices for language detection evaluation.
 * Key cells to monitor:
 * - IT→ES and ES→IT (Romance language confusion)
 * - DE→EN and EN→DE (Germanic overlap)
 */

import {
  EvaluatedSample,
  DetectableLanguage,
  ConfusionMatrix,
  ConfusionPair,
  DETECTABLE_LANGUAGES,
} from '../types/evaluation.types.js';

/**
 * Builds a confusion matrix from evaluated samples
 */
export function buildConfusionMatrix(samples: EvaluatedSample[]): ConfusionMatrix {
  // Initialize empty matrix
  const matrix: Record<DetectableLanguage, Record<DetectableLanguage, number>> = {
    en: { en: 0, de: 0, it: 0, es: 0 },
    de: { en: 0, de: 0, it: 0, es: 0 },
    it: { en: 0, de: 0, it: 0, es: 0 },
    es: { en: 0, de: 0, it: 0, es: 0 },
  };

  const actualTotals: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };
  const predictedTotals: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };

  // Populate matrix
  for (const sample of samples) {
    const actual = sample.sample.groundTruth;
    const predicted = sample.result.detectedLanguage;

    matrix[actual][predicted]++;
    actualTotals[actual]++;
    predictedTotals[predicted]++;
  }

  return {
    matrix,
    actualTotals,
    predictedTotals,
  };
}

/**
 * Gets the confusion pair string for an error
 */
export function getConfusionPair(
  actual: DetectableLanguage,
  predicted: DetectableLanguage,
): ConfusionPair {
  return `${actual}_${predicted}` as ConfusionPair;
}

/**
 * Extracts key confusion pairs from the matrix
 */
export interface KeyConfusionPairs {
  /** Italian predicted as Spanish */
  itToEs: number;
  /** Spanish predicted as Italian */
  esToIt: number;
  /** German predicted as English */
  deToEn: number;
  /** English predicted as German */
  enToDe: number;
  /** Total Romance language confusion (IT↔ES) */
  romanceConfusion: number;
  /** Total Germanic language confusion (EN↔DE) */
  germanicConfusion: number;
}

/**
 * Extracts key confusion pairs from the matrix
 */
export function extractKeyConfusionPairs(matrix: ConfusionMatrix): KeyConfusionPairs {
  const m = matrix.matrix;

  const itToEs = m.it.es;
  const esToIt = m.es.it;
  const deToEn = m.de.en;
  const enToDe = m.en.de;

  return {
    itToEs,
    esToIt,
    deToEn,
    enToDe,
    romanceConfusion: itToEs + esToIt,
    germanicConfusion: deToEn + enToDe,
  };
}

/**
 * Computes confusion rate for a specific language pair
 */
export function computePairwiseConfusionRate(
  matrix: ConfusionMatrix,
  lang1: DetectableLanguage,
  lang2: DetectableLanguage,
): number {
  const m = matrix.matrix;
  const total1 = matrix.actualTotals[lang1];
  const total2 = matrix.actualTotals[lang2];

  if (total1 + total2 === 0) {
    return 0;
  }

  const confusion = m[lang1][lang2] + m[lang2][lang1];
  return confusion / (total1 + total2);
}

/**
 * Identifies the most confused language pairs
 */
export interface ConfusionPairAnalysis {
  pair: string;
  actual: DetectableLanguage;
  predicted: DetectableLanguage;
  count: number;
  rate: number;
}

/**
 * Gets top confused language pairs sorted by count
 */
export function getTopConfusedPairs(
  matrix: ConfusionMatrix,
  limit: number = 5,
): ConfusionPairAnalysis[] {
  const pairs: ConfusionPairAnalysis[] = [];

  for (const actual of DETECTABLE_LANGUAGES) {
    for (const predicted of DETECTABLE_LANGUAGES) {
      if (actual !== predicted) {
        const count = matrix.matrix[actual][predicted];
        const totalActual = matrix.actualTotals[actual];
        const rate = totalActual > 0 ? count / totalActual : 0;

        pairs.push({
          pair: `${actual}→${predicted}`,
          actual,
          predicted,
          count,
          rate,
        });
      }
    }
  }

  // Sort by count descending
  pairs.sort((a, b) => b.count - a.count);

  return pairs.slice(0, limit);
}

/**
 * Computes per-language error distribution
 */
export interface LanguageErrorDistribution {
  language: DetectableLanguage;
  totalSamples: number;
  correctPredictions: number;
  errorBreakdown: Record<DetectableLanguage, number>;
}

/**
 * Gets error distribution for each language
 */
export function getLanguageErrorDistributions(
  matrix: ConfusionMatrix,
): LanguageErrorDistribution[] {
  const distributions: LanguageErrorDistribution[] = [];

  for (const lang of DETECTABLE_LANGUAGES) {
    const totalSamples = matrix.actualTotals[lang];
    const correctPredictions = matrix.matrix[lang][lang];

    const errorBreakdown: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };

    for (const predicted of DETECTABLE_LANGUAGES) {
      if (predicted !== lang) {
        errorBreakdown[predicted] = matrix.matrix[lang][predicted];
      }
    }

    distributions.push({
      language: lang,
      totalSamples,
      correctPredictions,
      errorBreakdown,
    });
  }

  return distributions;
}

/**
 * Formats confusion matrix as ASCII table for reports
 */
export function formatConfusionMatrixAsTable(matrix: ConfusionMatrix): string {
  const header = '              Predicted\n';
  const subheader = '              EN      DE      IT      ES\n';
  const separator = '        ' + '-'.repeat(36) + '\n';

  let table = header + subheader + separator;

  const langLabels: Record<DetectableLanguage, string> = {
    en: 'EN',
    de: 'DE',
    it: 'IT',
    es: 'ES',
  };

  for (const actual of DETECTABLE_LANGUAGES) {
    let row = `Actual  ${langLabels[actual]}   `;
    for (const predicted of DETECTABLE_LANGUAGES) {
      const count = matrix.matrix[actual][predicted];
      row += `[${count.toString().padStart(4)}] `;
    }
    table += row + '\n';
  }

  return table;
}

/**
 * Computes normalized confusion matrix (percentages)
 */
export function normalizeConfusionMatrix(
  matrix: ConfusionMatrix,
): Record<DetectableLanguage, Record<DetectableLanguage, number>> {
  const normalized: Record<DetectableLanguage, Record<DetectableLanguage, number>> = {
    en: { en: 0, de: 0, it: 0, es: 0 },
    de: { en: 0, de: 0, it: 0, es: 0 },
    it: { en: 0, de: 0, it: 0, es: 0 },
    es: { en: 0, de: 0, it: 0, es: 0 },
  };

  for (const actual of DETECTABLE_LANGUAGES) {
    const total = matrix.actualTotals[actual];
    if (total === 0) continue;

    for (const predicted of DETECTABLE_LANGUAGES) {
      normalized[actual][predicted] = matrix.matrix[actual][predicted] / total;
    }
  }

  return normalized;
}

/**
 * Identifies systematic errors (recurring confusion patterns)
 */
export interface SystematicError {
  pattern: string;
  frequency: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  recommendation: string;
}

/**
 * Analyzes matrix for systematic errors
 */
export function analyzeSystematicErrors(matrix: ConfusionMatrix): SystematicError[] {
  const errors: SystematicError[] = [];
  const normalized = normalizeConfusionMatrix(matrix);

  // Check IT-ES confusion (critical for this project)
  const itEsRate = normalized.it.es;
  const esItRate = normalized.es.it;

  if (itEsRate > 0.05 || esItRate > 0.05) {
    errors.push({
      pattern: 'Italian-Spanish mutual confusion',
      frequency: Math.max(itEsRate, esItRate),
      severity: itEsRate > 0.1 || esItRate > 0.1 ? 'critical' : 'high',
      recommendation:
        'Review IT/ES distinctive markers: ñ (ES-only), gli/gn (IT-only), verb endings (-ción vs -zione)',
    });
  }

  // Check DE-EN confusion
  const deEnRate = normalized.de.en;
  const enDeRate = normalized.en.de;

  if (deEnRate > 0.05 || enDeRate > 0.05) {
    errors.push({
      pattern: 'German-English confusion',
      frequency: Math.max(deEnRate, enDeRate),
      severity: deEnRate > 0.1 || enDeRate > 0.1 ? 'high' : 'medium',
      recommendation:
        'Review Germanic shared vocabulary, check for compound word handling, umlaut detection',
    });
  }

  // Check for highly asymmetric confusion
  for (const lang1 of DETECTABLE_LANGUAGES) {
    for (const lang2 of DETECTABLE_LANGUAGES) {
      if (lang1 >= lang2) continue; // Avoid duplicate pairs

      const rate1to2 = normalized[lang1][lang2];
      const rate2to1 = normalized[lang2][lang1];
      const asymmetry = Math.abs(rate1to2 - rate2to1);

      if (asymmetry > 0.1 && (rate1to2 > 0.05 || rate2to1 > 0.05)) {
        const dominant = rate1to2 > rate2to1 ? `${lang1}→${lang2}` : `${lang2}→${lang1}`;
        errors.push({
          pattern: `Asymmetric confusion: ${dominant} dominant`,
          frequency: asymmetry,
          severity: 'medium',
          recommendation: `Investigate why ${dominant} confusion is more common than reverse`,
        });
      }
    }
  }

  return errors;
}
