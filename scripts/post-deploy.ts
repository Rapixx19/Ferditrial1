#!/usr/bin/env npx ts-node

/**
 * VecteraAI Post-Deployment Verification
 *
 * Run this script after deployment to verify all services are healthy.
 *
 * Usage:
 *   npx ts-node scripts/post-deploy.ts
 *   npx ts-node scripts/post-deploy.ts --api-url=https://api.example.com
 *   npx ts-node scripts/post-deploy.ts --ci
 *
 * Options:
 *   --api-url=URL          API Gateway URL (default: from API_BASE_URL env)
 *   --frontend-url=URL     Business Dashboard URL (default: from FRONTEND_URL env)
 *   --admin-url=URL        Admin Dashboard URL (default: from ADMIN_DASHBOARD_URL env)
 *   --ci                   CI mode - minimal output
 *   --timeout=MS           Request timeout in milliseconds (default: 10000)
 */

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

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  latencyMs?: number;
  details?: Record<string, unknown>;
}

interface ParsedArgs {
  apiUrl: string;
  frontendUrl: string;
  adminUrl: string;
  ci: boolean;
  timeout: number;
}

const log = {
  pass: (msg: string) => console.log(`${colors.green}[PASS]${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}[WARN]${colors.reset} ${msg}`),
  fail: (msg: string) => console.log(`${colors.red}[FAIL]${colors.reset} ${msg}`),
  info: (msg: string) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
  header: (msg: string) =>
    console.log(`\n${colors.cyan}${colors.bold}>>> ${msg}${colors.reset}`),
};

function parseArgs(): ParsedArgs {
  const args = process.argv.slice(2);
  const result: ParsedArgs = {
    apiUrl: process.env.API_BASE_URL || 'http://localhost:3001',
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
    adminUrl: process.env.ADMIN_DASHBOARD_URL || 'http://localhost:3004',
    ci: false,
    timeout: 10000,
  };

  for (const arg of args) {
    if (arg === '--ci') {
      result.ci = true;
    } else if (arg.startsWith('--api-url=')) {
      result.apiUrl = arg.split('=')[1];
    } else if (arg.startsWith('--frontend-url=')) {
      result.frontendUrl = arg.split('=')[1];
    } else if (arg.startsWith('--admin-url=')) {
      result.adminUrl = arg.split('=')[1];
    } else if (arg.startsWith('--timeout=')) {
      result.timeout = parseInt(arg.split('=')[1], 10);
    }
  }

  return result;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeout: number,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function testEndpoint(
  name: string,
  url: string,
  options: {
    method?: string;
    expectedStatus?: number[];
    timeout: number;
    checkJson?: boolean;
  },
): Promise<TestResult> {
  const startTime = Date.now();
  const method = options.method || 'GET';
  const expectedStatus = options.expectedStatus || [200];

  try {
    const response = await fetchWithTimeout(
      url,
      { method },
      options.timeout,
    );

    const latencyMs = Date.now() - startTime;
    const status = response.status;

    if (expectedStatus.includes(status)) {
      let details: Record<string, unknown> = { status };

      if (options.checkJson) {
        try {
          const json = await response.json();
          details = { ...details, ...json };
        } catch {
          // Not JSON, that's ok
        }
      }

      return {
        name,
        passed: true,
        message: `OK (${status}) - ${latencyMs}ms`,
        latencyMs,
        details,
      };
    }

    return {
      name,
      passed: false,
      message: `Unexpected status ${status} (expected ${expectedStatus.join('/')})`,
      latencyMs,
    };
  } catch (error) {
    const latencyMs = Date.now() - startTime;
    const message =
      error instanceof Error
        ? error.name === 'AbortError'
          ? `Timeout after ${options.timeout}ms`
          : error.message
        : 'Unknown error';

    return {
      name,
      passed: false,
      message,
      latencyMs,
    };
  }
}

async function runTests(args: ParsedArgs): Promise<TestResult[]> {
  const results: TestResult[] = [];

  // ========================================
  // 1. API GATEWAY HEALTH
  // ========================================
  if (!args.ci) {
    log.header('API Gateway Health');
  }

  // Basic health check
  const healthResult = await testEndpoint(
    'API Health Endpoint',
    `${args.apiUrl}/health`,
    { timeout: args.timeout, checkJson: true },
  );
  results.push(healthResult);

  if (!args.ci) {
    if (healthResult.passed) {
      log.pass(`${healthResult.name}: ${healthResult.message}`);
    } else {
      log.fail(`${healthResult.name}: ${healthResult.message}`);
    }
  }

  // Readiness check
  const readyResult = await testEndpoint(
    'API Readiness Endpoint',
    `${args.apiUrl}/health/ready`,
    { timeout: args.timeout, checkJson: true },
  );
  results.push(readyResult);

  if (!args.ci) {
    if (readyResult.passed) {
      log.pass(`${readyResult.name}: ${readyResult.message}`);
    } else {
      log.fail(`${readyResult.name}: ${readyResult.message}`);
    }
  }

  // Metrics endpoint
  const metricsResult = await testEndpoint(
    'API Metrics Endpoint',
    `${args.apiUrl}/metrics`,
    { timeout: args.timeout },
  );
  results.push(metricsResult);

  if (!args.ci) {
    if (metricsResult.passed) {
      log.pass(`${metricsResult.name}: ${metricsResult.message}`);
    } else {
      log.warn(`${metricsResult.name}: ${metricsResult.message}`);
    }
  }

  // ========================================
  // 2. API ENDPOINTS
  // ========================================
  if (!args.ci) {
    log.header('API Endpoints');
  }

  // Auth endpoint (should return 400/401 for empty request)
  const authResult = await testEndpoint(
    'Auth Login Endpoint',
    `${args.apiUrl}/api/auth/login`,
    { method: 'POST', expectedStatus: [400, 401, 422], timeout: args.timeout },
  );
  results.push(authResult);

  if (!args.ci) {
    if (authResult.passed) {
      log.pass(`${authResult.name}: ${authResult.message}`);
    } else {
      log.fail(`${authResult.name}: ${authResult.message}`);
    }
  }

  // Vapi webhook endpoint
  const vapiResult = await testEndpoint(
    'Vapi Webhook Endpoint',
    `${args.apiUrl}/api/vapi/webhook`,
    { method: 'POST', expectedStatus: [200, 400, 401, 403], timeout: args.timeout },
  );
  results.push(vapiResult);

  if (!args.ci) {
    if (vapiResult.passed) {
      log.pass(`${vapiResult.name}: ${vapiResult.message}`);
    } else {
      log.fail(`${vapiResult.name}: ${vapiResult.message}`);
    }
  }

  // ========================================
  // 3. SWAGGER (should be disabled in production)
  // ========================================
  if (!args.ci) {
    log.header('Security Checks');
  }

  const swaggerResult = await testEndpoint(
    'Swagger API Docs',
    `${args.apiUrl}/api/docs`,
    { expectedStatus: [404], timeout: args.timeout },
  );

  // Invert the result - 404 is expected in production
  const swaggerDisabled = swaggerResult.passed;
  results.push({
    name: 'Swagger Disabled in Production',
    passed: swaggerDisabled,
    message: swaggerDisabled
      ? 'Swagger is disabled (404 as expected)'
      : 'Swagger is ENABLED - security risk in production!',
    latencyMs: swaggerResult.latencyMs,
  });

  if (!args.ci) {
    if (swaggerDisabled) {
      log.pass('Swagger Disabled: Yes (404 as expected)');
    } else {
      log.warn('Swagger Disabled: No - consider disabling in production');
    }
  }

  // ========================================
  // 4. FRONTEND HEALTH
  // ========================================
  if (!args.ci) {
    log.header('Frontend Services');
  }

  // Business Dashboard
  const businessDashResult = await testEndpoint(
    'Business Dashboard',
    args.frontendUrl,
    { timeout: args.timeout },
  );
  results.push(businessDashResult);

  if (!args.ci) {
    if (businessDashResult.passed) {
      log.pass(`${businessDashResult.name}: ${businessDashResult.message}`);
    } else {
      log.fail(`${businessDashResult.name}: ${businessDashResult.message}`);
    }
  }

  // Admin Dashboard
  const adminDashResult = await testEndpoint(
    'Admin Dashboard',
    args.adminUrl,
    { timeout: args.timeout },
  );
  results.push(adminDashResult);

  if (!args.ci) {
    if (adminDashResult.passed) {
      log.pass(`${adminDashResult.name}: ${adminDashResult.message}`);
    } else {
      log.warn(`${adminDashResult.name}: ${adminDashResult.message}`);
    }
  }

  // ========================================
  // 5. CORS CHECK (if API and frontend are on different domains)
  // ========================================
  if (!args.ci) {
    log.header('CORS Configuration');
  }

  try {
    const corsResponse = await fetchWithTimeout(
      `${args.apiUrl}/health`,
      {
        method: 'GET',
        headers: {
          Origin: args.frontendUrl,
        },
      },
      args.timeout,
    );

    const corsHeader = corsResponse.headers.get('access-control-allow-origin');
    const corsOk = corsHeader === args.frontendUrl || corsHeader === '*';

    results.push({
      name: 'CORS Configuration',
      passed: corsOk,
      message: corsOk
        ? `CORS allows ${args.frontendUrl}`
        : `CORS header: ${corsHeader || 'not set'}`,
    });

    if (!args.ci) {
      if (corsOk) {
        log.pass(`CORS allows frontend origin`);
      } else {
        log.warn(`CORS may not allow frontend: ${corsHeader || 'no header'}`);
      }
    }
  } catch (error) {
    results.push({
      name: 'CORS Configuration',
      passed: false,
      message: `Could not check: ${error instanceof Error ? error.message : 'Unknown error'}`,
    });

    if (!args.ci) {
      log.warn('CORS: Could not verify');
    }
  }

  return results;
}

async function main(): Promise<void> {
  const args = parseArgs();

  if (!args.ci) {
    console.log('\n' + '='.repeat(60));
    console.log(`${colors.bold}VecteraAI Post-Deployment Verification${colors.reset}`);
    console.log('='.repeat(60));
    console.log(`API URL:      ${args.apiUrl}`);
    console.log(`Frontend URL: ${args.frontendUrl}`);
    console.log(`Admin URL:    ${args.adminUrl}`);
    console.log(`Timeout:      ${args.timeout}ms`);
    console.log(`Time:         ${new Date().toISOString()}`);
  }

  const results = await runTests(args);

  // Summary
  const passed = results.filter((r) => r.passed);
  const failed = results.filter((r) => !r.passed);

  // Calculate average latency
  const latencies = results.filter((r) => r.latencyMs).map((r) => r.latencyMs!);
  const avgLatency = latencies.length > 0
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : 0;

  if (!args.ci) {
    log.header('SUMMARY');

    console.log(`\nTotal tests: ${results.length}`);
    console.log(`${colors.green}Passed: ${passed.length}${colors.reset}`);
    console.log(`${colors.red}Failed: ${failed.length}${colors.reset}`);
    console.log(`Average latency: ${avgLatency}ms`);

    if (failed.length > 0) {
      console.log(`\n${colors.red}${colors.bold}Failed Tests:${colors.reset}`);
      for (const test of failed) {
        console.log(`  ${colors.red}-${colors.reset} ${test.name}: ${test.message}`);
      }
    }

    console.log('');

    if (failed.length === 0) {
      console.log(`${colors.green}${colors.bold}All post-deployment checks passed!${colors.reset}`);
      console.log(`${colors.green}Deployment is healthy.${colors.reset}`);
    } else {
      console.log(`${colors.red}${colors.bold}Some post-deployment checks FAILED${colors.reset}`);
      console.log(`${colors.red}Please investigate the issues above.${colors.reset}`);
    }
  } else {
    // CI mode
    console.log(`\n${failed.length === 0 ? 'PASS' : 'FAIL'}: ${passed.length}/${results.length} tests passed (avg ${avgLatency}ms)`);

    if (failed.length > 0) {
      console.log('\nFailed:');
      for (const test of failed) {
        console.log(`  - ${test.name}: ${test.message}`);
      }
    }
  }

  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(`${colors.red}Unexpected error:${colors.reset}`, error);
  process.exit(1);
});
