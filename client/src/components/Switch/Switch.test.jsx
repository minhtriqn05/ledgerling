import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Switch from './Switch.tsx';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Switch', () => {
  it('says what it switches and whether it is on', () => {
    render(<Switch aria-label="Weekly summary" checked onChange={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Weekly summary' })).toBeChecked();
  });

  it.each([
    [true, false],
    [false, true],
  ])('gives the other state when it is pressed (%s)', async (checked, next) => {
    const onChange = vi.fn();
    render(<Switch aria-label="Weekly summary" checked={checked} onChange={onChange} />);

    await userEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(next);
  });

  it('is pressed with the keyboard too', async () => {
    const onChange = vi.fn();
    render(<Switch aria-label="Weekly summary" checked={false} onChange={onChange} />);

    await userEvent.tab();
    expect(screen.getByRole('switch')).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('is locked while offline, and says why: it would save at once', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const onChange = vi.fn();
    render(<Switch aria-label="Weekly summary" checked onChange={onChange} />);

    const control = screen.getByRole('switch');
    expect(control).toBeDisabled();
    expect(control).toHaveAttribute('title');
    await userEvent.click(control);
    expect(onChange).not.toHaveBeenCalled();
  });
});
