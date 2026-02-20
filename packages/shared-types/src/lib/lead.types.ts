// =============================================================================
// LEADS & PIPELINES
// =============================================================================

import type { Customer } from './customer.types.js';
import type { Staff } from './service.types.js';

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'proposal'
  | 'negotiation'
  | 'won'
  | 'lost';

export type LeadSource =
  | 'website'
  | 'referral'
  | 'cold_call'
  | 'advertisement'
  | 'social_media'
  | 'email_campaign'
  | 'trade_show'
  | 'partner'
  | 'other';

export interface Lead {
  id: string;
  tenantId: string;
  pipelineId: string | null;
  stageId: string | null;
  assignedStaffId: string | null;
  customerId: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  jobTitle: string | null;
  source: LeadSource | null;
  status: LeadStatus;
  score: number;
  value: number | null;
  tags: string[];
  notes: string | null;
  lostReason: string | null;
  convertedAt: string | null;
  lastContactedAt: string | null;
  nextFollowUpAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  pipeline?: Pipeline;
  stage?: PipelineStage;
  assignedTo?: Staff;
  customer?: Customer;
}

export interface Pipeline {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  stages?: PipelineStage[];
}

export interface PipelineStage {
  id: string;
  pipelineId: string;
  name: string;
  description: string | null;
  color: string | null;
  position: number;
  probability: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  leadCount?: number;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  staffId: string | null;
  type: 'note' | 'call' | 'email' | 'meeting' | 'task' | 'stage_change';
  title: string | null;
  content: string | null;
  fromStageId: string | null;
  toStageId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface LeadFilters {
  page?: number;
  limit?: number;
  search?: string;
  pipelineId?: string;
  stageId?: string;
  assignedStaffId?: string;
  status?: LeadStatus;
  source?: LeadSource;
  minScore?: number;
  maxScore?: number;
  tag?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'score' | 'value' | 'lastContactedAt';
  sortOrder?: 'asc' | 'desc';
  [key: string]: string | number | boolean | string[] | undefined;
}

export interface CreateLeadInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source?: LeadSource;
  pipelineId?: string;
  stageId?: string;
  assignedStaffId?: string;
  value?: number;
  tags?: string[];
  notes?: string;
}

export interface UpdateLeadInput extends Partial<CreateLeadInput> {
  status?: LeadStatus;
  score?: number;
  lostReason?: string;
}

export interface CreatePipelineInput {
  name: string;
  description?: string;
  isDefault?: boolean;
}

export interface UpdatePipelineInput extends Partial<CreatePipelineInput> {
  active?: boolean;
}

export interface CreateStageInput {
  name: string;
  description?: string;
  color?: string;
  position: number;
  probability?: number;
}

export interface UpdateStageInput extends Partial<CreateStageInput> {
  active?: boolean;
}
