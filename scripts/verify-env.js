#!/usr/bin/env node

/**
 * VECTERAI Environment Variable Verification Script
 *
 * Usage:
 *   node scripts/verify-env.js
 *   node scripts/verify-env.js --strict
 *
 * Checks that all required environment variables are set for production deployment.
 */

const required = [
  'DATABASE_URL',
  'DIRECT_URL',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'CRM_ENCRYPTION_KEY',
];

const recommended = [
  { name: 'VAPI_API_KEY', reason: 'Required for AI voice features' },
  { name: 'VAPI_WEBHOOK_SECRET', reason: 'Required for Vapi webhook security' },
  { name: 'TWILIO_ACCOUNT_SID', reason: 'Required for SMS/Voice features' },
  { name: 'TWILIO_AUTH_TOKEN', reason: 'Required for SMS/Voice features' },
  { name: 'TWILIO_PHONE_NUMBER', reason: 'Required for SMS/Voice features' },
  { name: 'RESEND_API_KEY', reason: 'Required for email sending (primary)' },
  { name: 'OPENAI_API_KEY', reason: 'Required for AI features' },
  { name: 'SENTRY_DSN', reason: 'Recommended for error tracking' },
  { name: 'REDIS_HOST', reason: 'Required for Redis caching' },
  { name: 'REDIS_PASSWORD', reason: 'Required for Redis authentication' },
];

const securityChecks = [
  {
    name: 'JWT_SECRET length',
    check: () => {
      const secret = process.env.JWT_SECRET;
      if (!secret) return { valid: false, message: 'Not set' };
      if (secret.length < 64) return { valid: false, message: `Length ${secret.length} < 64 chars` };
      return { valid: true, message: `Length ${secret.length} chars` };
    },
  },
  {
    name: 'JWT_REFRESH_SECRET length',
    check: () => {
      const secret = process.env.JWT_REFRESH_SECRET;
      if (!secret) return { valid: false, message: 'Not set' };
      if (secret.length < 64) return { valid: false, message: `Length ${secret.length} < 64 chars` };
      return { valid: true, message: `Length ${secret.length} chars` };
    },
  },
  {
    name: 'CRM_ENCRYPTION_KEY length',
    check: () => {
      const key = process.env.CRM_ENCRYPTION_KEY;
      if (!key) return { valid: false, message: 'Not set' };
      // Base64 encoded 32 bytes = 44 chars
      if (key.length < 32) return { valid: false, message: `Length ${key.length} < 32 chars` };
      return { valid: true, message: `Length ${key.length} chars` };
    },
  },
  {
    name: 'NODE_ENV is production',
    check: () => {
      const env = process.env.NODE_ENV;
      if (env === 'production') return { valid: true, message: 'production' };
      return { valid: false, message: `${env || 'not set'} (should be "production")` };
    },
  },
  {
    name: 'Webhook verification enabled',
    check: () => {
      const twilio = process.env.TWILIO_WEBHOOK_VERIFICATION_ENABLED;
      const vapi = process.env.VAPI_WEBHOOK_VERIFICATION_ENABLED;
      if (twilio === 'false' || vapi === 'false') {
        return { valid: false, message: 'Webhook verification is disabled' };
      }
      return { valid: true, message: 'Enabled (default or explicit)' };
    },
  },
];

// Colors
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  gray: '\x1b[90m',
};

const log = {
  pass: (msg) => console.log(`${colors.green}[PASS]${colors.reset} ${msg}`),
  warn: (msg) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  fail: (msg) => console.log(`${colors.red}[FAIL]${colors.reset} ${msg}`),
  info: (msg) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  header: (msg) => console.log(`\n${colors.blue}=== ${msg} ===${colors.reset}`),
};

function maskValue(value) {
  if (!value) return '[not set]';
  if (value.length <= 8) return '[set]';
  return `${value.substring(0, 4)}...${value.substring(value.length - 4)}`;
}

function main() {
  const isStrict = process.argv.includes('--strict');
  let hasError = false;
  let warnings = 0;

  console.log('\n' + '='.repeat(60));
  console.log('VECTERAI Environment Variable Verification');
  console.log('='.repeat(60));
  console.log(`Mode: ${isStrict ? 'Strict' : 'Normal'}`);
  console.log(`Time: ${new Date().toISOString()}`);

  // Check required variables
  log.header('Required Variables');

  const missing = required.filter(k => !process.env[k]);

  for (const varName of required) {
    const value = process.env[varName];
    if (value) {
      log.pass(`${varName} = ${maskValue(value)}`);
    } else {
      log.fail(`${varName} is NOT SET`);
      hasError = true;
    }
  }

  // Check recommended variables
  log.header('Recommended Variables');

  for (const { name, reason } of recommended) {
    const value = process.env[name];
    if (value) {
      log.pass(`${name} is set`);
    } else {
      log.warn(`${name} is NOT SET - ${reason}`);
      warnings++;
      if (isStrict) hasError = true;
    }
  }

  // Security checks
  log.header('Security Checks');

  for (const { name, check } of securityChecks) {
    const result = check();
    if (result.valid) {
      log.pass(`${name}: ${result.message}`);
    } else {
      log.fail(`${name}: ${result.message}`);
      hasError = true;
    }
  }

  // URL configuration
  log.header('URL Configuration');

  const urls = ['API_BASE_URL', 'FRONTEND_URL', 'WEBHOOK_BASE_URL', 'CORS_ORIGINS'];
  for (const urlVar of urls) {
    const value = process.env[urlVar];
    if (value) {
      // Check for localhost in production
      if (process.env.NODE_ENV === 'production' && value.includes('localhost')) {
        log.warn(`${urlVar} contains 'localhost' (should use production URLs)`);
        warnings++;
      } else {
        log.pass(`${urlVar} = ${value}`);
      }
    } else {
      log.info(`${urlVar} is not set`);
    }
  }

  // Summary
  log.header('Summary');

  if (missing.length > 0) {
    console.log(`\n${colors.red}Missing required variables:${colors.reset}`);
    missing.forEach(v => console.log(`  - ${v}`));
  }

  console.log('');
  if (hasError) {
    log.fail(`Verification failed with ${missing.length} missing required vars and ${warnings} warnings`);
    console.log(`\n${colors.red}Please fix the issues above before deploying to production.${colors.reset}`);
    process.exit(1);
  } else if (warnings > 0) {
    log.warn(`Verification passed with ${warnings} warning(s)`);
    console.log(`\n${colors.yellow}Review warnings before deploying to production.${colors.reset}`);
    process.exit(0);
  } else {
    log.pass('All required variables set');
    console.log(`\n${colors.green}Environment is ready for production deployment.${colors.reset}`);
    process.exit(0);
  }
}

main();
