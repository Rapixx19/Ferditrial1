#!/usr/bin/env npx ts-node

/**
 * VecteraAI Pre-Deployment Checklist
 *
 * Run this script before deploying to verify everything is ready.
 * This is a simplified, fast check that doesn't require network connectivity.
 *
 * Usage:
 *   npx ts-node scripts/pre-deploy.ts
 *   npx ts-node scripts/pre-deploy.ts --production
 *   npx ts-node scripts/pre-deploy.ts --ci
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
};

interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
  severity: 'error' | 'warning' | 'info';
}

const log = {
  pass: (msg: string) => console.log(`${colors.green}[PASS]${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  fail: (msg: string) => console.log(`${colors.red}[FAIL]${colors.reset} ${msg}`),
  info: (msg: string) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  header: (msg: string) =>
    console.log(`\n${colors.cyan}${colors.bold}>>> ${msg}${colors.reset}`),
};

const rootDir = path.resolve(__dirname, '..');

function checkFileExists(filePath: string): boolean {
  return fs.existsSync(path.join(rootDir, filePath));
}

function checkEnvVar(name: string): boolean {
  return !!process.env[name];
}

function runCommand(cmd: string): { success: boolean; output: string } {
  try {
    const output = execSync(cmd, { cwd: rootDir, encoding: 'utf8', stdio: 'pipe' });
    return { success: true, output };
  } catch (error) {
    return { success: false, output: error instanceof Error ? error.message : 'Unknown error' };
  }
}

async function runChecks(isProduction: boolean): Promise<CheckResult[]> {
  const results: CheckResult[] = [];

  // ========================================
  // 1. REQUIRED FILES
  // ========================================
  log.header('Required Files');

  const requiredFiles = [
    { path: 'package.json', name: 'Root package.json' },
    { path: 'packages/database/prisma/schema.prisma', name: 'Prisma schema' },
    { path: 'apps/api-gateway/src/main.ts', name: 'API Gateway entry' },
    { path: 'apps/business-dashboard/package.json', name: 'Business Dashboard' },
    { path: 'apps/admin-dashboard/package.json', name: 'Admin Dashboard' },
    { path: 'apps/knowledge-service/src/main.ts', name: 'Knowledge Service' },
    { path: 'apps/context-service/src/main.ts', name: 'Context Service' },
  ];

  for (const file of requiredFiles) {
    const exists = checkFileExists(file.path);
    results.push({
      name: file.name,
      passed: exists,
      message: exists ? 'Found' : 'Missing',
      severity: 'error',
    });

    if (exists) {
      log.pass(`${file.name}: Found`);
    } else {
      log.fail(`${file.name}: Missing at ${file.path}`);
    }
  }

  // ========================================
  // 2. ENVIRONMENT VARIABLES (Required)
  // ========================================
  log.header('Required Environment Variables');

  const requiredEnvVars = [
    'DATABASE_URL',
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
  ];

  const productionEnvVars = [
    'OPENAI_API_KEY',
    'VAPI_API_KEY',
    'RESEND_API_KEY',
    'SENTRY_DSN',
    'CORS_ORIGINS',
    'API_BASE_URL',
    'FRONTEND_URL',
  ];

  const varsToCheck = isProduction
    ? [...requiredEnvVars, ...productionEnvVars]
    : requiredEnvVars;

  for (const envVar of varsToCheck) {
    const exists = checkEnvVar(envVar);
    const isProductionOnly = productionEnvVars.includes(envVar);
    const severity = isProductionOnly && !isProduction ? 'warning' : 'error';

    results.push({
      name: `ENV: ${envVar}`,
      passed: exists,
      message: exists ? 'Set' : 'Not set',
      severity,
    });

    if (exists) {
      log.pass(`${envVar}: Set`);
    } else if (severity === 'warning') {
      log.warn(`${envVar}: Not set (recommended for production)`);
    } else {
      log.fail(`${envVar}: Not set`);
    }
  }

  // ========================================
  // 3. SECURITY CHECKS
  // ========================================
  log.header('Security Checks');

  // JWT Secret length
  const jwtSecret = process.env.JWT_SECRET || '';
  const jwtSecretOk = jwtSecret.length >= 64;
  results.push({
    name: 'JWT_SECRET length',
    passed: jwtSecretOk || !jwtSecret,
    message: jwtSecret ? (jwtSecretOk ? `${jwtSecret.length} chars (OK)` : `${jwtSecret.length} chars (too short)`) : 'Not set',
    severity: jwtSecret ? 'error' : 'warning',
  });

  if (!jwtSecret) {
    log.warn('JWT_SECRET: Not set (cannot verify length)');
  } else if (jwtSecretOk) {
    log.pass(`JWT_SECRET length: ${jwtSecret.length} chars (OK)`);
  } else {
    log.fail(`JWT_SECRET length: ${jwtSecret.length} chars (minimum 64)`);
  }

  // Check for localhost in production URLs
  if (isProduction) {
    const urlVars = ['API_BASE_URL', 'FRONTEND_URL', 'CORS_ORIGINS'];
    let hasLocalhost = false;

    for (const urlVar of urlVars) {
      const value = process.env[urlVar] || '';
      if (value.includes('localhost') || value.includes('127.0.0.1')) {
        hasLocalhost = true;
        log.fail(`${urlVar} contains localhost in production mode`);
      }
    }

    results.push({
      name: 'No localhost in production URLs',
      passed: !hasLocalhost,
      message: hasLocalhost ? 'Found localhost in URLs' : 'OK',
      severity: 'error',
    });

    if (!hasLocalhost) {
      log.pass('No localhost in production URLs');
    }
  }

  // ========================================
  // 4. BUILD ARTIFACTS
  // ========================================
  log.header('Build Artifacts');

  const buildPaths = [
    { path: 'apps/api-gateway/dist', name: 'API Gateway build' },
    { path: 'apps/knowledge-service/dist', name: 'Knowledge Service build' },
    { path: 'apps/context-service/dist', name: 'Context Service build' },
    { path: 'apps/business-dashboard/.next', name: 'Business Dashboard build' },
    { path: 'apps/admin-dashboard/.next', name: 'Admin Dashboard build' },
  ];

  for (const build of buildPaths) {
    const exists = checkFileExists(build.path);
    results.push({
      name: build.name,
      passed: exists,
      message: exists ? 'Found' : 'Not built',
      severity: 'warning',
    });

    if (exists) {
      log.pass(`${build.name}: Found`);
    } else {
      log.warn(`${build.name}: Not found - run 'npm run build'`);
    }
  }

  // ========================================
  // 5. GIT STATUS
  // ========================================
  log.header('Git Status');

  const gitStatus = runCommand('git status --porcelain');
  const hasUncommittedChanges = gitStatus.success && gitStatus.output.trim().length > 0;

  results.push({
    name: 'Git working directory',
    passed: !hasUncommittedChanges,
    message: hasUncommittedChanges ? 'Has uncommitted changes' : 'Clean',
    severity: 'warning',
  });

  if (hasUncommittedChanges) {
    log.warn('Git: Has uncommitted changes');
  } else if (gitStatus.success) {
    log.pass('Git: Working directory clean');
  } else {
    log.info('Git: Could not check status');
  }

  // Check current branch
  const branchResult = runCommand('git branch --show-current');
  if (branchResult.success) {
    const branch = branchResult.output.trim();
    const isMainBranch = branch === 'main' || branch === 'master';

    results.push({
      name: 'Git branch',
      passed: isMainBranch || !isProduction,
      message: `Current branch: ${branch}`,
      severity: isProduction && !isMainBranch ? 'warning' : 'info',
    });

    if (isProduction && !isMainBranch) {
      log.warn(`Git: Deploying from ${branch} (not main/master)`);
    } else {
      log.info(`Git: Current branch is ${branch}`);
    }
  }

  // ========================================
  // 6. DEPENDENCIES
  // ========================================
  log.header('Dependencies');

  const nodeModulesExists = checkFileExists('node_modules');
  results.push({
    name: 'Node modules',
    passed: nodeModulesExists,
    message: nodeModulesExists ? 'Installed' : 'Not installed',
    severity: 'error',
  });

  if (nodeModulesExists) {
    log.pass('Node modules: Installed');
  } else {
    log.fail('Node modules: Not installed - run npm install');
  }

  // Check Prisma client
  const prismaClientExists = checkFileExists('node_modules/.prisma/client');
  results.push({
    name: 'Prisma client',
    passed: prismaClientExists,
    message: prismaClientExists ? 'Generated' : 'Not generated',
    severity: 'warning',
  });

  if (prismaClientExists) {
    log.pass('Prisma client: Generated');
  } else {
    log.warn('Prisma client: Not generated - run npm run db:generate');
  }

  return results;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const isProduction = args.includes('--production') || process.env.NODE_ENV === 'production';
  const isCi = args.includes('--ci');

  if (!isCi) {
    console.log('\n' + '='.repeat(60));
    console.log(`${colors.bold}VecteraAI Pre-Deployment Checklist${colors.reset}`);
    console.log('='.repeat(60));
    console.log(`Mode: ${isProduction ? 'Production' : 'Development'}`);
    console.log(`Time: ${new Date().toISOString()}`);
  }

  const results = await runChecks(isProduction);

  // Summary
  const errors = results.filter((r) => !r.passed && r.severity === 'error');
  const warnings = results.filter((r) => !r.passed && r.severity === 'warning');
  const passed = results.filter((r) => r.passed);

  if (!isCi) {
    log.header('SUMMARY');

    console.log(`\nTotal checks: ${results.length}`);
    console.log(`${colors.green}Passed: ${passed.length}${colors.reset}`);
    console.log(`${colors.red}Errors: ${errors.length}${colors.reset}`);
    console.log(`${colors.yellow}Warnings: ${warnings.length}${colors.reset}`);

    if (errors.length > 0) {
      console.log(`\n${colors.red}${colors.bold}Blocking Issues:${colors.reset}`);
      for (const error of errors) {
        console.log(`  ${colors.red}-${colors.reset} ${error.name}: ${error.message}`);
      }
    }

    if (warnings.length > 0) {
      console.log(`\n${colors.yellow}Warnings:${colors.reset}`);
      for (const warning of warnings) {
        console.log(`  ${colors.yellow}-${colors.reset} ${warning.name}: ${warning.message}`);
      }
    }

    console.log('');

    if (errors.length === 0) {
      console.log(`${colors.green}${colors.bold}Pre-deployment checks passed!${colors.reset}`);
      console.log(`${colors.green}Ready for deployment.${colors.reset}`);
    } else {
      console.log(`${colors.red}${colors.bold}Pre-deployment checks FAILED${colors.reset}`);
      console.log(`${colors.red}Please fix the errors above before deploying.${colors.reset}`);
    }
  } else {
    // CI mode
    console.log(`\n${errors.length === 0 ? 'PASS' : 'FAIL'}: ${passed.length}/${results.length} checks passed`);

    if (errors.length > 0) {
      console.log('\nErrors:');
      for (const error of errors) {
        console.log(`  - ${error.name}: ${error.message}`);
      }
    }
  }

  process.exit(errors.length === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(`${colors.red}Unexpected error:${colors.reset}`, error);
  process.exit(1);
});
