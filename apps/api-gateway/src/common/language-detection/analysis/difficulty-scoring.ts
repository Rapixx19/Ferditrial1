/**
 * Language Difficulty Scoring Module
 *
 * Computes difficulty scores for language detection samples based on:
 * - Text length
 * - Distinctive markers presence
 * - Cognate density
 * - Noise level
 * - Code-switching
 */

import {
  EvaluationSample,
  EvaluatedSample,
  DifficultyFactors,
  DifficultyBand,
  DifficultyStratifiedMetrics,
  DIFFICULTY_WEIGHTS,
  DIFFICULTY_BANDS,
  DetectableLanguage,
} from '../types/evaluation.types.js';

/**
 * Language-specific distinctive markers
 */
const DISTINCTIVE_MARKERS: Record<DetectableLanguage, { chars: string[]; sequences: string[] }> = {
  en: {
    chars: [],
    sequences: ['the', 'ing', 'tion', 'and', 'for'],
  },
  de: {
    chars: ['ä', 'ö', 'ü', 'ß'],
    sequences: ['sch', 'ich', 'und', 'der', 'die', 'das', 'ein'],
  },
  it: {
    chars: ['à', 'è', 'ì', 'ò', 'ù'],
    sequences: ['gli', 'gn', 'zz', 'cc', 'zione', 'che', 'chi'],
  },
  es: {
    chars: ['ñ', 'á', 'é', 'í', 'ó', 'ú', '¿', '¡'],
    sequences: ['ción', 'ñ', 'que', 'los', 'las'],
  },
};

/**
 * Common cognates across languages
 */
const COGNATES = [
  'hotel',
  'restaurant',
  'taxi',
  'computer',
  'internet',
  'email',
  'television',
  'radio',
  'music',
  'video',
  'photo',
  'cinema',
  'cafe',
  'bar',
  'pizza',
  'pasta',
  'chocolate',
  'banana',
  'tomato',
  'problem',
  'system',
  'program',
  'information',
  'situation',
  'national',
  'international',
  'important',
  'possible',
  'normal',
  'special',
  'central',
  'general',
  'personal',
  'social',
  'cultural',
  'natural',
  'original',
];

/**
 * Computes difficulty factors for a sample
 */
export function computeDifficultyFactors(text: string): DifficultyFactors {
  const lowerText = text.toLowerCase();

  // Length score (0-1, higher = longer text = easier)
  const lengthScore = computeLengthScore(text);

  // Marker score (0-1, higher = more distinctive markers)
  const markerScore = computeMarkerScore(lowerText);

  // Cognate density (0-1, higher = more cognates = harder)
  const cognateDensity = computeCognateDensity(lowerText);

  // Noise level (0-1, higher = more noise)
  const noiseLevel = computeNoiseLevel(text);

  // Code-switch density (0-1, higher = more switches)
  const switchDensity = computeSwitchDensity(lowerText);

  return {
    lengthScore,
    markerScore,
    cognateDensity,
    noiseLevel,
    switchDensity,
  };
}

/**
 * Computes difficulty score from factors
 * Score range: 0 (easiest) to 1 (hardest)
 */
export function computeDifficultyScore(factors: DifficultyFactors): number {
  const difficulty =
    1.0 -
    (DIFFICULTY_WEIGHTS.length * factors.lengthScore +
      DIFFICULTY_WEIGHTS.markers * factors.markerScore +
      DIFFICULTY_WEIGHTS.cognates * (1 - factors.cognateDensity) +
      DIFFICULTY_WEIGHTS.noise * (1 - factors.noiseLevel) +
      DIFFICULTY_WEIGHTS.codeSwitch * (1 - factors.switchDensity));

  // Clamp to 0-1 range
  return Math.max(0, Math.min(1, difficulty));
}

/**
 * Computes difficulty score for a sample
 */
export function computeSampleDifficulty(sample: EvaluationSample): number {
  const factors = computeDifficultyFactors(sample.inputText);
  return computeDifficultyScore(factors);
}

/**
 * Computes length score
 * < 10 chars = hard (0), 10-50 = medium (0.5), > 50 = easy (1)
 */
function computeLengthScore(text: string): number {
  const len = text.length;

  if (len < 10) {
    return len / 10; // 0 to 0.99
  } else if (len <= 50) {
    return 0.5 + ((len - 10) / 40) * 0.3; // 0.5 to 0.8
  } else if (len <= 200) {
    return 0.8 + ((len - 50) / 150) * 0.2; // 0.8 to 1.0
  } else {
    return 1.0;
  }
}

/**
 * Computes marker score (presence of language-distinctive features)
 */
function computeMarkerScore(text: string): number {
  let maxScore = 0;

  for (const lang of Object.keys(DISTINCTIVE_MARKERS) as DetectableLanguage[]) {
    const markers = DISTINCTIVE_MARKERS[lang];
    let score = 0;

    // Check distinctive characters
    for (const char of markers.chars) {
      if (text.includes(char)) {
        score += 0.3; // Strong indicator
      }
    }

    // Check distinctive sequences
    for (const seq of markers.sequences) {
      if (text.includes(seq)) {
        score += 0.1;
      }
    }

    maxScore = Math.max(maxScore, score);
  }

  return Math.min(1, maxScore);
}

/**
 * Computes cognate density (words that are similar across languages)
 */
function computeCognateDensity(text: string): number {
  const words = text.split(/\s+/);
  if (words.length === 0) return 0;

  let cognateCount = 0;
  for (const word of words) {
    const cleanWord = word.replace(/[^a-z]/g, '');
    for (const cognate of COGNATES) {
      // Fuzzy match for cognates (stems)
      if (cleanWord.includes(cognate.substring(0, Math.min(5, cognate.length)))) {
        cognateCount++;
        break;
      }
    }
  }

  return cognateCount / words.length;
}

/**
 * Computes noise level (typos, missing diacritics, etc.)
 */
function computeNoiseLevel(text: string): number {
  let noiseIndicators = 0;

  // Check for multiple consecutive consonants (potential typo)
  const consonantCluster = /[bcdfghjklmnpqrstvwxyz]{5,}/gi;
  noiseIndicators += (text.match(consonantCluster) || []).length * 0.2;

  // Check for missing spaces after punctuation
  const missingSpace = /[.!?,;:][a-zA-Z]/g;
  noiseIndicators += (text.match(missingSpace) || []).length * 0.1;

  // Check for all caps words (potential shouting/emphasis)
  const allCaps = /\b[A-Z]{3,}\b/g;
  noiseIndicators += (text.match(allCaps) || []).length * 0.1;

  // Check for repeated characters
  const repeated = /(.)\1{2,}/g;
  noiseIndicators += (text.match(repeated) || []).length * 0.15;

  // Check for numeric mixed with text
  const numericMixed = /[a-zA-Z]\d|\d[a-zA-Z]/g;
  noiseIndicators += (text.match(numericMixed) || []).length * 0.1;

  return Math.min(1, noiseIndicators);
}

/**
 * Computes code-switching density (mixed language indicators)
 */
function computeSwitchDensity(text: string): number {
  // Count language-specific markers present
  let languagesDetected = 0;

  for (const lang of Object.keys(DISTINCTIVE_MARKERS) as DetectableLanguage[]) {
    const markers = DISTINCTIVE_MARKERS[lang];
    let hasMarker = false;

    for (const char of markers.chars) {
      if (text.includes(char)) {
        hasMarker = true;
        break;
      }
    }

    if (!hasMarker) {
      for (const seq of markers.sequences) {
        if (text.includes(seq)) {
          hasMarker = true;
          break;
        }
      }
    }

    if (hasMarker) {
      languagesDetected++;
    }
  }

  // More than one language detected suggests code-switching
  return languagesDetected > 1 ? Math.min(1, (languagesDetected - 1) / 3) : 0;
}

/**
 * Gets the difficulty band for a score
 */
export function getDifficultyBand(score: number): DifficultyBand {
  for (const [band, def] of Object.entries(DIFFICULTY_BANDS) as [
    DifficultyBand,
    { minScore: number; maxScore: number },
  ][]) {
    if (score >= def.minScore && score < def.maxScore) {
      return band;
    }
  }
  // Handle edge case of exactly 1.0
  return 'very_hard';
}

/**
 * Computes difficulty-stratified metrics
 */
export function computeDifficultyStratifiedMetrics(
  samples: EvaluatedSample[],
): DifficultyStratifiedMetrics {
  const perBandAccuracy: Record<DifficultyBand, { accuracy: number; sampleCount: number }> = {
    easy: { accuracy: 0, sampleCount: 0 },
    medium: { accuracy: 0, sampleCount: 0 },
    hard: { accuracy: 0, sampleCount: 0 },
    very_hard: { accuracy: 0, sampleCount: 0 },
  };

  // Group samples by difficulty band
  const samplesByBand: Record<DifficultyBand, EvaluatedSample[]> = {
    easy: [],
    medium: [],
    hard: [],
    very_hard: [],
  };

  for (const sample of samples) {
    const difficultyScore =
      sample.sample.difficultyScore ?? computeSampleDifficulty(sample.sample);
    const band = getDifficultyBand(difficultyScore);
    samplesByBand[band].push(sample);
  }

  // Compute per-band accuracy
  for (const band of Object.keys(samplesByBand) as DifficultyBand[]) {
    const bandSamples = samplesByBand[band];
    const count = bandSamples.length;
    const correct = bandSamples.filter((s) => s.correct).length;

    perBandAccuracy[band] = {
      accuracy: count > 0 ? correct / count : 0,
      sampleCount: count,
    };
  }

  // Compute difficulty-weighted accuracy (DWA)
  // DWA = Σ(correct_i × difficulty_i) / Σ(difficulty_i)
  let weightedCorrect = 0;
  let totalWeight = 0;

  for (const sample of samples) {
    const difficultyScore =
      sample.sample.difficultyScore ?? computeSampleDifficulty(sample.sample);
    totalWeight += difficultyScore;
    if (sample.correct) {
      weightedCorrect += difficultyScore;
    }
  }

  const difficultyWeightedAccuracy = totalWeight > 0 ? weightedCorrect / totalWeight : 0;

  return {
    perBandAccuracy,
    difficultyWeightedAccuracy,
  };
}

/**
 * Enriches samples with difficulty scores
 */
export function enrichSamplesWithDifficulty(samples: EvaluationSample[]): EvaluationSample[] {
  return samples.map((sample) => ({
    ...sample,
    difficultyScore: sample.difficultyScore ?? computeSampleDifficulty(sample),
  }));
}

/**
 * Gets samples within a difficulty band
 */
export function getSamplesByDifficultyBand(
  samples: EvaluatedSample[],
  band: DifficultyBand,
): EvaluatedSample[] {
  const { minScore, maxScore } = DIFFICULTY_BANDS[band];

  return samples.filter((s) => {
    const score = s.sample.difficultyScore ?? computeSampleDifficulty(s.sample);
    return score >= minScore && score < maxScore;
  });
}

/**
 * Formats difficulty analysis report
 */
export function formatDifficultyReport(metrics: DifficultyStratifiedMetrics): string {
  let report = 'Difficulty-Stratified Analysis\n';
  report += '=' .repeat(50) + '\n\n';

  report += 'PER-BAND ACCURACY\n';
  report += '-'.repeat(40) + '\n';
  report += 'Band       | Accuracy | Count | Target\n';
  report += '-'.repeat(40) + '\n';

  for (const [band, data] of Object.entries(metrics.perBandAccuracy)) {
    const target = DIFFICULTY_BANDS[band as DifficultyBand].accuracyTarget;
    const status = data.accuracy >= target ? '✓' : '✗';

    report += `${band.padEnd(10)} | ${(data.accuracy * 100).toFixed(1).padStart(6)}% | `;
    report += `${data.sampleCount.toString().padStart(5)} | ${(target * 100).toFixed(0)}% ${status}\n`;
  }

  report += '\n';
  report += `Difficulty-Weighted Accuracy (DWA): ${(metrics.difficultyWeightedAccuracy * 100).toFixed(1)}%\n`;
  report += 'DWA rewards correct predictions on harder samples more than easy ones.\n';

  return report;
}

/**
 * Analyzes difficulty distribution of a test set
 */
export interface DifficultyDistribution {
  bands: Record<DifficultyBand, number>;
  mean: number;
  median: number;
  percentiles: { p10: number; p25: number; p75: number; p90: number };
}

/**
 * Computes difficulty distribution of samples
 */
export function computeDifficultyDistribution(samples: EvaluationSample[]): DifficultyDistribution {
  const scores = samples
    .map((s) => s.difficultyScore ?? computeSampleDifficulty(s))
    .sort((a, b) => a - b);

  if (scores.length === 0) {
    return {
      bands: { easy: 0, medium: 0, hard: 0, very_hard: 0 },
      mean: 0,
      median: 0,
      percentiles: { p10: 0, p25: 0, p75: 0, p90: 0 },
    };
  }

  const bands: Record<DifficultyBand, number> = { easy: 0, medium: 0, hard: 0, very_hard: 0 };

  for (const score of scores) {
    bands[getDifficultyBand(score)]++;
  }

  const n = scores.length;
  const mean = scores.reduce((sum, s) => sum + s, 0) / n;
  const median = n % 2 === 0 ? (scores[n / 2 - 1] + scores[n / 2]) / 2 : scores[Math.floor(n / 2)];

  const percentile = (p: number) => scores[Math.floor((p / 100) * (n - 1))];

  return {
    bands,
    mean,
    median,
    percentiles: {
      p10: percentile(10),
      p25: percentile(25),
      p75: percentile(75),
      p90: percentile(90),
    },
  };
}
