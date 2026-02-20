import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HealthService } from './health.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { CacheService } from '../cache/cache.service.js';

const createMockPrisma = () => ({
  $queryRaw: jest.fn(),
});

const createMockCache = () => ({
  get: jest.fn(),
  set: jest.fn(),
  setWithExpiry: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
  keys: jest.fn(),
  sadd: jest.fn(),
  smembers: jest.fn(),
  srem: jest.fn(),
  expireSet: jest.fn(),
  delSet: jest.fn(),
  incr: jest.fn(),
  setNX: jest.fn().mockResolvedValue(true),
  isConnected: jest.fn().mockReturnValue(true),
  ping: jest.fn(),
});

const createMockConfig = (overrides: Record<string, unknown> = {}) => ({
  get: jest.fn((key: string, defaultValue?: unknown) => {
    const values: Record<string, unknown> = {
      CACHE_DRIVER: 'memory',
      ...overrides,
    };
    return values[key] ?? defaultValue;
  }),
});

describe('HealthService', () => {
  let service: HealthService;
  let prisma: ReturnType<typeof createMockPrisma>;
  let cache: ReturnType<typeof createMockCache>;

  beforeEach(async () => {
    prisma = createMockPrisma();
    cache = createMockCache();
    const config = createMockConfig();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthService,
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: cache },
        { provide: ConfigService, useValue: config },
      ],
    }).compile();

    service = module.get<HealthService>(HealthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getLiveness', () => {
    it('should return healthy status', () => {
      const result = service.getLiveness();

      expect(result.status).toBe('healthy');
      expect(result.service).toBe('api-gateway');
      expect(result.timestamp).toBeDefined();
      expect(result.uptime).toBeGreaterThanOrEqual(0);
    });

    it('should return a valid ISO timestamp', () => {
      const result = service.getLiveness();

      const parsed = new Date(result.timestamp);
      expect(parsed.toISOString()).toBe(result.timestamp);
    });
  });

  describe('getReadiness', () => {
    it('should return healthy when all components are healthy', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(true);

      const result = await service.getReadiness();

      expect(result.status).toBe('healthy');
      expect(result.components.database.status).toBe('healthy');
      expect(result.components.memory.status).toBe('healthy');
      expect(result.components.cache.status).toBe('healthy');
    });

    it('should return unhealthy when database is down', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('Connection refused'));
      cache.ping.mockResolvedValue(true);

      const result = await service.getReadiness();

      expect(result.status).toBe('unhealthy');
      expect(result.components.database.status).toBe('unhealthy');
    });

    it('should return database latency', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(true);

      const result = await service.getReadiness();

      expect(result.components.database.latency).toBeGreaterThanOrEqual(0);
    });

    it('should return cache latency and driver info', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(true);

      const result = await service.getReadiness();

      expect(result.components.cache.latency).toBeGreaterThanOrEqual(0);
      expect(result.components.cache.driver).toBe('memory');
    });

    it('should handle cache ping failure', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockRejectedValue(new Error('Cache error'));

      const result = await service.getReadiness();

      expect(result.components.cache.status).toBe('unhealthy');
    });

    it('should handle cache returning false from ping', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(false);

      const result = await service.getReadiness();

      expect(result.components.cache.status).toBe('unhealthy');
    });

    it('should return memory usage information', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(true);

      const result = await service.getReadiness();

      expect(result.components.memory.heapUsed).toMatch(/^\d+MB$/);
      expect(result.components.memory.heapTotal).toMatch(/^\d+MB$/);
    });

    it('should include uptime and timestamp', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(true);

      const result = await service.getReadiness();

      expect(result.uptime).toBeGreaterThanOrEqual(0);
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('getReadiness with Redis cache driver', () => {
    it('should mark overall as unhealthy when Redis cache is down', async () => {
      // Re-create service with redis cache driver
      const redisConfig = createMockConfig({ CACHE_DRIVER: 'redis' });
      cache = createMockCache();
      prisma = createMockPrisma();

      const module: TestingModule = await Test.createTestingModule({
        providers: [
          HealthService,
          { provide: PrismaService, useValue: prisma },
          { provide: CacheService, useValue: cache },
          { provide: ConfigService, useValue: redisConfig },
        ],
      }).compile();

      const redisService = module.get<HealthService>(HealthService);

      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(false);

      const result = await redisService.getReadiness();

      expect(result.status).toBe('unhealthy');
    });

    it('should remain healthy with memory cache driver when cache is down', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
      cache.ping.mockResolvedValue(false);

      const result = await service.getReadiness();

      // With memory driver, cache failure does not affect overall health
      // (the default driver in our mock is 'memory')
      expect(result.status).toBe('healthy');
    });
  });
});
