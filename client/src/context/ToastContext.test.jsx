import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider, useToast } from './ToastContext.tsx';

const undo = vi.fn();

function Page() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.error('Something went wrong.')}>Fail</button>
      <button onClick={() => toast.success('Something went wrong.')}>Say it as a success</button>
      <button onClick={() => toast.success('Transaction deleted', { action: { label: 'Undo', onClick: undo } })}>Delete</button>
      <button onClick={() => toast.success('Budget updated')}>Save</button>
    </>
  );
}

const press = (name) => userEvent.click(screen.getByRole('button', { name }));
// The stack is a popover, which jsdom takes as hidden
const stack = () => within(screen.getByRole('region', { name: 'Messages', hidden: true }));

describe('ToastProvider', () => {
  it('does not stack the same message: the new one takes the place of the first', async () => {
    render(<ToastProvider><Page /></ToastProvider>);
    await press('Fail');
    const first = stack().getByText('Something went wrong.');
    await press('Save');
    await press('Fail');

    const again = stack().getByText('Something went wrong.');
    expect(again).not.toBe(first); // a new one, so it is read out again and stays for its whole time
    expect(stack().getAllByText(/./, { selector: 'p' }).map((message) => message.textContent)).toEqual(['Budget updated', 'Something went wrong.']);
  });

  it('keeps every message that has its own button, and the same words of another kind', async () => {
    render(<ToastProvider><Page /></ToastProvider>);
    await press('Delete');
    await press('Delete');
    expect(stack().getAllByRole('button', { name: 'Undo', hidden: true })).toHaveLength(2);

    await press('Fail');
    expect(stack().getAllByText(/./, { selector: 'p' })).toHaveLength(3);
  });

  it('shows three messages at most: the oldest one goes', async () => {
    render(<ToastProvider><Page /></ToastProvider>);
    for (const name of ['Save', 'Fail', 'Say it as a success', 'Delete']) await press(name);

    expect(stack().getAllByText(/./, { selector: 'p' }).map((message) => message.textContent)).toEqual([
      'Something went wrong.',
      'Something went wrong.',
      'Transaction deleted',
    ]);
  });
});
