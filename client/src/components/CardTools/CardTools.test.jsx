import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CardTools from './CardTools.tsx';

const setOnline = (online) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
afterEach(() => vi.restoreAllMocks());

function renderCard(props) {
  const [onEdit, onHistory, onPay] = [vi.fn(), vi.fn(), vi.fn()];
  render(
    <article data-tools>
      <p>Bicycle</p>
      <CardTools
        name="Bicycle"
        tools={[
          { icon: 'plus', text: 'Add money', needsNetwork: true, onClick: onPay },
          { icon: 'history', text: 'History', onClick: onHistory },
          false,
          { icon: 'edit', text: 'Edit', needsNetwork: true, onClick: onEdit },
        ]}
        {...props}
      />
    </article>
  );
  return { onEdit, onHistory, onPay, user: userEvent.setup() };
}
const items = () => screen.getAllByRole('menuitem').map((item) => item.textContent);

describe('CardTools', () => {
  it('has everything in the menu of a right click anywhere on the card', async () => {
    const { onPay, user } = renderCard();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(fireEvent.contextMenu(screen.getByText('Bicycle'), { clientX: 10, clientY: 20 })).toBe(false);
    expect(items()).toEqual(['Add money', 'History', 'Edit']);

    await user.click(screen.getByRole('menuitem', { name: 'Add money' }));
    expect(onPay).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('has a button for the same menu where there is no other way to it', async () => {
    const { onEdit, user } = renderCard({ button: true });
    await user.click(screen.getByRole('button', { name: /Bicycle/ }));
    expect(items()).toEqual(['Add money', 'History', 'Edit']);
    await user.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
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
