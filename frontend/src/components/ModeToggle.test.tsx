import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModeToggle } from './ModeToggle';

const html = document.documentElement;
const toggle = () => screen.getByRole('button', { name: 'Dark mode' });
const icon = () => toggle().querySelector('svg');

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  html.removeAttribute('data-mode');
});

describe('ModeToggle', () => {
  it('in light mode is a button named "Dark mode", not pressed, showing a moon', () => {
    render(<ModeToggle />);
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(icon()).toHaveClass('lucide-moon');
  });

  it('switches to dark mode and back, saving each choice', async () => {
    render(<ModeToggle />);

    await userEvent.click(toggle());
    expect(html).toHaveAttribute('data-mode', 'dark');
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(icon()).toHaveClass('lucide-sun');
    expect(localStorage.getItem('accountable-mode')).toBe('dark');

    await userEvent.click(toggle());
    expect(html).toHaveAttribute('data-mode', 'light');
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(icon()).toHaveClass('lucide-moon');
    expect(localStorage.getItem('accountable-mode')).toBe('light');
  });

  it('starts pressed when the page is already dark', () => {
    html.setAttribute('data-mode', 'dark');
    render(<ModeToggle />);
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(icon()).toHaveClass('lucide-sun');
  });

  it("still switches the mode when the choice can't be saved", async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is blocked', 'SecurityError');
    });
    render(<ModeToggle />);
    await userEvent.click(toggle());
    expect(html).toHaveAttribute('data-mode', 'dark');
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('switches from the keyboard with %s', async (_name, key) => {
    render(<ModeToggle />);
    await userEvent.tab();
    expect(toggle()).toHaveFocus();
    await userEvent.keyboard(key);
    expect(html).toHaveAttribute('data-mode', 'dark');
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  });
});
