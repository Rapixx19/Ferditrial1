/**
 * Testing utilities for api-gateway service tests.
 */

export {
  createMockFn,
  createMockPrismaModelDelegate,
  createMockPrismaService,
} from './mock-prisma.types.js';

export type {
  MockedFunction,
  MockedPrismaModelDelegate,
  MockedPrismaService,
} from './mock-prisma.types.js';
