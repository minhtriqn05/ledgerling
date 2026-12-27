import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CardTools from './CardTools.tsx';

const setOnline = (online) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
afterEach(() => vi.restoreAllMocks());

function renderCard() {
  const [onEdit, onHistory, onPay] = [vi.fn(), vi.fn(), vi.fn()];
  render(
    <article data-tools>
      <p>Bicycle</p>
      <CardTools
        name="Bicycle"
        tools={[
          { icon: 'plus', text: 'Add money', menuOnly: true, needsNetwork: true, onClick: onPay },
          { icon: 'history', text: 'History', label: 'History of Bicycle', onClick: onHistory },
          false,
          { icon: 'edit', text: 'Edit', label: 'Edit Bicycle', needsNetwork: true, onClick: onEdit },
        ]}
      />
    </article>
  );
  return { onEdit, onHistory, onPay, user: userEvent.setup() };
}

describe('CardTools', () => {
  it('has a button for each tool that has none elsewhere on the card', async () => {
    const { onEdit, user } = renderCard();
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['History of Bicycle', 'Edit Bicycle']);
    await user.click(screen.getByRole('button', { name: 'Edit Bicycle' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('has all of them in the menu of a right click anywhere on the card', async () => {
    const { onPay, user } = renderCard();
    expect(fireEvent.contextMenu(screen.getByText('Bicycle'), { clientX: 10, clientY: 20 })).toBe(false);
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Add money', 'History', 'Edit']);

    await user.click(screen.getByRole('menuitem', { name: 'Add money' }));
    expect(onPay).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('leaves a right click with Shift to the browser', () => {
    renderCard();
    expect(fireEvent.contextMenu(screen.getByText('Bicycle'), { shiftKey: true })).toBe(true);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('locks what needs the network while there is none', () => {
    setOnline(false);
    renderCard();
    act(() => void window.dispatchEvent(new Event('offline')));
    fireEvent.contextMenu(screen.getByText('Bicycle'));
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'History' })).toBeEnabled();
  });
});
