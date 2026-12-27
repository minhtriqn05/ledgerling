import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import NoTransactions from './NoTransactions.tsx';

const actions = () => ({ onClearSearch: vi.fn(), onSearchAll: vi.fn(), onClearFilters: vi.fn(), onAdd: vi.fn() });

it('a search that finds nothing in a month offers to look in every month', () => {
  const handlers = actions();
  render(<NoTransactions filters={{ q: 'pho', month: '2026-12', hasRange: false }} {...handlers} />);
  expect(screen.getByText('Only December 2026 was searched. Try another word, or look in every month.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Search every month' }));
  expect(handlers.onSearchAll).toHaveBeenCalledOnce();
});

it('a search over more than a month has nowhere else to look', () => {
  render(<NoTransactions filters={{ q: 'pho', month: '2026-12', from: '2000-01-01', hasRange: true }} {...actions()} />);
  expect(screen.queryByRole('button', { name: 'Search every month' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
});
