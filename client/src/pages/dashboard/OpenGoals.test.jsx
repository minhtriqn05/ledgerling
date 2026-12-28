import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MoneyPlaces from './MoneyPlaces.tsx';
import OpenGoals from './OpenGoals.tsx';
import { getGoals } from '../../api/goals.ts';
import { getWallets } from '../../api/wallets.ts';
import { renderInApp } from '../../test/inApp.jsx';

vi.mock('../../api/goals.ts', () => ({ getGoals: vi.fn() }));
vi.mock('../../api/wallets.ts', () => ({ getWallets: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

const makeGoal = (name, overrides) => ({
  _id: name, name, targetAmount: 1000000, savedAmount: 250000, deadline: null, progress: 25, remaining: 750000, completed: false, ...overrides,
});
const makeWallet = (name, overrides) => ({ _id: name, name, type: 'bank', balance: 1500000, saved: 500000, available: 1000000, archived: false, ...overrides });
const names = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);

beforeEach(() => vi.resetAllMocks());

describe('OpenGoals', () => {
  it('shows the first six goals in the order of the API, and money goes in from here', async () => {
    getGoals.mockResolvedValue(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name) => makeGoal(name)));
    const { lent } = renderInApp(<OpenGoals />);
    await screen.findByRole('progressbar', { name: 'A' });
    expect(names()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    await userEvent.click(screen.getAllByRole('button', { name: 'Add' })[1]);
    expect(lent.openEntry).toHaveBeenCalledWith({ kind: 'deposit', goal: expect.objectContaining({ name: 'B' }) });
  });

  it('shows a goal that is being saved without its share, which only the API works out', async () => {
    getGoals.mockResolvedValue([makeGoal('Trip', { savedAmount: 0, saving: true, progress: undefined, remaining: undefined })]);
    renderInApp(<OpenGoals />);
    const card = await screen.findByRole('article', { name: 'Trip' });
    expect(card).toHaveAttribute('aria-busy', 'true');
    expect(card).not.toHaveTextContent('%');
  });

  it('invites to create a first goal, right here', async () => {
    getGoals.mockResolvedValue([]);
    renderInApp(<OpenGoals />);
    await userEvent.click(await screen.findByRole('button', { name: 'Create a savings goal' }));
    expect(await screen.findByRole('dialog', { name: 'New goal' })).toBeInTheDocument();
  });

  it('says when the goals cannot be loaded, and "Try again" loads them', async () => {
    getGoals.mockRejectedValueOnce(new Error('network')).mockResolvedValue([makeGoal('Trip')]);
    renderInApp(<OpenGoals />);
    expect(await screen.findByText('Savings could not be loaded.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('progressbar', { name: 'Trip' })).toBeInTheDocument();
  });

  it('leads to the Savings page', async () => {
    getGoals.mockResolvedValue([]);
    const { router } = renderInApp(<OpenGoals />);
    await userEvent.click(screen.getByText('See the goals'));
    expect(router.state.location.pathname).toBe('/savings');
  });
});

describe('MoneyPlaces', () => {
  it('shows what can be used in each wallet in use, and leaves out an archived one', async () => {
    getWallets.mockResolvedValue([makeWallet('Cash'), makeWallet('Old card', { archived: true }), makeWallet('Bank', { available: 8000000 })]);
    renderInApp(<MoneyPlaces />);
    expect(await screen.findAllByTestId('wallet-card')).toHaveLength(2);
    expect(names()).toEqual(['Cash', 'Bank']);
    expect(screen.getAllByTestId('wallet-available').map((amount) => amount.textContent.replace(/\s/g, ' '))).toEqual(['1,000,000 ₫', '8,000,000 ₫']);
  });

  it('says that the wallets are loading, and loads them again after a failure', async () => {
    getWallets.mockRejectedValueOnce(new Error('network')).mockResolvedValue([makeWallet('Cash')]);
    renderInApp(<MoneyPlaces />);
    expect(screen.getByText('Loading wallets…')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('wallet-card')).toBeInTheDocument();
  });
});
