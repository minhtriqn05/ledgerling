import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import WelcomePage from './WelcomePage.tsx';
import { useAuth } from '../context/AuthContext.tsx';

vi.mock('../context/AuthContext.tsx', () => ({ useAuth: vi.fn() }));
// The language picker is its own component with its own tests
vi.mock('../components/LanguageSwitcher/LanguageSwitcher.tsx', () => ({ default: () => <div>Language picker</div> }));

const loginAsDemo = vi.fn();

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/welcome']}>
      <Routes>
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/" element={<p>Dashboard page</p>} />
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/register" element={<p>Register page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  loginAsDemo.mockReset();
  useAuth.mockReturnValue({ user: null, loading: false, loginAsDemo });
});

describe('WelcomePage', () => {
  it('opens with one h1 and the ways in: the demo, one day, Log in, and an account at the end', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Where did all the money go?');
    expect(screen.getByRole('button', { name: 'Try the demo' })).toBeEnabled();
    expect(screen.getByRole('link', { name: 'See one day' })).toHaveAttribute('href', '#one-day');
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Create a free account' })).toHaveAttribute('href', '/register');
  });

  it('says the amount of the day once to a screen reader, and it is the sum of the four of the evening', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(screen.getByText(/You spent/)).toHaveTextContent(/185,000/);

    await user.click(screen.getByRole('tab', { name: /23:00/ }));
    const evening = screen.getByRole('tabpanel');
    for (const amount of ['185,000', '35,000', '45,000', '60,000']) expect(evening).toHaveTextContent(amount);
  });

  it('reads a typed line like the app does', async () => {
    const user = userEvent.setup();
    renderPage();
    const part = screen.getByRole('region', { name: 'Write it like a message' });
    const line = within(part).getByRole('textbox', { name: 'Your line' });
    expect(line).toHaveValue('milk tea 45k yesterday');
    expect(part).toHaveTextContent(/45,000/);

    await user.clear(line);
    expect(part).toHaveTextContent('Add an amount, for example 35k');
    await user.click(within(part).getByRole('button', { name: 'rent 1.5tr' }));
    expect(part).toHaveTextContent(/1,500,000/);
    expect(part).toHaveTextContent('Home');
  });

  it('has the chart for the keyboard too', async () => {
    const user = userEvent.setup();
    renderPage();
    const chart = screen.getByRole('slider', { name: /Spending added up through December/ });
    chart.focus();
    await user.keyboard('{End}');
    expect(chart).toHaveAttribute('aria-valuetext', expect.stringContaining('5,420,000'));
  });

  it('has a footer with a link to GitHub that opens in a new tab', () => {
    renderPage();

    const link = screen.getByRole('link', { name: /View on GitHub/ });
    expect(link).toHaveAttribute('href', 'https://github.com/minhtriqn05/ledgerling');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('says the server is starting while the demo account signs in, and disables the button', async () => {
    const user = userEvent.setup();
    loginAsDemo.mockReturnValue(new Promise(() => {})); // the free server is still waking up
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Try the demo' }));

    expect(loginAsDemo).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Starting the server, this can take up to a minute…');
    expect(screen.getByRole('button', { name: 'Try the demo' })).toBeDisabled();
  });

  it('shows the error and enables the button again when the demo is not available', async () => {
    const user = userEvent.setup();
    loginAsDemo.mockRejectedValue({ response: { data: { code: 'DEMO_UNAVAILABLE', message: 'Demo account is not available' } } });
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Try the demo' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The demo is not available right now'));
    expect(screen.getByRole('button', { name: 'Try the demo' })).toBeEnabled();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('opens the Dashboard after the demo signed in', async () => {
    const user = userEvent.setup();
    loginAsDemo.mockResolvedValue(true);
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Try the demo' }));
    expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  });

  it('goes nowhere when somebody has signed in another way before the demo answered', async () => {
    const user = userEvent.setup();
    loginAsDemo.mockResolvedValue(false);
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Try the demo' }));
    await waitFor(() => expect(loginAsDemo).toHaveBeenCalled());
    expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
  });

  it('shows a signed-in user the page with Open app instead of Log in, a new account and the demo', () => {
    useAuth.mockReturnValue({ user: { name: 'Tri' }, loading: false, loginAsDemo });
    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Where did all the money go?');
    // The header, the first scene and the last one have it
    const openApp = screen.getAllByRole('link', { name: 'Open app' });
    expect(openApp).toHaveLength(3);
    for (const link of openApp) expect(link).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create a free account' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try the demo' })).not.toBeInTheDocument();
    expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
  });

  it('links to About, Privacy and Terms in the footer', () => {
    renderPage();

    const links = screen.getByRole('navigation', { name: 'About this site' });
    expect(within(links).getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
    expect(within(links).getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
    expect(within(links).getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
  });

  it('waits while a stored token is being checked, without showing the page or redirecting', () => {
    useAuth.mockReturnValue({ user: null, loading: true, loginAsDemo });
    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByText('Dashboard page')).not.toBeInTheDocument();
  });
});
