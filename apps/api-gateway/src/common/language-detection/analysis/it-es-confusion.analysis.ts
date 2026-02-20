/**
 * Italian vs Spanish Confusion Analysis Module
 *
 * Dedicated analysis for the critical IT-ES confusion problem.
 * Romance language confusion is a key evaluation metric.
 */

import {
  EvaluatedSample,
  ItEsConfusionMetrics,
} from '../types/evaluation.types.js';

/**
 * IT-ES specific test types
 */
export type ItEsTestType =
  | 'shared_vocabulary'
  | 'false_friends'
  | 'orthographic_markers'
  | 'article_patterns'
  | 'verb_endings';

/**
 * IT-ES test case definition
 */
export interface ItEsTestCase {
  type: ItEsTestType;
  text: string;
  language: 'it' | 'es';
  explanation: string;
}

/**
 * IT-ES distinctive features
 */
export const IT_ES_DISTINCTIVE_FEATURES = {
  /** Characters unique to Spanish */
  spanishOnlyChars: ['ñ'],

  /** Character sequences unique to Italian */
  italianOnlySequences: ['gli', 'gn', 'zz', 'cc'],

  /** Spanish article patterns */
  spanishArticles: ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas'],

  /** Italian article patterns */
  italianArticles: ['il', 'la', 'lo', 'i', 'gli', 'le', 'un', 'una', 'uno'],

  /** Spanish verb ending patterns */
  spanishVerbEndings: ['-ción', '-ar', '-er', '-ir', '-ado', '-ido'],

  /** Italian verb ending patterns */
  italianVerbEndings: ['-zione', '-are', '-ere', '-ire', '-ato', '-ito'],

  /** Words that exist in both languages (cognates) */
  sharedVocabulary: [
    'problema',
    'importante',
    'generale',
    'nazionale',
    'informazione',
    'cultura',
    'storia',
    'famiglia',
    'persona',
    'momento',
  ],

  /** False friends (same spelling, different meaning) */
  falseFriends: {
    burro: { it: 'butter', es: 'donkey' },
    carta: { it: 'paper', es: 'letter/menu' },
    largo: { it: 'wide', es: 'long' },
    subito: { it: 'immediately', es: 'risen (past participle)' },
    salire: { it: 'to go up', es: 'to leave' },
  },
} as const;

/**
 * Computes IT-ES specific confusion metrics
 */
export function computeItEsConfusionMetrics(samples: EvaluatedSample[]): ItEsConfusionMetrics {
  const itSamples = samples.filter((s) => s.sample.groundTruth === 'it');
  const esSamples = samples.filter((s) => s.sample.groundTruth === 'es');

  const totalIt = itSamples.length;
  const totalEs = esSamples.length;

  // Count IT predicted as ES
  const itPredictedAsEs = itSamples.filter((s) => s.result.detectedLanguage === 'es').length;

  // Count ES predicted as IT
  const esPredictedAsIt = esSamples.filter((s) => s.result.detectedLanguage === 'it').length;

  // Confusion rate
  const confusionRate =
    totalIt + totalEs > 0 ? (itPredictedAsEs + esPredictedAsIt) / (totalIt + totalEs) : 0;

  // Asymmetry index
  const asymmetryIndex =
    itPredictedAsEs + esPredictedAsIt > 0
      ? Math.abs(itPredictedAsEs - esPredictedAsIt) / (itPredictedAsEs + esPredictedAsIt)
      : 0;

  return {
    confusionRate,
    asymmetryIndex,
    itPredictedAsEs,
    esPredictedAsIt,
    totalIt,
    totalEs,
  };
}

/**
 * Analyzes which distinctive features are present in confused samples
 */
export interface ConfusedSampleAnalysis {
  sample: EvaluatedSample;
  presentFeatures: {
    spanishMarkers: string[];
    italianMarkers: string[];
    sharedWords: string[];
    falseFriends: string[];
  };
  featureScore: number; // Higher = more distinctive features present
}

/**
 * Analyzes confused samples for distinctive features
 */
export function analyzeConfusedSamples(samples: EvaluatedSample[]): ConfusedSampleAnalysis[] {
  const confusedSamples = samples.filter(
    (s) =>
      !s.correct &&
      ((s.sample.groundTruth === 'it' && s.result.detectedLanguage === 'es') ||
        (s.sample.groundTruth === 'es' && s.result.detectedLanguage === 'it')),
  );

  return confusedSamples.map((sample) => {
    const text = sample.sample.inputText.toLowerCase();
    const presentFeatures = detectFeatures(text);

    // Calculate feature score
    const spanishScore = presentFeatures.spanishMarkers.length * 2;
    const italianScore = presentFeatures.italianMarkers.length * 2;
    const sharedPenalty = presentFeatures.sharedWords.length * -1;
    const falseFriendPenalty = presentFeatures.falseFriends.length * -0.5;

    const featureScore = spanishScore + italianScore + sharedPenalty + falseFriendPenalty;

    return {
      sample,
      presentFeatures,
      featureScore,
    };
  });
}

/**
 * Detects IT/ES distinctive features in text
 */
export function detectFeatures(text: string): {
  spanishMarkers: string[];
  italianMarkers: string[];
  sharedWords: string[];
  falseFriends: string[];
} {
  const lowerText = text.toLowerCase();

  const spanishMarkers: string[] = [];
  const italianMarkers: string[] = [];
  const sharedWords: string[] = [];
  const falseFriends: string[] = [];

  // Check Spanish-only characters
  for (const char of IT_ES_DISTINCTIVE_FEATURES.spanishOnlyChars) {
    if (lowerText.includes(char)) {
      spanishMarkers.push(`char:${char}`);
    }
  }

  // Check Italian-only sequences
  for (const seq of IT_ES_DISTINCTIVE_FEATURES.italianOnlySequences) {
    if (lowerText.includes(seq)) {
      italianMarkers.push(`seq:${seq}`);
    }
  }

  // Check Spanish verb endings
  for (const ending of IT_ES_DISTINCTIVE_FEATURES.spanishVerbEndings) {
    const regex = new RegExp(`\\w+${ending.replace('-', '')}\\b`, 'i');
    if (regex.test(lowerText)) {
      spanishMarkers.push(`verb:${ending}`);
    }
  }

  // Check Italian verb endings
  for (const ending of IT_ES_DISTINCTIVE_FEATURES.italianVerbEndings) {
    const regex = new RegExp(`\\w+${ending.replace('-', '')}\\b`, 'i');
    if (regex.test(lowerText)) {
      italianMarkers.push(`verb:${ending}`);
    }
  }

  // Check shared vocabulary
  for (const word of IT_ES_DISTINCTIVE_FEATURES.sharedVocabulary) {
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    if (regex.test(lowerText)) {
      sharedWords.push(word);
    }
  }

  // Check false friends
  for (const word of Object.keys(IT_ES_DISTINCTIVE_FEATURES.falseFriends)) {
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    if (regex.test(lowerText)) {
      falseFriends.push(word);
    }
  }

  return {
    spanishMarkers,
    italianMarkers,
    sharedWords,
    falseFriends,
  };
}

/**
 * Generates IT-ES specific test cases
 */
export function generateItEsTestCases(): ItEsTestCase[] {
  const testCases: ItEsTestCase[] = [];

  // Shared vocabulary tests
  testCases.push(
    {
      type: 'shared_vocabulary',
      text: 'Il problema principale',
      language: 'it',
      explanation: 'Uses Italian article "Il" with shared word "problema"',
    },
    {
      type: 'shared_vocabulary',
      text: 'El problema principal',
      language: 'es',
      explanation: 'Uses Spanish article "El" with shared word "problema"',
    },
    {
      type: 'shared_vocabulary',
      text: 'La cultura italiana',
      language: 'it',
      explanation: 'Italian context with shared word "cultura"',
    },
    {
      type: 'shared_vocabulary',
      text: 'La cultura española',
      language: 'es',
      explanation: 'Spanish context with ñ marker',
    },
  );

  // Orthographic marker tests
  testCases.push(
    {
      type: 'orthographic_markers',
      text: 'España es un país hermoso',
      language: 'es',
      explanation: 'Contains ñ, definitively Spanish',
    },
    {
      type: 'orthographic_markers',
      text: 'Gli italiani amano la pizza',
      language: 'it',
      explanation: 'Contains "gli", definitively Italian',
    },
    {
      type: 'orthographic_markers',
      text: 'La ragazza ha gli occhi azzurri',
      language: 'it',
      explanation: 'Contains "gli" and "zz" sequences',
    },
    {
      type: 'orthographic_markers',
      text: 'El niño tiene diez años',
      language: 'es',
      explanation: 'Contains ñ in "niño" and "años"',
    },
  );

  // Article pattern tests
  testCases.push(
    {
      type: 'article_patterns',
      text: 'Il libro è sulla tavola',
      language: 'it',
      explanation: 'Uses Italian article "Il"',
    },
    {
      type: 'article_patterns',
      text: 'El libro está en la mesa',
      language: 'es',
      explanation: 'Uses Spanish article "El"',
    },
    {
      type: 'article_patterns',
      text: 'Lo studente studia',
      language: 'it',
      explanation: 'Uses Italian article "Lo"',
    },
    {
      type: 'article_patterns',
      text: 'Los estudiantes estudian',
      language: 'es',
      explanation: 'Uses Spanish article "Los"',
    },
  );

  // Verb ending tests
  testCases.push(
    {
      type: 'verb_endings',
      text: "L'informazione è importante",
      language: 'it',
      explanation: 'Italian "-zione" ending',
    },
    {
      type: 'verb_endings',
      text: 'La información es importante',
      language: 'es',
      explanation: 'Spanish "-ción" ending',
    },
    {
      type: 'verb_endings',
      text: 'Ho mangiato la pizza',
      language: 'it',
      explanation: 'Italian past participle "-ato"',
    },
    {
      type: 'verb_endings',
      text: 'He comido la pizza',
      language: 'es',
      explanation: 'Spanish past participle "-ido"',
    },
  );

  // False friend tests
  testCases.push(
    {
      type: 'false_friends',
      text: 'Il burro è nel frigorifero',
      language: 'it',
      explanation: 'Italian "burro" means butter, with Italian article',
    },
    {
      type: 'false_friends',
      text: 'El burro está en el campo',
      language: 'es',
      explanation: 'Spanish "burro" means donkey, with Spanish article',
    },
  );

  return testCases;
}

/**
 * Evaluates fallback strategy effectiveness
 */
export interface FallbackStrategyResult {
  /** Samples where confidence was below threshold */
  lowConfidenceSamples: number;
  /** Accuracy when forcing a choice on low-confidence samples */
  forcedChoiceAccuracy: number;
  /** Samples that would be marked uncertain */
  uncertainSamples: number;
  /** Percentage of samples that would need human review */
  humanReviewRate: number;
}

/**
 * Evaluates fallback strategy for low-confidence IT/ES predictions
 */
export function evaluateFallbackStrategy(
  samples: EvaluatedSample[],
  confidenceThreshold: number = 0.7,
): FallbackStrategyResult {
  const itEsSamples = samples.filter(
    (s) => s.sample.groundTruth === 'it' || s.sample.groundTruth === 'es',
  );

  const lowConfidenceSamples = itEsSamples.filter(
    (s) =>
      s.result.confidence < confidenceThreshold &&
      (s.result.detectedLanguage === 'it' || s.result.detectedLanguage === 'es'),
  );

  const forcedChoiceCorrect = lowConfidenceSamples.filter((s) => s.correct).length;
  const forcedChoiceAccuracy =
    lowConfidenceSamples.length > 0 ? forcedChoiceCorrect / lowConfidenceSamples.length : 0;

  return {
    lowConfidenceSamples: lowConfidenceSamples.length,
    forcedChoiceAccuracy,
    uncertainSamples: lowConfidenceSamples.length,
    humanReviewRate: itEsSamples.length > 0 ? lowConfidenceSamples.length / itEsSamples.length : 0,
  };
}

/**
 * Generates recommendations for improving IT-ES separation
 */
export function generateItEsRecommendations(
  metrics: ItEsConfusionMetrics,
  confusedAnalysis: ConfusedSampleAnalysis[],
): string[] {
  const recommendations: string[] = [];

  // Based on confusion rate
  if (metrics.confusionRate > 0.05) {
    recommendations.push(
      'High IT-ES confusion rate detected. Consider adding more training data with distinctive markers.',
    );
  }

  // Based on asymmetry
  if (metrics.asymmetryIndex > 0.5) {
    const dominant =
      metrics.itPredictedAsEs > metrics.esPredictedAsIt ? 'IT→ES' : 'ES→IT';
    recommendations.push(
      `Asymmetric confusion detected (${dominant} dominant). Review ${dominant.split('→')[0]} training data for underrepresented patterns.`,
    );
  }

  // Analyze confused samples for patterns
  const samplesWithSpanishMarkers = confusedAnalysis.filter(
    (a) => a.presentFeatures.spanishMarkers.length > 0 && a.sample.sample.groundTruth === 'es',
  );

  if (samplesWithSpanishMarkers.length > 0) {
    recommendations.push(
      'Some Spanish samples with clear Spanish markers (ñ) are being misclassified. Increase weight for orthographic markers.',
    );
  }

  const samplesWithItalianMarkers = confusedAnalysis.filter(
    (a) => a.presentFeatures.italianMarkers.length > 0 && a.sample.sample.groundTruth === 'it',
  );

  if (samplesWithItalianMarkers.length > 0) {
    recommendations.push(
      'Some Italian samples with clear Italian markers (gli, gn, zz) are being misclassified. Increase weight for character sequences.',
    );
  }

  // High shared vocabulary confusion
  const sharedVocabConfusion = confusedAnalysis.filter(
    (a) => a.presentFeatures.sharedWords.length > 0,
  );

  if (sharedVocabConfusion.length > confusedAnalysis.length * 0.5) {
    recommendations.push(
      'Majority of confused samples contain shared vocabulary. Add context-aware detection using surrounding words and grammar.',
    );
  }

  if (recommendations.length === 0) {
    recommendations.push('IT-ES confusion metrics are within acceptable limits.');
  }

  return recommendations;
}

/**
 * Formats IT-ES confusion report
 */
export function formatItEsConfusionReport(
  metrics: ItEsConfusionMetrics,
  confusedAnalysis: ConfusedSampleAnalysis[],
): string {
  let report = 'IT-ES Confusion Analysis Report\n';
  report += '=' .repeat(50) + '\n\n';

  report += 'METRICS\n';
  report += '-'.repeat(30) + '\n';
  report += `Confusion Rate: ${(metrics.confusionRate * 100).toFixed(2)}% (target: ≤3%)\n`;
  report += `Asymmetry Index: ${metrics.asymmetryIndex.toFixed(2)}\n`;
  report += `IT→ES errors: ${metrics.itPredictedAsEs} / ${metrics.totalIt}\n`;
  report += `ES→IT errors: ${metrics.esPredictedAsIt} / ${metrics.totalEs}\n\n`;

  report += 'STATUS: ';
  report += metrics.confusionRate <= 0.03 ? 'PASS' : 'FAIL';
  report += '\n\n';

  if (confusedAnalysis.length > 0) {
    report += 'CONFUSED SAMPLES ANALYSIS\n';
    report += '-'.repeat(30) + '\n';

    const topConfused = confusedAnalysis.slice(0, 5);
    for (const analysis of topConfused) {
      report += `Text: "${analysis.sample.sample.inputText.substring(0, 50)}..."\n`;
      report += `  Actual: ${analysis.sample.sample.groundTruth}, Predicted: ${analysis.sample.result.detectedLanguage}\n`;
      report += `  Spanish markers: ${analysis.presentFeatures.spanishMarkers.join(', ') || 'none'}\n`;
      report += `  Italian markers: ${analysis.presentFeatures.italianMarkers.join(', ') || 'none'}\n`;
      report += `  Shared words: ${analysis.presentFeatures.sharedWords.join(', ') || 'none'}\n\n`;
    }
  }

  report += 'RECOMMENDATIONS\n';
  report += '-'.repeat(30) + '\n';
  const recommendations = generateItEsRecommendations(metrics, confusedAnalysis);
  for (const rec of recommendations) {
    report += `• ${rec}\n`;
  }

  return report;
}
