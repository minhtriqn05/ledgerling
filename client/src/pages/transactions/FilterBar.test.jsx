import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import FilterBar from './FilterBar.jsx';
import { readFilters } from './transactionFilters.js';

const ID = '652f1c2e8b1a4c0012345678';
const FOOD = { _id: ID, name: 'Food', type: 'expense', color: '#FF7043', icon: 'utensils' };
const CASH = { _id: ID, name: 'Cash', type: 'cash', color: '#3DB383', archived: false };

const change = vi.fn();
const clearFilters = vi.fn();

// What useTransactions() gives, with the filters of an address
function renderBar(query = '') {
  const list = {
    filters: readFilters(new URLSearchParams(query)),
    categories: { data: [FOOD], reload: vi.fn() },
    wallets: { data: [CASH], reload: vi.fn() },
    searchBox: 0,
    change,
    clearFilters,
  };
  return render(<FilterBar list={list} />, { wrapper: MemoryRouter });
}

const filtersButton = () => screen.getByRole('button', { name: /^Filters/ });
const clearButton = () => screen.queryByRole('button', { name: 'Clear filters' });

beforeEach(() => {
  vi.resetAllMocks();
});

// The style sheet shows this button only on a phone, and hides the fields there until it is pressed
describe('FilterBar: the button of the phone', () => {
  it('opens and closes the fields', async () => {
    const { container } = renderBar();
    expect(filtersButton()).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelector('[data-open]')).toBeNull();

    await userEvent.click(filtersButton());
    expect(filtersButton()).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelector('[data-open]')).not.toBeNull();

    await userEvent.click(filtersButton());
    expect(filtersButton()).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    ['', /^Filters$/],
    [`category=${ID}`, /^Filters.*1 filter in use$/],
    [`category=${ID}&wallet=${ID}&sort=amount`, /^Filters.*3 filters in use$/],
    // Two days are one range
    ['from=2026-10-01&to=2026-10-05', /^Filters.*1 filter in use$/],
    // These two are on screen by themselves: the word in the search box, the tag as a chip
    ['q=coffee&tag=work', /^Filters$/],
  ])('says how many of them are set (%s)', (query, name) => {
    renderBar(query);
    expect(filtersButton()).toHaveAccessibleName(name);
  });
});

describe('FilterBar: "Clear filters"', () => {
  it.each(['', 'q=coffee', 'month=2026-02'])('is not there while no filter is set (%s)', (query) => {
    renderBar(query);
    expect(clearButton()).not.toBeInTheDocument();
  });

  it.each([`category=${ID}`, `wallet=${ID}`, 'sort=amount', 'tag=work', 'from=2026-10-01'])('clears what is set (%s)', async (query) => {
    renderBar(query);
    await userEvent.click(clearButton());
    expect(clearFilters).toHaveBeenCalledTimes(1);
  });
});
