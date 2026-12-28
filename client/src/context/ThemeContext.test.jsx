import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider, useTheme } from './ThemeContext.tsx';
import { cssVar } from '../utils/cssVar.ts';
import { THEME_STORAGE_KEY } from '../utils/theme.ts';

// A matchMedia whose "dark" answer the test can change, with the listeners of the real one
let systemDark;
let listeners;
const originalMatchMedia = window.matchMedia;

beforeEach(() => {
  systemDark = false;
  listeners = [];
  window.matchMedia = (query) => ({
    media: query,
    get matches() {
      return query.includes('dark') ? systemDark : query.includes('reduce');
    },
    addEventListener: (_event, listener) => listeners.push(listener),
    removeEventListener: (_event, listener) => {
      listeners = listeners.filter((l) => l !== listener);
    },
  });
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

function Probe() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <>
      <p data-testid="state">{`${theme}/${resolvedTheme}`}</p>
      <button onClick={() => setTheme('dark')}>Dark</button>
      <button onClick={() => setTheme('light')}>Light</button>
      <button onClick={() => setTheme('system')}>System</button>
    </>
  );
}

const renderProbe = () =>
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>
  );

describe('ThemeProvider', () => {
  it('follows the device when nothing was chosen', () => {
    renderProbe();
    expect(screen.getByTestId('state')).toHaveTextContent('system/light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('is dark on a dark device when nothing was chosen', () => {
    systemDark = true;
    renderProbe();
    expect(screen.getByTestId('state')).toHaveTextContent('system/dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('system is light on a light device', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'system');
    renderProbe();
    expect(screen.getByTestId('state')).toHaveTextContent('system/light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('starts with the theme stored in localStorage', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    renderProbe();
    expect(screen.getByTestId('state')).toHaveTextContent('dark/dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('changes <html data-theme> and localStorage when a theme is chosen', async () => {
    renderProbe();
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }));

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getByTestId('state')).toHaveTextContent('dark/dark');

    await userEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('follows the device while the choice is system', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'system');
    renderProbe();
    act(() => {
      systemDark = true;
      listeners.forEach((listener) => listener({ matches: true }));
    });

    expect(screen.getByTestId('state')).toHaveTextContent('system/dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('gives a chart the colors of the new theme: nothing it was given tells it that they are others now', async () => {
    const colors = document.createElement('style');
    colors.textContent = ':root { --chart-spent: black; } :root[data-theme="light"] { --chart-spent: white; }';
    document.head.append(colors);
    function Chart() {
      useTheme();
      return <p>The bars stand on {cssVar('--chart-spent')}</p>;
    }
    render(
      <ThemeProvider>
        <Probe />
        <Chart />
      </ThemeProvider>
    );
    expect(screen.getByText('The bars stand on black')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(screen.getByText('The bars stand on white')).toBeInTheDocument();
    colors.remove();
  });

  it('ignores the device once light or dark is chosen', async () => {
    renderProbe();
    await userEvent.click(screen.getByRole('button', { name: 'Light' }));
    act(() => {
      systemDark = true;
      listeners.forEach((listener) => listener({ matches: true }));
    });

    expect(screen.getByTestId('state')).toHaveTextContent('light/light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('answers light without a provider', () => {
    render(<Probe />);
    expect(screen.getByTestId('state')).toHaveTextContent('system/light');
  });
});
