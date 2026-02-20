'use client';

import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { cn } from '@/lib/utils';
import { ChartSkeleton } from '@/components/ui/skeleton';

interface DataPoint {
  [key: string]: string | number;
}

interface BarChartProps {
  data: DataPoint[];
  xKey: string;
  yKey: string;
  title?: string;
  subtitle?: string;
  height?: number;
  color?: string;
  colors?: string[];
  isLoading?: boolean;
  showGrid?: boolean;
  showAxis?: boolean;
  horizontal?: boolean;
  className?: string;
  formatXAxis?: (value: string | number) => string;
  formatYAxis?: (value: number) => string;
  formatTooltip?: (value: number) => string;
  barRadius?: number;
}

const defaultColors = [
  'rgb(99, 102, 241)',   // Indigo
  'rgb(16, 185, 129)',   // Emerald
  'rgb(245, 158, 11)',   // Amber
  'rgb(236, 72, 153)',   // Pink
  'rgb(139, 92, 246)',   // Violet
];

export function BarChart({
  data,
  xKey,
  yKey,
  title,
  subtitle,
  height = 300,
  color,
  colors = defaultColors,
  isLoading = false,
  showGrid = true,
  showAxis = true,
  horizontal = false,
  className,
  formatXAxis,
  formatYAxis,
  formatTooltip,
  barRadius = 6,
}: BarChartProps) {
  if (isLoading) {
    return <ChartSkeleton height={height} />;
  }

  const getBarColor = (index: number) => {
    if (color) return color;
    return colors[index % colors.length];
  };

  const ChartComponent = horizontal ? (
    <RechartsBarChart
      data={data}
      layout="vertical"
      margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
    >
      {showGrid && (
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="rgb(243, 244, 246)"
          horizontal={false}
        />
      )}
      {showAxis && (
        <>
          <XAxis
            type="number"
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'rgb(107, 114, 128)', fontSize: 12 }}
            tickFormatter={formatYAxis}
          />
          <YAxis
            type="category"
            dataKey={xKey}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'rgb(107, 114, 128)', fontSize: 12 }}
            tickFormatter={formatXAxis}
            width={100}
          />
        </>
      )}
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgb(17, 24, 39)',
          border: 'none',
          borderRadius: '8px',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        }}
        labelStyle={{ color: 'rgb(156, 163, 175)', fontSize: 12 }}
        itemStyle={{ color: 'white', fontSize: 14, fontWeight: 500 }}
        formatter={(value) =>
          formatTooltip && typeof value === 'number' ? [formatTooltip(value)] : [value]
        }
      />
      <Bar dataKey={yKey} radius={[0, barRadius, barRadius, 0]}>
        {data.map((_, index) => (
          <Cell key={`cell-${index}`} fill={getBarColor(index)} />
        ))}
      </Bar>
    </RechartsBarChart>
  ) : (
    <RechartsBarChart
      data={data}
      margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
    >
      {showGrid && (
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="rgb(243, 244, 246)"
          vertical={false}
        />
      )}
      {showAxis && (
        <>
          <XAxis
            dataKey={xKey}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'rgb(107, 114, 128)', fontSize: 12 }}
            tickFormatter={formatXAxis}
            dy={10}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'rgb(107, 114, 128)', fontSize: 12 }}
            tickFormatter={formatYAxis}
            dx={-10}
          />
        </>
      )}
      <Tooltip
        contentStyle={{
          backgroundColor: 'rgb(17, 24, 39)',
          border: 'none',
          borderRadius: '8px',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
        }}
        labelStyle={{ color: 'rgb(156, 163, 175)', fontSize: 12 }}
        itemStyle={{ color: 'white', fontSize: 14, fontWeight: 500 }}
        formatter={(value) =>
          formatTooltip && typeof value === 'number' ? [formatTooltip(value)] : [value]
        }
      />
      <Bar dataKey={yKey} radius={[barRadius, barRadius, 0, 0]}>
        {data.map((_, index) => (
          <Cell key={`cell-${index}`} fill={getBarColor(index)} />
        ))}
      </Bar>
    </RechartsBarChart>
  );

  return (
    <div
      className={cn(
        'bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100 animate-fade-in',
        className
      )}
    >
      {(title || subtitle) && (
        <div className="mb-6">
          {title && (
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          )}
          {subtitle && (
            <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
          )}
        </div>
      )}
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {ChartComponent}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// Preset for appointment status
export function AppointmentStatusChart({
  data,
  isLoading,
}: {
  data: Array<{ status: string; count: number }>;
  isLoading?: boolean;
}) {
  const statusColors: Record<string, string> = {
    completed: 'rgb(34, 197, 94)',
    confirmed: 'rgb(59, 130, 246)',
    scheduled: 'rgb(99, 102, 241)',
    pending: 'rgb(245, 158, 11)',
    cancelled: 'rgb(239, 68, 68)',
    no_show: 'rgb(156, 163, 175)',
  };

  const formatStatus = (status: string | number) => {
    return String(status)
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  return (
    <BarChart
      data={data}
      xKey="status"
      yKey="count"
      title="Appointments by Status"
      subtitle="Distribution of appointment statuses"
      isLoading={isLoading}
      colors={data.map((d) => statusColors[d.status] || defaultColors[0])}
      formatXAxis={formatStatus}
    />
  );
}
