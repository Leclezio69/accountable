import { describe, expect, it } from 'vitest';
import { axisTicks } from './axis';

describe('axisTicks', () => {
  it('uses round steps up to the first one at or above the largest value', () => {
    expect(axisTicks(108_000)).toEqual([0, 50_000, 100_000, 150_000]);
    expect(axisTicks(40_000)).toEqual([0, 10_000, 20_000, 30_000, 40_000]);
    expect(axisTicks(9_000)).toEqual([0, 2_500, 5_000, 7_500, 10_000]);
    expect(axisTicks(60_000)).toEqual([0, 20_000, 40_000, 60_000]);
    expect(axisTicks(25_000)).toEqual([0, 10_000, 20_000, 30_000]);
  });

  it('still draws an axis when nothing was won', () => {
    expect(axisTicks(0)).toEqual([0, 1]);
  });
});
