import { IsOptional, IsDateString, IsEnum, IsNumber, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Pagination query parameters for analytics endpoints
 */
export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

/**
 * Generic paginated response interface
 */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

/**
 * Helper function to create pagination metadata
 */
export function createPaginationMetadata(
  page: number,
  limit: number,
  total: number,
): PaginatedResponse<never>['pagination'] {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

export class DateRangeQueryDto {
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;
}

/**
 * Combined date range and pagination query
 */
export class PaginatedDateRangeQueryDto extends DateRangeQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class RevenueByPeriodQueryDto extends DateRangeQueryDto {
  @IsOptional()
  @IsEnum(['daily', 'weekly', 'monthly'])
  period?: 'daily' | 'weekly' | 'monthly';
}

export interface CallAnalyticsResponse {
  totalCalls: number;
  totalDurationSeconds: number;
  averageDurationSeconds: number;
  callsByDirection: {
    inbound: number;
    outbound: number;
  };
  callsByOutcome: Record<string, number>;
  callsBySentiment: Record<string, number>;
  callsByIntent: Record<string, number>;
  callsByProvider: Record<string, number>;
  totalCost: number;
  dailyBreakdown: Array<{
    date: string;
    count: number;
    totalDuration: number;
    cost: number;
  }>;
}

export interface AppointmentAnalyticsResponse {
  totalAppointments: number;
  appointmentsByStatus: Record<string, number>;
  noShowRate: number;
  cancellationRate: number;
  completionRate: number;
  averageAppointmentsPerDay: number;
  dailyBreakdown: Array<{
    date: string;
    scheduled: number;
    completed: number;
    cancelled: number;
    noShow: number;
  }>;
  popularServices: Array<{
    serviceId: string;
    serviceName: string;
    count: number;
  }>;
  popularStaff: Array<{
    staffId: string;
    staffName: string;
    count: number;
  }>;
}

export interface CustomerAnalyticsResponse {
  totalCustomers: number;
  newCustomersInPeriod: number;
  returningCustomers: number;
  customerGrowthRate: number;
  averageAppointmentsPerCustomer: number;
  dailyNewCustomers: Array<{
    date: string;
    count: number;
  }>;
  topCustomers: Array<{
    customerId: string;
    customerName: string | null;
    appointmentCount: number;
    totalSpent: number;
  }>;
}

export interface CostAnalyticsResponse {
  totalVapiCost: number;
  averageCostPerCall: number;
  costByDay: Array<{
    date: string;
    cost: number;
    callCount: number;
  }>;
  costByOutcome: Record<string, number>;
  estimatedMonthlyCost: number;
}

export interface DashboardSummaryResponse {
  period: {
    startDate: string;
    endDate: string;
  };
  calls: {
    total: number;
    today: number;
    weekChange: number;
  };
  appointments: {
    total: number;
    upcoming: number;
    todayScheduled: number;
  };
  customers: {
    total: number;
    newThisWeek: number;
  };
  costs: {
    totalThisMonth: number;
    averagePerCall: number;
  };
  recentActivity: Array<{
    type: 'call' | 'appointment' | 'customer';
    id: string;
    description: string;
    timestamp: Date;
  }>;
}

// Revenue Analytics Types

export type RevenuePeriod = 'daily' | 'weekly' | 'monthly';

export interface RevenueByPeriodResponse {
  period: RevenuePeriod;
  totalRevenue: number;
  periodCount: number;
  breakdown: Array<{
    periodStart: string;
    periodEnd: string;
    revenue: number;
    appointmentCount: number;
    averageTransactionValue: number;
  }>;
}

export interface RevenueByServiceResponse {
  totalRevenue: number;
  serviceCount: number;
  services: Array<{
    serviceId: string;
    serviceName: string;
    revenue: number;
    appointmentCount: number;
    averagePrice: number;
    percentageOfTotal: number;
  }>;
}

export interface RevenueByStaffResponse {
  totalRevenue: number;
  staffCount: number;
  staff: Array<{
    staffId: string;
    staffName: string;
    revenue: number;
    appointmentCount: number;
    averagePrice: number;
    percentageOfTotal: number;
  }>;
}

export interface RevenueTrendsResponse {
  currentPeriodRevenue: number;
  previousPeriodRevenue: number;
  growthRate: number;
  growthAmount: number;
  trend: 'up' | 'down' | 'stable';
  trendData: Array<{
    date: string;
    revenue: number;
    cumulativeRevenue: number;
  }>;
  projectedMonthlyRevenue: number;
}

export interface AverageTransactionValueResponse {
  overallAverage: number;
  totalTransactions: number;
  totalRevenue: number;
  byService: Array<{
    serviceId: string;
    serviceName: string;
    averageValue: number;
    transactionCount: number;
  }>;
  byPeriod: Array<{
    date: string;
    averageValue: number;
    transactionCount: number;
  }>;
  distribution: {
    under50: number;
    from50to100: number;
    from100to200: number;
    from200to500: number;
    over500: number;
  };
}

export interface RevenueAnalyticsSummaryResponse {
  period: {
    startDate: string;
    endDate: string;
  };
  totalRevenue: number;
  totalAppointments: number;
  averageTransactionValue: number;
  revenueGrowthRate: number;
  topServices: Array<{
    serviceId: string;
    serviceName: string;
    revenue: number;
  }>;
  topStaff: Array<{
    staffId: string;
    staffName: string;
    revenue: number;
  }>;
  dailyRevenue: Array<{
    date: string;
    revenue: number;
  }>;
}
