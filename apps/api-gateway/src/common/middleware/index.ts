/**
 * Common middleware barrel export
 */

export {
  SOFT_DELETE_MODELS,
  isSoftDeleteModel,
  INCLUDE_DELETED,
  createSoftDeleteMiddleware,
  withDeleted,
  onlyDeleted,
  createSoftDeleteData,
  createRestoreData,
} from './soft-delete.middleware.js';

export type {
  SoftDeleteModel,
  SoftDeleteQueryOptions,
  SoftDeleteData,
} from './soft-delete.middleware.js';
