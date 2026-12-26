import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeEntry } from '../../outbox/entry.ts';
import { changeOutbox, closeOutbox } from '../../outbox/outbox.ts';
import { reloadPage } from '../../utils/leaving.ts';
import { watchServiceWorkerUpdates } from '../../utils/swUpdate.ts';
import UpdatingPill from './UpdatingPill.tsx';

vi.mock('../../outbox/device.ts', () => ({ changeOnDevice: async () => [] }));
vi.mock('../../utils/leaving.ts', async (original) => ({ ...(await original()), reloadPage: vi.fn() }));

afterEach(() => {
  act(closeOutbox);
  localStorage.clear();
});

describe('UpdatingPill', () => {
  it('counts what waits for a server that still sleeps, but not what a form is waiting for itself', () => {
    localStorage.setItem('ledgerling.cacheOwner', 'me');
    const entry = makeEntry('me', { kind: 'create', after: { _id: 'new-1' }, body: {} });
    render(<UpdatingPill />);
    act(() => void changeOutbox(() => [entry]));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    act(() => void changeOutbox(() => [{ ...entry, late: true }]));
    expect(screen.getByRole('status')).toHaveTextContent('1 change saved here, waiting for the server');
  });

  it('invites to a new version, and only the button loads the page again', async () => {
    const sw = Object.assign(new window.EventTarget(), { controller: {} });
    const stop = watchServiceWorkerUpdates(sw);
    render(<UpdatingPill />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    act(() => sw.dispatchEvent(new Event('controllerchange')));
    expect(screen.getByRole('status')).toHaveTextContent('A new version is ready');
    expect(reloadPage).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(reloadPage).toHaveBeenCalledOnce();
    act(stop);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
