import { act, renderHook, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import OpenDialogs from '../components/Dialog/OpenDialogs.tsx';
import { useDialogs } from './useDialogs.ts';

const toast = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const names = ({ current }) => current.list.map(({ name }) => name);

describe('useDialogs', () => {
  it('opens and closes them, each one only itself', () => {
    const { result } = renderHook(() => useDialogs());
    expect(result.current.any).toBe(false);

    act(() => result.current.open('form', { goal: 'Trip' }));
    act(() => result.current.open('history'));
    act(() => result.current.open('form'));
    expect(names(result)).toEqual(['form', 'history', 'form']);
    expect(result.current.any).toBe(true);
    expect(result.current.list[0].what).toEqual({ goal: 'Trip' });

    // The first form was saved while the other two are open
    act(() => result.current.close(result.current.list[0].id));
    expect(names(result)).toEqual(['history', 'form']);
  });

  it('closes all of them when their code cannot be downloaded', () => {
    const { result } = renderHook(() => useDialogs('form'));
    act(() => result.current.open('history'));
    act(() => result.current.closeAll());
    expect(result.current.any).toBe(false);
  });

  it('opens and closes with the same functions all the time, so a list that gets them is not drawn again', () => {
    const { result } = renderHook(() => useDialogs());
    const { open, close } = result.current;
    act(() => open('form'));
    expect(result.current.open).toBe(open);
    expect(result.current.close).toBe(close);
  });

  it('can start with one that is open', () => {
    const { result } = renderHook(() => useDialogs('form'));
    expect(names(result)).toEqual(['form']);
  });
});

describe('OpenDialogs', () => {
  // codeIsHere: whether the code of the dialogs has been downloaded (components/Dialog/lazyDialogs.tsx)
  function Page({ codeIsHere = true }) {
    const dialogs = useDialogs();
    return (
      <>
        <button type="button" onClick={() => dialogs.open('form', { goal: 'Trip' })}>Open</button>
        <button type="button" onClick={() => dialogs.open('form', { goal: 'House' })}>Open another</button>
        <p>{dialogs.list.length} wanted</p>
        {codeIsHere && (
          <OpenDialogs
            dialogs={dialogs}
            form={({ goal }, close, done) => (
              <div role="dialog" aria-label={goal}>
                <button type="button" onClick={close}>Close</button>
                <button type="button" onClick={() => done('Goal added')}>Save</button>
              </div>
            )}
          />
        )}
      </>
    );
  }

  it('opens one dialog when its button was pressed again before the code was there: the last one', async () => {
    const { rerender } = render(<Page codeIsHere={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.click(screen.getByRole('button', { name: 'Open another' }));
    expect(screen.getByText('3 wanted')).toBeInTheDocument();

    rerender(<Page />);
    expect(screen.getByRole('dialog')).toHaveAccessibleName('House');
    expect(screen.getByText('1 wanted')).toBeInTheDocument();

    // From now on every press counts: the first form can be on its way to the API
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);
  });

  it('draws a dialog by its name, with what it is about, a way to close it and one to say what was saved', async () => {
    render(<Page />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByRole('dialog', { name: 'Trip' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(toast.success).toHaveBeenCalledWith('Goal added');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
