import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient, Prisma } from '@prisma/client';

/**
 * Prisma service for PostgreSQL persistence
 * Handles customer context storage with multi-tenant isolation
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: ['warn', 'error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Connected to PostgreSQL');
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Disconnected from PostgreSQL');
  }

  /**
   * Execute a transaction with retry logic
   * @param fn - Transaction function
   * @param maxRetries - Maximum retry attempts
   */
  async executeWithRetry<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    maxRetries = 3,
  ): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.$transaction(fn);
      } catch (error) {
        lastError = error as Error;
        if (this.isRetryableError(error)) {
          this.logger.warn(`Transaction attempt ${attempt} failed, retrying...`);
          await this.delay(100 * attempt);
          continue;
        }
        throw error;
      }
    }

    this.logger.error(`Transaction failed after ${maxRetries} attempts`);
    throw lastError;
  }

  /**
   * Check if error is retryable (deadlock, timeout, etc.)
   */
  private isRetryableError(error: unknown): boolean {
    if (
      error !== null &&
      typeof error === 'object' &&
      'code' in error &&
      typeof (error as { code: unknown }).code === 'string'
    ) {
      const code = (error as { code: string }).code;
      // P2034 = Transaction conflict
      // P2024 = Timed out
      return ['P2034', 'P2024'].includes(code);
    }
    return false;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
