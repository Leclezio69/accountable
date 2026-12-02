import { describe, expect, it } from 'vitest';
import { isOpenStage, OPEN_STAGES, STAGES, stageName, usualProbability } from './stages';

describe('stages', () => {
  it('are open until a deal is won or lost', () => {
    expect(STAGES.filter(isOpenStage)).toEqual(OPEN_STAGES);
    expect(isOpenStage('won')).toBe(false);
    expect(isOpenStage('lost')).toBe(false);
  });

  it('have a name and a usual probability', () => {
    expect(STAGES.map(stageName)).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']);
    expect(STAGES.map(usualProbability)).toEqual([10, 25, 50, 75, 100, 0]);
  });
});
