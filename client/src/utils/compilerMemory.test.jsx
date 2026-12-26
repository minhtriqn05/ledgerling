import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useState } from 'react';
import { forgetDrawn } from './compilerMemory.ts';

const read = vi.fn();

// The tests are compiled as the app is (vitest.config.js), so this component remembers what read() gave it
function Shown({ amount }) {
  const [draws, setDraws] = useState(0);
  return (
    <>
      <button onClick={() => setDraws(draws + 1)}>draw again</button>
      <p>{read(amount)}</p>
    </>
  );
}

it('makes a component work out again what it remembers, once', () => {
  const drawAgain = () => fireEvent.click(screen.getByRole('button'));
  read.mockReturnValue('5,000 ₫');
  render(<Shown amount={5000} />);
  drawAgain();
  expect(read).toHaveBeenCalledTimes(1);

  read.mockReturnValue('5.000đ');
  forgetDrawn();
  drawAgain();
  expect(screen.getByText('5.000đ')).toBeInTheDocument();
  drawAgain();
  expect(read).toHaveBeenCalledTimes(2);
});
