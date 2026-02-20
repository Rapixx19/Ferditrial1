/**
 * Language Detection Evaluation Module
 *
 * NestJS module for the language detection evaluation framework.
 * Provides services for running evaluations and monitoring.
 */

import { Module } from '@nestjs/common';
import { LanguageDetectionEvaluationService } from './language-detection-evaluation.service.js';

@Module({
  providers: [LanguageDetectionEvaluationService],
  exports: [LanguageDetectionEvaluationService],
})
export class LanguageDetectionEvaluationModule {}
