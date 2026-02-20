#!/usr/bin/env npx ts-node

/**
 * VecteraAI Deployment Readiness Verification
 *
 * Single command to orchestrate all pre-deployment checks:
 * - Environment variables
 * - Database connection and migrations
 * - External service connectivity
 * - Health endpoints
 * - Security configuration
 *
 * Usage:
 *   npx ts-node scripts/deployment-readiness.ts
 *   npx ts-node scripts/deployment-readiness.ts --only=database
 *   npx ts-node scripts/deployment-readiness.ts --only=external-services
 *   npx ts-node scripts/deployment-readiness.ts --ci
 *   npx ts-node scripts/deployment-readiness.ts --skip=database
 *
 * Options:
 *   --only=CATEGORY    Only run specific category of checks
 *   --skip=CATEGORY    Skip specific category of checks
 *   --ci               CI mode - minimal output, strict exit codes
 *   --json             Output results as JSON
 *   --help             Show this help message
 */

import {
  validateEnvVar,
  getRequiredVars,
  getProductionOnlyVars,
} from './lib/env-schema';
import {
  verifyOpenAIConnection,
  verifyVapiConnection,
  verifyTwilioConnection,
  verifyRedisConnection,
  verifyResendConnection,
  verifySentryIntegration,
  verifyHealthEndpoint,
  ConnectivityResult,
} from './lib/service-connectivity';
import {
  verifyDatabaseConnection,
  verifyMigrationStatus,
  verifyPgvectorExtension,
  verifyEssentialTables,
  checkNoDemoUsers,
} from './lib/migration-check';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
};

type CheckCategory =
  | 'env-vars'
  | 'database'
  | 'external-services'
  | 'health'
  | 'security';

interface CheckResult {
  name: string;
  category: CheckCategory;
  passed: boolean;
  message: string;
  details?: Record<string, unknown>;
  latencyMs?: number;
}

interface ParsedArgs {
  only: CheckCategory | null;
  skip: CheckCategory[];
  ci: boolean;
  json: boolean;
  help: boolean;
}

interface VerificationSummary {
  timestamp: string;
  environment: string;
  passed: boolean;
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  categories: {
    [key in CheckCategory]?: {
      passed: boolean;
      checks: CheckResult[];
    };
  };
}

const log = {
  pass: (msg: string) => console.log(`${colors.green}[PASS]${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  fail: (msg: string) => console.log(`${colors.red}[FAIL]${colors.reset} ${msg}`),
  info: (msg: string) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  header: (msg: string) =>
    console.log(`\n${colors.cyan}${colors.bold}>>> ${msg}${colors.reset}`),
  section: (msg: string) =>
    console.log(`\n${colors.blue}--- ${msg} ---${colors.reset}`),
};

/**
 * Parse command line arguments
 */
function parseArgs(): ParsedArgs {
  const args = process.argv.slice(2);
  const result: ParsedArgs = {
    only: null,
    skip: [],
    ci: false,
    json: false,
    help: false,
  };

  for (const arg of args) {
    if (arg === '--ci') {
      result.ci = true;
    } else if (arg === '--json') {
      result.json = true;
    } else if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg.startsWith('--only=')) {
      result.only = arg.split('=')[1] as CheckCategory;
    } else if (arg.startsWith('--skip=')) {
      result.skip.push(arg.split('=')[1] as CheckCategory);
    }
  }

  return result;
}

/**
 * Show help message
 */
function showHelp(): void {
  console.log(`
${colors.bold}VecteraAI Deployment Readiness Verification${colors.reset}

Single command to run all pre-deployment checks.

${colors.blue}Usage:${colors.reset}
  npx ts-node scripts/deployment-readiness.ts [options]

${colors.blue}Options:${colors.reset}
  --only=CATEGORY    Only run specific category
  --skip=CATEGORY    Skip specific category
  --ci               CI mode - minimal output, strict exit codes
  --json             Output results as JSON
  --help, -h         Show this help message

${colors.blue}Categories:${colors.reset}
  env-vars           Environment variable verification
  database           Database connection and migrations
  external-services  External API connectivity (OpenAI, Vapi, etc.)
  health             Health endpoint verification
  security           Security configuration checks

${colors.blue}Examples:${colors.reset}
  # Run all checks
  npx ts-node scripts/deployment-readiness.ts

  # Only check database
  npx ts-node scripts/deployment-readiness.ts --only=database

  # Skip external service checks
  npx ts-node scripts/deployment-readiness.ts --skip=external-services

  # CI pipeline mode
  npx ts-node scripts/deployment-readiness.ts --ci

  # Output as JSON for programmatic use
  npx ts-node scripts/deployment-readiness.ts --json

${colors.blue}Exit Codes:${colors.reset}
  0 - All checks passed
  1 - One or more checks failed
`);
}

/**
 * Verify environment variables
 */
async function verifyEnvironmentVariables(): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const isProduction = process.env.NODE_ENV === 'production';

  // Check required variables
  const requiredVars = getRequiredVars();
  let requiredMissing = 0;

  for (const varDef of requiredVars) {
    const value = process.env[varDef.name];
    const validation = validateEnvVar(varDef, value);

    if (!validation.valid && varDef.required) {
      requiredMissing++;
    }
  }

  results.push({
    name: 'Required Environment Variables',
    category: 'env-vars',
    passed: requiredMissing === 0,
    message:
      requiredMissing === 0
        ? `All ${requiredVars.length} required variables set`
        : `${requiredMissing} required variable(s) missing`,
  });

  // Check production-only variables
  if (isProduction) {
    const productionVars = getProductionOnlyVars();
    let productionMissing = 0;

    for (const varDef of productionVars) {
      const value = process.env[varDef.name];
      if (!value) {
        productionMissing++;
      }
    }

    results.push({
      name: 'Production-Only Variables',
      category: 'env-vars',
      passed: productionMissing === 0,
      message:
        productionMissing === 0
          ? `All ${productionVars.length} production variables set`
          : `${productionMissing} production variable(s) missing`,
    });
  }

  // Check secret lengths
  const jwtSecret = process.env.JWT_SECRET;
  const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET;
  const secretsValid =
    (!jwtSecret || jwtSecret.length >= 64) &&
    (!jwtRefreshSecret || jwtRefreshSecret.length >= 64);

  results.push({
    name: 'Secret Key Lengths',
    category: 'env-vars',
    passed: secretsValid,
    message: secretsValid
      ? 'JWT secrets meet minimum length requirements'
      : 'JWT secrets are too short (minimum 64 characters)',
  });

  return results;
}

/**
 * Verify database connectivity and migrations
 */
async function verifyDatabase(): Promise<CheckResult[]> {
  const results: CheckResult[] = [];

  // Database connection
  const dbConnection = await verifyDatabaseConnection();
  results.push({
    name: 'Database Connection',
    category: 'database',
    passed: dbConnection.connected,
    message: dbConnection.message,
    latencyMs: dbConnection.latencyMs,
  });

  if (!dbConnection.connected) {
    // Skip other checks if not connected
    results.push({
      name: 'Migration Status',
      category: 'database',
      passed: false,
      message: 'Skipped - database not connected',
    });
    return results;
  }

  // Migration status
  const migration = await verifyMigrationStatus();
  results.push({
    name: 'Migration Status',
    category: 'database',
    passed: migration.passed,
    message: migration.message,
    details: migration.details,
  });

  // pgvector extension
  const pgvector = await verifyPgvectorExtension();
  results.push({
    name: 'pgvector Extension',
    category: 'database',
    passed: pgvector.passed,
    message: pgvector.message,
  });

  // Essential tables
  const tables = await verifyEssentialTables();
  results.push({
    name: 'Essential Tables',
    category: 'database',
    passed: tables.passed,
    message: tables.message,
    details: tables.details,
  });

  // No demo users in production
  const demoUsers = await checkNoDemoUsers();
  results.push({
    name: 'No Demo Users',
    category: 'database',
    passed: demoUsers.passed,
    message: demoUsers.message,
    details: demoUsers.details,
  });

  return results;
}

/**
 * Verify external service connectivity
 */
async function verifyExternalServices(): Promise<CheckResult[]> {
  const checks: Promise<ConnectivityResult>[] = [
    verifyOpenAIConnection(),
    verifyVapiConnection(),
    verifyRedisConnection(),
    verifyResendConnection(),
    verifySentryIntegration(),
  ];

  // Twilio is optional
  if (process.env.TWILIO_ACCOUNT_SID) {
    checks.push(verifyTwilioConnection());
  }

  const results = await Promise.all(checks);

  return results.map((r) => ({
    name: r.service,
    category: 'external-services' as CheckCategory,
    passed: r.connected,
    message: r.message,
    latencyMs: r.latencyMs,
    details: r.details,
  }));
}

/**
 * Verify health endpoints
 */
async function verifyHealthEndpoints(): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const apiBaseUrl = process.env.API_BASE_URL;

  if (!apiBaseUrl) {
    results.push({
      name: 'API Health',
      category: 'health',
      passed: false,
      message: 'API_BASE_URL not configured - cannot check health endpoints',
    });
    return results;
  }

  // Basic health check
  const health = await verifyHealthEndpoint(apiBaseUrl, '/health');
  results.push({
    name: 'API Health Endpoint',
    category: 'health',
    passed: health.connected,
    message: health.message,
    latencyMs: health.latencyMs,
    details: health.details,
  });

  // Readiness check
  const ready = await verifyHealthEndpoint(apiBaseUrl, '/health/ready');
  results.push({
    name: 'API Readiness Endpoint',
    category: 'health',
    passed: ready.connected,
    message: ready.message,
    latencyMs: ready.latencyMs,
    details: ready.details,
  });

  return results;
}

/**
 * Verify security configuration
 */
async function verifySecurityConfig(): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  const isProduction = process.env.NODE_ENV === 'production';

  // NODE_ENV check
  results.push({
    name: 'NODE_ENV is production',
    category: 'security',
    passed: isProduction,
    message: isProduction
      ? 'Running in production mode'
      : `Running in ${process.env.NODE_ENV || 'undefined'} mode`,
  });

  // Webhook verification
  const twilioVerify = process.env.TWILIO_WEBHOOK_VERIFICATION_ENABLED;
  const vapiVerify = process.env.VAPI_WEBHOOK_VERIFICATION_ENABLED;
  const webhooksSecure = twilioVerify !== 'false' && vapiVerify !== 'false';

  results.push({
    name: 'Webhook Verification',
    category: 'security',
    passed: webhooksSecure,
    message: webhooksSecure
      ? 'Webhook verification is enabled'
      : 'Webhook verification is DISABLED - security risk!',
  });

  // CORS configuration
  const corsOrigins = process.env.CORS_ORIGINS;
  const corsConfigured = corsOrigins && !corsOrigins.includes('*');

  results.push({
    name: 'CORS Configuration',
    category: 'security',
    passed: corsConfigured || !isProduction,
    message: corsConfigured
      ? 'CORS restricted to specific origins'
      : isProduction
        ? 'CORS not configured or uses wildcard - security risk!'
        : 'CORS not strictly configured (acceptable for non-production)',
  });

  // Swagger documentation
  const swaggerEnabled = process.env.ENABLE_SWAGGER === 'true';

  results.push({
    name: 'Swagger Documentation',
    category: 'security',
    passed: !swaggerEnabled || !isProduction,
    message:
      swaggerEnabled && isProduction
        ? 'Swagger is ENABLED in production - security risk!'
        : 'Swagger documentation properly configured',
  });

  // Localhost in production URLs
  if (isProduction) {
    const urlVars = ['API_BASE_URL', 'FRONTEND_URL', 'CORS_ORIGINS'];
    let hasLocalhost = false;

    for (const urlVar of urlVars) {
      const value = process.env[urlVar];
      if (value && value.includes('localhost')) {
        hasLocalhost = true;
        break;
      }
    }

    results.push({
      name: 'No Localhost in Production',
      category: 'security',
      passed: !hasLocalhost,
      message: hasLocalhost
        ? 'Production URLs contain localhost - should use real domains!'
        : 'Production URLs properly configured',
    });
  }

  return results;
}

/**
 * Main orchestration function
 */
async function main(): Promise<void> {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  const allResults: CheckResult[] = [];
  const startTime = Date.now();

  // Determine which categories to run
  const categoriesToRun: CheckCategory[] = args.only
    ? [args.only]
    : (['env-vars', 'database', 'external-services', 'health', 'security'] as CheckCategory[]);

  const categoriesToActuallyRun = categoriesToRun.filter(
    (c) => !args.skip.includes(c),
  );

  if (!args.ci && !args.json) {
    console.log('\n' + '='.repeat(60));
    console.log(`${colors.bold}VecteraAI Deployment Readiness Check${colors.reset}`);
    console.log('='.repeat(60));
    console.log(`Environment: ${process.env.NODE_ENV || 'not set'}`);
    console.log(`Time: ${new Date().toISOString()}`);
    console.log(`Categories: ${categoriesToActuallyRun.join(', ')}`);
  }

  // Run checks for each category
  for (const category of categoriesToActuallyRun) {
    if (!args.ci && !args.json) {
      log.header(category.toUpperCase().replace('-', ' '));
    }

    let categoryResults: CheckResult[] = [];

    switch (category) {
      case 'env-vars':
        categoryResults = await verifyEnvironmentVariables();
        break;
      case 'database':
        categoryResults = await verifyDatabase();
        break;
      case 'external-services':
        categoryResults = await verifyExternalServices();
        break;
      case 'health':
        categoryResults = await verifyHealthEndpoints();
        break;
      case 'security':
        categoryResults = await verifySecurityConfig();
        break;
    }

    allResults.push(...categoryResults);

    // Output results for this category
    if (!args.ci && !args.json) {
      for (const result of categoryResults) {
        const latencyStr = result.latencyMs ? ` (${result.latencyMs}ms)` : '';
        if (result.passed) {
          log.pass(`${result.name}: ${result.message}${latencyStr}`);
        } else {
          log.fail(`${result.name}: ${result.message}${latencyStr}`);
        }
      }
    }
  }

  // Calculate summary
  const totalDuration = Date.now() - startTime;
  const passedChecks = allResults.filter((r) => r.passed).length;
  const failedChecks = allResults.filter((r) => !r.passed).length;
  const allPassed = failedChecks === 0;

  // Build summary object
  const summary: VerificationSummary = {
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'undefined',
    passed: allPassed,
    totalChecks: allResults.length,
    passedChecks,
    failedChecks,
    categories: {},
  };

  // Group results by category
  for (const category of categoriesToActuallyRun) {
    const categoryResults = allResults.filter((r) => r.category === category);
    summary.categories[category] = {
      passed: categoryResults.every((r) => r.passed),
      checks: categoryResults,
    };
  }

  // Output results
  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else if (args.ci) {
    // CI mode - minimal output
    console.log(`\n${allPassed ? 'PASS' : 'FAIL'}: ${passedChecks}/${allResults.length} checks passed`);

    if (!allPassed) {
      console.log('\nFailed checks:');
      for (const result of allResults.filter((r) => !r.passed)) {
        console.log(`  - ${result.name}: ${result.message}`);
      }
    }
  } else {
    // Normal output
    log.header('SUMMARY');

    console.log(`\nTotal checks: ${allResults.length}`);
    console.log(`${colors.green}Passed: ${passedChecks}${colors.reset}`);
    console.log(`${colors.red}Failed: ${failedChecks}${colors.reset}`);
    console.log(`Duration: ${totalDuration}ms`);

    if (!allPassed) {
      console.log(`\n${colors.red}${colors.bold}Failed checks:${colors.reset}`);
      for (const result of allResults.filter((r) => !r.passed)) {
        console.log(`  ${colors.red}-${colors.reset} ${result.name}: ${result.message}`);
      }
    }

    console.log('');

    if (allPassed) {
      console.log(
        `${colors.green}${colors.bold}All deployment readiness checks passed!${colors.reset}`,
      );
      console.log(`${colors.green}Environment is ready for deployment.${colors.reset}`);
    } else {
      console.log(
        `${colors.red}${colors.bold}Deployment readiness check FAILED${colors.reset}`,
      );
      console.log(
        `${colors.red}Please fix the issues above before deploying.${colors.reset}`,
      );
    }
  }

  process.exit(allPassed ? 0 : 1);
}

main().catch((error) => {
  console.error(`${colors.red}Unexpected error:${colors.reset}`, error);
  process.exit(1);
});
