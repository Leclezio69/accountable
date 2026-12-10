import { afterEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../../index.html?raw';
import { applyMode, currentMode, MODE_KEY, saveMode } from './mode';

// The script in index.html's <head> that runs before the first paint.
const openingScript = indexHtml.match(/<script>([\s\S]*?)<\/script>/)![1];

/** Runs index.html's own script, as the browser does when the page opens. */
function openPage() {
  new Function(openingScript)();
}

function blockStorage() {
  const denied = () => {
    throw new DOMException('Storage is blocked', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied);
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.removeAttribute('data-mode');
});

describe('opening the page (UI-6)', () => {
  it('opens in light mode when nothing is stored', () => {
    openPage();
    expect(currentMode()).toBe('light');
  });

  it('opens in dark mode when dark is stored', () => {
    localStorage.setItem(MODE_KEY, 'dark');
    openPage();
    expect(document.documentElement).toHaveAttribute('data-mode', 'dark');
    expect(currentMode()).toBe('dark');
  });

  it.each(['light', 'Dark', 'night', ''])('opens in light mode when "%s" is stored', (value) => {
    localStorage.setItem(MODE_KEY, value);
    openPage();
    expect(currentMode()).toBe('light');
  });

  it("opens in light mode when storage can't be read", () => {
    blockStorage();
    expect(openPage).not.toThrow();
    expect(currentMode()).toBe('light');
  });
});

describe('switching and saving the mode', () => {
  it('applies a mode by setting data-mode on <html>', () => {
    applyMode('dark');
    expect(document.documentElement).toHaveAttribute('data-mode', 'dark');
    expect(currentMode()).toBe('dark');
    applyMode('light');
    expect(document.documentElement).toHaveAttribute('data-mode', 'light');
    expect(currentMode()).toBe('light');
  });

  it.each(['light', 'dark'] as const)('saves %s under accountable-mode', (mode) => {
    saveMode(mode);
    expect(localStorage.getItem('accountable-mode')).toBe(mode);
  });

  it("doesn't throw when storage is blocked", () => {
    blockStorage();
    expect(() => saveMode('dark')).not.toThrow();
  });

  it('a saved choice opens the next visit in that mode', () => {
    saveMode('dark');
    openPage();
    expect(currentMode()).toBe('dark');
  });
});
