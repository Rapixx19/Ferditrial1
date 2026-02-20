// RBAC Role types
export type PlatformRole =
  | 'platform_owner'
  | 'admin_support'
  | 'admin_operations'
  | 'admin_finance'
  | 'admin_technical';

export type TenantRole =
  | 'business_owner'
  | 'staff_manager'
  | 'staff_receptionist'
  | 'staff_sales'
  | 'staff_viewer';

// Legacy roles for backward compatibility
export type LegacyRole = 'platform_admin' | 'business_staff';

export type UserRole = PlatformRole | TenantRole | LegacyRole;

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  tenantId: string | null;
  active: boolean;
  mfaEnabled?: boolean;
  lastLogin?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  subdomain: string | null;
  industryId: string | null;
  subscriptionTier: string | null;
  phoneNumber: string | null;
  whatsappNumber: string | null;
  settings: Record<string, unknown>;
  active: boolean;
  vapiAssistantId?: string | null;
  vapiPhoneNumberId?: string | null;
  voiceProvider?: string | null;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  subscriptionStatus?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    users: number;
    customers: number;
    appointments: number;
  };
}

export interface AuditLog {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  tenantId: string | null;
  tenantName?: string;
  action: string;
  resource: string;
  resourceId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AdminStats {
  totalTenants: number;
  activeTenants: number;
  totalUsers: number;
  activeSubscriptions: number;
  monthlyRevenue: number;
  recentSignups: Tenant[];
  // Enhanced stats
  callsToday: number;
  callsThisWeek: number;
  appointmentsToday: number;
  suspendedAiTenants: number;
  tenantsNearUsageLimit: number;
}

// =============================================================================
// Deployment Status Types (Admin Onboarding)
// =============================================================================

export type DeploymentStatus = 'draft' | 'qa_ready' | 'preview' | 'live';

export interface DeploymentChecklist {
  tenantCreated: boolean;
  ownerAssigned: boolean;
  settingsConfigured: boolean;
  aiProvisioned: boolean;
  phoneAssigned: boolean;
  knowledgeSeeded: boolean;
  qaCompleted: boolean;
  previewGenerated: boolean;
}

export interface QaScenarioResult {
  scenarioId: string;
  scenarioName: string;
  passed: boolean;
  intentAnalysis: {
    detected: string;
    expected: string;
    match: boolean;
    confidence: number;
  };
  sentimentAnalysis: {
    detected: string;
    expected: string;
    match: boolean;
    confidence: number;
  };
  overallConfidence: number;
  processingTimeMs: number;
  errors?: string[];
}

export interface QaSimulationResult {
  tenantId: string;
  scenarios: QaScenarioResult[];
  overallPassRate: number;
  averageConfidence: number;
  meetsThreshold: boolean;
  threshold: number;
  timestamp: string;
}

// =============================================================================
// Token Governance Types
// =============================================================================

export interface TokenTier {
  id: string;
  name: string;
  description: string | null;
  monthlyTokenLimit: number;
  perInteractionCap: number;
  allowedModels: string[];
  enforcementMode: 'hard' | 'soft';
  alertThresholds: number[];
  active: boolean;
  tenantCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface TenantTokenConfig {
  id: string;
  tenantId: string;
  tokenTierId: string;
  tierName: string;
  monthlyTokenOverride: number | null;
  perInteractionOverride: number | null;
  allowedModelsOverride: string[] | null;
  aiPaused: boolean;
  pausedAt: string | null;
  pausedBy: string | null;
  pauseReason: string | null;
  bonusTokens: number;
  effectiveMonthlyLimit: number;
  effectivePerInteractionCap: number;
  effectiveAllowedModels: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TenantTokenUsage {
  tenantId: string;
  tenantName: string;
  tierName: string;
  currentUsage: number;
  effectiveLimit: number;
  bonusTokens: number;
  percentUsed: number;
  aiPaused: boolean;
  usageByOperation: Record<string, number>;
  usageByModel: Record<string, number>;
}

export interface TokenGovernanceOverview {
  totalTenants: number;
  tenantsWithConfig: number;
  totalTokensUsedThisMonth: number;
  averageUsagePercent: number;
  pausedTenants: number;
  tenantsNearLimit: number;
  topConsumers: Array<{
    tenantId: string;
    tenantName: string;
    tokensUsed: number;
    percentUsed: number;
  }>;
}
