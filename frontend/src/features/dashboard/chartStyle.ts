// Shared chart styling (spec 2.7, Charts): horizontal gridlines only, 12px JetBrains Mono axis labels in
// --ink-muted, and tooltips as white panels with a shadow.

export const AXIS_TICK = { fill: 'var(--ink-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' };
export const GRID = { stroke: 'var(--divider)', vertical: false };
export const TOOLTIP = {
  contentStyle: {
    border: 0,
    borderRadius: 10,
    background: 'var(--panel)',
    boxShadow: 'var(--shadow-lift)',
    fontFamily: 'var(--font-sans)',
    fontSize: 12,
    color: 'var(--ink)',
  },
  labelStyle: { fontWeight: 600, color: 'var(--ink)' },
  itemStyle: { color: 'var(--ink)' },
  cursor: { stroke: 'var(--sea-mist)', fill: 'rgba(7, 59, 76, 0.05)' },
};
