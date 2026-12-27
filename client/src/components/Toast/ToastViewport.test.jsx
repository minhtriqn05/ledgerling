import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStill } from '../Motion/useStill.ts';
import ToastViewport from './ToastViewport.tsx';

vi.mock('../Motion/useStill.ts', () => ({ useStill: vi.fn() }));

const saved = { id: 1, type: 'success', message: 'Transaction saved' };
const deleted = { id: 2, type: 'success', message: 'Transaction deleted' };
// Where each message stands in the stack, in pixels: jsdom has no layout
let places;

beforeEach(() => {
  // jsdom has no popovers: an attribute stands for the open one
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function answer(selector) {
    return selector === ':popover-open' ? this.hasAttribute('data-shown') : matches.call(this, selector);
  });
  HTMLElement.prototype.showPopover = function showPopover() {
    this.toggleAttribute('data-shown', true);
  };
  HTMLElement.prototype.hidePopover = function hidePopover() {
    this.toggleAttribute('data-shown', false);
  };
  HTMLElement.prototype.animate = vi.fn();
  places = {};
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function top() {
    return Object.entries(places).find(([message]) => this.textContent.includes(message))?.[1] ?? 0;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete HTMLElement.prototype.showPopover;
  delete HTMLElement.prototype.hidePopover;
  delete HTMLElement.prototype.animate;
});

const stack = () => screen.getByRole('region', { name: 'Messages' });

describe.each([
  ['with movements', false],
  ['without movements', true],
])('ToastViewport %s', (name, still) => {
  beforeEach(() => void vi.mocked(useStill).mockReturnValue(still));

  it('is there and closed before the first message', () => {
    render(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    expect(stack()).toBeEmptyDOMElement();
    expect(stack()).not.toHaveAttribute('data-shown');
  });

  it('opens above everything for a message, and closes after the last one', () => {
    const { rerender } = render(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    rerender(<ToastViewport toasts={[saved]} onDismiss={vi.fn()} />);
    expect(stack()).toHaveAttribute('data-shown');
    expect(screen.getByText('Transaction saved')).toBeInTheDocument();

    rerender(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    expect(stack()).toBeEmptyDOMElement();
    expect(stack()).not.toHaveAttribute('data-shown');
  });

  it(still ? 'moves nothing when one of two leaves' : 'lets the lower one slide up when the upper one leaves', () => {
    places = { [saved.message]: 0, [deleted.message]: 60 };
    const { rerender } = render(<ToastViewport toasts={[saved, deleted]} onDismiss={vi.fn()} />);
    places = { [deleted.message]: 0 };
    rerender(<ToastViewport toasts={[deleted]} onDismiss={vi.fn()} />);
    const moves = vi.mocked(HTMLElement.prototype.animate).mock.calls;
    expect(moves.map(([frames]) => frames[0])).toEqual(still ? [] : [{ transform: 'translateY(60px)' }]);
  });

  it('comes back above a dialog that opened after it, also when the same words are said again', () => {
    const show = vi.spyOn(HTMLElement.prototype, 'showPopover');
    const { rerender } = render(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    rerender(<ToastViewport toasts={[saved]} onDismiss={vi.fn()} />);
    expect(show).toHaveBeenCalledTimes(1);

    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.open = true;
    rerender(<ToastViewport toasts={[{ ...saved, id: 3 }]} onDismiss={vi.fn()} />);
    expect(show).toHaveBeenCalledTimes(2);
    expect(stack()).toHaveAttribute('data-shown');
    expect(stack()).toHaveAttribute('data-over-dialog');

    // One that leaves is no news
    rerender(<ToastViewport toasts={[{ ...saved, id: 3 }, { ...deleted, id: 4 }]} onDismiss={vi.fn()} />);
    rerender(<ToastViewport toasts={[{ ...saved, id: 3 }]} onDismiss={vi.fn()} />);
    expect(show).toHaveBeenCalledTimes(3);
    dialog.remove();
  });

  it('chooses its place when it opens, over a dialog or not, and stays there until it is empty', () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.open = true;
    const { rerender } = render(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    rerender(<ToastViewport toasts={[saved]} onDismiss={vi.fn()} />);
    expect(stack()).toHaveAttribute('data-over-dialog');

    dialog.remove();
    rerender(<ToastViewport toasts={[saved, deleted]} onDismiss={vi.fn()} />);
    expect(stack()).toHaveAttribute('data-over-dialog');

    rerender(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    rerender(<ToastViewport toasts={[saved]} onDismiss={vi.fn()} />);
    expect(stack()).not.toHaveAttribute('data-over-dialog');
  });

  it(`${still ? 'puts' : 'slides'} the first message up when a second one comes under it, on a phone`, () => {
    const { rerender } = render(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    // Nothing has a place before the stack is open
    vi.mocked(Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop').get).mockImplementation(function top() {
      if (!this.parentElement.hasAttribute('data-shown')) return 0;
      return Object.entries(places).find(([message]) => this.textContent.includes(message))?.[1] ?? 0;
    });
    places = { [saved.message]: 600 };
    rerender(<ToastViewport toasts={[saved]} onDismiss={vi.fn()} />);
    places = { [saved.message]: 540, [deleted.message]: 600 };
    rerender(<ToastViewport toasts={[saved, deleted]} onDismiss={vi.fn()} />);
    const moves = vi.mocked(HTMLElement.prototype.animate).mock.calls;
    expect(moves.map(([frames]) => frames[0])).toEqual(still ? [] : [{ transform: 'translateY(60px)' }]);
  });

  it('shows its messages in a browser that knows no popovers', () => {
    delete HTMLElement.prototype.showPopover;
    delete HTMLElement.prototype.hidePopover;
    vi.mocked(Element.prototype.matches).mockImplementation(() => {
      throw new SyntaxError("':popover-open' is not a valid selector");
    });
    const { rerender } = render(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    rerender(<ToastViewport toasts={[saved]} onDismiss={vi.fn()} />);
    expect(stack()).toHaveTextContent('Transaction saved');
    rerender(<ToastViewport toasts={[]} onDismiss={vi.fn()} />);
    expect(stack()).toBeEmptyDOMElement();
  });
});
