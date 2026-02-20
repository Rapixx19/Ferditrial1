import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';

/**
 * E2E tests for Tasks API
 *
 * Tests cover:
 * - Task CRUD operations
 * - Auto-assignment functionality
 * - Workload queries
 * - Status transitions
 */
describe('Tasks (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authToken: string;
  let testTenantId: string;
  let testTaskId: string;
  let testStaffId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);

    // Set up test tenant and authentication
    testTenantId = 'test-tenant-id';
    testStaffId = 'test-staff-id';
    authToken = 'Bearer test-jwt-token';
  });

  afterAll(async () => {
    // Clean up test data
    if (testTaskId) {
      await prisma.task.deleteMany({ where: { id: testTaskId } });
    }
    await app.close();
  });

  describe('POST /tasks', () => {
    it('should create a new task', async () => {
      const createTaskDto = {
        title: 'Test Task',
        description: 'A test task for E2E testing',
        type: 'follow_up',
        priority: 'medium',
        dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // Tomorrow
      };

      const response = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', authToken)
        .send(createTaskDto)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.title).toBe('Test Task');
      expect(response.body.status).toBe('pending');
      expect(response.body.priority).toBe('medium');

      testTaskId = response.body.id;
    });

    it('should create task with auto-assignment', async () => {
      const createTaskDto = {
        title: 'Auto-assigned Task',
        type: 'callback',
        priority: 'high',
        autoAssign: true,
        assignmentStrategy: 'least_busy',
      };

      const response = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', authToken)
        .send(createTaskDto)
        .expect(201);

      // If staff are available, task should be assigned
      // Otherwise, it remains unassigned
      expect(response.body).toHaveProperty('id');
      if (response.body.assignedStaffId) {
        expect(typeof response.body.assignedStaffId).toBe('string');
      }

      // Clean up
      await prisma.task.delete({ where: { id: response.body.id } });
    });

    it('should reject task with invalid priority', async () => {
      await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', authToken)
        .send({
          title: 'Invalid Task',
          type: 'follow_up',
          priority: 'invalid_priority',
        })
        .expect(400);
    });

    it('should reject task without title', async () => {
      await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', authToken)
        .send({
          type: 'follow_up',
          priority: 'medium',
        })
        .expect(400);
    });
  });

  describe('GET /tasks', () => {
    it('should return list of tasks', async () => {
      const response = await request(app.getHttpServer())
        .get('/tasks')
        .set('Authorization', authToken)
        .expect(200);

      expect(Array.isArray(response.body.data || response.body)).toBe(true);
    });

    it('should filter by status', async () => {
      const response = await request(app.getHttpServer())
        .get('/tasks?status=pending')
        .set('Authorization', authToken)
        .expect(200);

      const tasks = response.body.data || response.body;
      tasks.forEach((task: { status: string }) => {
        expect(task.status).toBe('pending');
      });
    });

    it('should filter by priority', async () => {
      const response = await request(app.getHttpServer())
        .get('/tasks?priority=high')
        .set('Authorization', authToken)
        .expect(200);

      const tasks = response.body.data || response.body;
      tasks.forEach((task: { priority: string }) => {
        expect(task.priority).toBe('high');
      });
    });

    it('should filter by assigned staff', async () => {
      const response = await request(app.getHttpServer())
        .get(`/tasks?assignedStaffId=${testStaffId}`)
        .set('Authorization', authToken)
        .expect(200);

      const tasks = response.body.data || response.body;
      tasks.forEach((task: { assignedStaffId: string }) => {
        expect(task.assignedStaffId).toBe(testStaffId);
      });
    });

    it('should sort by due date', async () => {
      const response = await request(app.getHttpServer())
        .get('/tasks?sortBy=dueAt&sortOrder=asc')
        .set('Authorization', authToken)
        .expect(200);

      const tasks = response.body.data || response.body;
      if (tasks.length >= 2) {
        const dates = tasks.map((t: { dueAt: string }) => new Date(t.dueAt).getTime());
        for (let i = 1; i < dates.length; i++) {
          if (dates[i] && dates[i - 1]) {
            expect(dates[i]).toBeGreaterThanOrEqual(dates[i - 1]);
          }
        }
      }
    });
  });

  describe('GET /tasks/:id', () => {
    it('should return a specific task', async () => {
      if (!testTaskId) return;

      const response = await request(app.getHttpServer())
        .get(`/tasks/${testTaskId}`)
        .set('Authorization', authToken)
        .expect(200);

      expect(response.body.id).toBe(testTaskId);
    });

    it('should return 404 for non-existent task', async () => {
      await request(app.getHttpServer())
        .get('/tasks/00000000-0000-0000-0000-000000000000')
        .set('Authorization', authToken)
        .expect(404);
    });
  });

  describe('PATCH /tasks/:id', () => {
    it('should update task details', async () => {
      if (!testTaskId) return;

      const response = await request(app.getHttpServer())
        .patch(`/tasks/${testTaskId}`)
        .set('Authorization', authToken)
        .send({
          title: 'Updated Task Title',
          priority: 'high',
        })
        .expect(200);

      expect(response.body.title).toBe('Updated Task Title');
      expect(response.body.priority).toBe('high');
    });

    it('should update task status', async () => {
      if (!testTaskId) return;

      const response = await request(app.getHttpServer())
        .patch(`/tasks/${testTaskId}`)
        .set('Authorization', authToken)
        .send({ status: 'in_progress' })
        .expect(200);

      expect(response.body.status).toBe('in_progress');
    });

    it('should assign task to staff', async () => {
      if (!testTaskId) return;

      const response = await request(app.getHttpServer())
        .patch(`/tasks/${testTaskId}`)
        .set('Authorization', authToken)
        .send({ assignedStaffId: testStaffId })
        .expect(200);

      expect(response.body.assignedStaffId).toBe(testStaffId);
    });
  });

  describe('POST /tasks/:id/complete', () => {
    it('should complete a task', async () => {
      if (!testTaskId) return;

      // First ensure task is in_progress
      await request(app.getHttpServer())
        .patch(`/tasks/${testTaskId}`)
        .set('Authorization', authToken)
        .send({ status: 'in_progress' });

      const response = await request(app.getHttpServer())
        .post(`/tasks/${testTaskId}/complete`)
        .set('Authorization', authToken)
        .expect(200);

      expect(response.body.status).toBe('completed');
      expect(response.body.completedAt).toBeDefined();
    });
  });

  describe('GET /tasks/workload', () => {
    it('should return staff workload summary', async () => {
      const response = await request(app.getHttpServer())
        .get('/tasks/workload')
        .set('Authorization', authToken)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      response.body.forEach(
        (staff: {
          staffId: string;
          pendingTasks: number;
          inProgressTasks: number;
        }) => {
          expect(staff).toHaveProperty('staffId');
          expect(staff).toHaveProperty('pendingTasks');
          expect(staff).toHaveProperty('inProgressTasks');
          expect(typeof staff.pendingTasks).toBe('number');
          expect(typeof staff.inProgressTasks).toBe('number');
        },
      );
    });
  });

  describe('POST /tasks/auto-assign', () => {
    it('should auto-assign a task using least_busy strategy', async () => {
      const response = await request(app.getHttpServer())
        .post('/tasks/auto-assign')
        .set('Authorization', authToken)
        .send({
          taskType: 'follow_up',
          priority: 'medium',
          strategy: 'least_busy',
        })
        .expect(200);

      // May return null if no staff available
      if (response.body) {
        expect(response.body).toHaveProperty('staffId');
        expect(response.body).toHaveProperty('reason');
      }
    });

    it('should auto-assign using skill_based strategy', async () => {
      const response = await request(app.getHttpServer())
        .post('/tasks/auto-assign')
        .set('Authorization', authToken)
        .send({
          taskType: 'callback',
          priority: 'high',
          strategy: 'skill_based',
        })
        .expect(200);

      if (response.body) {
        expect(response.body).toHaveProperty('staffId');
      }
    });
  });

  describe('DELETE /tasks/:id', () => {
    it('should delete a task', async () => {
      // Create a task to delete
      const createResponse = await request(app.getHttpServer())
        .post('/tasks')
        .set('Authorization', authToken)
        .send({
          title: 'Task to Delete',
          type: 'follow_up',
          priority: 'low',
        })
        .expect(201);

      const taskId = createResponse.body.id;

      await request(app.getHttpServer())
        .delete(`/tasks/${taskId}`)
        .set('Authorization', authToken)
        .expect(200);

      // Verify task is deleted
      await request(app.getHttpServer())
        .get(`/tasks/${taskId}`)
        .set('Authorization', authToken)
        .expect(404);
    });
  });
});
