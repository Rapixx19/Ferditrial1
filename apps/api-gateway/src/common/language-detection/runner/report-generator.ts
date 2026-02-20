/**
 * Evaluation Report Generator Module
 *
 * Generates formatted evaluation reports in various formats:
 * - Text (ASCII tables)
 * - JSON
 * - Markdown
 */

import {
  EvaluationResults,
  DetectableLanguage,
  DETECTABLE_LANGUAGES,
} from '../types/evaluation.types.js';
import { formatConfusionMatrixAsTable } from '../metrics/confusion-matrix.js';
import { formatReliabilityDiagram } from '../metrics/calibration.js';
import { formatVectorSimilarityTable } from '../metrics/vector-similarity.js';
import { formatDifficultyReport } from '../analysis/difficulty-scoring.js';
import { formatGatesTable } from '../gates/acceptance-criteria.js';

/**
 * Report format options
 */
export type ReportFormat = 'text' | 'json' | 'markdown';

/**
 * Generates a complete evaluation report
 */
export function generateReport(results: EvaluationResults, format: ReportFormat = 'text'): string {
  switch (format) {
    case 'json':
      return generateJsonReport(results);
    case 'markdown':
      return generateMarkdownReport(results);
    case 'text':
    default:
      return generateTextReport(results);
  }
}

/**
 * Generates text format report
 */
export function generateTextReport(results: EvaluationResults): string {
  const lines: string[] = [];

  // Header
  lines.push('='.repeat(60));
  lines.push('Language Detection Evaluation Report');
  lines.push('='.repeat(60));
  lines.push('');

  // Metadata
  lines.push(`Date: ${results.metadata.date.toISOString().split('T')[0]}`);
  lines.push(`Model Version: ${results.metadata.modelVersion}`);
  lines.push(`Test Set: ${results.metadata.testSetVersion} (${results.metadata.totalSamples} samples)`);
  lines.push('');

  // Summary
  lines.push('SUMMARY');
  lines.push('-'.repeat(40));
  lines.push(`Overall Accuracy: ${formatPercent(results.accuracy.overallAccuracy)}`);
  lines.push(`Status: ${results.overallStatus.toUpperCase()}`);
  lines.push('');

  // Per-language results
  lines.push('PER-LANGUAGE RESULTS');
  lines.push('-'.repeat(60));
  lines.push('| Lang | Accuracy | Precision | Recall |   F1   |');
  lines.push('|------|----------|-----------|--------|--------|');

  for (const lang of DETECTABLE_LANGUAGES) {
    const acc = results.accuracy.perLanguageAccuracy[lang];
    const cls = results.classification[lang];

    lines.push(
      `| ${lang.toUpperCase().padEnd(4)} | ${formatPercent(acc).padStart(8)} | ` +
        `${cls.precision.toFixed(3).padStart(9)} | ${cls.recall.toFixed(3).padStart(6)} | ` +
        `${cls.f1.toFixed(3).padStart(6)} |`,
    );
  }

  lines.push('');
  lines.push(`Macro F1: ${results.classification.macroF1.toFixed(3)}`);
  lines.push(`Weighted F1: ${results.classification.weightedF1.toFixed(3)}`);
  lines.push('');

  // Critical metrics
  lines.push('CRITICAL METRICS');
  lines.push('-'.repeat(40));
  lines.push(
    `IT-ES Confusion Rate: ${formatPercent(results.itEsConfusion.confusionRate)} (target: ≤3%)`,
  );
  lines.push(`ECE: ${results.calibration.ece.toFixed(4)} (target: ≤0.05)`);
  lines.push(`Latency p99: ${results.latency.p99.toFixed(2)}ms (target: ≤5ms)`);
  lines.push(`Overconfidence Rate: ${formatPercent(results.calibration.overconfidenceRate)} (target: ≤5%)`);
  lines.push(`High Confidence (>0.9) Accuracy: ${formatPercent(results.calibration.highConfidenceAccuracy)} (target: ≥97%)`);
  lines.push('');

  // Confusion matrix
  lines.push('CONFUSION MATRIX');
  lines.push('-'.repeat(40));
  lines.push(formatConfusionMatrixAsTable(results.confusionMatrix));
  lines.push('');

  // Calibration
  lines.push('CALIBRATION');
  lines.push('-'.repeat(40));
  lines.push(formatReliabilityDiagram(results.calibration.bins));
  lines.push('');

  // Difficulty stratified results
  lines.push('DIFFICULTY-STRATIFIED RESULTS');
  lines.push('-'.repeat(40));
  lines.push(formatDifficultyReport(results.difficultyStratified));
  lines.push('');

  // Latency
  lines.push('LATENCY');
  lines.push('-'.repeat(40));
  lines.push(`p50: ${results.latency.p50.toFixed(2)}ms`);
  lines.push(`p95: ${results.latency.p95.toFixed(2)}ms`);
  lines.push(`p99: ${results.latency.p99.toFixed(2)}ms`);
  lines.push(`Mean: ${results.latency.mean.toFixed(2)}ms`);
  lines.push('');

  // Vector similarity (if available)
  if (results.vectorSimilarity) {
    lines.push('VECTOR SIMILARITY');
    lines.push('-'.repeat(40));
    lines.push(formatVectorSimilarityTable(results.vectorSimilarity));
    lines.push('');
  }

  // Gates
  lines.push(formatGatesTable(results.gates));
  lines.push('');

  // Issues
  if (results.issues.length > 0) {
    lines.push('ISSUES FOUND');
    lines.push('-'.repeat(40));
    results.issues.forEach((issue, i) => {
      lines.push(`${i + 1}. ${issue}`);
    });
    lines.push('');
  }

  // Recommendation
  lines.push('RECOMMENDATION');
  lines.push('-'.repeat(40));
  if (results.overallStatus === 'pass') {
    lines.push('[x] Ready for production');
    lines.push('[ ] Requires fixes before production');
  } else {
    lines.push('[ ] Ready for production');
    lines.push('[x] Requires fixes before production');
  }

  return lines.join('\n');
}

/**
 * Generates JSON format report
 */
export function generateJsonReport(results: EvaluationResults): string {
  return JSON.stringify(
    {
      ...results,
      metadata: {
        ...results.metadata,
        date: results.metadata.date.toISOString(),
      },
    },
    null,
    2,
  );
}

/**
 * Generates Markdown format report
 */
export function generateMarkdownReport(results: EvaluationResults): string {
  const lines: string[] = [];

  // Header
  lines.push('# Language Detection Evaluation Report');
  lines.push('');
  lines.push(`**Date:** ${results.metadata.date.toISOString().split('T')[0]}`);
  lines.push(`**Model Version:** ${results.metadata.modelVersion}`);
  lines.push(`**Test Set:** ${results.metadata.testSetVersion} (${results.metadata.totalSamples} samples)`);
  lines.push('');

  // Status badge
  const statusBadge =
    results.overallStatus === 'pass'
      ? '![Status](https://img.shields.io/badge/status-PASS-green)'
      : '![Status](https://img.shields.io/badge/status-FAIL-red)';
  lines.push(statusBadge);
  lines.push('');

  // Summary
  lines.push('## Summary');
  lines.push('');
  lines.push(`- **Overall Accuracy:** ${formatPercent(results.accuracy.overallAccuracy)}`);
  lines.push(`- **Macro F1:** ${results.classification.macroF1.toFixed(3)}`);
  lines.push(`- **IT-ES Confusion Rate:** ${formatPercent(results.itEsConfusion.confusionRate)}`);
  lines.push(`- **Latency p99:** ${results.latency.p99.toFixed(2)}ms`);
  lines.push('');

  // Per-language results
  lines.push('## Per-Language Results');
  lines.push('');
  lines.push('| Language | Accuracy | Precision | Recall | F1 |');
  lines.push('|----------|----------|-----------|--------|-----|');

  for (const lang of DETECTABLE_LANGUAGES) {
    const acc = results.accuracy.perLanguageAccuracy[lang];
    const cls = results.classification[lang];
    const langName = getLanguageName(lang);

    lines.push(
      `| ${langName} | ${formatPercent(acc)} | ${cls.precision.toFixed(3)} | ` +
        `${cls.recall.toFixed(3)} | ${cls.f1.toFixed(3)} |`,
    );
  }
  lines.push('');

  // Confusion matrix
  lines.push('## Confusion Matrix');
  lines.push('');
  lines.push('|  | Predicted EN | Predicted DE | Predicted IT | Predicted ES |');
  lines.push('|--|-------------|-------------|-------------|-------------|');

  for (const actual of DETECTABLE_LANGUAGES) {
    const row = [`**Actual ${actual.toUpperCase()}**`];
    for (const predicted of DETECTABLE_LANGUAGES) {
      row.push(results.confusionMatrix.matrix[actual][predicted].toString());
    }
    lines.push(`| ${row.join(' | ')} |`);
  }
  lines.push('');

  // Critical metrics
  lines.push('## Critical Metrics');
  lines.push('');
  lines.push('| Metric | Value | Target | Status |');
  lines.push('|--------|-------|--------|--------|');

  const criticalMetrics = [
    {
      name: 'IT-ES Confusion Rate',
      value: results.itEsConfusion.confusionRate,
      target: 0.03,
      lte: true,
    },
    { name: 'ECE', value: results.calibration.ece, target: 0.05, lte: true },
    { name: 'Latency p99', value: results.latency.p99, target: 5, lte: true, suffix: 'ms' },
    {
      name: 'High Conf Accuracy',
      value: results.calibration.highConfidenceAccuracy,
      target: 0.97,
      lte: false,
    },
  ];

  for (const metric of criticalMetrics) {
    const passed = metric.lte ? metric.value <= metric.target : metric.value >= metric.target;
    const status = passed ? ':white_check_mark:' : ':x:';
    const valueStr = metric.suffix
      ? `${metric.value.toFixed(2)}${metric.suffix}`
      : formatPercent(metric.value);
    const targetStr = metric.suffix
      ? `≤${metric.target}${metric.suffix}`
      : metric.lte
        ? `≤${formatPercent(metric.target)}`
        : `≥${formatPercent(metric.target)}`;

    lines.push(`| ${metric.name} | ${valueStr} | ${targetStr} | ${status} |`);
  }
  lines.push('');

  // Calibration
  lines.push('## Calibration');
  lines.push('');
  lines.push('| Confidence Bin | Count | Actual Accuracy | Gap |');
  lines.push('|----------------|-------|-----------------|-----|');

  for (const bin of results.calibration.bins) {
    if (bin.count > 0) {
      lines.push(
        `| ${bin.range} | ${bin.count} | ${formatPercent(bin.actualAccuracy)} | ${formatPercent(bin.gap)} |`,
      );
    }
  }
  lines.push('');

  // Difficulty stratified
  lines.push('## Difficulty-Stratified Results');
  lines.push('');
  lines.push('| Difficulty Band | Accuracy | Sample Count | Target |');
  lines.push('|-----------------|----------|--------------|--------|');

  for (const [band, data] of Object.entries(results.difficultyStratified.perBandAccuracy)) {
    const targets: Record<string, number> = { easy: 0.98, medium: 0.94, hard: 0.85, very_hard: 0.7 };
    const target = targets[band] ?? 0;

    lines.push(`| ${band} | ${formatPercent(data.accuracy)} | ${data.sampleCount} | ${formatPercent(target)} |`);
  }
  lines.push('');
  lines.push(
    `**Difficulty-Weighted Accuracy:** ${formatPercent(results.difficultyStratified.difficultyWeightedAccuracy)}`,
  );
  lines.push('');

  // Issues
  if (results.issues.length > 0) {
    lines.push('## Issues Found');
    lines.push('');
    for (const issue of results.issues) {
      lines.push(`- ${issue}`);
    }
    lines.push('');
  }

  // Recommendation
  lines.push('## Recommendation');
  lines.push('');
  if (results.overallStatus === 'pass') {
    lines.push(':white_check_mark: **Ready for production**');
  } else {
    lines.push(':x: **Requires fixes before production**');
    lines.push('');
    lines.push('Please address the following blocker issues:');
    for (const issue of results.issues.filter((i) => i.includes('[BLOCKER]'))) {
      lines.push(`- ${issue}`);
    }
  }

  return lines.join('\n');
}

/**
 * Generates a summary report (shorter version)
 */
export function generateSummaryReport(results: EvaluationResults): string {
  const lines: string[] = [];

  lines.push('=== Language Detection Evaluation Summary ===');
  lines.push('');
  lines.push(`Overall Accuracy: ${formatPercent(results.accuracy.overallAccuracy)}`);
  lines.push(`Status: ${results.overallStatus.toUpperCase()}`);
  lines.push('');
  lines.push('Per-Language Accuracy:');

  for (const lang of DETECTABLE_LANGUAGES) {
    lines.push(`  ${lang.toUpperCase()}: ${formatPercent(results.accuracy.perLanguageAccuracy[lang])}`);
  }

  lines.push('');
  lines.push(`IT-ES Confusion: ${formatPercent(results.itEsConfusion.confusionRate)}`);
  lines.push(`Latency p99: ${results.latency.p99.toFixed(2)}ms`);

  if (results.issues.length > 0) {
    lines.push('');
    lines.push(`Issues: ${results.issues.length}`);
  }

  return lines.join('\n');
}

/**
 * Generates a comparison report between two evaluations
 */
export function generateComparisonReport(
  baseline: EvaluationResults,
  current: EvaluationResults,
): string {
  const lines: string[] = [];

  lines.push('=== Evaluation Comparison Report ===');
  lines.push('');
  lines.push(`Baseline: ${baseline.metadata.modelVersion} (${baseline.metadata.date.toISOString().split('T')[0]})`);
  lines.push(`Current: ${current.metadata.modelVersion} (${current.metadata.date.toISOString().split('T')[0]})`);
  lines.push('');

  // Overall accuracy comparison
  const accDiff = current.accuracy.overallAccuracy - baseline.accuracy.overallAccuracy;
  const accArrow = accDiff >= 0 ? '↑' : '↓';

  lines.push('ACCURACY COMPARISON');
  lines.push('-'.repeat(40));
  lines.push(`Overall: ${formatPercent(baseline.accuracy.overallAccuracy)} → ${formatPercent(current.accuracy.overallAccuracy)} (${accArrow}${formatPercent(Math.abs(accDiff))})`);
  lines.push('');

  // Per-language comparison
  lines.push('Per-Language:');
  for (const lang of DETECTABLE_LANGUAGES) {
    const baseAcc = baseline.accuracy.perLanguageAccuracy[lang];
    const currAcc = current.accuracy.perLanguageAccuracy[lang];
    const diff = currAcc - baseAcc;
    const arrow = diff >= 0 ? '↑' : '↓';

    lines.push(`  ${lang.toUpperCase()}: ${formatPercent(baseAcc)} → ${formatPercent(currAcc)} (${arrow}${formatPercent(Math.abs(diff))})`);
  }
  lines.push('');

  // IT-ES confusion comparison
  const confDiff = current.itEsConfusion.confusionRate - baseline.itEsConfusion.confusionRate;
  const confArrow = confDiff <= 0 ? '↑' : '↓'; // Lower is better for confusion

  lines.push('IT-ES CONFUSION');
  lines.push('-'.repeat(40));
  lines.push(`${formatPercent(baseline.itEsConfusion.confusionRate)} → ${formatPercent(current.itEsConfusion.confusionRate)} (${confArrow}${formatPercent(Math.abs(confDiff))})`);
  lines.push('');

  // Latency comparison
  const latDiff = current.latency.p99 - baseline.latency.p99;
  const latArrow = latDiff <= 0 ? '↑' : '↓'; // Lower is better for latency

  lines.push('LATENCY p99');
  lines.push('-'.repeat(40));
  lines.push(`${baseline.latency.p99.toFixed(2)}ms → ${current.latency.p99.toFixed(2)}ms (${latArrow}${Math.abs(latDiff).toFixed(2)}ms)`);

  return lines.join('\n');
}

/**
 * Formats a number as percentage
 */
function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

/**
 * Gets human-readable language name
 */
function getLanguageName(lang: DetectableLanguage): string {
  const names: Record<DetectableLanguage, string> = {
    en: 'English',
    de: 'German',
    it: 'Italian',
    es: 'Spanish',
  };
  return names[lang];
}
