import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ShortcutsDialog from './ShortcutsDialog.tsx';
import { shortcutGroups } from './shortcutList.ts';
import { navItems } from '../../config/navItems.ts';

const auth = vi.hoisted(() => ({ user: { role: 'user' } }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => auth }));

const rows = () => screen.getAllByRole('term').map((term) => `${term.textContent}: ${term.nextElementSibling.textContent}`);

describe('ShortcutsDialog', () => {
  it('lists the keys of every page, of the pages themselves and of the transactions', () => {
    render(<ShortcutsDialog onClose={vi.fn()} />);
    const pages = screen.getByRole('region', { name: 'Go to a page' });
    expect(within(pages).getByText('Transactions')).toBeInTheDocument();
    expect(rows()).toContain('GthenT: Transactions');
    expect(rows()).toContain('J/K: Next or previous transaction');
    expect(rows().some((row) => row.includes('Admin'))).toBe(false);
  });

  it('narrows the list by the words and by the keys', async () => {
    const user = userEvent.setup();
    render(<ShortcutsDialog onClose={vi.fn()} />);
    const box = screen.getByRole('searchbox', { name: 'Find a shortcut' });

    await user.type(box, 'budg');
    expect(rows()).toEqual(['GthenB: Budgets']);
    await user.clear(box);
    await user.type(box, 'f2');
    expect(rows()).toEqual(['F2: Change the note in place']);
    await user.clear(box);
    await user.type(box, 'zzz');
    expect(screen.queryAllByRole('term')).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent('No shortcut for that.');
  });

  it('shows the page of the admins only to them', () => {
    const labels = (role) => shortcutGroups({ role }, (key) => key).flatMap(({ shortcuts }) => shortcuts.map(({ label }) => label));
    expect(labels('admin')).toContain('nav.admin');
    expect(labels('user')).not.toContain('nav.admin');
  });

  it('has one letter for each page, and none that does something alone', () => {
    const letters = navItems.map(({ letter }) => letter);
    expect(new Set(letters).size).toBe(letters.length);
    expect(letters.filter((letter) => 'njkexg'.includes(letter))).toEqual([]);
  });
});
