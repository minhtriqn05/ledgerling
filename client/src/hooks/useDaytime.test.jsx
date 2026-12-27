import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { formatDaysLeft, daysUntil } from '../utils/goals.ts';
import { useDaytime } from './useDaytime.ts';

// Like a card of a goal: nothing it is given changes when the day does
const Deadline = () => <p>{formatDaysLeft(daysUntil('2026-12-28T05:00:00.000Z'))}</p>;

function App() {
  const daytime = useDaytime();
  return (
    <>
      <h1>{daytime}</h1>
      <Deadline />
    </>
  );
}

let visible;
beforeEach(() => {
  visible = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  // 22:59 on 24 December in Vietnam
  vi.useFakeTimers({ now: new Date('2026-12-24T15:59:00.000Z') });
});
afterEach(() => vi.useRealTimers());

const wait = (minutes) => act(() => vi.advanceTimersByTimeAsync(minutes * 60 * 1000));

it('draws everything again on a new day, also what is never told about it', async () => {
  render(<App />);
  expect(screen.getByRole('heading')).toHaveTextContent('2026-12-24 evening');
  expect(screen.getByText('4 days left')).toBeInTheDocument();
  await wait(60);
  expect(screen.getByRole('heading')).toHaveTextContent('2026-12-24 evening');
  await wait(1);
  expect(screen.getByRole('heading')).toHaveTextContent('2026-12-25 night');
  expect(screen.getByText('3 days left')).toBeInTheDocument();
});

it('looks at the clock as soon as a hidden tab comes back, not before', async () => {
  render(<App />);
  visible.mockReturnValue('hidden');
  await wait(12 * 60);
  expect(screen.getByRole('heading')).toHaveTextContent('2026-12-24 evening');

  visible.mockReturnValue('visible');
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  expect(screen.getByRole('heading')).toHaveTextContent('2026-12-25 morning');
  expect(screen.getByText('3 days left')).toBeInTheDocument();
});
