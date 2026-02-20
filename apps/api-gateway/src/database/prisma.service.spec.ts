import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from './prisma.service.js';

// Mock PrismaClient to prevent actual database connection
jest.mock('@prisma/client', () => {
  return {
    PrismaClient: class MockPrismaClient {
      $use = jest.fn();
      $connect = jest.fn().mockResolvedValue(undefined);
      $disconnect = jest.fn().mockResolvedValue(undefined);
      $queryRaw = jest.fn();

      constructor(_opts?: unknown) {
        // Constructor accepts options
      }
    },
  };
});

// Mock soft-delete middleware
jest.mock('../common/middleware/soft-delete.middleware.js', () => ({
  createSoftDeleteMiddleware: jest.fn().mockReturnValue(jest.fn()),
}));

describe('PrismaService', () => {
  let service: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile();

    service = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should call $connect', async () => {
      await service.onModuleInit();

      expect(service.$connect).toHaveBeenCalled();
    });
  });

  describe('onModuleDestroy', () => {
    it('should call $disconnect', async () => {
      await service.onModuleDestroy();

      expect(service.$disconnect).toHaveBeenCalled();
    });
  });

  describe('executeWithRetry', () => {
    it('should return result on first successful attempt', async () => {
      const operation = jest.fn().mockResolvedValue('success');

      const result = await service.executeWithRetry(operation);

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should retry on retryable error and succeed on second attempt', async () => {
      const retryableError = Object.assign(new Error('Transaction failed'), {
        code: 'P2034',
      });
      const operation = jest
        .fn()
        .mockRejectedValueOnce(retryableError)
        .mockResolvedValueOnce('success');

      const result = await service.executeWithRetry(operation, 3);

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should throw after max retries exhausted', async () => {
      const retryableError = Object.assign(new Error('Timeout'), {
        code: 'P2024',
      });
      const operation = jest.fn().mockRejectedValue(retryableError);

      await expect(service.executeWithRetry(operation, 2)).rejects.toThrow(
        'Timeout',
      );
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should not retry on non-retryable error', async () => {
      const nonRetryableError = Object.assign(new Error('Unique constraint'), {
        code: 'P2002',
      });
      const operation = jest.fn().mockRejectedValue(nonRetryableError);

      await expect(service.executeWithRetry(operation, 3)).rejects.toThrow(
        'Unique constraint',
      );
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should not retry on errors without code', async () => {
      const genericError = new Error('Something went wrong');
      const operation = jest.fn().mockRejectedValue(genericError);

      await expect(service.executeWithRetry(operation, 3)).rejects.toThrow(
        'Something went wrong',
      );
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should use default maxRetries of 3', async () => {
      const retryableError = Object.assign(new Error('Transaction failed'), {
        code: 'P2034',
      });
      const operation = jest.fn().mockRejectedValue(retryableError);

      await expect(service.executeWithRetry(operation)).rejects.toThrow(
        'Transaction failed',
      );
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should retry on P2024 error code', async () => {
      const timeoutError = Object.assign(new Error('Connection pool timeout'), {
        code: 'P2024',
      });
      const operation = jest
        .fn()
        .mockRejectedValueOnce(timeoutError)
        .mockResolvedValueOnce('recovered');

      const result = await service.executeWithRetry(operation, 3);

      expect(result).toBe('recovered');
      expect(operation).toHaveBeenCalledTimes(2);
    });
  });

  describe('constructor', () => {
    it('should register soft delete middleware', () => {
      expect(service.$use).toHaveBeenCalled();
    });
  });
});
