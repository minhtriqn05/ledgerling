import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderInApp } from '../../test/inApp.jsx';
import PushPreview from './PushPreview.tsx';

const draw = (count) => {
  const onClose = vi.fn();
  return { onClose, ...renderInApp(<PushPreview count={count} onClose={onClose} />, '/notifications') };
};
afterEach(() => vi.useRealTimers());

describe('PushPreview', () => {
  it('shows one example after the other and begins again', () => {
    const titles = [1, 2, 3, 4, 5, 6, 7].map((count) => {
      const { unmount } = draw(count);
      const title = screen.getByRole('status').querySelector('strong').textContent;
      unmount();
      return title;
    });
    expect(new Set(titles).size).toBe(6);
    expect(titles[6]).toBe(titles[0]);
  });

  it('leads to the page of the notification', async () => {
    const { router, onClose } = draw(3);
    await userEvent.click(screen.getByRole('button', { name: 'See the budget' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(router.state.location.pathname).toBe('/budgets');
  });

  it('goes by itself after a while', () => {
    vi.useFakeTimers();
    const { onClose } = draw(1);
    act(() => vi.advanceTimersByTime(8900));
    expect(onClose).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(200));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('is pushed away by a finger that goes up far enough', () => {
    const { onClose } = draw(1);
    const card = screen.getByRole('status');
    fireEvent.pointerDown(card, { clientY: 80 });
    fireEvent.pointerUp(card, { clientY: 60 });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(card, { clientY: 80 });
    fireEvent.pointerUp(card, { clientY: 30 });
    expect(onClose).toHaveBeenCalledOnce();
  });
});
