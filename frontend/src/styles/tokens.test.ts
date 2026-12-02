// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

const tokens = Object.fromEntries(
  [...css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, name, value]) => [name, value.toLowerCase()]),
);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio between two colours. */
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const WHITE = '#ffffff';
const token = (name: string) => {
  const value = tokens[name];
  if (!value) throw new Error(`--${name} is missing from tokens.css`);
  return value;
};

describe('colour tokens (A11Y-1)', () => {
  const textTokens = [
    'ink',
    'ink-muted',
    'sea-green-text',
    'marigold-text',
    'coral-text',
    'cerulean-text',
    'raspberry-text',
  ];

  it.each(textTokens)('--%s has at least 4.5:1 on white and on the page background', (name) => {
    expect(contrast(token(name), WHITE)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(name), token('bg'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the chart line has at least 3:1 on the white panels it is drawn in', () => {
    // It's 2.8:1 on the page background, so it must only ever be drawn inside a panel.
    expect(contrast(token('sea-green-line'), WHITE)).toBeGreaterThanOrEqual(3);
  });

  it('the focus ring has at least 3:1 on white and on the page background', () => {
    expect(contrast(token('cerulean'), WHITE)).toBeGreaterThanOrEqual(3);
    expect(contrast(token('cerulean'), token('bg'))).toBeGreaterThanOrEqual(3);
  });

  it.each([
    'sea-green',
    'marigold',
    'coral',
    'sea-mist',
    'sea-green-tint',
    'marigold-tint',
    'coral-tint',
    'cerulean-tint',
    'raspberry-tint',
  ])('Midnight text on --%s has at least 4.5:1', (name) => {
    expect(contrast(token('ink'), token(name))).toBeGreaterThanOrEqual(4.5);
  });

  it('white text on the Late badge and the Delete button has at least 4.5:1', () => {
    expect(contrast(WHITE, token('raspberry-text'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the sidebar: Sea Mist text on Midnight, and a Sea Green focus ring', () => {
    expect(contrast(token('sea-mist'), token('ink'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('sea-green'), token('ink'))).toBeGreaterThanOrEqual(3);
  });
});
