import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { fmtINR } from '../../utils/format';

const COLORS = ['#ec4899', '#f59e0b', '#2563eb', '#059669', '#64748b'];

export const RevenueProfitChart: React.FC<{ data: Array<{ month: string; revenue: number; profit: number }> }> = ({ data }) => (
  <div className="h-64 w-full">
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 12 }} />
        <Tooltip formatter={(v: number) => fmtINR(v)} />
        <Legend />
        <Bar dataKey="revenue" name="Revenue (₹)" fill="#2563eb" radius={[6, 6, 0, 0]} />
        <Bar dataKey="profit" name="Net Profit (₹)" fill="#059669" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const PlatformSalesChart: React.FC<{ platformSales: Record<string, number> }> = ({ platformSales }) => {
  const chartData = Object.entries(platformSales)
    .map(([name, value]) => ({ name, value }))
    .filter((d) => d.value > 0);

  if (chartData.length === 0) {
    return <div className="flex h-64 items-center justify-center text-sm text-slate-400">No recognized sales in this period.</div>;
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={3}>
            {chartData.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(v: number) => fmtINR(v)} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
