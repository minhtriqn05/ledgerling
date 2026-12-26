import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEntry } from '../../outbox/entry.ts';
import { changeOutbox, closeOutbox, waitingEntries } from '../../outbox/outbox.ts';
import LogoutDialog from './LogoutDialog.tsx';
import OutboxNotice from './OutboxNotice.tsx';
import ProblemsDialog from './ProblemsDialog.tsx';

vi.mock('../../outbox/device.ts', () => ({ changeOnDevice: async (_owner, change) => change?.(waitingEntries()) ?? waitingEntries() }));
vi.mock('../../outbox/sender.ts', () => ({ flush: vi.fn(), watch: vi.fn(), stopWatching: vi.fn() }));

const lunch = {
  _id: 't1', type: 'expense', amount: 45000, note: 'Lunch', date: '2026-12-20T05:00:00.000Z', tags: [], version: 1,
  category: { _id: 'c1', name: 'Food' }, wallet: { _id: 'w1', name: 'Cash' },
};
const entry = (fields) => ({ ...makeEntry('me', fields), late: true });
const added = (more) => entry({ kind: 'create', after: lunch, body: {}, ...more });
const raised = { ...lunch, amount: 60000 };
const conflict = () => ({
  ...entry({ kind: 'update', before: lunch, after: raised, body: { amount: 60000 }, state: 'conflict' }),
  theirs: { ...lunch, amount: 50000, version: 2 },
});

const waitWith = (...entries) => act(() => changeOutbox(() => entries));
function network(isThere) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isThere);
  act(() => window.dispatchEvent(new Event(isThere ? 'online' : 'offline')));
}

beforeEach(() => localStorage.setItem('ledgerling.cacheOwner', 'me'));
afterEach(() => {
  act(closeOutbox);
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('OutboxNotice', () => {
  const OFFLINE = "You're offline – showing saved data";

  it('says what can still be done without a network, and goes away again', () => {
    render(<OutboxNotice onDecide={() => {}} />);
    expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument();
    network(false);
    expect(screen.getByRole('status')).toHaveTextContent(`${OFFLINE}You can still add, edit and delete transactions.`);
    network(true);
    expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument();
  });

  it('goes away when the network is back even if the browser fires no online event', () => {
    vi.useFakeTimers();
    try {
      render(<OutboxNotice onDecide={() => {}} />);
      network(false);
      expect(screen.getByText(OFFLINE)).toBeInTheDocument();
      // Firefox can do this for a page that was loaded while offline
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
      act(() => vi.advanceTimersByTime(2000));
      expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts what is only on this device', async () => {
    render(<OutboxNotice onDecide={() => {}} />);
    network(false);
    await waitWith(added(), added());
    expect(screen.getByRole('status')).toHaveTextContent('2 changes are safe on this device');
  });

  it('asks for a decision about what the API did not take', async () => {
    const onDecide = vi.fn();
    render(<OutboxNotice onDecide={onDecide} />);
    await waitWith(added({ state: 'refused' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 change needs your decision');
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(onDecide).toHaveBeenCalledOnce();
  });
});

describe('ProblemsDialog', () => {
  it('shows both versions of a transaction that was changed twice, and marks what differs', async () => {
    await waitWith(conflict());
    render(<ProblemsDialog onClose={() => {}} />);
    const mine = screen.getByRole('region', { name: 'On this device' });
    const theirs = screen.getByRole('region', { name: 'On the server' });
    expect(within(mine).getByText('−60,000 ₫').closest('div')).toHaveAttribute('data-differs');
    expect(within(theirs).getByText('−50,000 ₫').closest('div')).toHaveAttribute('data-differs');
    expect(within(mine).getByText('Cash').closest('div')).not.toHaveAttribute('data-differs');
  });

  it('sends my version again, now on top of theirs', async () => {
    await waitWith(conflict());
    render(<ProblemsDialog onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Keep mine' }));
    expect(waitingEntries()).toEqual([expect.objectContaining({ state: 'waiting', version: 2, body: { amount: 60000 } })]);
    expect(screen.getByText('Everything is settled.')).toBeInTheDocument();
  });

  it("drops my version for the server's", async () => {
    await waitWith(conflict());
    render(<ProblemsDialog onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: "Take the server's" }));
    expect(waitingEntries()).toEqual([]);
  });

  it('says that the other version was deleted', async () => {
    await waitWith({ ...conflict(), theirs: null });
    render(<ProblemsDialog onClose={() => {}} />);
    expect(within(screen.getByRole('region', { name: 'On the server' })).getByText('Deleted')).toBeInTheDocument();
  });

  it('says why a new transaction was refused, and tries again or discards it', async () => {
    const refused = { ...added({ state: 'refused' }), problem: { message: 'Wallet is archived' } };
    await waitWith(refused);
    render(<ProblemsDialog onClose={() => {}} />);
    expect(screen.getByText('Not added: Wallet is archived')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(waitingEntries()).toEqual([expect.objectContaining({ id: refused.id, state: 'waiting', problem: undefined })]);

    await waitWith(refused);
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(waitingEntries()).toEqual([]);
  });
});

describe('LogoutDialog', () => {
  it('keeps what waits on the device for the next login', async () => {
    const onLogout = vi.fn();
    await waitWith(added());
    render(<LogoutDialog onLogout={onLogout} onClose={() => {}} />);
    expect(screen.getByText(/1 change has not reached the server yet/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Log out, keep them here' }));
    expect(onLogout).toHaveBeenCalledOnce();
    expect(waitingEntries()).toHaveLength(1);
  });

  it('throws it away only when that is asked for, before the log out', async () => {
    const onLogout = vi.fn(() => expect(waitingEntries()).toEqual([]));
    await waitWith(added());
    render(<LogoutDialog onLogout={onLogout} onClose={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Log out and discard them' }));
    await vi.waitFor(() => expect(onLogout).toHaveBeenCalledOnce());
  });

  it('says when everything has been sent in the meantime', async () => {
    render(<LogoutDialog onLogout={() => {}} onClose={() => {}} />);
    expect(screen.getByText('Everything has reached the server by now.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /discard/ })).not.toBeInTheDocument();
  });
});
