import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lockedWhile } from './locked.ts';

// A row like those of the lists: it opens on a click, and holds everything a row can hold
function Row({ saving, onOpen, onEdit, onTick }) {
  return (
    <div data-testid="row" {...lockedWhile(saving)} onClick={onOpen}>
      <button onClick={onEdit}>Edit</button>
      <input type="checkbox" aria-label="Select" onChange={onTick} />
      <a href="#elsewhere">Open</a>
    </div>
  );
}

function renderRow(saving) {
  const handlers = { onOpen: vi.fn(), onEdit: vi.fn(), onTick: vi.fn() };
  const { rerender } = render(<Row saving={saving} {...handlers} />);
  return { ...handlers, change: (next) => rerender(<Row saving={next} {...handlers} />) };
}

describe('lockedWhile', () => {
  it('leaves something that is saved as it is', async () => {
    const { onOpen, onEdit, onTick } = renderRow(undefined);
    expect(screen.getByTestId('row')).not.toHaveAttribute('aria-busy');
    await userEvent.click(screen.getByRole('button'));
    await userEvent.click(screen.getByRole('checkbox'));
    for (const handler of [onOpen, onEdit, onTick]) expect(handler).toHaveBeenCalled();
  });

  it('nothing in it can be pressed while it is being saved, with the mouse or the keyboard', async () => {
    const { onOpen, onEdit, onTick } = renderRow(true);
    expect(screen.getByTestId('row')).toHaveAttribute('aria-busy', 'true');

    await userEvent.click(screen.getByTestId('row'));
    await userEvent.click(screen.getByRole('button'));
    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('link'));
    for (const handler of [onOpen, onEdit, onTick]) expect(handler).not.toHaveBeenCalled();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(window.location.hash).toBe('');
  });

  it('the button that has the focus keeps it, before and after', () => {
    const { change } = renderRow(false);
    screen.getByRole('button').focus();
    change(true);
    expect(screen.getByRole('button')).toHaveFocus();
    change(false);
    expect(screen.getByRole('button')).toHaveFocus();
  });
});
