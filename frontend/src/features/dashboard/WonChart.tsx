import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMonth, formatMonthYear, plural } from '../../lib/format';
import { AXIS_TICK, GRID, TOOLTIP } from './chartStyle';
import type { MonthTotals } from './queries';

/** Deals won per month over the same 12 months (DASH-3). */
export function WonChart({ months }: { months: MonthTotals[] }) {
  const most = Math.max(1, ...months.map((m) => m.count));
  return (
    <BarChart
      responsive
      width="100%"
      height={330}
      data={months}
      margin={{ top: 14, right: 0, bottom: 0, left: 0 }}
      desc="Deals won per month, last 12 months"
    >
      <CartesianGrid {...GRID} />
      <XAxis
        dataKey="month"
        tickFormatter={(month) => formatMonth(String(month))}
        tick={{ ...AXIS_TICK, fontSize: 11 }}
        tickLine={false}
        axisLine={{ stroke: 'var(--divider)' }}
        height={26}
        tickMargin={6}
        interval={0}
      />
      <YAxis
        allowDecimals={false}
        domain={[0, most]}
        tickCount={Math.min(most + 1, 6)}
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={false}
        width={24}
      />
      <Tooltip
        {...TOOLTIP}
        labelFormatter={(month) => formatMonthYear(String(month))}
        formatter={(value) => [plural(Number(value), 'deal'), 'Won']}
      />
      <Bar dataKey="count" fill="var(--sea-green)" maxBarSize={16} radius={[3, 3, 0, 0]} isAnimationActive={false} />
    </BarChart>
  );
}
