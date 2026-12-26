import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Modal from '../Modal/Modal.jsx';

const onClose = vi.fn();
const dialog = () => screen.getByRole('dialog', { name: 'Import' });

const show = (props) => (
  <Modal title="Import" onClose={onClose} {...props}>
    <input type="file" aria-label="File" />
  </Modal>
);

// What the browser does on Escape. It asks first, but not for ever: then the dialog is simply closed.
function pressEscape({ asks = true } = {}) {
  const cancel = createEvent('cancel', dialog(), { cancelable: true }, { EventType: 'Event' });
  if (asks) fireEvent(dialog(), cancel);
  if (asks && cancel.defaultPrevented) return;
  act(() => {
    const closed = dialog();
    closed.close();
    closed.dispatchEvent(new Event('close'));
  });
}

beforeEach(() => onClose.mockClear());

describe('Dialog and Escape', () => {
  it('asks its page to close, and stays until the page takes it away', () => {
    render(show());
    pressEscape();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog()).toHaveAttribute('open');
  });

  it('is not closed while something is being saved, also when the browser no longer asks', () => {
    const { rerender } = render(show({ busy: true }));
    pressEscape();
    pressEscape({ asks: false });
    expect(dialog()).toHaveAttribute('open');
    expect(onClose).not.toHaveBeenCalled();

    // The save failed: the dialog is there to try again, and closes like before
    rerender(show({ busy: false }));
    pressEscape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('tells its page when the browser has closed it', () => {
    render(show());
    pressEscape({ asks: false });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when somebody leaves the window of a file field without a file', () => {
    render(show());
    fireEvent(screen.getByLabelText('File'), new Event('cancel', { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
