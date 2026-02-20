/**
 * Mock data exports for demo mode
 *
 * Import from this file to get all mock data functions:
 * import { getMockCustomers, getMockLeads, ... } from '@/lib/mock-data';
 */

// Customers
export {
  getMockCustomers,
  getMockCustomerContext,
  calculateCustomerStats,
  type MockCustomerWithDetails,
  type CustomerStats,
} from './customers';

// Dashboard
export {
  getMockDashboardStats,
  getMockAppointments,
  getMockCalls,
  getMockTrendData,
  type DateRangeOption,
  type TrendData,
} from './dashboard';

// Leads
export {
  getMockLeads,
  getMockStaff as getMockLeadStaff,
  getMockStages,
  getMockPipeline,
  calculateLeadStats,
  getStageStyle,
  calculateDaysInStage,
  type LeadWithDetails,
  type StageWithStyle,
  type LeadsStatsData,
} from './leads';

// Staff
export {
  getMockStaff,
  calculateStaffStats,
  type StaffWithDetails,
  type StaffStats,
} from './staff';

// Services
export {
  getMockServices,
  calculateServiceStats,
  type ServiceWithDetails,
  type ServiceStats,
} from './services';

// Locations
export {
  getMockLocations,
  calculateLocationStats,
  type LocationWithDetails,
  type LocationStats,
} from './locations';

// Integrations
export {
  getMockIntegrations,
  getAvailableIntegrations,
  getMockWebhooks,
  calculateIntegrationStats,
  type Integration,
  type AvailableIntegration,
  type Webhook,
  type IntegrationStats,
} from './integrations';

// Appointments
export {
  calculateAppointmentStats,
  type AppointmentFilters,
  type AppointmentStats,
} from './appointments';
