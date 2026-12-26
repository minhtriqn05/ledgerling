import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ignoreStrayClicks } from '../utils/strayClicks.js';
import { useModal } from './useModal.js';

function Panel({ open, children }) {
  const ref = useRef(null);
  useModal(ref, open);
  return <dialog ref={ref}>{children ?? <input aria-label="Inside" data-autofocus />}</dialog>;
}

function Page({ panel }) {
  return (
    <>
      <button type="button">Open</button>
      {panel}
    </>
  );
}

const openButton = () => screen.getByRole('button', { name: 'Open' });

describe('useModal', () => {
  it('opens the dialog on what is marked, and gives the focus back when it is taken away', () => {
    const { rerender } = render(<Page />);
    openButton().focus();

    rerender(<Page panel={<Panel />} />);
    expect(screen.getByRole('dialog')).toHaveAttribute('open');
    expect(screen.getByLabelText('Inside')).toHaveFocus();

    rerender(<Page />);
    expect(openButton()).toHaveFocus();
  });

  it('starts on the first button when nothing is marked', () => {
    render(<Page panel={<Panel><button type="button">Close</button><input aria-label="Name" /></Panel>} />);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  it('closes and opens the same dialog: it was only out of sight', () => {
    const { rerender } = render(<Page />);
    openButton().focus();
    rerender(<Page panel={<Panel open />} />);
    rerender(<Page panel={<Panel open={false} />} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(openButton()).toHaveFocus();

    rerender(<Page panel={<Panel open />} />);
    expect(screen.getByLabelText('Inside')).toHaveFocus();
  });

  it('gives the focus to the button that opened it in Safari, where a click leaves the button without it', () => {
    const stopListening = ignoreStrayClicks();
    const { rerender } = render(<Page />);
    fireEvent.click(openButton(), { detail: 1 }); // without the focus that userEvent would give
    expect(document.body).toHaveFocus();

    rerender(<Page panel={<Panel />} />);
    rerender(<Page />);
    expect(openButton()).toHaveFocus();
    stopListening();
  });

  it('finds the button again when it was drawn anew: what could not be deleted is back', () => {
    const Card = ({ there, open }) => (
      <>
        {there && <button type="button" aria-label="Delete Food" />}
        <Panel open={open} />
      </>
    );
    const { rerender } = render(<Card there open={false} />);
    screen.getByRole('button', { name: 'Delete Food' }).focus();
    rerender(<Card there open />);
    rerender(<Card open={false} />); // it is deleted on screen, and the dialog is out of sight
    rerender(<Card there open />); // refused
    rerender(<Card there open={false} />);
    expect(screen.getByRole('button', { name: 'Delete Food' })).toHaveFocus();
  });

  it('does nothing when what had the focus is gone by then', () => {
    const Gone = ({ step }) => (
      <>
        {step === 0 && <button type="button">Temporary</button>}
        {step === 1 && <Panel />}
      </>
    );
    const { rerender } = render(<Gone step={0} />);
    screen.getByRole('button', { name: 'Temporary' }).focus();
    rerender(<Gone step={1} />);
    rerender(<Gone step={2} />);
    expect(document.body).toHaveFocus();
  });
});
