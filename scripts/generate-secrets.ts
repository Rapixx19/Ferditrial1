#!/usr/bin/env npx ts-node

/**
 * VecteraAI Secrets Generation Script
 *
 * Generates cryptographically secure secrets for environment variables.
 *
 * Usage:
 *   npx ts-node scripts/generate-secrets.ts
 *   npx ts-node scripts/generate-secrets.ts --output=json
 *   npx ts-node scripts/generate-secrets.ts --output=env
 *   npx ts-node scripts/generate-secrets.ts --only=JWT_SECRET
 *   npx ts-node scripts/generate-secrets.ts --only=JWT_SECRET,CRM_ENCRYPTION_KEY
 *
 * Options:
 *   --output=json    Output as JSON object
 *   --output=env     Output as .env format (default)
 *   --output=shell   Output as shell export commands
 *   --only=VAR       Generate only specific variables (comma-separated)
 *   --help           Show this help message
 */

import * as crypto from 'crypto';
import { getAutoGeneratableVars, EnvVarDefinition } from './lib/env-schema';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
};

type OutputFormat = 'env' | 'json' | 'shell';

interface GeneratedSecret {
  name: string;
  value: string;
  description: string;
}

/**
 * Generate a cryptographically secure JWT secret (base64, 64 chars)
 */
function generateJwtSecret(): string {
  // 48 bytes = 64 base64 characters
  return crypto.randomBytes(48).toString('base64');
}

/**
 * Generate a cryptographically secure encryption key (base64, 32 bytes)
 */
function generateEncryptionKey(): string {
  // 32 bytes for AES-256
  return crypto.randomBytes(32).toString('base64');
}

/**
 * Generate a cryptographically secure API key (alphanumeric, 32 chars)
 */
function generateApiKey(): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.randomBytes(32);
  let result = '';

  for (let i = 0; i < 32; i++) {
    result += charset.charAt(bytes[i] % charset.length);
  }

  return result;
}

/**
 * Generate a secret based on its type
 */
function generateSecret(definition: EnvVarDefinition): string {
  switch (definition.generateType) {
    case 'jwt-secret':
      return generateJwtSecret();
    case 'encryption-key':
      return generateEncryptionKey();
    case 'api-key':
      return generateApiKey();
    default:
      throw new Error(`Unknown generate type for ${definition.name}`);
  }
}

/**
 * Parse command line arguments
 */
function parseArgs(): { outputFormat: OutputFormat; only: string[] | null; help: boolean } {
  const args = process.argv.slice(2);
  let outputFormat: OutputFormat = 'env';
  let only: string[] | null = null;
  let help = false;

  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg.startsWith('--output=')) {
      const format = arg.split('=')[1] as OutputFormat;
      if (['env', 'json', 'shell'].includes(format)) {
        outputFormat = format;
      } else {
        console.error(`Invalid output format: ${format}`);
        process.exit(1);
      }
    } else if (arg.startsWith('--only=')) {
      only = arg.split('=')[1].split(',').map((s) => s.trim());
    }
  }

  return { outputFormat, only, help };
}

/**
 * Show help message
 */
function showHelp(): void {
  console.log(`
${colors.bold}VecteraAI Secrets Generator${colors.reset}

Generates cryptographically secure secrets for environment variables.

${colors.blue}Usage:${colors.reset}
  npx ts-node scripts/generate-secrets.ts [options]

${colors.blue}Options:${colors.reset}
  --output=env     Output as .env format (default)
  --output=json    Output as JSON object
  --output=shell   Output as shell export commands
  --only=VAR       Generate only specific variables (comma-separated)
  --help, -h       Show this help message

${colors.blue}Examples:${colors.reset}
  # Generate all secrets in .env format
  npx ts-node scripts/generate-secrets.ts

  # Generate only JWT secrets
  npx ts-node scripts/generate-secrets.ts --only=JWT_SECRET,JWT_REFRESH_SECRET

  # Output as JSON for programmatic use
  npx ts-node scripts/generate-secrets.ts --output=json

  # Output as shell exports
  npx ts-node scripts/generate-secrets.ts --output=shell >> .env

${colors.blue}Generated Secrets:${colors.reset}
`);

  const vars = getAutoGeneratableVars();
  for (const v of vars) {
    console.log(`  ${colors.green}${v.name}${colors.reset}`);
    console.log(`    ${colors.gray}${v.description}${colors.reset}`);
    console.log(`    Type: ${v.generateType}, Min Length: ${v.minLength || 'N/A'}`);
    console.log('');
  }
}

/**
 * Format output based on selected format
 */
function formatOutput(secrets: GeneratedSecret[], format: OutputFormat): string {
  switch (format) {
    case 'json':
      const obj: Record<string, string> = {};
      for (const s of secrets) {
        obj[s.name] = s.value;
      }
      return JSON.stringify(obj, null, 2);

    case 'shell':
      return secrets.map((s) => `export ${s.name}="${s.value}"`).join('\n');

    case 'env':
    default:
      const lines: string[] = [
        '# Generated VecteraAI Secrets',
        `# Generated at: ${new Date().toISOString()}`,
        '# IMPORTANT: Store these securely and never commit to version control!',
        '',
      ];

      for (const s of secrets) {
        lines.push(`# ${s.description}`);
        lines.push(`${s.name}=${s.value}`);
        lines.push('');
      }

      return lines.join('\n');
  }
}

/**
 * Main function
 */
function main(): void {
  const { outputFormat, only, help } = parseArgs();

  if (help) {
    showHelp();
    process.exit(0);
  }

  let varsToGenerate = getAutoGeneratableVars();

  // Filter by --only if specified
  if (only && only.length > 0) {
    varsToGenerate = varsToGenerate.filter((v) => only.includes(v.name));

    if (varsToGenerate.length === 0) {
      console.error(`${colors.yellow}Warning: No matching variables found for: ${only.join(', ')}${colors.reset}`);
      console.error(`${colors.gray}Available auto-generatable variables:${colors.reset}`);
      for (const v of getAutoGeneratableVars()) {
        console.error(`  - ${v.name}`);
      }
      process.exit(1);
    }
  }

  // Generate secrets
  const secrets: GeneratedSecret[] = [];

  for (const varDef of varsToGenerate) {
    secrets.push({
      name: varDef.name,
      value: generateSecret(varDef),
      description: varDef.description,
    });
  }

  // Output results
  const output = formatOutput(secrets, outputFormat);
  console.log(output);

  // Show summary (unless JSON output for piping)
  if (outputFormat !== 'json') {
    console.log(`${colors.gray}---${colors.reset}`);
    console.log(
      `${colors.green}Generated ${secrets.length} secret(s)${colors.reset}`,
    );
    console.log(
      `${colors.yellow}IMPORTANT: Store these securely and add to your environment!${colors.reset}`,
    );
  }
}

main();
