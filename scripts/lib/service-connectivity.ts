/**
 * VecteraAI Service Connectivity Checks
 *
 * Functions to verify connectivity to external services.
 */

import { createClient } from 'redis';

export interface ConnectivityResult {
  service: string;
  connected: boolean;
  latencyMs?: number;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Verify OpenAI API connectivity
 * Endpoint: GET https://api.openai.com/v1/models
 */
export async function verifyOpenAIConnection(): Promise<ConnectivityResult> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return {
      service: 'OpenAI',
      connected: false,
      message: 'OPENAI_API_KEY not configured',
    };
  }

  const startTime = Date.now();

  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    const latencyMs = Date.now() - startTime;

    if (response.ok) {
      const data = await response.json();
      const modelCount = data.data?.length || 0;

      return {
        service: 'OpenAI',
        connected: true,
        latencyMs,
        message: `Connected successfully (${modelCount} models available)`,
        details: { modelCount },
      };
    } else {
      const errorText = await response.text();
      return {
        service: 'OpenAI',
        connected: false,
        latencyMs,
        message: `API error: ${response.status} - ${errorText.substring(0, 100)}`,
      };
    }
  } catch (error) {
    return {
      service: 'OpenAI',
      connected: false,
      message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Verify Vapi API connectivity
 * Endpoint: GET https://api.vapi.ai/call (requires auth)
 */
export async function verifyVapiConnection(): Promise<ConnectivityResult> {
  const apiKey = process.env.VAPI_API_KEY;

  if (!apiKey) {
    return {
      service: 'Vapi',
      connected: false,
      message: 'VAPI_API_KEY not configured',
    };
  }

  const startTime = Date.now();

  try {
    // Use the calls endpoint to verify API access
    const response = await fetch('https://api.vapi.ai/call?limit=1', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    const latencyMs = Date.now() - startTime;

    if (response.ok) {
      return {
        service: 'Vapi',
        connected: true,
        latencyMs,
        message: 'Connected successfully',
      };
    } else if (response.status === 401) {
      return {
        service: 'Vapi',
        connected: false,
        latencyMs,
        message: 'Invalid API key (401 Unauthorized)',
      };
    } else {
      const errorText = await response.text();
      return {
        service: 'Vapi',
        connected: false,
        latencyMs,
        message: `API error: ${response.status} - ${errorText.substring(0, 100)}`,
      };
    }
  } catch (error) {
    return {
      service: 'Vapi',
      connected: false,
      message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Verify Twilio API connectivity
 * Endpoint: GET https://api.twilio.com/2010-04-01/Accounts/{SID}.json
 */
export async function verifyTwilioConnection(): Promise<ConnectivityResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) {
    return {
      service: 'Twilio',
      connected: false,
      message: 'TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN not configured',
    };
  }

  const startTime = Date.now();

  try {
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}.json`,
      {
        method: 'GET',
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        },
      },
    );

    const latencyMs = Date.now() - startTime;

    if (response.ok) {
      const data = await response.json();
      return {
        service: 'Twilio',
        connected: true,
        latencyMs,
        message: `Connected successfully (Account: ${data.friendly_name || accountSid})`,
        details: {
          status: data.status,
          type: data.type,
        },
      };
    } else if (response.status === 401) {
      return {
        service: 'Twilio',
        connected: false,
        latencyMs,
        message: 'Invalid credentials (401 Unauthorized)',
      };
    } else {
      const errorText = await response.text();
      return {
        service: 'Twilio',
        connected: false,
        latencyMs,
        message: `API error: ${response.status} - ${errorText.substring(0, 100)}`,
      };
    }
  } catch (error) {
    return {
      service: 'Twilio',
      connected: false,
      message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Verify Redis connectivity
 * Command: PING
 */
export async function verifyRedisConnection(): Promise<ConnectivityResult> {
  const redisUrl = process.env.REDIS_URL;
  const redisHost = process.env.REDIS_HOST;
  const redisPort = process.env.REDIS_PORT || '6379';
  const redisPassword = process.env.REDIS_PASSWORD;

  // Build connection URL
  let connectionUrl: string;
  if (redisUrl) {
    connectionUrl = redisUrl;
  } else if (redisHost) {
    const auth = redisPassword ? `:${redisPassword}@` : '';
    connectionUrl = `redis://${auth}${redisHost}:${redisPort}`;
  } else {
    return {
      service: 'Redis',
      connected: false,
      message: 'REDIS_URL or REDIS_HOST not configured',
    };
  }

  const startTime = Date.now();

  try {
    const client = createClient({ url: connectionUrl });

    // Set a timeout for connection
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Connection timeout')), 5000);
    });

    await Promise.race([client.connect(), timeoutPromise]);

    const pingResult = await client.ping();
    const latencyMs = Date.now() - startTime;

    // Get server info
    const info = await client.info('server');
    const infoStr = typeof info === 'string' ? info : String(info);
    const versionMatch = infoStr.match(/redis_version:(\S+)/);
    const version = versionMatch ? versionMatch[1] : 'unknown';

    await client.disconnect();

    return {
      service: 'Redis',
      connected: pingResult === 'PONG',
      latencyMs,
      message: `Connected successfully (Redis ${version})`,
      details: { version },
    };
  } catch (error) {
    return {
      service: 'Redis',
      connected: false,
      message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Verify Resend email API connectivity
 */
export async function verifyResendConnection(): Promise<ConnectivityResult> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    return {
      service: 'Resend',
      connected: false,
      message: 'RESEND_API_KEY not configured',
    };
  }

  const startTime = Date.now();

  try {
    // Use the domains endpoint to verify API access
    const response = await fetch('https://api.resend.com/domains', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    const latencyMs = Date.now() - startTime;

    if (response.ok) {
      const data = await response.json();
      const domainCount = data.data?.length || 0;

      return {
        service: 'Resend',
        connected: true,
        latencyMs,
        message: `Connected successfully (${domainCount} domain(s) configured)`,
        details: { domainCount },
      };
    } else if (response.status === 401) {
      return {
        service: 'Resend',
        connected: false,
        latencyMs,
        message: 'Invalid API key (401 Unauthorized)',
      };
    } else {
      const errorText = await response.text();
      return {
        service: 'Resend',
        connected: false,
        latencyMs,
        message: `API error: ${response.status} - ${errorText.substring(0, 100)}`,
      };
    }
  } catch (error) {
    return {
      service: 'Resend',
      connected: false,
      message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Verify Sentry integration
 */
export async function verifySentryIntegration(): Promise<ConnectivityResult> {
  const dsn = process.env.SENTRY_DSN;

  if (!dsn) {
    return {
      service: 'Sentry',
      connected: false,
      message: 'SENTRY_DSN not configured',
    };
  }

  try {
    // Parse DSN to validate format
    const url = new URL(dsn);

    if (!url.hostname.includes('sentry')) {
      return {
        service: 'Sentry',
        connected: false,
        message: 'Invalid DSN format (hostname should contain sentry)',
      };
    }

    // Extract project ID from path
    const projectId = url.pathname.replace('/', '');
    if (!projectId) {
      return {
        service: 'Sentry',
        connected: false,
        message: 'Invalid DSN format (missing project ID)',
      };
    }

    return {
      service: 'Sentry',
      connected: true,
      message: `DSN configured (Project ID: ${projectId})`,
      details: {
        host: url.hostname,
        projectId,
      },
    };
  } catch {
    return {
      service: 'Sentry',
      connected: false,
      message: 'Invalid DSN format',
    };
  }
}

/**
 * Verify health endpoint connectivity
 */
export async function verifyHealthEndpoint(
  baseUrl: string,
  endpoint: string = '/health',
): Promise<ConnectivityResult> {
  const startTime = Date.now();

  try {
    const url = new URL(endpoint, baseUrl).toString();
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    const latencyMs = Date.now() - startTime;

    if (response.ok) {
      const data = await response.json();
      return {
        service: `Health (${baseUrl})`,
        connected: true,
        latencyMs,
        message: `Healthy (status: ${data.status || 'ok'})`,
        details: data,
      };
    } else {
      return {
        service: `Health (${baseUrl})`,
        connected: false,
        latencyMs,
        message: `Unhealthy (HTTP ${response.status})`,
      };
    }
  } catch (error) {
    return {
      service: `Health (${baseUrl})`,
      connected: false,
      message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Run all connectivity checks
 */
export async function runAllConnectivityChecks(): Promise<ConnectivityResult[]> {
  const checks = [
    verifyOpenAIConnection(),
    verifyVapiConnection(),
    verifyTwilioConnection(),
    verifyRedisConnection(),
    verifyResendConnection(),
    verifySentryIntegration(),
  ];

  // Add health endpoint checks if URLs are configured
  const apiBaseUrl = process.env.API_BASE_URL;
  if (apiBaseUrl) {
    checks.push(verifyHealthEndpoint(apiBaseUrl, '/health'));
    checks.push(verifyHealthEndpoint(apiBaseUrl, '/health/ready'));
  }

  return Promise.all(checks);
}
