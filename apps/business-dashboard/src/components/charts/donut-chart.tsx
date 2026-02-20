'use client';

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';
import { ChartSkeleton } from '@/components/ui/skeleton';

interface DataPoint {
  name: string;
  value: number;
  color?: string;
  [key: string]: string | number | undefined;
}

interface DonutChartProps {
  data: DataPoint[];
  title?: string;
  subtitle?: string;
  height?: number;
  colors?: string[];
  isLoading?: boolean;
  showLegend?: boolean;
  centerLabel?: string;
  centerValue?: string | number;
  className?: string;
  formatTooltip?: (value: number, name: string) => string;
}

const defaultColors = [
  'rgb(99, 102, 241)',   // Indigo
  'rgb(16, 185, 129)',   // Emerald
  'rgb(245, 158, 11)',   // Amber
  'rgb(236, 72, 153)',   // Pink
  'rgb(139, 92, 246)',   // Violet
  'rgb(59, 130, 246)',   // Blue
  'rgb(239, 68, 68)',    // Red
  'rgb(156, 163, 175)',  // Gray
];

export function DonutChart({
  data,
  title,
  subtitle,
  height = 300,
  colors = defaultColors,
  isLoading = false,
  showLegend = true,
  centerLabel,
  centerValue,
  className,
  formatTooltip,
}: DonutChartProps) {
  if (isLoading) {
    return <ChartSkeleton height={height} />;
  }

  const total = data.reduce((sum, item) => sum + item.value, 0);

  const getColor = (index: number, item: DataPoint) => {
    if (item.color) return item.color;
    return colors[index % colors.length];
  };

  return (
    <div
      className={cn(
        'bg-white rounded-xl p-6 shadow-soft-sm border border-gray-100 animate-fade-in',
        className
      )}
    >
      {(title || subtitle) && (
        <div className="mb-4">
          {title && (
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          )}
          {subtitle && (
            <p className="text-sm text-gray-500 mt-1">{subtitle}</p>
          )}
        </div>
      )}
      <div className="flex items-center gap-6">
        <div className="relative" style={{ width: height * 0.6, height: height * 0.6 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius="60%"
                outerRadius="90%"
                paddingAngle={2}
                dataKey="value"
                stroke="none"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getColor(index, entry)} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'rgb(17, 24, 39)',
                  border: 'none',
                  borderRadius: '8px',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                }}
                itemStyle={{ color: 'white', fontSize: 14, fontWeight: 500 }}
                formatter={(value, name) =>
                  formatTooltip && typeof value === 'number'
                    ? [formatTooltip(value, String(name))]
                    : [`${value} (${Math.round((Number(value) / total) * 100)}%)`]
                }
              />
            </PieChart>
          </ResponsiveContainer>
          {(centerLabel || centerValue) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              {centerValue && (
                <span className="text-2xl font-bold text-gray-900">
                  {centerValue}
                </span>
              )}
              {centerLabel && (
                <span className="text-sm text-gray-500">{centerLabel}</span>
              )}
            </div>
          )}
        </div>
        {showLegend && (
          <div className="flex-1 space-y-2">
            {data.map((entry, index) => (
              <div key={entry.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: getColor(index, entry) }}
                  />
                  <span className="text-sm text-gray-600">{entry.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900">
                    {entry.value}
                  </span>
                  <span className="text-xs text-gray-400">
                    ({Math.round((entry.value / total) * 100)}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Preset for lead sources
export function LeadSourcesChart({
  data,
  isLoading,
}: {
  data: Record<string, number>;
  isLoading?: boolean;
}) {
  const chartData = Object.entries(data).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
    value,
  }));

  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <DonutChart
      data={chartData}
      title="Lead Sources"
      subtitle="Where your leads come from"
      isLoading={isLoading}
      centerValue={total}
      centerLabel="Total Leads"
    />
  );
}

// Preset for call sentiment
export function CallSentimentChart({
  data,
  isLoading,
}: {
  data: Record<string, number>;
  isLoading?: boolean;
}) {
  const sentimentColors: Record<string, string> = {
    positive: 'rgb(34, 197, 94)',
    neutral: 'rgb(156, 163, 175)',
    negative: 'rgb(245, 158, 11)',
    frustrated: 'rgb(239, 68, 68)',
  };

  const chartData = Object.entries(data).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
    color: sentimentColors[name],
  }));

  const total = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <DonutChart
      data={chartData}
      title="Call Sentiment"
      subtitle="Customer sentiment analysis"
      isLoading={isLoading}
      centerValue={total}
      centerLabel="Total Calls"
    />
  );
}
