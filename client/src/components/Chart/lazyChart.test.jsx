import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { inAdvance } from '../../utils/codeLoading.js';
import { lazyChart } from './lazyChart.jsx';

const code = { default: ({ total }) => <p>Drawing of {total}</p> };

function Card({ chart: Chart }) {
  return (
    <section>
      <strong>2.200.000đ</strong>
      <Chart total={3} />
    </section>
  );
}

describe('lazyChart', () => {
  it('has the numbers of the card at once and the drawing a moment later', async () => {
    let arrive;
    const Chart = lazyChart(() => new Promise((resolve) => (arrive = resolve)));
    await act(async () => void render(<Card chart={Chart} />));
    expect(screen.getByText('2.200.000đ')).toBeInTheDocument();
    expect(screen.queryByText('Drawing of 3')).not.toBeInTheDocument();

    await act(async () => arrive(code));
    expect(await screen.findByText('Drawing of 3')).toBeInTheDocument();
  });

  it('draws together with the numbers when its code was there before', async () => {
    const load = vi.fn().mockResolvedValue(code);
    await inAdvance(load);
    const Chart = lazyChart(load);
    render(<Card chart={Chart} />);
    expect(screen.getByText('Drawing of 3')).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('says that the chart is missing when its code cannot be downloaded, and leaves the rest of the page alone', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Chart = lazyChart(() => Promise.reject(new Error('offline')));
    await act(async () => void render(<Card chart={Chart} />));
    expect(await screen.findByText('The chart could not be loaded.')).toBeInTheDocument();
    expect(screen.getByText('2.200.000đ')).toBeInTheDocument();
  });
});
