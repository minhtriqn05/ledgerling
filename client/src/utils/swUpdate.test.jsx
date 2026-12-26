import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdPage } from './leaving.ts';
import { useUpdateReady, watchServiceWorkerUpdates } from './swUpdate.ts';

// A stand-in for navigator.serviceWorker and document: they only need events
function fakeServiceWorker({ controller = null, update = vi.fn().mockResolvedValue(undefined) } = {}) {
  const target = new window.EventTarget();
  target.controller = controller;
  target.getRegistration = vi.fn().mockResolvedValue({ update });
  return { sw: target, update };
}

function fakeDocument(state = 'visible') {
  const target = new window.EventTarget();
  target.visibilityState = state;
  target.turn = (to) => {
    target.visibilityState = to;
    act(() => target.dispatchEvent(new Event('visibilitychange')));
  };
  return target;
}

const takesOver = (sw) => act(() => sw.dispatchEvent(new Event('controllerchange')));
const Invited = () => <p>{useUpdateReady() ? 'invited' : 'nothing new'}</p>;

let stop = () => {};
function watch(sw, doc, reload = vi.fn()) {
  stop = watchServiceWorkerUpdates(sw, doc, reload);
  return reload;
}
afterEach(() => act(() => stop()));

describe('watchServiceWorkerUpdates', () => {
  it('invites to update a page that is on screen, and loads it again only when it is out of sight', () => {
    const { sw } = fakeServiceWorker({ controller: {} });
    const doc = fakeDocument();
    const reload = watch(sw, doc);
    render(<Invited />);
    expect(screen.getByText('nothing new')).toBeInTheDocument();

    takesOver(sw);
    expect(screen.getByText('invited')).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();

    doc.turn('hidden');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('loads a page out of sight again at once', () => {
    const { sw } = fakeServiceWorker({ controller: {} });
    const reload = watch(sw, fakeDocument('hidden'));
    takesOver(sw);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('never loads a page again while somebody has something half written in it', () => {
    const { sw } = fakeServiceWorker({ controller: {} });
    const doc = fakeDocument();
    const reload = watch(sw, doc);
    const release = holdPage();
    takesOver(sw);
    doc.turn('hidden');
    expect(reload).not.toHaveBeenCalled();

    // The form is saved in front of their eyes: still not now
    doc.turn('visible');
    release();
    expect(reload).not.toHaveBeenCalled();
    doc.turn('hidden');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does nothing on the first install', () => {
    const { sw } = fakeServiceWorker({ controller: null });
    const doc = fakeDocument();
    const reload = watch(sw, doc);
    render(<Invited />);
    takesOver(sw);
    doc.turn('hidden');
    expect(screen.getByText('nothing new')).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it('looks for a new version when the app comes back on screen', async () => {
    const { sw, update } = fakeServiceWorker({ controller: {} });
    const doc = fakeDocument('hidden');
    watch(sw, doc);
    doc.turn('hidden');
    expect(sw.getRegistration).not.toHaveBeenCalled();
    doc.turn('visible');
    await vi.waitFor(() => expect(update).toHaveBeenCalledTimes(1));
  });

  it('works without service workers and can be stopped', () => {
    expect(watchServiceWorkerUpdates(undefined)).toBeTypeOf('function');
    const { sw } = fakeServiceWorker({ controller: {} });
    const reload = watch(sw, fakeDocument('hidden'));
    stop();
    takesOver(sw);
    expect(reload).not.toHaveBeenCalled();
  });
});
