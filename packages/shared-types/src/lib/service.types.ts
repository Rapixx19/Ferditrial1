// =============================================================================
// SERVICES
// =============================================================================

export interface Service {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  price: number | null;
  category: string | null;
  requiresStaff: boolean;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  active: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateServiceInput {
  name: string;
  description?: string;
  durationMinutes: number;
  price?: number;
  category?: string;
  requiresStaff?: boolean;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
}

export interface UpdateServiceInput extends Partial<CreateServiceInput> {
  active?: boolean;
}

// =============================================================================
// STAFF
// =============================================================================

export interface Staff {
  id: string;
  tenantId: string;
  locationId: string | null;
  userId: string | null;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  specialties: string[];
  availabilityRules: Record<string, unknown>;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStaffInput {
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  locationId?: string;
  specialties?: string[];
}

export interface UpdateStaffInput extends Partial<CreateStaffInput> {
  active?: boolean;
  availabilityRules?: Record<string, unknown>;
}

// =============================================================================
// LOCATIONS
// =============================================================================

export interface Location {
  id: string;
  tenantId: string;
  name: string;
  address: string | null;
  phoneNumber: string | null;
  timezone: string | null;
  settings: Record<string, unknown>;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLocationInput {
  name: string;
  address?: string;
  phoneNumber?: string;
  timezone?: string;
}

export interface UpdateLocationInput extends Partial<CreateLocationInput> {
  active?: boolean;
  settings?: Record<string, unknown>;
}
