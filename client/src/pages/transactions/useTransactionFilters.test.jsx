import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useTransactionFilters } from './useTransactionFilters.ts';

function start(address) {
  const wrapper = ({ children }) => <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>;
  return renderHook(() => ({ ...useTransactionFilters(), search: useLocation().search }), { wrapper });
}

describe('useTransactionFilters', () => {
  it('reads the filters from the address and writes a change into it', () => {
    const { result } = start('/transactions?month=2026-10&tag=work');
    expect(result.current.filters).toMatchObject({ month: '2026-10', tag: 'work', page: 1 });
    act(() => result.current.change({ tag: '', q: 'coffee' }));
    expect(result.current.search).toBe('?month=2026-10&q=coffee');
    expect(result.current.filters).toMatchObject({ tag: '', q: 'coffee' });
  });

  it('gives the same filters until the address changes', () => {
    const { result, rerender } = start('/transactions?month=2026-10');
    const { filters } = result.current;
    rerender();
    act(() => result.current.change({ month: '2026-10' }));
    expect(result.current.filters).toBe(filters);
  });
});

// A transaction is shown where it belongs before the API has answered, and the API can still refuse it
describe('useTransactionFilters: follow', () => {
  function follow({ result }, changes) {
    let goBack;
    act(() => {
      goBack = result.current.follow(changes);
    });
    return () => act(() => goBack());
  }

  it('goes to where the transaction can be seen, and back to the filters before', () => {
    const page = start('/transactions?month=2026-10&tag=work&page=2');
    const goBack = follow(page, { month: '2026-11', tag: '' });
    expect(page.result.current.search).toBe('?month=2026-11');
    goBack();
    expect(page.result.current.search).toBe('?month=2026-10&tag=work&page=2');
  });

  it('does nothing when it can be seen already', () => {
    const page = start('/transactions?month=2026-10');
    const goBack = follow(page, { month: '2026-10', tag: '' });
    goBack();
    expect(page.result.current.search).toBe('?month=2026-10');
  });

  it('does not go back once the person has chosen other filters', () => {
    const page = start('/transactions?month=2026-10');
    const goBack = follow(page, { month: '2026-11' });
    act(() => page.result.current.change({ q: 'coffee' }));
    goBack();
    expect(page.result.current.search).toBe('?month=2026-11&q=coffee');
  });

  it('does not go anywhere once the page was left', () => {
    const page = start('/transactions?month=2026-10');
    const { follow: lateFollow } = page.result.current;
    const goBack = follow(page, { month: '2026-11' });
    page.unmount();
    expect(goBack).not.toThrow();
    expect(lateFollow({ month: '2026-12' })).not.toThrow();
  });
});
