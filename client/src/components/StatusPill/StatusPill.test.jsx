import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLiveStatus } from '../../context/SocketContext.tsx';
import { queryClient } from '../../data/queryClient.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { makeEntry } from '../../outbox/entry.ts';
import { changeOutbox, closeOutbox, waitingEntries } from '../../outbox/outbox.ts';
import { reloadPage } from '../../utils/leaving.ts';
import { noteAnswer } from '../../utils/requestTracker.ts';
import { watchServiceWorkerUpdates } from '../../utils/swUpdate.ts';
import StatusPill from './StatusPill.tsx';

vi.mock('../../context/SocketContext.tsx', () => ({ useLiveStatus: vi.fn() }));
vi.mock('../../outbox/device.ts', () => ({ changeOnDevice: async (_owner, change) => change?.(waitingEntries()) ?? waitingEntries() }));
vi.mock('../../outbox/sender.ts', () => ({ flush: vi.fn(), watch: vi.fn(), stopWatching: vi.fn() }));
vi.mock('../../utils/leaving.ts', async (original) => ({ ...(await original()), reloadPage: vi.fn() }));

const OFFLINE = 'No connection, writing still works.';
const onDecide = vi.fn();
const pill = () => screen.getByRole('status');
const renderPill = () => render(<StatusPill onDecide={onDecide} />);
const waiting = (more) => ({ ...makeEntry('me', { kind: 'create', after: { _id: 'new-1' }, body: {}, ...more }), late: true });
const waitWith = (...entries) => act(() => void changeOutbox(() => entries));
function network(isThere) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isThere);
  act(() => window.dispatchEvent(new Event(isThere ? 'online' : 'offline')));
}

beforeEach(() => {
  localStorage.setItem('ledgerling.cacheOwner', 'me');
  useLiveStatus.mockReturnValue('live');
  onDecide.mockReset();
});
afterEach(() => {
  act(() => {
    closeOutbox();
    noteAnswer(true);
  });
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('StatusPill', () => {
  it.each(['connecting', 'live'])('says nothing while all is well (%s)', (status) => {
    useLiveStatus.mockReturnValue(status);
    renderPill();
    expect(pill()).toBeEmptyDOMElement();
    expect(pill()).toHaveAttribute('data-status', status);
  });

  it('says that the live connection is being made again', () => {
    useLiveStatus.mockReturnValue('reconnecting');
    renderPill();
    expect(pill()).toHaveTextContent('Reconnecting…');
  });

  it('says that the API does not answer, until it does', () => {
    renderPill();
    act(() => noteAnswer(false));
    expect(pill()).toHaveTextContent('API unreachable');
    act(() => noteAnswer(true));
    expect(pill()).toBeEmptyDOMElement();
  });

  it('says what can still be done without a network, whatever the socket still believes, and goes away again', () => {
    renderPill();
    network(false);
    expect(pill()).toHaveTextContent(OFFLINE);
    expect(pill()).toHaveAttribute('data-status', 'reconnecting');
    network(true);
    expect(pill()).toBeEmptyDOMElement();
  });

  it('goes away when the network is back even if the browser fires no online event', () => {
    vi.useFakeTimers();
    try {
      renderPill();
      network(false);
      expect(pill()).toHaveTextContent(OFFLINE);
      // Firefox can do this for a page that was loaded while offline
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
      act(() => vi.advanceTimersByTime(2000));
      expect(pill()).toBeEmptyDOMElement();
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts what is only on this device', () => {
    renderPill();
    network(false);
    waitWith(waiting(), waiting());
    expect(pill()).toHaveTextContent('No connection. 2 entries are waiting to be sent.');
  });

  it('counts what waits for a server that still sleeps, but not what a form is waiting for itself', () => {
    renderPill();
    waitWith({ ...waiting(), late: false });
    expect(pill()).toBeEmptyDOMElement();
    waitWith(waiting());
    expect(pill()).toHaveTextContent('1 entry waiting to be sent');
  });

  it('asks for a decision about what the API did not take', async () => {
    renderPill();
    waitWith(waiting({ state: 'refused' }));
    expect(pill()).toHaveTextContent('1 change needs your decision');
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(onDecide).toHaveBeenCalledOnce();
  });

  it('says from when the numbers are while the server wakes up, and not when it answers soon', async () => {
    let answer;
    const load = () => new Promise((resolve) => (answer = resolve));
    const old = { key: ['old numbers'], load };
    const from = new Date();
    from.setDate(from.getDate() - 1);
    queryClient.setQueryData(old.key, 'yesterday', { updatedAt: from.getTime() });
    function Numbers() {
      return <p>{useAnswer(old).data}</p>;
    }
    render(
      <>
        <Numbers />
        <StatusPill onDecide={onDecide} />
      </>
    );
    expect(screen.getByText('yesterday')).toBeInTheDocument();
    expect(pill()).toBeEmptyDOMElement();
    await vi.waitFor(() => expect(pill()).toHaveTextContent(/^The server is waking up\. Numbers from .*\d.*\.$/));

    await act(async () => answer('today'));
    expect(screen.getByText('today')).toBeInTheDocument();
    await vi.waitFor(() => expect(pill()).toBeEmptyDOMElement());
  });

  it('invites to a new version, and only the button loads the page again', async () => {
    const sw = Object.assign(new window.EventTarget(), { controller: {} });
    const stop = watchServiceWorkerUpdates(sw);
    renderPill();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    act(() => sw.dispatchEvent(new Event('controllerchange')));
    expect(pill()).toHaveTextContent('A new version is ready');
    expect(reloadPage).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(reloadPage).toHaveBeenCalledOnce();
    act(stop);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
