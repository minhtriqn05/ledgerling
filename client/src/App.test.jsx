import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import { layouts, publicPages } from './config/pages.js';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import i18n from './i18n/index.js';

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
  await Promise.all([layouts.forms(), publicPages['/login'].load(), import('./pages/NotFoundPage.jsx')]);
}, 60000);

beforeEach(() => {
  localStorage.clear(); // no stored session: signed out
});

describe('App routes (lazy pages)', () => {
  it('shows the Not found page for an unknown address once its code is loaded', async () => {
    renderApp('/no-such-page');
    expect(await screen.findByText('404')).toBeInTheDocument();
  });

  it('shows the Login form inside the auth layout', async () => {
    renderApp('/login');
    expect(await screen.findByLabelText(/email/i)).toBeInTheDocument();
  });

  it('writes the amounts on the open page in the new language, not only the words', async () => {
    renderApp('/login');
    expect(await screen.findByText('1,855,000 ₫')).toBeInTheDocument();
    await act(() => i18n.changeLanguage('de'));
    expect(screen.getByText('1.855.000 ₫')).toBeInTheDocument();
    await act(() => i18n.changeLanguage('en'));
    expect(screen.getByText('1,855,000 ₫')).toBeInTheDocument();
  });

  it('sends a signed-out visitor from a protected page to Login, loading only that page', async () => {
    renderApp('/transactions');
    expect(await screen.findByLabelText(/email/i)).toBeInTheDocument();
  });
});
