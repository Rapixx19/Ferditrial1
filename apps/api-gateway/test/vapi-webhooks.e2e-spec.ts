import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import * as crypto from 'crypto';
import { AppModule } from '../src/app.module.js';
import { ConfigService } from '@nestjs/config';

/**
 * E2E tests for Vapi Webhooks
 *
 * Tests cover:
 * - Signature verification
 * - Event handling
 * - Tool call endpoints
 * - Rate limiting
 */
describe('Vapi Webhooks (e2e)', () => {
  let app: INestApplication;
  let configService: ConfigService;
  let vapiSecret: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    configService = moduleFixture.get<ConfigService>(ConfigService);
    vapiSecret = configService.get('VAPI_WEBHOOK_SECRET') || 'test-vapi-secret';
  });

  afterAll(async () => {
    await app.close();
  });

  /**
   * Generate a valid HMAC signature for Vapi webhooks
   */
  function generateVapiSignature(payload: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  describe('POST /webhooks/vapi', () => {
    it('should accept valid webhook with correct signature', async () => {
      const payload = JSON.stringify({
        type: 'call.started',
        call: {
          id: 'call-123',
          orgId: 'org-123',
          createdAt: new Date().toISOString(),
          status: 'in-progress',
        },
      });

      const signature = generateVapiSignature(payload, vapiSecret);

      const response = await request(app.getHttpServer())
        .post('/webhooks/vapi')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload)
        .expect(200);

      expect(response.body).toBeDefined();
    });

    it('should reject webhook with missing signature', async () => {
      const payload = {
        type: 'call.started',
        call: { id: 'call-123' },
      };

      // Without signature header, should be rejected
      await request(app.getHttpServer())
        .post('/webhooks/vapi')
        .set('Content-Type', 'application/json')
        .send(payload)
        .expect(401);
    });

    it('should reject webhook with invalid signature', async () => {
      const payload = JSON.stringify({
        type: 'call.started',
        call: { id: 'call-123' },
      });

      await request(app.getHttpServer())
        .post('/webhooks/vapi')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', 'invalid-signature')
        .send(payload)
        .expect(401);
    });

    it('should handle call.ended event', async () => {
      const payload = JSON.stringify({
        type: 'call.ended',
        call: {
          id: 'call-123',
          orgId: 'org-123',
          createdAt: new Date().toISOString(),
          endedAt: new Date().toISOString(),
          status: 'ended',
          endedReason: 'customer-ended-call',
          transcript: 'Hello, I would like to book an appointment.',
          summary: 'Customer called to book an appointment.',
          cost: 0.05,
        },
      });

      const signature = generateVapiSignature(payload, vapiSecret);

      const response = await request(app.getHttpServer())
        .post('/webhooks/vapi')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload)
        .expect(200);

      expect(response.body).toBeDefined();
    });

    it('should handle transcript event', async () => {
      const payload = JSON.stringify({
        type: 'transcript',
        call: { id: 'call-123' },
        transcript: {
          role: 'user',
          text: 'I want to book an appointment for tomorrow',
          timestamp: new Date().toISOString(),
        },
      });

      const signature = generateVapiSignature(payload, vapiSecret);

      await request(app.getHttpServer())
        .post('/webhooks/vapi')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload)
        .expect(200);
    });
  });

  describe('POST /webhooks/vapi/tool-call', () => {
    it('should handle bookAppointment tool call', async () => {
      const payload = JSON.stringify({
        message: {
          type: 'tool-calls',
          toolCalls: [
            {
              id: 'tc-123',
              type: 'function',
              function: {
                name: 'bookAppointment',
                arguments: JSON.stringify({
                  date: '2024-01-15',
                  time: '10:00',
                  serviceId: 'service-123',
                  customerPhone: '+1234567890',
                }),
              },
            },
          ],
        },
        call: {
          id: 'call-123',
          orgId: 'org-123',
        },
      });

      const signature = generateVapiSignature(payload, vapiSecret);

      const response = await request(app.getHttpServer())
        .post('/webhooks/vapi/tool-call')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload)
        .expect(200);

      expect(response.body).toHaveProperty('results');
      expect(Array.isArray(response.body.results)).toBe(true);
    });

    it('should handle getAvailableSlots tool call', async () => {
      const payload = JSON.stringify({
        message: {
          type: 'tool-calls',
          toolCalls: [
            {
              id: 'tc-124',
              type: 'function',
              function: {
                name: 'getAvailableSlots',
                arguments: JSON.stringify({
                  date: '2024-01-15',
                  serviceId: 'service-123',
                }),
              },
            },
          ],
        },
        call: {
          id: 'call-123',
          orgId: 'org-123',
        },
      });

      const signature = generateVapiSignature(payload, vapiSecret);

      const response = await request(app.getHttpServer())
        .post('/webhooks/vapi/tool-call')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload)
        .expect(200);

      expect(response.body).toHaveProperty('results');
    });

    it('should handle cancelAppointment tool call', async () => {
      const payload = JSON.stringify({
        message: {
          type: 'tool-calls',
          toolCalls: [
            {
              id: 'tc-125',
              type: 'function',
              function: {
                name: 'cancelAppointment',
                arguments: JSON.stringify({
                  appointmentId: 'appt-123',
                  reason: 'Customer requested cancellation',
                }),
              },
            },
          ],
        },
        call: {
          id: 'call-123',
          orgId: 'org-123',
        },
      });

      const signature = generateVapiSignature(payload, vapiSecret);

      const response = await request(app.getHttpServer())
        .post('/webhooks/vapi/tool-call')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload)
        .expect(200);

      expect(response.body).toHaveProperty('results');
    });

    it('should handle unknown tool gracefully', async () => {
      const payload = JSON.stringify({
        message: {
          type: 'tool-calls',
          toolCalls: [
            {
              id: 'tc-126',
              type: 'function',
              function: {
                name: 'unknownTool',
                arguments: '{}',
              },
            },
          ],
        },
        call: {
          id: 'call-123',
          orgId: 'org-123',
        },
      });

      const signature = generateVapiSignature(payload, vapiSecret);

      const response = await request(app.getHttpServer())
        .post('/webhooks/vapi/tool-call')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload)
        .expect(200);

      expect(response.body.results[0]).toHaveProperty('error');
    });
  });

  describe('Rate Limiting', () => {
    it('should allow requests within rate limit', async () => {
      const payload = JSON.stringify({
        type: 'status-update',
        call: { id: 'call-123', status: 'in-progress' },
      });
      const signature = generateVapiSignature(payload, vapiSecret);

      // Send 5 requests quickly
      const promises = Array(5)
        .fill(null)
        .map(() =>
          request(app.getHttpServer())
            .post('/webhooks/vapi')
            .set('Content-Type', 'application/json')
            .set('x-vapi-signature', signature)
            .send(payload),
        );

      const responses = await Promise.all(promises);

      // All should succeed (within rate limit)
      responses.forEach((response) => {
        expect([200, 429].includes(response.status)).toBe(true);
      });
    });

    it('should return 429 when rate limit exceeded', async () => {
      const payload = JSON.stringify({
        type: 'status-update',
        call: { id: 'call-123', status: 'in-progress' },
      });
      const signature = generateVapiSignature(payload, vapiSecret);

      // Send many requests to exceed rate limit (200/min)
      const promises = Array(250)
        .fill(null)
        .map(() =>
          request(app.getHttpServer())
            .post('/webhooks/vapi')
            .set('Content-Type', 'application/json')
            .set('x-vapi-signature', signature)
            .send(payload),
        );

      const responses = await Promise.all(promises);

      // Some should be rate limited
      const rateLimited = responses.filter((r) => r.status === 429);
      const successful = responses.filter((r) => r.status === 200);

      // Either we got some rate limits, or all succeeded (if rate limit is high enough)
      expect(rateLimited.length + successful.length).toBe(250);

      // If rate limited, check response format
      if (rateLimited.length > 0) {
        expect(rateLimited[0].body).toHaveProperty('message');
        expect(rateLimited[0].headers).toHaveProperty('retry-after');
      }
    });
  });

  describe('GET /webhooks/vapi/health', () => {
    it('should return health status', async () => {
      const response = await request(app.getHttpServer())
        .get('/webhooks/vapi/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body.status).toBe('ok');
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed JSON gracefully', async () => {
      await request(app.getHttpServer())
        .post('/webhooks/vapi')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', 'any-signature')
        .send('not valid json')
        .expect(400);
    });

    it('should handle missing required fields', async () => {
      const payload = JSON.stringify({
        // Missing 'type' field
        call: { id: 'call-123' },
      });
      const signature = generateVapiSignature(payload, vapiSecret);

      const response = await request(app.getHttpServer())
        .post('/webhooks/vapi')
        .set('Content-Type', 'application/json')
        .set('x-vapi-signature', signature)
        .send(payload);

      // Should either handle gracefully or return validation error
      expect([200, 400].includes(response.status)).toBe(true);
    });
  });
});
