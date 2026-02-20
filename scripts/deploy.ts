#!/usr/bin/env npx ts-node

/**
 * VecteraAI Deployment Orchestrator
 *
 * Guides through the complete deployment sequence for VecteraAI platform.
 *
 * Usage:
 *   npx ts-node scripts/deploy.ts --step=1     # Run specific step
 *   npx ts-node scripts/deploy.ts --check      # Run pre-deployment checks only
 *   npx ts-node scripts/deploy.ts --verify     # Run post-deployment verification only
 *   npx ts-node scripts/deploy.ts --help       # Show help
 *
 * Deployment Sequence:
 *   1. Pre-deployment checks
 *   2. Database migrations
 *   3. Build all services
 *   4. Deploy services (manual step - instructions provided)
 *   5. Post-deployment verification
 */

import { execSync } from 'child_process';
import * as readline from 'readline';

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
};

interface DeploymentStep {
  number: number;
  name: string;
  description: string;
  action: () => Promise<{ success: boolean; message: string }>;
  manual?: boolean;
}

const log = {
  pass: (msg: string) => console.log(`${colors.green}[PASS]${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  fail: (msg: string) => console.log(`${colors.red}[FAIL]${colors.reset} ${msg}`),
  info: (msg: string) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  step: (num: number, msg: string) =>
    console.log(`\n${colors.cyan}${colors.bold}Step ${num}: ${msg}${colors.reset}`),
  cmd: (cmd: string) => console.log(`${colors.dim}> ${cmd}${colors.reset}`),
};

function runCommand(
  command: string,
  options: { silent?: boolean } = {},
): { success: boolean; output: string } {
  if (!options.silent) {
    log.cmd(command);
  }

  try {
    const output = execSync(command, {
      encoding: 'utf8',
      stdio: options.silent ? 'pipe' : 'inherit',
    });
    return { success: true, output: output || '' };
  } catch (error) {
    return {
      success: false,
      output: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

async function askQuestion(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function waitForEnter(message: string = 'Press Enter to continue...'): Promise<void> {
  await askQuestion(`\n${colors.yellow}${message}${colors.reset}`);
}

// ============================================================================
// DEPLOYMENT STEPS
// ============================================================================

const steps: DeploymentStep[] = [
  {
    number: 1,
    name: 'Pre-Deployment Checks',
    description: 'Verify environment, dependencies, and configuration',
    action: async () => {
      console.log('\nRunning pre-deployment checks...\n');
      const result = runCommand('npx ts-node scripts/pre-deploy.ts --production', { silent: true });

      if (!result.success) {
        // Run again with visible output
        runCommand('npx ts-node scripts/pre-deploy.ts --production');
      }

      return {
        success: result.success,
        message: result.success
          ? 'All pre-deployment checks passed'
          : 'Pre-deployment checks failed - see above for details',
      };
    },
  },
  {
    number: 2,
    name: 'Database Migrations',
    description: 'Apply pending database migrations',
    action: async () => {
      console.log('\nApplying database migrations...\n');

      // Check if DATABASE_URL is set
      if (!process.env.DATABASE_URL) {
        return {
          success: false,
          message: 'DATABASE_URL environment variable is not set',
        };
      }

      // Run migration status first
      log.info('Checking migration status...');
      const statusResult = runCommand(
        'npx prisma migrate status --schema=packages/database/prisma/schema.prisma',
        { silent: true },
      );

      if (statusResult.output.includes('Database schema is up to date')) {
        return {
          success: true,
          message: 'Database schema is already up to date',
        };
      }

      // Apply migrations
      const result = runCommand(
        'npx prisma migrate deploy --schema=packages/database/prisma/schema.prisma',
      );

      if (result.success) {
        // Generate Prisma client
        log.info('Generating Prisma client...');
        runCommand('npx prisma generate --schema=packages/database/prisma/schema.prisma');
      }

      return {
        success: result.success,
        message: result.success
          ? 'Database migrations applied successfully'
          : 'Migration failed - check output above',
      };
    },
  },
  {
    number: 3,
    name: 'Seed Database',
    description: 'Seed industry templates and token tiers (skips demo data in production)',
    action: async () => {
      console.log('\nSeeding database (production mode - skips demo data)...\n');

      // Ensure SKIP_DEMO_SEED is set
      process.env.SKIP_DEMO_SEED = 'true';

      const result = runCommand('npm run db:seed');

      return {
        success: result.success,
        message: result.success
          ? 'Database seeded successfully (demo data skipped)'
          : 'Seeding failed - check output above',
      };
    },
  },
  {
    number: 4,
    name: 'Build Services',
    description: 'Build all services for production',
    action: async () => {
      console.log('\nBuilding all services...\n');

      const result = runCommand('npx nx run-many -t build --all');

      return {
        success: result.success,
        message: result.success
          ? 'All services built successfully'
          : 'Build failed - check output above',
      };
    },
  },
  {
    number: 5,
    name: 'Deploy Services',
    description: 'Deploy services to Railway/Vercel',
    manual: true,
    action: async () => {
      console.log(`
${colors.bold}Manual Deployment Instructions${colors.reset}

Deploy services in this order:

${colors.cyan}1. API Gateway (Railway)${colors.reset}
   railway link
   railway up
   Verify: curl https://api.yourdomain.com/health

${colors.cyan}2. Knowledge Service (Railway)${colors.reset}
   cd apps/knowledge-service
   railway up
   Verify: curl https://knowledge.yourdomain.com/health

${colors.cyan}3. Context Service (Railway)${colors.reset}
   cd apps/context-service
   railway up
   Verify: curl https://context.yourdomain.com/health

${colors.cyan}4. Business Dashboard (Vercel)${colors.reset}
   cd apps/business-dashboard
   vercel --prod
   Verify: Open https://app.yourdomain.com

${colors.cyan}5. Admin Dashboard (Vercel)${colors.reset}
   cd apps/admin-dashboard
   vercel --prod
   Verify: Open https://admin.yourdomain.com

${colors.yellow}Note: Wait for each service to be healthy before deploying the next.${colors.reset}
`);

      await waitForEnter('Press Enter when all services are deployed...');

      return {
        success: true,
        message: 'Deployment instructions provided',
      };
    },
  },
  {
    number: 6,
    name: 'Post-Deployment Verification',
    description: 'Verify all services are healthy',
    action: async () => {
      console.log('\nRunning post-deployment verification...\n');

      const result = runCommand('npx ts-node scripts/post-deploy.ts', { silent: true });

      if (!result.success) {
        // Run again with visible output
        runCommand('npx ts-node scripts/post-deploy.ts');
      }

      return {
        success: result.success,
        message: result.success
          ? 'All post-deployment checks passed'
          : 'Post-deployment verification failed - see above for details',
      };
    },
  },
  {
    number: 7,
    name: 'Smoke Tests',
    description: 'Run basic functionality tests',
    manual: true,
    action: async () => {
      console.log(`
${colors.bold}Manual Smoke Test Checklist${colors.reset}

Please verify the following manually:

${colors.cyan}Authentication:${colors.reset}
  [ ] Can register a new user
  [ ] Email verification works
  [ ] Can log in with new user
  [ ] Can reset password

${colors.cyan}Core Features:${colors.reset}
  [ ] Can create a new tenant (admin)
  [ ] Can access business dashboard
  [ ] Can view/edit settings
  [ ] Can access knowledge base

${colors.cyan}Voice Features (if enabled):${colors.reset}
  [ ] Vapi integration responds
  [ ] Test call connects
  [ ] Voice AI responds correctly

${colors.cyan}Monitoring:${colors.reset}
  [ ] Prometheus scraping metrics
  [ ] Grafana dashboards loading
  [ ] Sentry receiving errors (test with /health/test-error)
`);

      await waitForEnter('Press Enter when smoke tests are complete...');

      return {
        success: true,
        message: 'Smoke test checklist provided',
      };
    },
  },
];

// ============================================================================
// MAIN
// ============================================================================

function showHelp(): void {
  console.log(`
${colors.bold}VecteraAI Deployment Orchestrator${colors.reset}

Guides through the complete deployment sequence.

${colors.blue}Usage:${colors.reset}
  npx ts-node scripts/deploy.ts [options]

${colors.blue}Options:${colors.reset}
  --step=N          Run specific step (1-${steps.length})
  --from=N          Start from step N
  --check           Run pre-deployment checks only
  --verify          Run post-deployment verification only
  --help            Show this help

${colors.blue}Deployment Steps:${colors.reset}
${steps.map((s) => `  ${s.number}. ${s.name}${s.manual ? ' (manual)' : ''}`).join('\n')}

${colors.blue}Environment Variables:${colors.reset}
  DATABASE_URL      PostgreSQL connection string
  API_BASE_URL      API Gateway URL (for verification)
  FRONTEND_URL      Business Dashboard URL (for verification)

${colors.blue}Examples:${colors.reset}
  # Full deployment
  npx ts-node scripts/deploy.ts

  # Run only pre-deployment checks
  npx ts-node scripts/deploy.ts --check

  # Start from database migration step
  npx ts-node scripts/deploy.ts --from=2

  # Run only post-deployment verification
  npx ts-node scripts/deploy.ts --verify
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // Parse arguments
  let specificStep: number | null = null;
  let fromStep: number = 1;
  let checkOnly = false;
  let verifyOnly = false;

  for (const arg of args) {
    if (arg === '--help' || arg === '-h') {
      showHelp();
      process.exit(0);
    } else if (arg === '--check') {
      checkOnly = true;
    } else if (arg === '--verify') {
      verifyOnly = true;
    } else if (arg.startsWith('--step=')) {
      specificStep = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--from=')) {
      fromStep = parseInt(arg.split('=')[1], 10);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log(`${colors.bold}VecteraAI Deployment Orchestrator${colors.reset}`);
  console.log('='.repeat(60));
  console.log(`Time: ${new Date().toISOString()}`);

  // Handle special modes
  if (checkOnly) {
    const step = steps.find((s) => s.number === 1)!;
    log.step(step.number, step.name);
    const result = await step.action();
    console.log(result.success ? log.pass(result.message) : log.fail(result.message));
    process.exit(result.success ? 0 : 1);
  }

  if (verifyOnly) {
    const step = steps.find((s) => s.number === 6)!;
    log.step(step.number, step.name);
    const result = await step.action();
    console.log(result.success ? log.pass(result.message) : log.fail(result.message));
    process.exit(result.success ? 0 : 1);
  }

  // Run specific step
  if (specificStep !== null) {
    const step = steps.find((s) => s.number === specificStep);
    if (!step) {
      console.error(`${colors.red}Invalid step number: ${specificStep}${colors.reset}`);
      process.exit(1);
    }

    log.step(step.number, step.name);
    console.log(`${colors.dim}${step.description}${colors.reset}`);

    const result = await step.action();
    if (result.success) {
      log.pass(result.message);
    } else {
      log.fail(result.message);
      process.exit(1);
    }
    process.exit(0);
  }

  // Run all steps starting from fromStep
  const stepsToRun = steps.filter((s) => s.number >= fromStep);

  console.log(`\nRunning steps ${fromStep}-${steps.length}...\n`);

  for (const step of stepsToRun) {
    log.step(step.number, step.name);
    console.log(`${colors.dim}${step.description}${colors.reset}`);

    const result = await step.action();

    if (result.success) {
      log.pass(result.message);
    } else {
      log.fail(result.message);

      // Ask if user wants to continue
      const answer = await askQuestion(
        `\n${colors.yellow}Continue anyway? (y/n): ${colors.reset}`,
      );

      if (answer.toLowerCase() !== 'y') {
        console.log(`\n${colors.red}Deployment aborted at step ${step.number}${colors.reset}`);
        process.exit(1);
      }
    }
  }

  // Final summary
  console.log('\n' + '='.repeat(60));
  console.log(`${colors.green}${colors.bold}Deployment Complete!${colors.reset}`);
  console.log('='.repeat(60));
  console.log(`
${colors.cyan}Next Steps:${colors.reset}
  1. Monitor Sentry for any errors
  2. Check Grafana dashboards
  3. Verify alerts are firing correctly
  4. Test critical user flows

${colors.cyan}Useful Commands:${colors.reset}
  npm run verify:all          - Full verification
  npm run verify:services     - Check external services
  ./scripts/verify-deployment.sh - Quick health check
`);
}

main().catch((error) => {
  console.error(`${colors.red}Unexpected error:${colors.reset}`, error);
  process.exit(1);
});
