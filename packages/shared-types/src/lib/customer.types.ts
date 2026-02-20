// =============================================================================
// CUSTOMER
// =============================================================================

export interface Customer {
  id: string;
  tenantId: string;
  phone: string | null;
  email: string | null;
  name: string | null;
  languagePreference: string;
  preferences: Record<string, unknown>;
  tags: string[];
  vip: boolean;
  blacklisted: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface CustomerNote {
  id: string;
  content: string;
  createdAt: string;
  createdBy: string;
}

export interface CustomerFilters {
  page?: number;
  limit?: number;
  search?: string;
  tags?: string[];
  vip?: boolean;
  blacklisted?: boolean;
  includeDeleted?: boolean;
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface CreateCustomerInput {
  name?: string;
  phone?: string;
  email?: string;
  languagePreference?: string;
  tags?: string[];
  vip?: boolean;
  preferences?: Record<string, unknown>;
}

export interface UpdateCustomerInput extends Partial<CreateCustomerInput> {}

// =============================================================================
// SEGMENTATION
// =============================================================================

export type SegmentType = 'static' | 'dynamic';

export interface CustomerSegment {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  type: SegmentType;
  criteria: Record<string, unknown> | null;
  memberCount: number;
  active: boolean;
  lastRefreshedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSegmentInput {
  name: string;
  description?: string;
  type: SegmentType;
  criteria?: Record<string, unknown>;
}

export interface UpdateSegmentInput extends Partial<CreateSegmentInput> {
  active?: boolean;
}
