import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { getTags } from '../../api/tags.ts';
import { notLoaded } from '../../test/answers.js';
import FilterBar from './FilterBar.tsx';
import FilterSheet from './FilterSheet.tsx';
import { readFilters } from './transactionFilters.ts';

vi.mock('../../api/tags.ts', () => ({ getTags: vi.fn() }));

const ID = '652f1c2e8b1a4c0012345678';
const WALLET = '652f1c2e8b1a4c0012345679';
const FOOD = { _id: ID, name: 'Food', type: 'expense', color: '#FF7043', icon: 'utensils' };
const SALARY = { _id: 'c2', name: 'Salary', type: 'income', color: '#FF7043', icon: 'wallet' };
const CASH = { _id: WALLET, name: 'Cash', type: 'cash', color: '#3DB383', archived: false };

const change = vi.fn();
const clearFilters = vi.fn();
const onOpenFilters = vi.fn();
const selection = { active: false, start: vi.fn(), clear: vi.fn() };

// What useTransactions() gives, with the filters of an address
const listOf = (query, answers) => ({
  filters: readFilters(new URLSearchParams(query)),
  categories: { data: [FOOD, SALARY], reload: vi.fn() },
  wallets: { data: [CASH], reload: vi.fn() },
  searchBox: 0,
  change,
  clearFilters,
  ...answers,
});
const renderBar = (query = '', chosen = selection) =>
  render(<FilterBar list={listOf(query)} selection={chosen} onOpenFilters={onOpenFilters} />, { wrapper: MemoryRouter });

const button = (name) => screen.getByRole('button', { name });
const removable = () => screen.queryAllByRole('button', { name: /^Remove the filter/ }).map((chip) => chip.textContent);

// It is 2026: a day of this year has no year
beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-10-26T05:00:00.000Z'), toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

beforeEach(() => {
  vi.resetAllMocks();
  getTags.mockResolvedValue([{ tag: 'work', count: 2 }]);
});

describe('FilterBar', () => {
  it('opens the sheet with all filters', async () => {
    renderBar();
    await userEvent.click(button('Filters'));
    expect(onOpenFilters).toHaveBeenCalledOnce();
  });

  it.each([
    ['', []],
    // These are on screen by themselves: the month in the head, the word in the search box, the kind as a chosen chip
    ['month=2026-02&q=coffee&kind=income', []],
    [`category=${ID}`, ['Food']],
    [`category=${ID}&wallet=${WALLET}&sort=amount`, ['Food', 'Cash', 'Lowest amount']],
    ['tag=work', ['#work']],
    // Two days are one range
    ['from=2026-10-01&to=2026-10-05', ['1 Oct to 5 Oct']],
    ['from=2026-10-05&to=2026-10-05', ['5 Oct']],
    ['from=2026-10-05', ['From 5 Oct']],
    ['to=2026-10-05', ['Until 5 Oct']],
    // The one that was just deleted
    ['category=652f1c2e8b1a4c0012345000', ['…']],
  ])('names every filter that is set (%s)', (query, names) => {
    renderBar(query);
    expect(removable()).toEqual(names);
  });

  it.each([
    [`category=${ID}`, 'Food', { category: '' }],
    [`wallet=${WALLET}`, 'Cash', { wallet: '' }],
    ['sort=amount', 'Lowest amount', { sort: '' }],
    ['tag=work', '#work', { tag: '' }],
    ['from=2026-10-01', 'From 1 Oct', { from: '', to: '' }],
  ])('a press takes one away (%s)', async (query, name, without) => {
    renderBar(query);
    await userEvent.click(button(`Remove the filter ${name}`));
    expect(change).toHaveBeenCalledExactlyOnceWith(without);
  });

  it('a kind is one press away', async () => {
    renderBar('kind=income');
    expect(button('Income')).toHaveAttribute('aria-pressed', 'true');
    expect(button('Everything')).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button('Debts'));
    expect(change).toHaveBeenCalledExactlyOnceWith({ kind: 'debt' });
  });

  it('starts and stops choosing rows', async () => {
    const { unmount } = renderBar();
    await userEvent.click(button('Select'));
    expect(selection.start).toHaveBeenCalledOnce();
    unmount();
    renderBar('', { ...selection, active: true });
    await userEvent.click(button('Select'));
    expect(selection.clear).toHaveBeenCalledOnce();
  });
});

describe('FilterSheet', () => {
  const onClose = vi.fn();
  const renderSheet = (query = '', answers) => render(<FilterSheet list={listOf(query, answers)} onClose={onClose} />);
  const group = (name) => within(screen.getByRole('group', { name }));

  it('sets a filter at once', async () => {
    renderSheet();
    await userEvent.click(group('Wallet').getByRole('button', { name: 'Cash' }));
    expect(change).toHaveBeenLastCalledWith({ wallet: WALLET });
    await userEvent.click(group('Sort').getByRole('button', { name: 'Highest amount' }));
    expect(change).toHaveBeenLastCalledWith({ sort: '-amount' });
    await userEvent.click(await screen.findByRole('button', { name: '#work' }));
    expect(change).toHaveBeenLastCalledWith({ tag: 'work' });
  });

  it('offers the categories of the chosen kind, and a second press takes the category away', async () => {
    const { unmount } = renderSheet('kind=income');
    expect(button('Salary')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Food' })).not.toBeInTheDocument();
    unmount();

    renderSheet(`category=${ID}`);
    await userEvent.click(button('Food'));
    expect(change).toHaveBeenLastCalledWith({ category: '' });
  });

  it('says that the categories could not be read, and asks for them again together with the wallets', async () => {
    const categories = notLoaded(vi.fn());
    const wallets = notLoaded(vi.fn());
    renderSheet('', { categories, wallets });
    expect(screen.getByText('Categories could not be loaded.')).toBeInTheDocument();
    await userEvent.click(button('Try again'));
    expect(categories.reload).toHaveBeenCalledOnce();
    expect(wallets.reload).toHaveBeenCalledOnce();
  });

  it('clears every filter, or shows what they give', async () => {
    renderSheet('sort=amount');
    await userEvent.click(button('Clear all'));
    expect(clearFilters).toHaveBeenCalledOnce();
    await userEvent.click(button('See the results'));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
