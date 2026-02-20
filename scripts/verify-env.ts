#!/usr/bin/env npx ts-node

/**
 * VecteraAI Environment Variable Verification Script
 *
 * Comprehensive verification of all environment variables against the schema.
 *
 * Usage:
 *   npx ts-node scripts/verify-env.ts
 *   npx ts-node scripts/verify-env.ts --strict
 *   npx ts-node scripts/verify-env.ts --fix
 *   npx ts-node scripts/verify-env.ts --category=auth
 *   npx ts-node scripts/verify-env.ts --ci
 *
 * Options:
 *   --strict           Treat recommended (optional) vars as required
 *   --fix              Auto-generate missing secrets that can be auto-generated
 *   --category=NAME    Only verify specific category
 *   --ci               CI mode - minimal output, strict exit codes
 *   --help             Show this help message
 */

import * as crypto from 'crypto';
import {
  ENV_SCHEMA,
  EnvVarDefinition,
  EnvVarCategory,
  validateEnvVar,
  getSchemaByCategory,
} from './lib/env-schema';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
};

const log = {
  pass: (msg: string) => console.log(`${colors.green}[PASS]${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  fail: (msg: string) => console.log(`${colors.red}[FAIL]${colors.reset} ${msg}`),
  info: (msg: string) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  header: (msg: string) => console.log(`\n${colors.blue}${colors.bold}=== ${msg} ===${colors.reset}`),
};

interface VerificationResult {
  name: string;
  valid: boolean;
  message: string;
  category: EnvVarCategory;
  required: boolean;
  canFix: boolean;
}

interface ParsedArgs {
  strict: boolean;
  fix: boolean;
  category: EnvVarCategory | null;
  ci: boolean;
  help: boolean;
}

/**
 * Mask sensitive values for display
 */
function maskValue(value: string | undefined): string {
  if (!value) return '[not set]';
  if (value.length <= 8) return '[set]';
  return `${value.substring(0, 4)}...${value.substring(value.length - 4)}`;
}

/**
 * Parse command line arguments
 */
function parseArgs(): ParsedArgs {
  const args = process.argv.slice(2);
  const result: ParsedArgs = {
    strict: false,
    fix: false,
    category: null,
    ci: false,
    help: false,
  };

  for (const arg of args) {
    if (arg === '--strict') {
      result.strict = true;
    } else if (arg === '--fix') {
      result.fix = true;
    } else if (arg === '--ci') {
      result.ci = true;
      result.strict = true; // CI mode implies strict
    } else if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg.startsWith('--category=')) {
      result.category = arg.split('=')[1] as EnvVarCategory;
    }
  }

  return result;
}

/**
 * Show help message
 */
function showHelp(): void {
  console.log(`
${colors.bold}VecteraAI Environment Variable Verification${colors.reset}

Verifies all environment variables against the schema.

${colors.blue}Usage:${colors.reset}
  npx ts-node scripts/verify-env.ts [options]

${colors.blue}Options:${colors.reset}
  --strict           Treat optional (recommended) vars as required
  --fix              Auto-generate missing secrets
  --category=NAME    Only verify specific category
  --ci               CI mode - minimal output, strict exit codes
  --help, -h         Show this help message

${colors.blue}Categories:${colors.reset}
  database, auth, security, urls, redis, ai, voice, email,
  monitoring, external-service, internal

${colors.blue}Exit Codes:${colors.reset}
  0 - All validations passed
  1 - Required variables missing or invalid
  2 - Warnings present (in strict mode)

${colors.blue}Examples:${colors.reset}
  # Basic verification
  npx ts-node scripts/verify-env.ts

  # Strict mode (all recommended vars required)
  npx ts-node scripts/verify-env.ts --strict

  # Auto-generate missing secrets
  npx ts-node scripts/verify-env.ts --fix

  # Verify only auth-related variables
  npx ts-node scripts/verify-env.ts --category=auth

  # CI pipeline mode
  npx ts-node scripts/verify-env.ts --ci
`);
}

/**
 * Generate a secret value based on type
 */
function generateSecret(definition: EnvVarDefinition): string {
  switch (definition.generateType) {
    case 'jwt-secret':
      return crypto.randomBytes(48).toString('base64');
    case 'encryption-key':
      return crypto.randomBytes(32).toString('base64');
    case 'api-key':
      const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      const bytes = crypto.randomBytes(32);
      return Array.from(bytes)
        .map((b) => charset.charAt(b % charset.length))
        .join('');
    default:
      throw new Error(`Cannot auto-generate ${definition.name}`);
  }
}

/**
 * Additional security checks beyond schema validation
 */
function runSecurityChecks(ci: boolean): VerificationResult[] {
  const results: VerificationResult[] = [];

  // Check NODE_ENV is production
  const nodeEnv = process.env.NODE_ENV;
  results.push({
    name: 'NODE_ENV is production',
    valid: nodeEnv === 'production',
    message: nodeEnv === 'production' ? 'production' : `${nodeEnv || 'not set'} (should be "production")`,
    category: 'internal',
    required: true,
    canFix: false,
  });

  // Check webhook verification is not disabled
  const twilioVerify = process.env.TWILIO_WEBHOOK_VERIFICATION_ENABLED;
  const vapiVerify = process.env.VAPI_WEBHOOK_VERIFICATION_ENABLED;
  const webhookEnabled = twilioVerify !== 'false' && vapiVerify !== 'false';
  results.push({
    name: 'Webhook verification enabled',
    valid: webhookEnabled,
    message: webhookEnabled
      ? 'Enabled (default or explicit)'
      : 'Webhook verification is disabled - security risk!',
    category: 'security',
    required: true,
    canFix: false,
  });

  // Check for localhost in production URLs
  if (nodeEnv === 'production') {
    const urlVars = ['API_BASE_URL', 'FRONTEND_URL', 'CORS_ORIGINS', 'WEBHOOK_BASE_URL'];
    for (const urlVar of urlVars) {
      const value = process.env[urlVar];
      if (value && value.includes('localhost')) {
        results.push({
          name: `${urlVar} no localhost`,
          valid: false,
          message: `Contains 'localhost' in production`,
          category: 'urls',
          required: true,
          canFix: false,
        });
      }
    }
  }

  return results;
}

/**
 * Main verification function
 */
function main(): void {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const results: VerificationResult[] = [];
  const generatedSecrets: { name: string; value: string }[] = [];

  if (!args.ci) {
    console.log('\n' + '='.repeat(60));
    console.log('VecteraAI Environment Variable Verification');
    console.log('='.repeat(60));
    console.log(`Mode: ${args.strict ? 'Strict' : 'Normal'}${args.fix ? ' + Auto-fix' : ''}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'not set'}`);
    console.log(`Time: ${new Date().toISOString()}`);
  }

  // Get variables to verify (optionally filtered by category)
  let varsToVerify = ENV_SCHEMA;
  if (args.category) {
    varsToVerify = varsToVerify.filter((v) => v.category === args.category);
  }

  // Verify each variable
  const schemaByCategory = getSchemaByCategory();
  const categoriesToShow = args.category
    ? [args.category]
    : Array.from(schemaByCategory.keys());

  for (const category of categoriesToShow) {
    if (!args.ci) {
      log.header(category.toUpperCase().replace('-', ' '));
    }

    const vars = schemaByCategory.get(category) || [];

    for (const varDef of vars) {
      const value = process.env[varDef.name];
      const validation = validateEnvVar(varDef, value);

      // Skip production-only checks if not in production
      if (varDef.productionOnly && !isProduction && !value) {
        if (!args.ci) {
          log.info(`${varDef.name} - skipped (production only)`);
        }
        continue;
      }

      // Determine if we should treat this as required
      const treatAsRequired = varDef.required || (args.strict && !varDef.required);

      // Handle auto-fix for missing secrets
      if (!validation.valid && args.fix && varDef.canAutoGenerate && !value) {
        const newValue = generateSecret(varDef);
        generatedSecrets.push({ name: varDef.name, value: newValue });

        // Set in current process for subsequent checks
        process.env[varDef.name] = newValue;

        if (!args.ci) {
          log.pass(`${varDef.name} = ${maskValue(newValue)} (auto-generated)`);
        }

        results.push({
          name: varDef.name,
          valid: true,
          message: 'Auto-generated',
          category: varDef.category,
          required: varDef.required,
          canFix: true,
        });
        continue;
      }

      results.push({
        name: varDef.name,
        valid: validation.valid || (!treatAsRequired && !value),
        message: validation.message,
        category: varDef.category,
        required: varDef.required,
        canFix: varDef.canAutoGenerate || false,
      });

      if (!args.ci) {
        if (validation.valid) {
          log.pass(`${varDef.name} = ${maskValue(value)}`);
        } else if (!treatAsRequired && !value) {
          log.info(`${varDef.name} - ${validation.message}`);
        } else if (treatAsRequired) {
          log.fail(`${varDef.name} - ${validation.message}`);
        } else {
          log.warn(`${varDef.name} - ${validation.message}`);
        }
      }
    }
  }

  // Run additional security checks
  if (!args.category || args.category === 'security') {
    if (!args.ci) {
      log.header('SECURITY CHECKS');
    }

    const securityResults = runSecurityChecks(args.ci);
    for (const result of securityResults) {
      results.push(result);

      if (!args.ci) {
        if (result.valid) {
          log.pass(`${result.name}: ${result.message}`);
        } else {
          log.fail(`${result.name}: ${result.message}`);
        }
      }
    }
  }

  // Summary
  const errors = results.filter((r) => !r.valid && r.required);
  const warnings = results.filter((r) => !r.valid && !r.required);
  const fixable = results.filter((r) => !r.valid && r.canFix);

  if (!args.ci) {
    log.header('SUMMARY');

    if (generatedSecrets.length > 0) {
      console.log(`\n${colors.green}Auto-generated secrets:${colors.reset}`);
      console.log(`${colors.yellow}Add these to your .env file:${colors.reset}\n`);

      for (const secret of generatedSecrets) {
        console.log(`${secret.name}=${secret.value}`);
      }
      console.log('');
    }

    if (errors.length > 0) {
      console.log(`\n${colors.red}Missing/Invalid required variables:${colors.reset}`);
      for (const e of errors) {
        console.log(`  - ${e.name}: ${e.message}${e.canFix ? ' (can auto-fix with --fix)' : ''}`);
      }
    }

    if (warnings.length > 0) {
      console.log(`\n${colors.yellow}Warnings (optional variables):${colors.reset}`);
      for (const w of warnings) {
        console.log(`  - ${w.name}: ${w.message}`);
      }
    }

    console.log('');

    if (errors.length > 0) {
      log.fail(`Verification failed: ${errors.length} error(s), ${warnings.length} warning(s)`);
      if (fixable.length > 0) {
        console.log(
          `\n${colors.yellow}Tip: Run with --fix to auto-generate ${fixable.length} secret(s)${colors.reset}`,
        );
      }
      console.log(`\n${colors.red}Please fix the issues above before deploying.${colors.reset}`);
    } else if (warnings.length > 0) {
      log.warn(`Verification passed with ${warnings.length} warning(s)`);
      console.log(`\n${colors.yellow}Review warnings before deploying to production.${colors.reset}`);
    } else {
      log.pass('All required variables set and valid');
      console.log(`\n${colors.green}Environment is ready for deployment.${colors.reset}`);
    }
  } else {
    // CI mode - minimal output
    if (errors.length > 0) {
      console.log(`FAIL: ${errors.length} required variable(s) missing/invalid`);
      for (const e of errors) {
        console.log(`  - ${e.name}`);
      }
    } else {
      console.log('PASS: All required environment variables verified');
    }
  }

  // Exit codes
  if (errors.length > 0) {
    process.exit(1);
  } else if (args.strict && warnings.length > 0) {
    process.exit(2);
  } else {
    process.exit(0);
  }
}

main();
