import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NotFoundPage from './NotFoundPage.tsx';
import { useAuth } from '../context/AuthContext.tsx';

vi.mock('../context/AuthContext.tsx', () => ({ useAuth: vi.fn() }));

function renderPage(user) {
  useAuth.mockReturnValue({ user });
  render(
    <MemoryRouter initialEntries={['/no-such-page']}>
      <Routes>
        <Route path="/" element={<p>The Dashboard</p>} />
        <Route path="/welcome" element={<p>The home page</p>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('NotFoundPage', () => {
  it('leads somebody who is signed in back to the Dashboard', async () => {
    renderPage({ _id: 'u1' });

    expect(screen.getByRole('heading', { name: 'Lost', level: 1 })).toBeInTheDocument();
    // Every other page is one press away too
    expect(screen.getByRole('link', { name: 'Budgets' })).toHaveAttribute('href', '/budgets');
    await userEvent.click(screen.getByRole('button', { name: 'Go to Dashboard' }));
    expect(screen.getByText('The Dashboard')).toBeInTheDocument();
  });

  it('leads a visitor to the home page: the Dashboard would only ask for a password', async () => {
    renderPage(null);

    expect(screen.queryByRole('button', { name: 'Go to Dashboard' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByText('The home page')).toBeInTheDocument();
  });
});
