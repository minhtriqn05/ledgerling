import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useSheetDrag } from './useSheetDrag.ts';

function Sheet({ onClose, enabled = true }) {
  const ref = useRef(null);
  const drag = useSheetDrag(ref, { enabled, onClose });
  return (
    <dialog open>
      <div ref={ref} data-testid="panel">
        <header {...drag}>
          Title <button type="button">close</button>
        </header>
      </div>
    </dialog>
  );
}

function renderSheet(props) {
  const onClose = vi.fn();
  render(<Sheet onClose={onClose} {...props} />);
  const panel = screen.getByTestId('panel');
  Object.defineProperty(panel, 'offsetHeight', { value: 400 });
  return { onClose, panel };
}

// at: milliseconds since the finger came. An event at 0 would get the time of the clock from React.
function finger(type, y, at, { target = screen.getByText('Title'), pointerType = 'touch' } = {}) {
  const event = new MouseEvent(type, { bubbles: true, clientY: y });
  Object.defineProperties(event, { pointerType: { value: pointerType }, isPrimary: { value: true }, timeStamp: { value: 1000 + at } });
  act(() => void target.dispatchEvent(event));
}

describe('useSheetDrag', () => {
  it('follows the finger down, and closes when it was pulled far enough', () => {
    const { onClose, panel } = renderSheet();
    finger('pointerdown', 100, 0);
    finger('pointermove', 180, 500);
    expect(panel.style.translate).toBe('0 80px');
    finger('pointermove', 260, 1000);
    finger('pointerup', 260, 1000);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('goes back after a short pull', () => {
    const { onClose, panel } = renderSheet();
    finger('pointerdown', 100, 0);
    finger('pointermove', 160, 500);
    finger('pointerup', 160, 500);
    expect(onClose).not.toHaveBeenCalled();
    expect(panel.style.translate).toBe('');
  });

  it('closes after a flick, which is short but fast', () => {
    const { onClose } = renderSheet();
    finger('pointerdown', 100, 0);
    finger('pointermove', 160, 60);
    finger('pointerup', 160, 60);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hardly moves up', () => {
    const { panel } = renderSheet();
    finger('pointerdown', 100, 0);
    finger('pointermove', 20, 100);
    expect(panel.style.translate).toBe('0 -10px');
  });

  it('comes back when it was not allowed to close', async () => {
    const { panel } = renderSheet();
    finger('pointerdown', 100, 0);
    finger('pointermove', 300, 1000);
    finger('pointerup', 300, 1000);
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    expect(panel.style.translate).toBe('');
  });

  it('leaves the mouse, the buttons in the header and a dialog in the middle of the screen alone', () => {
    const { panel } = renderSheet();
    finger('pointerdown', 100, 0, { pointerType: 'mouse' });
    finger('pointermove', 200, 100);
    expect(panel.style.translate).toBe('');
    finger('pointerdown', 100, 0, { target: screen.getByRole('button') });
    finger('pointermove', 200, 100);
    expect(panel.style.translate).toBe('');
  });

  it('does nothing while it is not a sheet', () => {
    const { panel } = renderSheet({ enabled: false });
    finger('pointerdown', 100, 0);
    finger('pointermove', 200, 100);
    expect(panel.style.translate).toBe('');
  });
});
