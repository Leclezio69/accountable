// Light and dark mode (spec 2.5, UI-6). index.html reads the saved choice and sets it on <html> before the first
// paint, so from then on <html> holds the mode.

export type Mode = 'light' | 'dark';

/** Where this browser keeps the choice. index.html reads the same key. */
export const MODE_KEY = 'accountable-mode';

/** The mode the page is in now. */
export function currentMode(): Mode {
  return document.documentElement.getAttribute('data-mode') === 'dark' ? 'dark' : 'light';
}

/** Switches the page to this mode. The dark tokens apply to <html data-mode="dark">. */
export function applyMode(mode: Mode): void {
  document.documentElement.setAttribute('data-mode', mode);
}

/** Remembers the choice in this browser. If storage is blocked, the mode still changes for this visit. */
export function saveMode(mode: Mode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // The page has already switched. Next time it opens in light mode, the default.
  }
}
