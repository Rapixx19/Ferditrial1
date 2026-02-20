import { Prisma } from '@prisma/client';

/**
 * Models that support soft delete functionality.
 * These models have `deletedAt` and `deletedBy` fields in the schema.
 */
export const SOFT_DELETE_MODELS = [
  'Customer',
  'Appointment',
  'Service',
  'Staff',
  'Location',
  'KnowledgeDocument',
  'MenuItem',
] as const;

export type SoftDeleteModel = (typeof SOFT_DELETE_MODELS)[number];

/**
 * Check if a model supports soft delete.
 */
export function isSoftDeleteModel(model: string): model is SoftDeleteModel {
  return SOFT_DELETE_MODELS.includes(model as SoftDeleteModel);
}

/**
 * Symbol to mark a query as including soft-deleted records.
 * Use this with Prisma's `include` or `where` to bypass soft-delete filtering.
 */
export const INCLUDE_DELETED = Symbol('includeDeleted');

/**
 * Interface for soft delete query options.
 */
export interface SoftDeleteQueryOptions {
  /** Include soft-deleted records in the query */
  includeDeleted?: boolean;
}

/**
 * Creates a Prisma middleware that automatically filters out soft-deleted records.
 *
 * This middleware intercepts `findMany`, `findFirst`, `findUnique`, and `count` operations
 * on models that support soft delete and adds a `deletedAt: null` filter unless
 * the query explicitly includes `includeDeleted: true` in the args.
 *
 * @example
 * ```typescript
 * // Normal query - soft-deleted records are filtered out
 * const customers = await prisma.customer.findMany({ where: { tenantId } });
 *
 * // Include soft-deleted records
 * const allCustomers = await prisma.customer.findMany({
 *   where: { tenantId },
 *   includeDeleted: true, // Custom flag processed by middleware
 * });
 * ```
 */
export function createSoftDeleteMiddleware(): Prisma.Middleware {
  return async (
    params: Prisma.MiddlewareParams,
    next: (params: Prisma.MiddlewareParams) => Promise<unknown>,
  ) => {
    // Only process soft-delete models
    if (!params.model || !isSoftDeleteModel(params.model)) {
      return next(params);
    }

    // Check if includeDeleted is set in args
    const includeDeleted = params.args?.includeDeleted === true;

    // Remove the custom flag before passing to Prisma
    if (params.args?.includeDeleted !== undefined) {
      delete params.args.includeDeleted;
    }

    // If including deleted records, skip the filter
    if (includeDeleted) {
      return next(params);
    }

    // Apply soft-delete filter for read operations
    const readOperations = [
      'findMany',
      'findFirst',
      'findUnique',
      'findFirstOrThrow',
      'findUniqueOrThrow',
      'count',
      'aggregate',
      'groupBy',
    ];

    if (readOperations.includes(params.action)) {
      // Add deletedAt: null filter
      params.args = params.args || {};
      params.args.where = params.args.where || {};

      // Don't override if deletedAt is explicitly specified
      if (params.args.where.deletedAt === undefined) {
        params.args.where.deletedAt = null;
      }
    }

    // For updateMany and deleteMany, also apply the filter by default
    if (['updateMany', 'deleteMany'].includes(params.action)) {
      params.args = params.args || {};
      params.args.where = params.args.where || {};

      if (params.args.where.deletedAt === undefined) {
        params.args.where.deletedAt = null;
      }
    }

    return next(params);
  };
}

/**
 * Helper function to build a where clause that includes soft-deleted records.
 * Use this when you need to explicitly query deleted records.
 *
 * @example
 * ```typescript
 * const deletedCustomers = await prisma.customer.findMany({
 *   where: withDeleted({ tenantId, deletedAt: { not: null } }),
 * });
 * ```
 */
export function withDeleted<T extends object>(where: T): T & { deletedAt?: unknown } {
  return {
    ...where,
    // Setting to undefined tells the middleware to not add the null filter
    deletedAt: (where as { deletedAt?: unknown }).deletedAt,
  };
}

/**
 * Helper function to build a where clause that only returns soft-deleted records.
 *
 * @example
 * ```typescript
 * const deletedCustomers = await prisma.customer.findMany({
 *   where: onlyDeleted({ tenantId }),
 * });
 * ```
 */
export function onlyDeleted<T extends object>(where: T): T & { deletedAt: { not: null } } {
  return {
    ...where,
    deletedAt: { not: null },
  };
}

/**
 * Soft delete data structure for updating a record.
 */
export interface SoftDeleteData {
  deletedAt: Date;
  deletedBy: string | null;
}

/**
 * Creates the data object for soft-deleting a record.
 *
 * @param deletedBy - Optional UUID of the user performing the deletion
 * @returns Data object to use in a Prisma update
 */
export function createSoftDeleteData(deletedBy?: string): SoftDeleteData {
  return {
    deletedAt: new Date(),
    deletedBy: deletedBy || null,
  };
}

/**
 * Creates the data object for restoring a soft-deleted record.
 *
 * @returns Data object to use in a Prisma update
 */
export function createRestoreData(): { deletedAt: null; deletedBy: null } {
  return {
    deletedAt: null,
    deletedBy: null,
  };
}
