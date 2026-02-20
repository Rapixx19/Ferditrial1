/**
 * Language-Aware RAG Service
 *
 * Wraps the RAG service with language detection to improve
 * vector search quality for multilingual queries.
 */

import { Injectable, Logger, Optional } from '@nestjs/common';
import { RagService, RagContext, RagOptions } from './rag.service.js';
import {
  DetectableLanguage,
  LanguageDetectionResult,
  DETECTABLE_LANGUAGES,
} from '../common/language-detection/types/evaluation.types.js';
import {
  enrichWithSupportInfo,
  getFallbackLanguage,
} from '../common/language-detection/utils/language-bridge.js';
import { LanguageService } from '../common/language/language.service.js';

/**
 * Extended RAG options with language support
 */
export interface LanguageAwareRagOptions extends RagOptions {
  /** Force a specific language (skip detection) */
  forceLanguage?: DetectableLanguage;
  /** Minimum confidence to trust detection (default: 0.7) */
  minConfidence?: number;
  /** Filter results by detected language */
  filterByLanguage?: boolean;
}

/**
 * Extended RAG context with language info
 */
export interface LanguageAwareRagContext extends RagContext {
  /** Detected language */
  detectedLanguage: DetectableLanguage;
  /** Detection confidence */
  languageConfidence: number;
  /** Whether the language is fully supported */
  languageSupported: boolean;
  /** Fallback language used (if any) */
  fallbackLanguage?: string;
}

/**
 * Simple inline language detector using character/word patterns
 * Enhanced with better Italian-Spanish differentiation
 */
function simpleDetectLanguage(text: string): LanguageDetectionResult {
  const startTime = Date.now();
  const lowerText = text.toLowerCase();

  // Pattern-based detection with enhanced IT-ES differentiation
  const scores = {
    en: 0,
    de: 0,
    it: 0,
    es: 0,
  };

  // === ENGLISH PATTERNS ===
  if (/\b(the|and|is|are|was|were|have|has|will|would|can|could|should)\b/i.test(lowerText)) {
    scores.en += 0.3;
  }
  if (/\b(you|your|we|our|they|their|this|that|these|those)\b/i.test(lowerText)) {
    scores.en += 0.2;
  }

  // === GERMAN PATTERNS ===
  if (/\b(und|ist|sind|das|der|die|den|dem|ein|eine|einer)\b/i.test(lowerText)) {
    scores.de += 0.3;
  }
  if (/[äöüß]/i.test(lowerText)) {
    scores.de += 0.3;
  }

  // === ITALIAN PATTERNS (ENHANCED) ===
  // Strong Italian markers - unique to Italian
  if (/\bgli\b/i.test(lowerText)) scores.it += 0.4; // Unique Italian article
  if (/gn[aeiou]/i.test(lowerText)) scores.it += 0.3; // Italian "gn" combo (gnocchi, signore)
  if (/zz[aeiou]/i.test(lowerText)) scores.it += 0.3; // Italian double-z (pizza, prezzo)
  if (/zione\b/i.test(lowerText)) scores.it += 0.4; // Italian -zione ending (informazione)
  // Italian articles and common words
  if (/\b(il|lo|i|gli|le)\b/i.test(lowerText)) scores.it += 0.2;
  if (/\b(che|sono|essere|questo|questa|quello|quella|come|quando|dove)\b/i.test(lowerText)) {
    scores.it += 0.2;
  }
  // Italian accented vowels (different from Spanish)
  if (/[àèìòù]/i.test(lowerText)) scores.it += 0.2;

  // === SPANISH PATTERNS (ENHANCED) ===
  // Definitive Spanish markers - never in Italian
  if (/ñ/i.test(lowerText)) scores.es += 0.5; // Unique Spanish letter
  if (/[¿¡]/i.test(lowerText)) scores.es += 0.4; // Inverted punctuation
  if (/ción\b/i.test(lowerText)) scores.es += 0.4; // Spanish -ción ending (información)
  // Spanish-only articles and plurals
  if (/\b(los|las|unos|unas)\b/i.test(lowerText)) scores.es += 0.3;
  // Common Spanish words
  if (/\b(el|la|un|una|que|no|para|con|es|son|estar)\b/i.test(lowerText)) {
    scores.es += 0.2;
  }

  // Find the language with highest score
  let maxScore = 0;
  let detectedLanguage: DetectableLanguage = 'en'; // default

  for (const lang of DETECTABLE_LANGUAGES) {
    if (scores[lang] > maxScore) {
      maxScore = scores[lang];
      detectedLanguage = lang;
    }
  }

  // Normalize confidence
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
  const confidence = totalScore > 0 ? maxScore / Math.max(totalScore, 1) : 0.5;

  return {
    detectedLanguage,
    confidence: Math.min(confidence, 1),
    allScores: scores,
    latencyMs: Date.now() - startTime,
  };
}

@Injectable()
export class LanguageAwareRagService {
  private readonly logger = new Logger(LanguageAwareRagService.name);
  private readonly minConfidenceThreshold = 0.7;

  constructor(
    private readonly ragService: RagService,
    @Optional() private readonly languageService?: LanguageService,
  ) {}

  /**
   * Get relevant context with automatic language detection
   */
  async getRelevantContext(
    query: string,
    industryBrainId: string,
    tenantId?: string,
    options?: LanguageAwareRagOptions,
  ): Promise<LanguageAwareRagContext> {
    // Step 1: Detect language (or use forced language)
    let detectionResult: LanguageDetectionResult;

    if (options?.forceLanguage) {
      detectionResult = {
        detectedLanguage: options.forceLanguage,
        confidence: 1.0,
        allScores: { en: 0, de: 0, it: 0, es: 0, [options.forceLanguage]: 1 },
        latencyMs: 0,
      };
    } else {
      detectionResult = simpleDetectLanguage(query);
    }

    const { detectedLanguage, confidence } = detectionResult;

    // Step 2: Check if confidence meets threshold
    const minConfidence = options?.minConfidence ?? this.minConfidenceThreshold;
    const useDetectedLanguage = confidence >= minConfidence;

    if (!useDetectedLanguage) {
      this.logger.debug(
        `Low confidence detection (${confidence.toFixed(2)}) for query, using default behavior`,
      );
    }

    // Step 3: Get support info
    const supportInfo = enrichWithSupportInfo(detectedLanguage, confidence);

    // Step 4: Apply language filter to metadata if requested
    const ragOptions: RagOptions = { ...options };
    if (options?.filterByLanguage && useDetectedLanguage) {
      ragOptions.metadataFilter = {
        ...ragOptions.metadataFilter,
        language: detectedLanguage,
      };
    }

    // Step 5: Get RAG context
    const ragContext = await this.ragService.getRelevantContext(
      query,
      industryBrainId,
      tenantId,
      ragOptions,
    );

    // Step 6: Return enriched context
    return {
      ...ragContext,
      detectedLanguage,
      languageConfidence: confidence,
      languageSupported: supportInfo.isFullySupported,
      fallbackLanguage: supportInfo.fallbackLanguage,
    };
  }

  /**
   * Detect language for a query without full RAG processing
   */
  async detectQueryLanguage(query: string): Promise<{
    language: DetectableLanguage;
    confidence: number;
    supported: boolean;
    fallback?: string;
  }> {
    const result = simpleDetectLanguage(query);
    const supportInfo = enrichWithSupportInfo(result.detectedLanguage, result.confidence);

    return {
      language: result.detectedLanguage,
      confidence: result.confidence,
      supported: supportInfo.isFullySupported,
      fallback: supportInfo.fallbackLanguage,
    };
  }

  /**
   * Get language-appropriate response template
   */
  getResponseLanguage(detectedLanguage: DetectableLanguage): string {
    // Map to supported language for translation service
    const supportedLang = getFallbackLanguage(detectedLanguage);

    if (this.languageService) {
      return this.languageService.validateLanguage(supportedLang);
    }

    return supportedLang;
  }
}
