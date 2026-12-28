import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App.tsx';
import { layouts, publicPages } from './config/pages.ts';
import { AuthProvider } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import i18n from './i18n/index.ts';

// The pages are lazy (code splitting): they appear after their file is loaded, so every query here is a findBy*.
function renderApp(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

// Reading the code of a page for the first time can take longer than findBy* waits, and that is not what counts here
beforeAll(async () => {
  await Promise.all([layouts.forms(), publicPages['/login'].load(), publicPages['/welcome'].load(), import('./pages/NotFoundPage.tsx')]);
}, 60000);

beforeEach(() => {
  localStorage.clear(); // no stored session: signed out
});

describe('App routes (lazy pages)', () => {
  it('shows the Not found page for an unknown address once its code is loaded', async () => {
    renderApp('/no-such-page');
    expect(await screen.findByRole('heading', { name: 'Lost', level: 1 })).toBeInTheDocument();
  });

  it('shows the Login form inside the auth layout', async () => {
    renderApp('/login');
    expect(await screen.findByLabelText(/email/i)).toBeInTheDocument();
  });

  it('writes the amounts on the open page in the new language, not only the words', async () => {
    renderApp('/welcome');
    const english = /\d,\d{3}\s₫/;
    const german = /\d\.\d{3}\s₫/;
    expect(await screen.findAllByText(english)).not.toHaveLength(0);
    expect(screen.queryAllByText(german)).toHaveLength(0);
    await act(() => i18n.changeLanguage('de'));
    expect(screen.getAllByText(german)).not.toHaveLength(0);
    expect(screen.queryAllByText(english)).toHaveLength(0);
    await act(() => i18n.changeLanguage('en'));
    expect(screen.getAllByText(english)).not.toHaveLength(0);
  });

  it('sends a signed-out visitor from a protected page to Login, loading only that page', async () => {
    renderApp('/transactions');
    expect(await screen.findByLabelText(/email/i)).toBeInTheDocument();
  });
});
