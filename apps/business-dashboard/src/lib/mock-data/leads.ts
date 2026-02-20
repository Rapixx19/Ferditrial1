/**
 * Mock lead data for demo mode
 */

import type { Lead, Pipeline, PipelineStage, Staff } from '@/types';

export interface LeadWithDetails extends Lead {
  displayName: string;
  daysInStage: number;
  assignedToStaff?: Staff;
}

export interface StageWithStyle extends PipelineStage {
  bgColor: string;
  textColor: string;
}

export interface LeadsStatsData {
  total: number;
  newThisWeek: number;
  conversionRate: number;
  pipelineValue: number;
  byStage: Record<string, { count: number; value: number }>;
}

export function getMockStaff(): Staff[] {
  return [
    {
      id: 'staff-1',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'John Smith',
      role: 'Sales Manager',
      email: 'john.smith@example.com',
      phone: '+1 (555) 100-0001',
      specialties: ['Enterprise Sales'],
      availabilityRules: {},
      active: true,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'staff-2',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Emily Davis',
      role: 'Account Executive',
      email: 'emily.davis@example.com',
      phone: '+1 (555) 100-0002',
      specialties: ['Mid-Market'],
      availabilityRules: {},
      active: true,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'staff-3',
      tenantId: 'tenant-1',
      locationId: null,
      userId: null,
      name: 'Alex Johnson',
      role: 'Sales Rep',
      email: 'alex.johnson@example.com',
      phone: '+1 (555) 100-0003',
      specialties: ['SMB'],
      availabilityRules: {},
      active: true,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];
}

export function getMockStages(): StageWithStyle[] {
  return [
    { id: 'new', pipelineId: 'default', name: 'New', description: null, color: '#3B82F6', position: 0, probability: 10, active: true, createdAt: '', updatedAt: '', bgColor: 'bg-blue-50', textColor: 'text-blue-600' },
    { id: 'contacted', pipelineId: 'default', name: 'Contacted', description: null, color: '#8B5CF6', position: 1, probability: 25, active: true, createdAt: '', updatedAt: '', bgColor: 'bg-purple-50', textColor: 'text-purple-600' },
    { id: 'qualified', pipelineId: 'default', name: 'Qualified', description: null, color: '#6366F1', position: 2, probability: 50, active: true, createdAt: '', updatedAt: '', bgColor: 'bg-indigo-50', textColor: 'text-indigo-600' },
    { id: 'proposal', pipelineId: 'default', name: 'Proposal', description: null, color: '#EAB308', position: 3, probability: 75, active: true, createdAt: '', updatedAt: '', bgColor: 'bg-yellow-50', textColor: 'text-yellow-600' },
    { id: 'won_lost', pipelineId: 'default', name: 'Won/Lost', description: null, color: '#22C55E', position: 4, probability: 100, active: true, createdAt: '', updatedAt: '', bgColor: 'bg-green-50', textColor: 'text-green-600' },
  ];
}

export function getMockPipeline(): Pipeline {
  return {
    id: 'default',
    tenantId: 'tenant-1',
    name: 'Default Pipeline',
    description: 'Main sales pipeline',
    isDefault: true,
    active: true,
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    stages: getMockStages(),
  };
}

export function getMockLeads(): LeadWithDetails[] {
  const mockStaff = getMockStaff();
  return [
    {
      id: '1',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'new',
      assignedStaffId: 'staff-1',
      customerId: null,
      firstName: 'Sarah',
      lastName: 'Mitchell',
      email: 'sarah.mitchell@techcorp.com',
      phone: '+1 (555) 123-4567',
      company: 'TechCorp Industries',
      jobTitle: 'CTO',
      source: 'website',
      status: 'new',
      score: 75,
      value: 15000,
      tags: ['enterprise', 'tech'],
      notes: 'Interested in enterprise plan. Follow up next week.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-18T10:30:00Z',
      nextFollowUpAt: '2026-01-25T10:00:00Z',
      metadata: {},
      createdAt: '2026-01-18T10:30:00Z',
      updatedAt: '2026-01-18T10:30:00Z',
      displayName: 'Sarah Mitchell',
      daysInStage: 2,
      assignedToStaff: mockStaff[0],
    },
    {
      id: '2',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'new',
      assignedStaffId: 'staff-2',
      customerId: null,
      firstName: 'Michael',
      lastName: 'Chen',
      email: 'mchen@innovate.io',
      phone: '+1 (555) 234-5678',
      company: 'Innovate.io',
      jobTitle: 'CEO',
      source: 'referral',
      status: 'new',
      score: 85,
      value: 8500,
      tags: ['referral', 'startup'],
      notes: 'Referred by existing customer. High priority.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-19T14:00:00Z',
      nextFollowUpAt: '2026-01-21T10:00:00Z',
      metadata: {},
      createdAt: '2026-01-19T14:00:00Z',
      updatedAt: '2026-01-19T14:00:00Z',
      displayName: 'Michael Chen',
      daysInStage: 1,
      assignedToStaff: mockStaff[1],
    },
    {
      id: '3',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'contacted',
      assignedStaffId: 'staff-1',
      customerId: null,
      firstName: 'Jessica',
      lastName: 'Williams',
      email: 'jwilliams@globalretail.com',
      phone: '+1 (555) 345-6789',
      company: 'Global Retail Co',
      jobTitle: 'VP Operations',
      source: 'trade_show',
      status: 'contacted',
      score: 90,
      value: 25000,
      tags: ['enterprise', 'retail'],
      notes: 'Met at CES 2026. Very interested in AI features.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-15T09:00:00Z',
      nextFollowUpAt: '2026-01-22T09:00:00Z',
      metadata: {},
      createdAt: '2026-01-10T11:00:00Z',
      updatedAt: '2026-01-15T09:00:00Z',
      displayName: 'Jessica Williams',
      daysInStage: 5,
      assignedToStaff: mockStaff[0],
    },
    {
      id: '4',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'contacted',
      assignedStaffId: 'staff-3',
      customerId: null,
      firstName: 'David',
      lastName: 'Thompson',
      email: 'dthompson@startupxyz.com',
      phone: '+1 (555) 456-7890',
      company: 'StartupXYZ',
      jobTitle: 'Founder',
      source: 'social_media',
      status: 'contacted',
      score: 60,
      value: 5000,
      tags: ['startup', 'smb'],
      notes: 'Found us on LinkedIn. Small team but growing fast.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-17T11:30:00Z',
      nextFollowUpAt: '2026-01-24T11:30:00Z',
      metadata: {},
      createdAt: '2026-01-14T08:00:00Z',
      updatedAt: '2026-01-17T11:30:00Z',
      displayName: 'David Thompson',
      daysInStage: 3,
      assignedToStaff: mockStaff[2],
    },
    {
      id: '5',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'qualified',
      assignedStaffId: 'staff-2',
      customerId: null,
      firstName: 'Amanda',
      lastName: 'Rodriguez',
      email: 'arodriguez@megacorp.net',
      phone: '+1 (555) 567-8901',
      company: 'MegaCorp International',
      jobTitle: 'Director of IT',
      source: 'cold_call',
      status: 'qualified',
      score: 95,
      value: 75000,
      tags: ['enterprise', 'high-value'],
      notes: 'Enterprise deal. Multiple stakeholders involved.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-13T15:00:00Z',
      nextFollowUpAt: '2026-01-20T15:00:00Z',
      metadata: {},
      createdAt: '2026-01-01T09:00:00Z',
      updatedAt: '2026-01-13T15:00:00Z',
      displayName: 'Amanda Rodriguez',
      daysInStage: 7,
      assignedToStaff: mockStaff[1],
    },
    {
      id: '6',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'qualified',
      assignedStaffId: 'staff-1',
      customerId: null,
      firstName: 'Robert',
      lastName: 'Kim',
      email: 'rkim@financeplus.com',
      phone: '+1 (555) 678-9012',
      company: 'Finance Plus LLC',
      jobTitle: 'CFO',
      source: 'email_campaign',
      status: 'qualified',
      score: 80,
      value: 32000,
      tags: ['finance', 'mid-market'],
      notes: 'Needs compliance features. Sending security docs.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-16T13:00:00Z',
      nextFollowUpAt: '2026-01-23T13:00:00Z',
      metadata: {},
      createdAt: '2026-01-08T14:00:00Z',
      updatedAt: '2026-01-16T13:00:00Z',
      displayName: 'Robert Kim',
      daysInStage: 4,
      assignedToStaff: mockStaff[0],
    },
    {
      id: '7',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'proposal',
      assignedStaffId: 'staff-3',
      customerId: null,
      firstName: 'Lisa',
      lastName: 'Anderson',
      email: 'landerson@healthtech.org',
      phone: '+1 (555) 789-0123',
      company: 'HealthTech Solutions',
      jobTitle: 'COO',
      source: 'referral',
      status: 'proposal',
      score: 92,
      value: 45000,
      tags: ['healthcare', 'referral'],
      notes: 'Proposal sent. Waiting for legal review.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-14T10:00:00Z',
      nextFollowUpAt: '2026-01-21T10:00:00Z',
      metadata: {},
      createdAt: '2025-12-20T10:00:00Z',
      updatedAt: '2026-01-14T10:00:00Z',
      displayName: 'Lisa Anderson',
      daysInStage: 6,
      assignedToStaff: mockStaff[2],
    },
    {
      id: '8',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'proposal',
      assignedStaffId: 'staff-2',
      customerId: null,
      firstName: 'James',
      lastName: 'Wilson',
      email: 'jwilson@edulearn.edu',
      phone: '+1 (555) 890-1234',
      company: 'EduLearn Institute',
      jobTitle: 'Dean',
      source: 'website',
      status: 'proposal',
      score: 70,
      value: 18000,
      tags: ['education', 'academic'],
      notes: 'Academic pricing requested. Budget approval pending.',
      lostReason: null,
      convertedAt: null,
      lastContactedAt: '2026-01-10T16:00:00Z',
      nextFollowUpAt: '2026-01-17T16:00:00Z',
      metadata: {},
      createdAt: '2025-12-15T09:00:00Z',
      updatedAt: '2026-01-10T16:00:00Z',
      displayName: 'James Wilson',
      daysInStage: 10,
      assignedToStaff: mockStaff[1],
    },
    {
      id: '9',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'won_lost',
      assignedStaffId: 'staff-1',
      customerId: 'cust-9',
      firstName: 'Patricia',
      lastName: 'Moore',
      email: 'pmoore@constructco.com',
      phone: '+1 (555) 901-2345',
      company: 'ConstructCo',
      jobTitle: 'President',
      source: 'trade_show',
      status: 'won',
      score: 100,
      value: 28000,
      tags: ['construction', 'won'],
      notes: 'Deal closed! Annual contract signed.',
      lostReason: null,
      convertedAt: '2026-01-18T09:00:00Z',
      lastContactedAt: '2026-01-18T09:00:00Z',
      nextFollowUpAt: null,
      metadata: {},
      createdAt: '2025-12-01T11:00:00Z',
      updatedAt: '2026-01-18T09:00:00Z',
      displayName: 'Patricia Moore',
      daysInStage: 2,
      assignedToStaff: mockStaff[0],
    },
    {
      id: '10',
      tenantId: 'tenant-1',
      pipelineId: 'default',
      stageId: 'won_lost',
      assignedStaffId: 'staff-3',
      customerId: null,
      firstName: 'Kevin',
      lastName: 'Brown',
      email: 'kbrown@smallbiz.net',
      phone: '+1 (555) 012-3456',
      company: 'SmallBiz Network',
      jobTitle: 'Owner',
      source: 'social_media',
      status: 'lost',
      score: 40,
      value: 3500,
      tags: ['smb', 'lost'],
      notes: 'Lost - went with competitor due to pricing.',
      lostReason: 'Competitor pricing was lower',
      convertedAt: null,
      lastContactedAt: '2026-01-15T14:00:00Z',
      nextFollowUpAt: null,
      metadata: {},
      createdAt: '2025-12-10T08:00:00Z',
      updatedAt: '2026-01-15T14:00:00Z',
      displayName: 'Kevin Brown',
      daysInStage: 5,
      assignedToStaff: mockStaff[2],
    },
  ];
}

export function calculateLeadStats(leads: LeadWithDetails[], stages: StageWithStyle[]): LeadsStatsData {
  const total = leads.length;
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const newThisWeek = leads.filter((lead) => new Date(lead.createdAt) >= weekAgo).length;
  const wonLeads = leads.filter((lead) => lead.status === 'won').length;
  const conversionRate = total > 0 ? (wonLeads / total) * 100 : 0;
  const pipelineValue = leads
    .filter((lead) => lead.status !== 'won' && lead.status !== 'lost')
    .reduce((sum, lead) => sum + (lead.value || 0), 0);

  const byStage: Record<string, { count: number; value: number }> = {};
  stages.forEach((stage) => {
    const stageLeads = leads.filter((l) => l.stageId === stage.id);
    byStage[stage.id] = {
      count: stageLeads.length,
      value: stageLeads.reduce((sum, l) => sum + (l.value || 0), 0),
    };
  });

  return { total, newThisWeek, conversionRate, pipelineValue, byStage };
}

export function getStageStyle(stage: PipelineStage, index: number): StageWithStyle {
  const colors = [
    { bgColor: 'bg-blue-50', textColor: 'text-blue-600' },
    { bgColor: 'bg-purple-50', textColor: 'text-purple-600' },
    { bgColor: 'bg-indigo-50', textColor: 'text-indigo-600' },
    { bgColor: 'bg-yellow-50', textColor: 'text-yellow-600' },
    { bgColor: 'bg-green-50', textColor: 'text-green-600' },
    { bgColor: 'bg-orange-50', textColor: 'text-orange-600' },
    { bgColor: 'bg-pink-50', textColor: 'text-pink-600' },
    { bgColor: 'bg-teal-50', textColor: 'text-teal-600' },
  ];
  const colorIndex = index % colors.length;
  return {
    ...stage,
    bgColor: colors[colorIndex].bgColor,
    textColor: colors[colorIndex].textColor,
  };
}

export function calculateDaysInStage(updatedAt: string): number {
  const updated = new Date(updatedAt);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - updated.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}
