import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LinePlot from './LinePlot.tsx';

const DAYS = ['1 Oct', '2 Oct', '3 Oct', '4 Oct'];
const lines = [
  { name: 'October', color: 'red', values: [10, 30, 20, null] },
  { name: 'September', color: 'grey', values: [5, 5, 40, 7], faint: true },
];

function renderPlot(props = {}) {
  const view = render(
    <>
      <LinePlot
        id="test"
        label="Every day"
        lines={lines}
        titles={DAYS}
        names={['1', '', '3', '']}
        ticks={[0, 20, 40]}
        format={(value) => `${value} ₫`}
        formatTick={String}
        {...props}
      />
      <button type="button">outside</button>
    </>
  );
  const chart = screen.getByRole('slider', { name: 'Every day' });
  // 4 bands of 100 px
  chart.getBoundingClientRect = () => ({ left: 50, width: 400, top: 0, height: 200 });
  return { ...view, chart, user: userEvent.setup() };
}
const card = () => document.querySelector('[data-chart-card]');

function pointer(target, type, { x = 0, pointerType = 'mouse' } = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  act(() => void target.dispatchEvent(event));
}

describe('a chart (LinePlot, Plot, useCursor)', () => {
  it('shows nothing of a single point at first, and is one Tab stop', async () => {
    const { user, chart } = renderPlot();
    expect(card()).toBeNull();
    await user.tab();
    expect(chart).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'outside' })).toHaveFocus();
  });

  it('goes along the points with the arrow keys, Home and End, and reads the numbers of each', () => {
    const { chart } = renderPlot({ start: 1 });
    expect(chart).toHaveAttribute('aria-valuetext', '2 Oct: October 30 ₫, September 5 ₫');

    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(chart).toHaveAttribute('aria-valuenow', '3');
    expect(chart).toHaveAttribute('aria-valuetext', '3 Oct: October 20 ₫, September 40 ₫');
    expect(card()).toHaveTextContent('3 OctOctober20 ₫September40 ₫');

    // The first line has no number on the last day
    fireEvent.keyDown(chart, { key: 'End' });
    expect(chart).toHaveAttribute('aria-valuetext', '4 Oct: September 7 ₫');
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(chart).toHaveAttribute('aria-valuenow', '4');
    fireEvent.keyDown(chart, { key: 'Home' });
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(chart).toHaveAttribute('aria-valuenow', '1');

    fireEvent.keyDown(chart, { key: 'Escape' });
    expect(card()).toBeNull();
  });

  it('leaves other keys to the page', () => {
    const { chart } = renderPlot();
    expect(fireEvent.keyDown(chart, { key: 'n' })).toBe(true);
    expect(fireEvent.keyDown(chart, { key: 'Escape' })).toBe(true);
    expect(fireEvent.keyDown(chart, { key: 'ArrowLeft' })).toBe(false);
  });

  it('shows the point under the mouse, and none when the mouse has left', () => {
    const { chart } = renderPlot();
    pointer(chart, 'pointermove', { x: 60 });
    expect(card()).toHaveTextContent('1 Oct');
    pointer(chart, 'pointermove', { x: 349 });
    expect(card()).toHaveTextContent('3 Oct');
    fireEvent(chart, Object.assign(new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body }), { pointerType: 'mouse' }));
    expect(card()).toBeNull();
  });

  it('keeps the point of a finger until the next touch elsewhere', () => {
    const { chart } = renderPlot();
    pointer(chart, 'pointerdown', { x: 160, pointerType: 'touch' });
    expect(card()).toHaveTextContent('2 Oct');
    fireEvent(chart, Object.assign(new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body }), { pointerType: 'touch' }));
    expect(card()).toHaveTextContent('2 Oct');
    // The finger moves along the chart, also past its edge
    pointer(chart, 'pointermove', { x: 900, pointerType: 'touch' });
    expect(card()).toHaveTextContent('4 Oct');
    pointer(screen.getByRole('button', { name: 'outside' }), 'pointerdown', { pointerType: 'touch' });
    expect(card()).toBeNull();
  });

  it('forgets a point that is no longer there', () => {
    const { chart, rerender } = renderPlot();
    fireEvent.keyDown(chart, { key: 'End' });
    rerender(
      <LinePlot id="test" label="Every day" lines={[{ name: 'A', color: 'red', values: [1, 2] }]} titles={['x', 'y']} names={['', '']} ticks={[0, 2]} format={String} formatTick={String} />
    );
    expect(card()).toBeNull();
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuemax', '2');
  });

  it('draws the lines and the amounts of the axis', () => {
    const { container } = renderPlot();
    // The first line has an area below it, the one it is compared with has none
    expect(container.querySelectorAll('svg path')).toHaveLength(3);
    expect(screen.getByText('40')).toBeInTheDocument();
  });
});
