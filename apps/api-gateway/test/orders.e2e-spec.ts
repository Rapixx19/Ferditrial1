import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

/**
 * E2E tests for Orders API
 *
 * Tests cover:
 * - Order CRUD operations
 * - Status transitions
 * - Validation rules
 * - Authorization checks
 */
describe('Orders (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authToken: string;
  let testTenantId: string;
  let testOrderId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);

    // Set up test tenant and authentication
    // In a real test, you would create a test tenant and user here
    testTenantId = 'test-tenant-id';
    authToken = 'Bearer test-jwt-token';
  });

  afterAll(async () => {
    // Clean up test data
    if (testOrderId) {
      await prisma.order.deleteMany({ where: { id: testOrderId } });
    }
    await app.close();
  });

  describe('POST /orders', () => {
    it('should create a new order', async () => {
      const createOrderDto = {
        customerId: 'test-customer-id',
        items: [
          { productId: 'prod-1', quantity: 2, price: 10.0 },
          { productId: 'prod-2', quantity: 1, price: 25.0 },
        ],
        totalAmount: 45.0,
        notes: 'Test order',
      };

      const response = await request(app.getHttpServer())
        .post('/orders')
        .set('Authorization', authToken)
        .send(createOrderDto)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.status).toBe('pending');
      expect(response.body.totalAmount).toBe(45.0);

      testOrderId = response.body.id;
    });

    it('should reject order with invalid total amount', async () => {
      const invalidOrder = {
        customerId: 'test-customer-id',
        items: [{ productId: 'prod-1', quantity: 1, price: 10.0 }],
        totalAmount: -5.0, // Invalid negative amount
      };

      await request(app.getHttpServer())
        .post('/orders')
        .set('Authorization', authToken)
        .send(invalidOrder)
        .expect(400);
    });

    it('should reject order without authentication', async () => {
      await request(app.getHttpServer())
        .post('/orders')
        .send({ customerId: 'test', items: [], totalAmount: 0 })
        .expect(401);
    });
  });

  describe('GET /orders', () => {
    it('should return list of orders for tenant', async () => {
      const response = await request(app.getHttpServer())
        .get('/orders')
        .set('Authorization', authToken)
        .expect(200);

      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body).toHaveProperty('total');
    });

    it('should support pagination', async () => {
      const response = await request(app.getHttpServer())
        .get('/orders?page=1&limit=10')
        .set('Authorization', authToken)
        .expect(200);

      expect(response.body.data.length).toBeLessThanOrEqual(10);
    });

    it('should filter by status', async () => {
      const response = await request(app.getHttpServer())
        .get('/orders?status=pending')
        .set('Authorization', authToken)
        .expect(200);

      response.body.data.forEach((order: { status: string }) => {
        expect(order.status).toBe('pending');
      });
    });
  });

  describe('GET /orders/:id', () => {
    it('should return a specific order', async () => {
      if (!testOrderId) {
        return; // Skip if no test order was created
      }

      const response = await request(app.getHttpServer())
        .get(`/orders/${testOrderId}`)
        .set('Authorization', authToken)
        .expect(200);

      expect(response.body.id).toBe(testOrderId);
    });

    it('should return 404 for non-existent order', async () => {
      await request(app.getHttpServer())
        .get('/orders/non-existent-id')
        .set('Authorization', authToken)
        .expect(404);
    });
  });

  describe('PATCH /orders/:id/status', () => {
    it('should update order status', async () => {
      if (!testOrderId) {
        return;
      }

      const response = await request(app.getHttpServer())
        .patch(`/orders/${testOrderId}/status`)
        .set('Authorization', authToken)
        .send({ status: 'confirmed' })
        .expect(200);

      expect(response.body.status).toBe('confirmed');
    });

    it('should reject invalid status transitions', async () => {
      if (!testOrderId) {
        return;
      }

      // Try to transition from 'confirmed' directly to 'delivered' (skipping 'preparing')
      await request(app.getHttpServer())
        .patch(`/orders/${testOrderId}/status`)
        .set('Authorization', authToken)
        .send({ status: 'delivered' })
        .expect(400);
    });

    it('should reject invalid status value', async () => {
      if (!testOrderId) {
        return;
      }

      await request(app.getHttpServer())
        .patch(`/orders/${testOrderId}/status`)
        .set('Authorization', authToken)
        .send({ status: 'invalid_status' })
        .expect(400);
    });
  });

  describe('DELETE /orders/:id', () => {
    it('should delete (cancel) an order', async () => {
      // Create a new order to delete
      const createResponse = await request(app.getHttpServer())
        .post('/orders')
        .set('Authorization', authToken)
        .send({
          customerId: 'test-customer-id',
          items: [{ productId: 'prod-1', quantity: 1, price: 10.0 }],
          totalAmount: 10.0,
        })
        .expect(201);

      const orderId = createResponse.body.id;

      await request(app.getHttpServer())
        .delete(`/orders/${orderId}`)
        .set('Authorization', authToken)
        .expect(200);

      // Verify it's soft deleted or marked as cancelled
      const getResponse = await request(app.getHttpServer())
        .get(`/orders/${orderId}`)
        .set('Authorization', authToken);

      expect(['cancelled', 404].includes(getResponse.body.status || getResponse.status)).toBe(true);
    });
  });
});
