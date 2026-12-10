import { CartesianGrid, Dot, LabelList, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney, formatMoneyShort, formatMonth, formatMonthYear } from '../../lib/format';
import { axisTicks } from './axis';
import { AXIS_TICK, GRID, TOOLTIP } from './chartStyle';
import type { MonthTotals } from './queries';

/** Revenue won per month for the last 12 months, with a dot on every month and the latest labelled (DASH-2). */
export function RevenueChart({ months }: { months: MonthTotals[] }) {
  const last = months.length - 1;
  const ticks = axisTicks(Math.max(...months.map((m) => m.value)));
  return (
    <LineChart
      responsive
      width="100%"
      height={318}
      data={months}
      margin={{ top: 14, right: 48, bottom: 0, left: 0 }}
      desc="Revenue won per month, last 12 months"
    >
      <CartesianGrid {...GRID} />
      <XAxis
        dataKey="month"
        tickFormatter={formatMonth}
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={{ stroke: 'var(--divider)' }}
        height={26}
        tickMargin={6}
        padding={{ left: 0, right: 8 }}
        interval={0}
      />
      <YAxis
        domain={[0, ticks[ticks.length - 1]]}
        ticks={ticks}
        interval={0}
        tickFormatter={formatMoneyShort}
        tick={AXIS_TICK}
        tickLine={false}
        axisLine={false}
        width={56}
      />
      <Tooltip
        {...TOOLTIP}
        labelFormatter={(month) => formatMonthYear(String(month))}
        formatter={(value) => [formatMoney(Number(value)), 'Revenue won']}
      />
      <Line
        type="linear"
        dataKey="value"
        stroke="var(--sea-green-line)"
        strokeWidth={2}
        // As in the chosen mockup: each dot has a ring in the panel colour, and the latest month's is larger.
        dot={({ index, cx, cy }) => (
          <Dot
            key={index}
            className="recharts-line-dot"
            cx={cx}
            cy={cy}
            r={index === last ? 5 : 4}
            fill="var(--sea-green-line)"
            stroke="var(--panel)"
            strokeWidth={2}
          />
        )}
        // Recharts rings the hovered dot in white by default, which would show on black panels.
        activeDot={{ r: 5, stroke: 'var(--panel)' }}
        isAnimationActive={false}
      >
        <LabelList
          dataKey="value"
          content={({ x, y, value, index }) =>
            index === last ? (
              <text
                x={Number(x) + 12}
                y={Number(y) + 4}
                fill="var(--ink)"
                fontFamily="var(--font-mono)"
                fontSize={12}
                fontWeight={500}
              >
                {formatMoneyShort(Number(value))}
              </text>
            ) : null
          }
        />
      </Line>
    </LineChart>
  );
}
