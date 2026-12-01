// The value axis for the dashboard's charts, worked out as in the chosen mockup, so the line has room above it.

/**
 * About four round steps (1, 2, 2.5 or 5 times a power of ten) from zero up to the first step at or above the
 * largest value.
 */
export function axisTicks(largest: number): number[] {
  if (largest <= 0) return [0, 1];
  const rough = largest / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const ratio = rough / power;
  const step = (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 2.5 ? 2.5 : ratio <= 5 ? 5 : 10) * power;
  const steps = Math.ceil(largest / step);
  return Array.from({ length: steps + 1 }, (_, i) => i * step);
}
