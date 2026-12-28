import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import NoTransactions from './NoTransactions.tsx';
import { readFilters } from './transactionFilters.ts';

function show(address) {
  const actions = { onClearFilters: vi.fn(), onAdd: vi.fn() };
  render(<NoTransactions filters={readFilters(new URLSearchParams(address))} {...actions} />);
  return actions;
}

it.each(['q=pho', 'kind=income', 'from=2026-12-01&to=2026-12-05'])('?%s that finds nothing offers to take the filters away', (address) => {
  const { onClearFilters, onAdd } = show(address);
  expect(screen.getByText('Nothing found')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove every filter' }));
  expect(onClearFilters).toHaveBeenCalledOnce();
  expect(onAdd).not.toHaveBeenCalled();
});

it('a month without a transaction offers to write the first one', () => {
  const { onAdd } = show('month=2026-12');
  expect(screen.getByRole('heading', { name: /December 2026/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add transaction' }));
  expect(onAdd).toHaveBeenCalledOnce();
});
