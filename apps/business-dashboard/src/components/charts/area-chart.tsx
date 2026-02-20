'use client';

import {
  AreaChart as RechartsAreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { cn } from '@/lib/utils';
import { ChartSkeleton } from '@/components/ui/skeleton';

interface DataPoint {
  [key: string]: string | number;
}

interface AreaChartProps {
  data: DataPoint[];
  xKey: string;
  yKey: string;
  title?: string;
  subtitle?: string;
  height?: number;
  color?: string;
  gradientFrom?: string;
  gradientTo?: string;
  isLoading?: boolean;
  showGrid?: boolean;
  showAxis?: boolean;
  className?: string;
  formatXAxis?: (value: string | number) => string;
  formatYAxis?: (value: number) => string;
  formatTooltip?: (value: number) => string;
}

export function AreaChart({
  data,
  xKey,
  yKey,
  title,
  subtitle,
  height = 300,
  color = 'rgb(99, 102, 241)',
  gradientFrom = 'rgba(99, 102, 241, 0.3)',
  gradientTo = 'rgba(99, 102, 241, 0)',
  isLoading = false,
  showGrid = true,
  showAxis = true,
  className,
  formatXAxis,
  formatYAxis,
  formatTooltip,
}: AreaChartProps) {
  if (isLoading) {
    return <ChartSkeleton height={height} />;
  }

  const gradientId = `gradient-${yKey}`;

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
          <RechartsAreaChart
            data={data}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={gradientFrom} />
                <stop offset="100%" stopColor={gradientTo} />
              </linearGradient>
            </defs>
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
            <Area
              type="monotone"
              dataKey={yKey}
              stroke={color}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{
                r: 6,
                fill: color,
                stroke: 'white',
                strokeWidth: 2,
              }}
            />
          </RechartsAreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// Preset for call trends
export function CallTrendsChart({
  data,
  isLoading,
}: {
  data: Array<{ date: string; calls: number }>;
  isLoading?: boolean;
}) {
  const formatDate = (value: string | number) => {
    const date = new Date(String(value));
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <AreaChart
      data={data}
      xKey="date"
      yKey="calls"
      title="Call Trends"
      subtitle="Number of calls over time"
      isLoading={isLoading}
      formatXAxis={formatDate}
    />
  );
}
