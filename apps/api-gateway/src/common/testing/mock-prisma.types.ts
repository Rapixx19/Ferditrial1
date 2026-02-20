/**
 * Type definitions for mocked Prisma services in tests.
 *
 * This module provides proper type definitions for Prisma mock objects
 * that include Jest mock methods like mockResolvedValue, mockRejectedValue, etc.
 */

// Reference Jest types - these are available in test context
/// <reference types="jest" />

/**
 * A Jest mock function that can be configured with mock implementations.
 * This is the type for individual Prisma methods when mocked.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MockedFunction<T = any> = jest.Mock<Promise<T>, any[]> & {
  mockResolvedValue: (value: T) => MockedFunction<T>;
  mockResolvedValueOnce: (value: T) => MockedFunction<T>;
  mockRejectedValue: (error: Error | string) => MockedFunction<T>;
  mockRejectedValueOnce: (error: Error | string) => MockedFunction<T>;
  mockImplementation: (fn: (...args: unknown[]) => Promise<T>) => MockedFunction<T>;
  mockImplementationOnce: (fn: (...args: unknown[]) => Promise<T>) => MockedFunction<T>;
};

/**
 * Creates a properly typed mock function for Prisma methods.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createMockFn<T = any>(): MockedFunction<T> {
  return jest.fn() as MockedFunction<T>;
}

/**
 * Mock type for Prisma model delegates (e.g., prisma.user, prisma.appointment).
 * Includes commonly used Prisma methods with proper Jest mock typing.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface MockedPrismaModelDelegate<T = any> {
  findUnique: MockedFunction<T | null>;
  findUniqueOrThrow: MockedFunction<T>;
  findFirst: MockedFunction<T | null>;
  findFirstOrThrow: MockedFunction<T>;
  findMany: MockedFunction<T[]>;
  create: MockedFunction<T>;
  createMany: MockedFunction<{ count: number }>;
  update: MockedFunction<T>;
  updateMany: MockedFunction<{ count: number }>;
  upsert: MockedFunction<T>;
  delete: MockedFunction<T>;
  deleteMany: MockedFunction<{ count: number }>;
  count: MockedFunction<number>;
  aggregate: MockedFunction<unknown>;
  groupBy: MockedFunction<unknown[]>;
}

/**
 * Creates a mock Prisma model delegate with all common methods pre-configured as Jest mocks.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createMockPrismaModelDelegate<T = any>(): MockedPrismaModelDelegate<T> {
  return {
    findUnique: createMockFn<T | null>(),
    findUniqueOrThrow: createMockFn<T>(),
    findFirst: createMockFn<T | null>(),
    findFirstOrThrow: createMockFn<T>(),
    findMany: createMockFn<T[]>(),
    create: createMockFn<T>(),
    createMany: createMockFn<{ count: number }>(),
    update: createMockFn<T>(),
    updateMany: createMockFn<{ count: number }>(),
    upsert: createMockFn<T>(),
    delete: createMockFn<T>(),
    deleteMany: createMockFn<{ count: number }>(),
    count: createMockFn<number>(),
    aggregate: createMockFn<unknown>(),
    groupBy: createMockFn<unknown[]>(),
  };
}

/**
 * Mock type for the complete PrismaService with all model delegates.
 * Add new models here as needed for your tests.
 */
export interface MockedPrismaService {
  // Core models
  tenant: MockedPrismaModelDelegate;
  user: MockedPrismaModelDelegate;
  customer: MockedPrismaModelDelegate;
  customerContext: MockedPrismaModelDelegate;

  // Business models
  appointment: MockedPrismaModelDelegate;
  service: MockedPrismaModelDelegate;
  staff: MockedPrismaModelDelegate;
  location: MockedPrismaModelDelegate;

  // Communication models
  call: MockedPrismaModelDelegate;
  message: MockedPrismaModelDelegate;
  interaction: MockedPrismaModelDelegate;

  // Integration models
  calendarConnection: MockedPrismaModelDelegate;
  calendarIntegration: MockedPrismaModelDelegate;
  crmConnection: MockedPrismaModelDelegate;

  // Lead/Pipeline models
  lead: MockedPrismaModelDelegate;
  pipeline: MockedPrismaModelDelegate;
  pipelineStage: MockedPrismaModelDelegate;

  // Segment models
  customerSegment: MockedPrismaModelDelegate;
  customerSegmentMembership: MockedPrismaModelDelegate;

  // Lead activity
  leadActivity: MockedPrismaModelDelegate;

  // Knowledge models
  industry: MockedPrismaModelDelegate;
  industryKnowledge: MockedPrismaModelDelegate;
  knowledgeDocument: MockedPrismaModelDelegate;

  // Other models
  webhookConfig: MockedPrismaModelDelegate;
  phoneNumber: MockedPrismaModelDelegate;
  phoneNumberPool: MockedPrismaModelDelegate;
  archivedPhoneNumber: MockedPrismaModelDelegate;
  archivedConversation: MockedPrismaModelDelegate;
  segment: MockedPrismaModelDelegate;
  segmentRule: MockedPrismaModelDelegate;
  auditLog: MockedPrismaModelDelegate;
  billingSubscription: MockedPrismaModelDelegate;
  usageRecord: MockedPrismaModelDelegate;

  // Prisma client methods
  $transaction: MockedFunction<unknown>;
  $queryRaw: MockedFunction<unknown>;
  $queryRawUnsafe: MockedFunction<unknown>;
  $executeRaw: MockedFunction<number>;
  $executeRawUnsafe: MockedFunction<number>;
  $connect: MockedFunction<void>;
  $disconnect: MockedFunction<void>;
}

/**
 * Creates a complete mocked PrismaService with all models pre-configured.
 * Use this in your test's beforeEach to get a fully typed mock.
 *
 * @example
 * ```typescript
 * let prismaService: MockedPrismaService;
 *
 * beforeEach(async () => {
 *   prismaService = createMockPrismaService();
 *
 *   const module = await Test.createTestingModule({
 *     providers: [
 *       MyService,
 *       { provide: PrismaService, useValue: prismaService },
 *     ],
 *   }).compile();
 * });
 *
 * it('should work', async () => {
 *   prismaService.user.findUnique.mockResolvedValue({ id: '1', name: 'Test' });
 *   // ... test code
 * });
 * ```
 */
export function createMockPrismaService(): MockedPrismaService {
  return {
    // Core models
    tenant: createMockPrismaModelDelegate(),
    user: createMockPrismaModelDelegate(),
    customer: createMockPrismaModelDelegate(),
    customerContext: createMockPrismaModelDelegate(),

    // Business models
    appointment: createMockPrismaModelDelegate(),
    service: createMockPrismaModelDelegate(),
    staff: createMockPrismaModelDelegate(),
    location: createMockPrismaModelDelegate(),

    // Communication models
    call: createMockPrismaModelDelegate(),
    message: createMockPrismaModelDelegate(),
    interaction: createMockPrismaModelDelegate(),

    // Integration models
    calendarConnection: createMockPrismaModelDelegate(),
    calendarIntegration: createMockPrismaModelDelegate(),
    crmConnection: createMockPrismaModelDelegate(),

    // Lead/Pipeline models
    lead: createMockPrismaModelDelegate(),
    pipeline: createMockPrismaModelDelegate(),
    pipelineStage: createMockPrismaModelDelegate(),

    // Segment models
    customerSegment: createMockPrismaModelDelegate(),
    customerSegmentMembership: createMockPrismaModelDelegate(),

    // Lead activity
    leadActivity: createMockPrismaModelDelegate(),

    // Knowledge models
    industry: createMockPrismaModelDelegate(),
    industryKnowledge: createMockPrismaModelDelegate(),
    knowledgeDocument: createMockPrismaModelDelegate(),

    // Other models
    webhookConfig: createMockPrismaModelDelegate(),
    phoneNumber: createMockPrismaModelDelegate(),
    phoneNumberPool: createMockPrismaModelDelegate(),
    archivedPhoneNumber: createMockPrismaModelDelegate(),
    archivedConversation: createMockPrismaModelDelegate(),
    segment: createMockPrismaModelDelegate(),
    segmentRule: createMockPrismaModelDelegate(),
    auditLog: createMockPrismaModelDelegate(),
    billingSubscription: createMockPrismaModelDelegate(),
    usageRecord: createMockPrismaModelDelegate(),

    // Prisma client methods
    $transaction: createMockFn<unknown>(),
    $queryRaw: createMockFn<unknown>(),
    $queryRawUnsafe: createMockFn<unknown>(),
    $executeRaw: createMockFn<number>(),
    $executeRawUnsafe: createMockFn<number>(),
    $connect: createMockFn<void>(),
    $disconnect: createMockFn<void>(),
  };
}
