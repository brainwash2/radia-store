'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useRouter } from '@/i18n/routing';

type StatusDatum = { status: string; count: number; href: string };

export function OrdersByStatusChart({ data }: { data: StatusDatum[] }) {
  const router = useRouter();

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 4, left: -16, bottom: 4 }}>
          <defs>
            <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.9} />
              <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.2} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} opacity={0.5} />
          <XAxis
            dataKey="status"
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            axisLine={false}
            tickLine={false}
            interval={0}
            angle={-20}
            textAnchor="end"
            height={50}
          />
          <YAxis 
            allowDecimals={false} 
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} 
            axisLine={false} 
            tickLine={false} 
            width={32} 
          />
          <Tooltip
            cursor={{ fill: 'var(--secondary)', opacity: 0.4 }}
            contentStyle={{ 
              background: 'var(--card)', 
              border: '1px solid var(--border)', 
              borderRadius: 8, 
              fontSize: 13, 
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)' 
            }}
            labelStyle={{ color: 'var(--foreground)', fontWeight: 600, marginBottom: 4 }}
            itemStyle={{ color: 'var(--primary)' }}
          />
          <Bar 
            dataKey="count" 
            radius={[6, 6, 0, 0]} 
            fill="url(#colorCount)" 
            onClick={(barData) => {
              // Recharts passes the raw data object back on click, but types it loosely.
              if (barData && typeof barData.href === 'string') {
                router.push(barData.href);
              }
            }}
            style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
            className="hover:opacity-80"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
