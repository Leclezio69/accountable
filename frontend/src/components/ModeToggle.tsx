import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { applyMode, currentMode, saveMode, type Mode } from '../lib/mode';

/**
 * Switches between light and dark mode, and remembers the choice (UI-6). Its name stays "Dark mode", and only its
 * pressed state and icon change (spec 2.8). It starts from <html>, which already holds the mode when it mounts.
 */
export function ModeToggle() {
  const [mode, setMode] = useState<Mode>(currentMode);
  const dark = mode === 'dark';

  function toggle() {
    const next = dark ? 'light' : 'dark';
    applyMode(next);
    saveMode(next);
    setMode(next);
  }

  return (
    <button type="button" className="icon-button" aria-label="Dark mode" aria-pressed={dark} onClick={toggle}>
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
