import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18n from '../../i18n/index.ts';
import GoalFacts from './GoalFacts.tsx';

// A goal as the API returns it. Each test changes only what it needs.
function makeGoal(overrides = {}) {
  return {
    _id: 'g1',
    name: 'New laptop',
    targetAmount: 3000000,
    savedAmount: 1000000,
    deadline: '2027-01-28T05:00:00.000Z',
    progress: 33.3,
    remaining: 2000000,
    completed: false,
    ...overrides,
  };
}

// today is fixed, so the days left never depend on the date the test runs
const renderFacts = (goal) => render(<GoalFacts goal={goal} today="2026-10-30" />);
const REACHED = { savedAmount: 3000000, progress: 100, remaining: 0, completed: true };

describe('GoalFacts', () => {
  it('shows what is saved, what is left, the deadline and how much to save each month', () => {
    renderFacts(makeGoal());

    expect(screen.getByText('1,000,000 ₫ saved of 3,000,000 ₫')).toBeInTheDocument();
    expect(screen.getByText('2,000,000 ₫ to go')).toBeInTheDocument();
    expect(screen.getByText('Due 28 Jan 2027')).toBeInTheDocument();
    expect(screen.getByText('90 days left')).toBeInTheDocument();
    // 2,000,000 left, 90 days = 3 months
    expect(screen.getByText('Save 666,667 ₫ per month to reach it')).toBeInTheDocument();
  });

  it.each([
    ['on the day', '2026-10-30T05:00:00.000Z', 'Due today'],
    ['once it has passed', '2026-10-27T05:00:00.000Z', '3 days overdue'],
  ])('has no per-month line %s of its deadline', (_when, deadline, text) => {
    renderFacts(makeGoal({ deadline }));
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText(/per month/)).not.toBeInTheDocument();
  });

  it('has no deadline line and no per-month line without a deadline', () => {
    renderFacts(makeGoal({ deadline: null }));
    expect(screen.queryByText(/^Due |days left|per month/)).not.toBeInTheDocument();
  });

  it('says that the goal is reached, and then the days left no longer matter', () => {
    renderFacts(makeGoal(REACHED));
    expect(screen.getByText('Goal reached')).toBeInTheDocument();
    expect(screen.queryByText(/to go|per month|days left/)).not.toBeInTheDocument();
  });
});

describe('GoalFacts: where the money is set aside', () => {
  // 1,000,000 ₫ of the goal is in two wallets, the one with the most first, as the API sends them
  const wallets = [
    { wallet: { _id: 'w2', name: 'Vietcombank' }, saved: 700000 },
    { wallet: { _id: 'w1', name: 'Cash' }, saved: 300000 },
  ];
  afterEach(() => i18n.changeLanguage('en'));

  it('names each wallet with the money it holds for the goal', () => {
    renderFacts(makeGoal({ wallets }));
    expect(screen.getByText('Set aside in: Vietcombank 700,000 ₫ · Cash 300,000 ₫')).toBeInTheDocument();
  });

  it('names a single one without a separator', () => {
    renderFacts(makeGoal({ wallets: [{ ...wallets[0], saved: 1000000 }] }));
    expect(screen.getByText('Set aside in: Vietcombank 1,000,000 ₫')).toBeInTheDocument();
  });

  it('says it in Vietnamese, with đ right after the amounts', async () => {
    await i18n.changeLanguage('vi');
    renderFacts(makeGoal({ wallets }));
    expect(screen.getByText('Đang để dành trong: Vietcombank 700.000đ · Cash 300.000đ')).toBeInTheDocument();
  });

  it.each([
    ['no money is set aside yet', { savedAmount: 0, progress: 0, remaining: 3000000, wallets: [] }],
    // For some minutes after a deploy the API can be older than the app
    ['the answer names no wallets', { wallets: undefined }],
  ])('has no such line when %s', (_when, overrides) => {
    renderFacts(makeGoal(overrides));
    expect(screen.queryByText(/Set aside in/)).not.toBeInTheDocument();
  });
});
