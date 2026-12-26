import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import WalletsCard from './WalletsCard.jsx';
import { getWallets } from '../../api/wallets.js';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/wallets.js', () => ({ getWallets: vi.fn() }));

// Wallets as the API returns them: available = balance − saved
const cash = { _id: 'w1', name: 'Cash', type: 'cash', color: '#3DB383', balance: 1500000, saved: 500000, available: 1000000, archived: false };
const bank = { _id: 'w2', name: 'Vietcombank', type: 'bank', color: '#4A9FE3', balance: 10000000, saved: 2000000, available: 8000000, archived: false };
const oldCard = { _id: 'w3', name: 'Old card', type: 'ewallet', color: '#F07D62', balance: 70000, saved: 0, available: 70000, archived: true };

function renderCard() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<WalletsCard />} />
        <Route path="/wallets" element={<p>Wallets page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear(); // a card that was folded stays folded on this device
  getWallets.mockReset();
});

describe('WalletsCard', () => {
  it('shows the three numbers of all the wallets together', async () => {
    getWallets.mockResolvedValue([cash, bank]);
    renderCard();

    expect(await screen.findByTestId('wallets-available')).toHaveTextContent(/^9,000,000 ₫$/);
    expect(screen.getByText('Available in all wallets')).toBeInTheDocument();
    expect(screen.getByTestId('wallets-total')).toHaveTextContent(/^11,500,000 ₫$/);
    expect(screen.getByText('Actual balance')).toHaveTextContent(/^Actual balance 11,500,000 ₫$/);
    expect(screen.getByText('Set aside')).toHaveTextContent(/^Set aside 2,500,000 ₫$/);
  });

  it('shows how much can be used in each wallet, not its whole balance', async () => {
    getWallets.mockResolvedValue([cash, bank]);
    renderCard();

    const rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Cash')).toBeInTheDocument();
    expect(within(rows[0]).getByText('1,000,000 ₫')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Vietcombank')).toBeInTheDocument();
    expect(within(rows[1]).getByText('8,000,000 ₫')).toBeInTheDocument();
  });

  it('counts the money of an archived wallet, but does not list the wallet', async () => {
    getWallets.mockResolvedValue([cash, oldCard]);
    renderCard();

    expect(await screen.findByTestId('wallets-available')).toHaveTextContent(/^1,070,000 ₫$/);
    expect(screen.getByTestId('wallets-total')).toHaveTextContent(/^1,570,000 ₫$/);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText('Old card')).not.toBeInTheDocument();
  });

  it('takes the whole balance as available for an answer saved before the wallets had savings', async () => {
    // What a device has kept for offline use since then
    getWallets.mockResolvedValue([{ ...cash, saved: undefined, available: undefined }]);
    renderCard();

    expect(await screen.findByTestId('wallets-available')).toHaveTextContent(/^1,500,000 ₫$/);
    expect(screen.getByText('Set aside')).toHaveTextContent(/^Set aside 0 ₫$/);
    expect(within(screen.getByRole('listitem')).getByText('1,500,000 ₫')).toBeInTheDocument();
  });

  it('shows 0 everywhere and no row without any wallet', async () => {
    getWallets.mockResolvedValue([]);
    renderCard();

    expect(await screen.findByTestId('wallets-available')).toHaveTextContent(/^0 ₫$/);
    expect(screen.getByTestId('wallets-total')).toHaveTextContent(/^0 ₫$/);
    expect(screen.getByText('Set aside')).toHaveTextContent(/^Set aside 0 ₫$/);
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('opens the Wallets page from "View all"', async () => {
    getWallets.mockResolvedValue([cash]);
    renderCard();
    await screen.findByText('Cash');

    await userEvent.click(screen.getByRole('button', { name: 'View all' }));
    expect(screen.getByText('Wallets page')).toBeInTheDocument();
  });

  it('says that the wallets are loading until the API answers', async () => {
    let answer;
    getWallets.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderCard();

    expect(screen.getByRole('status')).toHaveTextContent('Loading wallets…');
    // A 0 here would say that there is no money
    expect(screen.queryByTestId('wallets-available')).not.toBeInTheDocument();

    answer([cash]);
    expect(await screen.findByText('Cash')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows a short message when the wallets cannot be loaded, and "Try again" asks once more', async () => {
    getWallets.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce([cash]);
    renderCard();

    expect(await screen.findByText('Wallets could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByTestId('wallets-available')).not.toBeInTheDocument();
    // The rest of the card is still there
    expect(screen.getByRole('button', { name: 'View all' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Cash')).toBeInTheDocument();
    expect(screen.queryByText('Wallets could not be loaded.')).not.toBeInTheDocument();
    expect(getWallets).toHaveBeenCalledTimes(2);
  });
});
