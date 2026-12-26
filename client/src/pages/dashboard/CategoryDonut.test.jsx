import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import CategoryDonut from './CategoryDonut.tsx';

const NBSP = String.fromCharCode(0xa0);
const data = [
  { name: 'Home', color: '#4A9FE3', total: 750000 },
  { name: 'Food', color: '#F07D62', total: 250000 },
  { name: 'Savings', color: '#3DB383', total: -100000 },
];
const ring = () => screen.getByRole('slider', { name: `Spending by category, total 1,000,000${NBSP}₫` });
const card = () => document.querySelector('[data-chart-card]');

function pointAt(target) {
  const event = Object.assign(new MouseEvent('pointermove', { bubbles: true }), { pointerType: 'mouse' });
  act(() => void target.dispatchEvent(event));
}

describe('CategoryDonut', () => {
  it('has a slice for every category that money went to', () => {
    const { container } = render(<CategoryDonut data={data} total={1000000} />);
    expect(ring()).toHaveAttribute('aria-valuemax', '2');
    expect(container.querySelectorAll('path')).toHaveLength(2);
  });

  it('shows the slice under the mouse, and none in the middle', () => {
    const { container } = render(<CategoryDonut data={data} total={1000000} />);
    pointAt(container.querySelectorAll('path')[1]);
    expect(card()).toHaveTextContent(/^Food25%250,000.₫$/);
    pointAt(ring());
    expect(card()).toBeNull();
  });

  it('goes around with the arrow keys', () => {
    render(<CategoryDonut data={data} total={1000000} />);
    fireEvent.keyDown(ring(), { key: 'ArrowRight' });
    expect(ring()).toHaveAttribute('aria-valuetext', `Food: 25% 250,000${NBSP}₫`);
  });
});
