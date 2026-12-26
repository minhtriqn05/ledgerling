import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AmountInput from './AmountInput.tsx';

function renderInput(onSubmit = vi.fn()) {
  const onChange = vi.fn();
  function Box() {
    const [value, setValue] = useState('');
    const change = (digits) => {
      onChange(digits);
      setValue(digits);
    };
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(value);
        }}
      >
        <AmountInput aria-label="Amount" value={value} onChange={change} />
        <button type="submit">Save</button>
      </form>
    );
  }
  render(<Box />);
  return { onChange, onSubmit, box: screen.getByRole('textbox', { name: 'Amount' }) };
}

describe('AmountInput', () => {
  it('writes a usual amount with its marks and hands on the digits', async () => {
    const { box, onChange } = renderInput();
    await userEvent.type(box, '185000');
    expect(box).toHaveValue('185,000');
    expect(onChange).toHaveBeenLastCalledWith('185000');
  });

  it('leaves out what is no part of an amount', async () => {
    const { box } = renderInput();
    await userEvent.type(box, 'a1b2 0');
    expect(box).toHaveValue('120');
  });

  it('works out a sum while it is typed, and takes it with Enter without sending the form', async () => {
    const { box, onChange, onSubmit } = renderInput();
    await userEvent.type(box, '45k+30k');
    expect(box).toHaveValue('45k+30k');
    expect(screen.getByText('= 75,000')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('That makes 75,000 ₫. Press Enter to use it.');
    expect(onChange).toHaveBeenLastCalledWith('75000');

    await userEvent.keyboard('{Enter}');
    expect(box).toHaveValue('75,000');
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('75000');
  });

  it('takes the result when the box is left', async () => {
    const { box, onSubmit } = renderInput();
    await userEvent.type(box, '350k/3');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(box).toHaveValue('116,667');
    expect(onSubmit).toHaveBeenCalledWith('116667');
  });

  it('is empty for the form while a sum is not finished', async () => {
    const { box, onChange } = renderInput();
    await userEvent.type(box, '45k+');
    expect(box).toHaveValue('45k+');
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('has keys for what the number keys of a phone lack', async () => {
    const { box } = renderInput();
    await userEvent.type(box, '120');
    await userEvent.click(screen.getByRole('button', { name: 'Thousand' }));
    await userEvent.click(screen.getByRole('button', { name: 'Times' }));
    await userEvent.type(box, '2');
    expect(box).toHaveValue('120k×2');
    expect(screen.getByText('= 240,000')).toBeInTheDocument();
  });

  it('keeps the keys when the box is left, so that nothing moves under the finger', async () => {
    const { box } = renderInput();
    const amount = screen.getByRole('group', { name: 'Keys for a sum' }).parentElement;
    expect(amount).not.toHaveAttribute('data-visited');
    await userEvent.type(box, '120');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(amount).toHaveAttribute('data-visited');

    await userEvent.click(screen.getByRole('button', { name: 'Plus' }));
    expect(box).toHaveFocus();
    expect(box).toHaveValue('120+');
  });
});
