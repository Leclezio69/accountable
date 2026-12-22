// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const css = stripComments(readFileSync(new URL('./tokens.css', import.meta.url), 'utf8'));

/** The custom properties and color-scheme set in the block with this selector, read on their own. */
function declarations(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`tokens.css has no ${selector} block`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+|color-scheme):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

const LIGHT = declarations(':root');
const DARK = declarations(":root[data-mode='dark']");
// Dark mode keeps every light token it doesn't set.
const MODES = { light: LIGHT, dark: { ...LIGHT, ...DARK } };

/** Reads a token's colour in one mode, following var() references to other tokens. */
function palette(tokens: Record<string, string>) {
  const colour = (name: string): string => {
    const value = tokens[`--${name}`];
    if (!value) throw new Error(`--${name} is missing from tokens.css`);
    const reference = value.match(/^var\(--([\w-]+)\)$/);
    return reference ? colour(reference[1]) : value.toLowerCase();
  };
  return colour;
}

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

const TEXT_TOKENS = [
  'ink',
  'ink-muted',
  'sea-green-text',
  'marigold-text',
  'coral-text',
  'cerulean-text',
  'raspberry-text',
];
const TINTS = ['sea-green-tint', 'marigold-tint', 'coral-tint', 'cerulean-tint', 'raspberry-tint'];
// Panels and cards, the page, and dialogs, tooltips and messages.
const SURFACES = ['panel', 'bg', 'raised'];
// Every fill that holds a focusable control, with the focus ring drawn on it. The ring's 2px gap shows the fill.
const RING_ON_FILL = [
  ...TINTS.map((tint) => ({ fill: tint, ring: 'cerulean' })),
  { fill: 'won-fill', ring: 'won-focus' },
  { fill: 'lost-fill', ring: 'lost-focus' },
];
// Fills drawn straight on the page as blocks, such as the pipeline's column headers.
const BLOCKS_ON_PAGE = [...TINTS, 'won-fill', 'lost-fill'];

/** Straight-line distance between two colours in RGB. A rough guide to whether a block shows, not a WCAG measure. */
function rgbDistance(a: string, b: string): number {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [channels(a), channels(b)];
  return Math.hypot(...x.map((value, i) => value - y[i]));
}

describe.each(Object.entries(MODES))('%s mode colours (A11Y-1)', (_mode, tokens) => {
  const colour = palette(tokens);

  it.each(TEXT_TOKENS)('--%s has at least 4.5:1 on every surface', (name) => {
    for (const surface of SURFACES) expect(contrast(colour(name), colour(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it('the focus ring has at least 3:1 on every surface', () => {
    for (const surface of SURFACES) expect(contrast(colour('cerulean'), colour(surface))).toBeGreaterThanOrEqual(3);
  });

  it('the chart line has at least 3:1 on the panels it is drawn in', () => {
    // It's 2.8:1 on the light page background, so it must only ever be drawn inside a panel.
    expect(contrast(colour('sea-green-line'), colour('panel'))).toBeGreaterThanOrEqual(3);
  });

  it.each(TINTS)('ink on --%s has at least 4.5:1', (name) => {
    expect(contrast(colour('ink'), colour(name))).toBeGreaterThanOrEqual(4.5);
  });

  it('Won and Lost text has at least 4.5:1 on their fills', () => {
    expect(contrast(colour('won-text'), colour('won-fill'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colour('lost-text'), colour('lost-fill'))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(RING_ON_FILL)('the focus ring on --$fill has at least 3:1', ({ fill, ring }) => {
    expect(contrast(colour(ring), colour(fill))).toBeGreaterThanOrEqual(3);
  });

  it.each(BLOCKS_ON_PAGE)('--%s stands out from the page background', (name) => {
    // Tints are faint on purpose, so this asks only that they're not the page's own colour. Today's closest is 18.
    expect(rgbDistance(colour(name), colour('bg'))).toBeGreaterThanOrEqual(15);
  });
});

describe('colours that are the same in both modes (A11Y-1)', () => {
  const colour = palette(LIGHT);

  it.each(['sea-green', 'marigold', 'coral', 'sea-mist'])('Midnight text on --%s has at least 4.5:1', (name) => {
    expect(contrast(colour('midnight'), colour(name))).toBeGreaterThanOrEqual(4.5);
  });

  it('white text on the Late badge and the Delete button has at least 4.5:1', () => {
    expect(contrast(colour('white'), colour('raspberry-fill'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the sidebar: Sea Mist and white text on Midnight, and a Sea Green focus ring', () => {
    expect(contrast(colour('sea-mist'), colour('midnight'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colour('white'), colour('midnight'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colour('sea-green'), colour('midnight'))).toBeGreaterThanOrEqual(3);
  });
});

describe('dark mode tokens', () => {
  it('sets only tokens that light mode sets too, so light mode never misses one', () => {
    const tokens = Object.keys(DARK).filter((name) => name.startsWith('--'));
    expect(tokens.length).toBeGreaterThan(20);
    expect(tokens.filter((name) => !(name in LIGHT))).toEqual([]);
  });

  it('asks the browser to draw its own controls dark', () => {
    expect(DARK['color-scheme']).toBe('dark');
  });
});

// Every CSS named colour, so a stray "white" or "black" is caught as surely as a hex value.
const NAMED_COLOURS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
  cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
  firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
  hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
  mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
  midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen`.split(/\s+/),
);
const HEX = /#[0-9a-f]{3,8}\b/i;
const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

/** The words in a CSS value, leaving out token names inside var() and quoted text. */
function plainWords(value: string): string[] {
  const plain = value.replace(/var\([^)]*\)|(['"]).*?\1/g, '');
  return plain.toLowerCase().match(/[a-z]+/g) ?? [];
}

/** Declaration values in a stylesheet that hold a colour of their own. */
function coloursInCss(text: string): string[] {
  const values = [...stripComments(text).matchAll(/[\w-]+\s*:\s*([^;{}]+)[;}]/g)].map(([, value]) => value.trim());
  return values.filter(
    (value) => HEX.test(value) || COLOUR_FUNCTION.test(value) || plainWords(value).some((w) => NAMED_COLOURS.has(w)),
  );
}

/** Colours in a script, such as '#fff', 'rgba(0, 0, 0, 0.1)' or 'white'. */
function coloursInScript(text: string): string[] {
  const code = stripComments(text);
  const values = [...code.matchAll(new RegExp(`${HEX.source}|${COLOUR_FUNCTION.source}[^)]*\\)`, 'gi'))];
  const named = [...code.matchAll(/(['"`])([a-z]+)\1/gi)].filter(([, , word]) => NAMED_COLOURS.has(word.toLowerCase()));
  return [...values.map(([value]) => value), ...named.map(([literal]) => literal)];
}

describe('colours stay in tokens.css (spec 2.5)', () => {
  it('no stylesheet or script outside tokens.css holds a colour value', () => {
    const src = new URL('../', import.meta.url);
    const files = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => /\.(css|tsx?)$/.test(file))
      // Tests check colours, so they may name them.
      .filter((file) => file !== 'styles/tokens.css' && !/\.test\.tsx?$/.test(file) && !file.startsWith('test/'));
    expect(files.length).toBeGreaterThan(50);

    const found = files.flatMap((file) => {
      const text = readFileSync(new URL(file, src), 'utf8');
      const colours = file.endsWith('.css') ? coloursInCss(text) : coloursInScript(text);
      return colours.map((colour) => `${file}: ${colour}`);
    });
    expect(found).toEqual([]);
  });
});
