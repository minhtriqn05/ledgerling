import { renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { useSharedDialogs } from './useSharedDialogs.ts';

function openAt(address) {
  const wrapper = ({ children }) => <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>;
  const { result } = renderHook(() => ({ dialogs: useSharedDialogs(), location: useLocation() }), { wrapper });
  const { dialogs, location } = result.current;
  return { open: dialogs.list.map(({ name, what }) => [name, what.line]), address: location.pathname + location.search };
}

describe('the addresses that open the sheet of a new entry', () => {
  it('the shortcut of the icon opens it empty, once', () => {
    expect(openAt('/?quickAdd=1')).toEqual({ open: [['entry', '']], address: '/' });
  });

  it('a text that another app shares is the line, in one piece and no longer than the field', () => {
    const text = `Paid 45,000 VND\n at   Highlands`;
    expect(openAt(`/transactions?shared=${encodeURIComponent(text)}`)).toEqual({
      open: [['entry', 'Paid 45,000 VND at Highlands']], address: '/transactions',
    });
    expect(openAt(`/transactions?shared=${'a'.repeat(500)}`).open[0][1]).toHaveLength(200);
  });

  it('any other address, and one shared without a text, opens nothing', () => {
    expect(openAt('/transactions?month=2026-12')).toEqual({ open: [], address: '/transactions?month=2026-12' });
    expect(openAt('/transactions?shared=')).toEqual({ open: [], address: '/transactions' });
  });
});
