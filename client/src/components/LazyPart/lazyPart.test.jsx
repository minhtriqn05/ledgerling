import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDialogs } from '../../hooks/useDialogs.ts';
import { whenIdle } from '../../utils/whenIdle.ts';
import { lazyDialogs } from '../Dialog/lazyDialogs.tsx';
import { lazyPart } from './lazyPart.tsx';

const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));
vi.mock('../../utils/whenIdle.ts', () => ({ whenIdle: vi.fn() }));

const code = { default: ({ name }) => <p>Dialogs of {name}</p> };
let idle;
let cancel;

beforeEach(() => {
  cancel = vi.fn();
  toast.error.mockClear();
  whenIdle.mockReset();
  whenIdle.mockImplementation((run) => {
    idle = run;
    return cancel;
  });
});

const settled = () => act(async () => {});

describe('lazyPart', () => {
  it('downloads its code when the browser is idle, and is there from then on', async () => {
    const load = vi.fn().mockResolvedValue(code);
    const Part = lazyPart(load);
    const { container, unmount } = render(<Part wanted={false} name="goals" />);
    expect(load).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();

    await act(async () => idle());
    expect(screen.getByText('Dialogs of goals')).toBeInTheDocument();
    unmount();

    // The next visit of the page has it at once
    render(<Part wanted={false} name="goals" />);
    expect(screen.getByText('Dialogs of goals')).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('downloads it at once when somebody wants it', async () => {
    const load = vi.fn().mockResolvedValue(code);
    const Part = lazyPart(load);
    const { rerender } = render(<Part wanted={false} name="goals" />);
    rerender(<Part wanted name="goals" />);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);
    await settled();
    expect(screen.getByText('Dialogs of goals')).toBeInTheDocument();
  });

  it('says nothing when a download in advance fails, and tries again once it is wanted', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(code);
    const Part = lazyPart(load);
    const { container, rerender } = render(<Part wanted={false} name="goals" />);
    await act(async () => idle());
    expect(container).toBeEmptyDOMElement();

    rerender(<Part wanted name="goals" />);
    await settled();
    expect(screen.getByText('Dialogs of goals')).toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('says so when a download fails that somebody waits for, and hands back that it is wanted', async () => {
    const onFail = vi.fn();
    const Part = lazyPart(() => Promise.reject(new Error('offline')));
    const { container } = render(<Part wanted onFail={onFail} name="goals" />);
    await settled();
    expect(toast.error).toHaveBeenCalledWith('Cannot reach the server. Please try again.');
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('lazyDialogs', () => {
  it('a press whose code cannot be downloaded has failed, and the next one asks again', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({
      default: ({ dialogs, goal }) => <p>{dialogs.list.map(({ name }) => `${name} of ${goal}`).join(', ')}</p>,
    });
    const Dialogs = lazyDialogs(load);
    function Page() {
      const dialogs = useDialogs();
      return (
        <>
          <button type="button" onClick={() => dialogs.open('form')}>Edit</button>
          <Dialogs dialogs={dialogs} goal="Trip" />
        </>
      );
    }
    render(<Page />);
    const press = () => act(async () => screen.getByRole('button', { name: 'Edit' }).click());

    await press();
    expect(toast.error).toHaveBeenCalledTimes(1);
    await press();
    expect(screen.getByText('form of Trip')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });
});
