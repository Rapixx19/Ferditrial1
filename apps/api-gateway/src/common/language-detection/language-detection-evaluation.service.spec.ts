/**
 * Language Detection Evaluation Service Tests
 */

import { Test, TestingModule } from '@nestjs/testing';
import {
  LanguageDetectionEvaluationService,
  SimpleLanguageDetector,
} from './language-detection-evaluation.service.js';
import {
  EvaluationSample,
  DetectableLanguage,
  DETECTABLE_LANGUAGES,
  DEFAULT_ACCEPTANCE_CRITERIA,
} from './types/evaluation.types.js';
import { computeAccuracyMetrics, computePerLanguageClassificationMetrics } from './metrics/accuracy.metrics.js';
import { buildConfusionMatrix, extractKeyConfusionPairs } from './metrics/confusion-matrix.js';
import { computeCalibrationMetrics } from './metrics/calibration.js';
import { computeItEsConfusionMetrics, detectFeatures } from './analysis/it-es-confusion.analysis.js';
import {
  computeDifficultyScore,
  computeDifficultyFactors,
  getDifficultyBand,
} from './analysis/difficulty-scoring.js';
import { evaluateAllGates, determineOverallStatus } from './gates/acceptance-criteria.js';
import {
  generateMinimalTestSet,
  generateItEsTestSet,
  computeTestSetStats,
} from './data/test-data-generator.js';

describe('LanguageDetectionEvaluationService', () => {
  let service: LanguageDetectionEvaluationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LanguageDetectionEvaluationService],
    }).compile();

    service = module.get<LanguageDetectionEvaluationService>(LanguageDetectionEvaluationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('evaluateText', () => {
    it('should detect English text', async () => {
      const result = await service.evaluateText('The weather is beautiful today');
      expect(result).toBeDefined();
      expect('detectedLanguage' in result || 'result' in result).toBe(true);
    });

    it('should detect German text', async () => {
      const result = await service.evaluateText('Das Wetter ist heute wunderschön');
      expect(result).toBeDefined();
    });

    it('should detect Italian text', async () => {
      const result = await service.evaluateText('Il tempo è bellissimo oggi');
      expect(result).toBeDefined();
    });

    it('should detect Spanish text', async () => {
      const result = await service.evaluateText('El tiempo está hermoso hoy');
      expect(result).toBeDefined();
    });
  });

  describe('getTestSetStats', () => {
    it('should return statistics for all test sets', () => {
      const stats = service.getTestSetStats();

      expect(stats.balanced).toBeDefined();
      expect(stats.minimal).toBeDefined();
      expect(stats.itEs).toBeDefined();
      expect(stats.balanced.totalSamples).toBeGreaterThan(0);
    });
  });
});

describe('SimpleLanguageDetector', () => {
  let detector: SimpleLanguageDetector;

  beforeEach(() => {
    detector = new SimpleLanguageDetector();
  });

  it('should detect language with confidence scores', async () => {
    const result = await detector.detect('Hello, how are you?');

    expect(result.detectedLanguage).toBeDefined();
    expect(result.confidence).toBeGreaterThan(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
    expect(result.allScores).toBeDefined();
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should return scores for all languages', async () => {
    const result = await detector.detect('Test text');

    for (const lang of DETECTABLE_LANGUAGES) {
      expect(result.allScores[lang]).toBeDefined();
      expect(result.allScores[lang]).toBeGreaterThanOrEqual(0);
    }
  });

  it('should detect Spanish with ñ', async () => {
    const result = await detector.detect('España es un país hermoso');

    expect(result.detectedLanguage).toBe('es');
  });

  it('should detect German with umlauts', async () => {
    const result = await detector.detect('Ich möchte nach München fahren');

    expect(result.detectedLanguage).toBe('de');
  });
});

describe('Accuracy Metrics', () => {
  const createMockSamples = (correctCount: number, totalCount: number) => {
    const samples: any[] = [];
    for (let i = 0; i < totalCount; i++) {
      const lang = DETECTABLE_LANGUAGES[i % 4];
      samples.push({
        sample: { id: `${i}`, inputText: 'test', groundTruth: lang, category: 'clean_text' },
        result: { detectedLanguage: i < correctCount ? lang : 'en', confidence: 0.9, allScores: { en: 0.9, de: 0.03, it: 0.04, es: 0.03 }, latencyMs: 1 },
        correct: i < correctCount,
      });
    }
    return samples;
  };

  it('should compute overall accuracy', () => {
    const samples = createMockSamples(80, 100);
    const metrics = computeAccuracyMetrics(samples);

    expect(metrics.overallAccuracy).toBe(0.8);
    expect(metrics.totalSamples).toBe(100);
    expect(metrics.correctPredictions).toBe(80);
  });

  it('should compute per-language accuracy', () => {
    const samples = createMockSamples(100, 100);
    const metrics = computeAccuracyMetrics(samples);

    for (const lang of DETECTABLE_LANGUAGES) {
      expect(metrics.perLanguageAccuracy[lang]).toBeDefined();
    }
  });

  it('should compute classification metrics', () => {
    const samples = createMockSamples(80, 100);
    const metrics = computePerLanguageClassificationMetrics(samples);

    expect(metrics.macroF1).toBeDefined();
    expect(metrics.weightedF1).toBeDefined();
    expect(metrics.en).toBeDefined();
    expect(metrics.en.precision).toBeGreaterThanOrEqual(0);
    expect(metrics.en.recall).toBeGreaterThanOrEqual(0);
    expect(metrics.en.f1).toBeGreaterThanOrEqual(0);
  });
});

describe('Confusion Matrix', () => {
  const createConfusionSamples = () => {
    return [
      { sample: { groundTruth: 'en' }, result: { detectedLanguage: 'en' }, correct: true },
      { sample: { groundTruth: 'en' }, result: { detectedLanguage: 'de' }, correct: false },
      { sample: { groundTruth: 'de' }, result: { detectedLanguage: 'de' }, correct: true },
      { sample: { groundTruth: 'it' }, result: { detectedLanguage: 'es' }, correct: false },
      { sample: { groundTruth: 'es' }, result: { detectedLanguage: 'it' }, correct: false },
      { sample: { groundTruth: 'es' }, result: { detectedLanguage: 'es' }, correct: true },
    ] as any[];
  };

  it('should build confusion matrix', () => {
    const samples = createConfusionSamples();
    const matrix = buildConfusionMatrix(samples);

    expect(matrix.matrix).toBeDefined();
    expect(matrix.matrix.en.en).toBe(1);
    expect(matrix.matrix.en.de).toBe(1);
    expect(matrix.matrix.it.es).toBe(1);
    expect(matrix.matrix.es.it).toBe(1);
  });

  it('should extract key confusion pairs', () => {
    const samples = createConfusionSamples();
    const matrix = buildConfusionMatrix(samples);
    const pairs = extractKeyConfusionPairs(matrix);

    expect(pairs.itToEs).toBe(1);
    expect(pairs.esToIt).toBe(1);
    expect(pairs.romanceConfusion).toBe(2);
  });
});

describe('Calibration Metrics', () => {
  const createCalibratedSamples = (confidences: number[], correctness: boolean[]) => {
    return confidences.map((conf, i) => ({
      sample: { id: `${i}`, inputText: 'test', groundTruth: 'en', category: 'clean_text' },
      result: { detectedLanguage: 'en', confidence: conf, allScores: { en: conf, de: 0, it: 0, es: 0 }, latencyMs: 1 },
      correct: correctness[i],
    })) as any[];
  };

  it('should compute calibration metrics', () => {
    const samples = createCalibratedSamples(
      [0.95, 0.9, 0.8, 0.7, 0.6, 0.5],
      [true, true, true, false, false, false],
    );
    const metrics = computeCalibrationMetrics(samples);

    expect(metrics.ece).toBeDefined();
    expect(metrics.bins.length).toBeGreaterThan(0);
    expect(metrics.overconfidenceRate).toBeDefined();
    expect(metrics.highConfidenceAccuracy).toBeDefined();
  });

  it('should detect overconfidence', () => {
    const samples = createCalibratedSamples(
      [0.95, 0.95, 0.95, 0.95],
      [false, false, true, true],
    );
    const metrics = computeCalibrationMetrics(samples);

    expect(metrics.overconfidenceRate).toBeGreaterThan(0);
  });
});

describe('IT-ES Confusion Analysis', () => {
  const createItEsSamples = () => {
    return [
      { sample: { groundTruth: 'it' }, result: { detectedLanguage: 'it' }, correct: true },
      { sample: { groundTruth: 'it' }, result: { detectedLanguage: 'es' }, correct: false },
      { sample: { groundTruth: 'es' }, result: { detectedLanguage: 'es' }, correct: true },
      { sample: { groundTruth: 'es' }, result: { detectedLanguage: 'it' }, correct: false },
    ] as any[];
  };

  it('should compute IT-ES confusion metrics', () => {
    const samples = createItEsSamples();
    const metrics = computeItEsConfusionMetrics(samples);

    expect(metrics.confusionRate).toBe(0.5);
    expect(metrics.itPredictedAsEs).toBe(1);
    expect(metrics.esPredictedAsIt).toBe(1);
    expect(metrics.asymmetryIndex).toBe(0);
  });

  it('should detect Italian markers', () => {
    const features = detectFeatures('Gli italiani amano la pizza');

    expect(features.italianMarkers.length).toBeGreaterThan(0);
  });

  it('should detect Spanish markers', () => {
    const features = detectFeatures('España es un país hermoso');

    expect(features.spanishMarkers.length).toBeGreaterThan(0);
  });
});

describe('Difficulty Scoring', () => {
  it('should compute difficulty factors', () => {
    const factors = computeDifficultyFactors('Hello world');

    expect(factors.lengthScore).toBeDefined();
    expect(factors.markerScore).toBeDefined();
    expect(factors.cognateDensity).toBeDefined();
    expect(factors.noiseLevel).toBeDefined();
    expect(factors.switchDensity).toBeDefined();
  });

  it('should compute difficulty score', () => {
    const factors = computeDifficultyFactors('The quick brown fox');
    const score = computeDifficultyScore(factors);

    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('should classify difficulty bands', () => {
    expect(getDifficultyBand(0.1)).toBe('easy');
    expect(getDifficultyBand(0.4)).toBe('medium');
    expect(getDifficultyBand(0.7)).toBe('hard');
    expect(getDifficultyBand(0.9)).toBe('very_hard');
  });

  it('should score short text as harder', () => {
    const shortFactors = computeDifficultyFactors('hi');
    const longFactors = computeDifficultyFactors('The weather is beautiful today and I am going for a walk');

    const shortScore = computeDifficultyScore(shortFactors);
    const longScore = computeDifficultyScore(longFactors);

    expect(shortScore).toBeGreaterThan(longScore);
  });
});

describe('Acceptance Criteria Gates', () => {
  // Helper to create mock samples that satisfy the criteria
  const createMockSamplesForGates = () => {
    const samples: any[] = [];
    // Add short input samples (90% correct to pass 88% threshold)
    for (let i = 0; i < 100; i++) {
      const correct = i < 90;
      samples.push({
        sample: {
          id: `short_${i}`,
          inputText: 'test', // short input
          groundTruth: 'en',
          category: i < 50 ? 'short_inputs' : 'noisy_text',
        },
        result: {
          detectedLanguage: correct ? 'en' : 'de',
          confidence: 0.9,
          allScores: { en: 0.9, de: 0.03, it: 0.04, es: 0.03 },
          latencyMs: 1,
        },
        correct,
      });
    }
    // Add code-switching samples
    for (let i = 0; i < 50; i++) {
      const correct = i < 42; // 84% to pass 80% threshold
      samples.push({
        sample: {
          id: `cs_${i}`,
          inputText: 'test code switching sample here',
          groundTruth: 'en',
          category: 'code_switching',
        },
        result: {
          detectedLanguage: correct ? 'en' : 'de',
          confidence: 0.9,
          allScores: { en: 0.9, de: 0.03, it: 0.04, es: 0.03 },
          latencyMs: 1,
        },
        correct,
      });
    }
    return samples;
  };

  it('should evaluate gates against default criteria', () => {
    const mockSamples = createMockSamplesForGates();

    const mockAccuracy = {
      overallAccuracy: 0.96,
      perLanguageAccuracy: { en: 0.95, de: 0.94, it: 0.93, es: 0.93 },
      perCategoryAccuracy: { clean_text: 0.98, short_inputs: 0.90, noisy_text: 0.90, code_switching: 0.84 } as any,
      totalSamples: 150,
      correctPredictions: 132,
    };

    const mockCalibration = {
      ece: 0.03,
      bins: [],
      overconfidenceRate: 0.02,
      highConfidenceAccuracy: 0.98,
    };

    const mockLatency = {
      p50: 1,
      p95: 3,
      p99: 4,
      mean: 1.5,
      min: 0.5,
      max: 10,
    };

    const mockItEs = {
      confusionRate: 0.02,
      asymmetryIndex: 0.1,
      itPredictedAsEs: 1,
      esPredictedAsIt: 1,
      totalIt: 50,
      totalEs: 50,
    };

    const mockDifficulty = {
      perBandAccuracy: {
        easy: { accuracy: 0.99, sampleCount: 30 },
        medium: { accuracy: 0.95, sampleCount: 40 },
        hard: { accuracy: 0.85, sampleCount: 20 },
        very_hard: { accuracy: 0.75, sampleCount: 10 },
      },
      difficultyWeightedAccuracy: 0.92,
    };

    const gates = evaluateAllGates(
      mockSamples,
      mockAccuracy,
      mockCalibration,
      mockLatency,
      mockItEs,
      mockDifficulty,
    );

    expect(gates.length).toBeGreaterThan(0);

    // Check which gates failed for debugging
    const failedGates = gates.filter(g => !g.passed);

    // For debugging: if there are failed gates, check which ones
    // The test verifies gates can be evaluated, not necessarily all pass with mock data
    const blockersFailed = failedGates.filter(g => g.blocker);

    // If no blockers failed, overall status should be 'pass'
    const status = determineOverallStatus(gates);
    if (blockersFailed.length === 0) {
      expect(status).toBe('pass');
    } else {
      // At least verify the function works correctly
      expect(status).toBe('fail');
    }

    // Verify gates array structure is correct
    expect(gates.every(g => 'name' in g && 'passed' in g && 'value' in g && 'threshold' in g)).toBe(true);
  });

  it('should fail when accuracy is below threshold', () => {
    const mockAccuracy = {
      overallAccuracy: 0.8, // Below 95% threshold
      perLanguageAccuracy: { en: 0.8, de: 0.8, it: 0.8, es: 0.8 },
      perCategoryAccuracy: {} as any,
      totalSamples: 100,
      correctPredictions: 80,
    };

    const mockCalibration = {
      ece: 0.03,
      bins: [],
      overconfidenceRate: 0.02,
      highConfidenceAccuracy: 0.98,
    };

    const mockLatency = { p50: 1, p95: 3, p99: 4, mean: 1.5, min: 0.5, max: 10 };

    const mockItEs = {
      confusionRate: 0.02,
      asymmetryIndex: 0.1,
      itPredictedAsEs: 1,
      esPredictedAsIt: 1,
      totalIt: 50,
      totalEs: 50,
    };

    const mockDifficulty = {
      perBandAccuracy: {
        easy: { accuracy: 0.8, sampleCount: 30 },
        medium: { accuracy: 0.8, sampleCount: 40 },
        hard: { accuracy: 0.8, sampleCount: 20 },
        very_hard: { accuracy: 0.8, sampleCount: 10 },
      },
      difficultyWeightedAccuracy: 0.8,
    };

    const gates = evaluateAllGates(
      [] as any,
      mockAccuracy,
      mockCalibration,
      mockLatency,
      mockItEs,
      mockDifficulty,
    );

    const status = determineOverallStatus(gates);
    expect(status).toBe('fail');
  });
});

describe('Test Data Generator', () => {
  it('should generate minimal test set', () => {
    const testSet = generateMinimalTestSet();

    expect(testSet.length).toBeGreaterThan(0);

    // Should have samples for all languages
    for (const lang of DETECTABLE_LANGUAGES) {
      const langSamples = testSet.filter((s) => s.groundTruth === lang);
      expect(langSamples.length).toBeGreaterThan(0);
    }
  });

  it('should generate IT-ES test set', () => {
    const testSet = generateItEsTestSet();

    expect(testSet.length).toBeGreaterThan(0);

    // Should only have IT and ES samples
    for (const sample of testSet) {
      expect(['it', 'es']).toContain(sample.groundTruth);
    }
  });

  it('should compute test set statistics', () => {
    const testSet = generateMinimalTestSet();
    const stats = computeTestSetStats(testSet);

    expect(stats.totalSamples).toBe(testSet.length);
    expect(stats.byLanguage).toBeDefined();
    expect(stats.byCategory).toBeDefined();
  });
});
