import { CartesianGrid, LabelList, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney, formatMoneyShort, formatMonth, formatMonthYear } from '../../lib/format';
import { AXIS_TICK, GRID, TOOLTIP } from './chartStyle';
import type { MonthTotals } from './queries';

/** Revenue won per month for the last 12 months, with a dot on every month and the latest labelled (DASH-2). */
export function RevenueChart({ months }: { months: MonthTotals[] }) {
  const last = months.length - 1;
  return (
    <LineChart
      responsive
      width="100%"
      height={318}
      data={months}
      margin={{ top: 12, right: 56, bottom: 0, left: 0 }}
      desc="Revenue won per month, last 12 months"
    >
      <CartesianGrid {...GRID} />
      <XAxis dataKey="month" tickFormatter={formatMonth} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: 'var(--divider)' }} interval={0} />
      <YAxis tickFormatter={formatMoneyShort} tick={AXIS_TICK} tickLine={false} axisLine={false} width={56} />
      <Tooltip {...TOOLTIP} labelFormatter={(month) => formatMonthYear(String(month))} formatter={(value) => [formatMoney(Number(value)), 'Revenue won']} />
      <Line
        type="linear"
        dataKey="value"
        stroke="var(--sea-green-line)"
        strokeWidth={2}
        dot={{ r: 3.5, fill: 'var(--sea-green-line)', stroke: 'var(--sea-green-line)' }}
        activeDot={{ r: 5 }}
        isAnimationActive={false}
      >
        <LabelList
          dataKey="value"
          content={({ x, y, value, index }) =>
            index === last ? (
              <text x={Number(x) + 10} y={Number(y) + 4} fill="var(--ink)" fontFamily="var(--font-mono)" fontSize={12} fontWeight={500}>
                {formatMoneyShort(Number(value))}
              </text>
            ) : null
          }
        />
      </Line>
    </LineChart>
  );
}
