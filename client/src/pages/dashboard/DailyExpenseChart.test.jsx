import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18n from '../../i18n/index.ts';
import DailyExpenseChart from './DailyExpenseChart.tsx';

// The name of a day is compared as it is, and there an amount has a non-breaking space before ₫
const NBSP = String.fromCharCode(0xa0);

// Every day of a month, as GET /api/stats/daily answers: a day that is not in `spending` has 0 and 0
function makeDays(month, spending = {}) {
  const [year, number] = month.split('-').map(Number);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => ({
    date: `${month}-${String(index + 1).padStart(2, '0')}`,
    actual: 0,
    saving: 0,
    ...spending[index + 1],
  }));
}

// December 2026: money spent and money set aside on the 2nd, only spending on the 5th, only savings on the 9th
const december = makeDays('2026-12', {
  2: { actual: 200000, saving: 2000000 },
  5: { actual: 350000 },
  9: { saving: 500000 },
});

function renderChart(props = {}) {
  const onSelect = vi.fn();
  render(
    <>
      <DailyExpenseChart month="2026-12" days={december} selected={null} onSelect={onSelect} {...props} />
      <button type="button">After the chart</button>
    </>
  );
  return { onSelect, user: userEvent.setup() };
}

// The buttons of the days, the 1st first
const dayButtons = () => within(screen.getByRole('toolbar')).getAllByRole('button');
const dayButton = (day) => dayButtons()[day - 1];

beforeEach(() => {
  // Noon of 24 December 2026 in Vietnam. Only the clock stands still, the timers of user-event go on.
  vi.useFakeTimers({ now: new Date('2026-12-24T05:00:00.000Z'), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DailyExpenseChart', () => {
  it.each([
    ['February 2026', '2026-02', 28],
    ['November 2026', '2026-11', 30],
    ['December 2026', '2026-12', 31],
  ])('has a button for every day of %s', (name, month, count) => {
    renderChart({ month, days: makeDays(month) });

    const days = within(screen.getByRole('toolbar', { name: `Spending on each day of ${name}` })).getAllByRole('button');
    expect(days).toHaveLength(count);
    // The number of the day stands under each column
    days.forEach((button, index) => expect(within(button).getByText(String(index + 1))).toBeInTheDocument());
    expect(days[0]).toHaveAccessibleName(`1 ${name}: no spending`);
    expect(days[count - 1]).toHaveAccessibleName(`${count} ${name}: no spending`);
  });

  it('names a day with its total and the two parts of it', () => {
    renderChart();

    expect(dayButton(2)).toHaveAccessibleName(
      `2 December 2026: 2,200,000${NBSP}₫ (spent 200,000${NBSP}₫, savings 2,000,000${NBSP}₫)`
    );
    expect(dayButton(5)).toHaveAccessibleName(`5 December 2026: 350,000${NBSP}₫ (spent 350,000${NBSP}₫, savings 0${NBSP}₫)`);
    expect(dayButton(9)).toHaveAccessibleName(`9 December 2026: 500,000${NBSP}₫ (spent 0${NBSP}₫, savings 500,000${NBSP}₫)`);
  });

  it('shows 0 on a day without spending, and only there', () => {
    renderChart();

    expect(within(dayButton(3)).getByText('0₫')).toBeInTheDocument();
    expect(dayButton(3)).toHaveAccessibleName('3 December 2026: no spending');
    for (const day of [2, 5, 9]) expect(within(dayButton(day)).queryByText('0₫')).not.toBeInTheDocument();
    expect(screen.getAllByText('0₫')).toHaveLength(28); // the other days of the 31
  });

  it('says how much was taken back on a day that only took money back from savings', () => {
    renderChart({ days: makeDays('2026-12', { 7: { saving: -500000 } }) });

    // There is no column to draw, but it is not a day without anything
    expect(within(dayButton(7)).getByText('0₫')).toBeInTheDocument();
    expect(dayButton(7)).toHaveAccessibleName(`7 December 2026: −500,000${NBSP}₫ (spent 0${NBSP}₫, savings −500,000${NBSP}₫)`);
  });

  it('has round amounts on its axis, from 0 to just above the highest day', () => {
    renderChart();

    // The highest day is the 2nd with 2,200,000
    for (const amount of ['0', '600K', '1.2M', '1.8M', '2.4M']) expect(screen.getByText(amount)).toBeInTheDocument();
  });

  it('draws a month with nothing spent: 0 on every day and a lone 0 on the axis', () => {
    renderChart({ month: '2026-11', days: makeDays('2026-11') });

    expect(screen.getAllByText('0₫')).toHaveLength(30);
    for (const button of dayButtons()) expect(button).toHaveAccessibleName(/: no spending$/);
    expect(screen.getByText('0')).toBeInTheDocument();
    // No made-up amount above it: the only 1 is the number of the first day
    expect(screen.getByText('1')).toBeInTheDocument();
  });
});

describe('choosing a day in the daily chart', () => {
  it('chooses the day that is clicked, also one without spending', async () => {
    const { onSelect, user } = renderChart();

    await user.click(dayButton(2));
    expect(onSelect).toHaveBeenLastCalledWith('2026-12-02');
    await user.click(dayButton(31));
    expect(onSelect).toHaveBeenLastCalledWith('2026-12-31');
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('shows the chosen day as pressed, and a click on it lets it go', async () => {
    const { onSelect, user } = renderChart({ selected: '2026-12-05' });

    expect(screen.getByRole('button', { pressed: true })).toBe(dayButton(5));
    await user.click(dayButton(5));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('has no pressed day before one is chosen', () => {
    renderChart();

    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('moves along the days with the arrows, Home and End, and chooses with Enter or Space', async () => {
    const { onSelect, user } = renderChart();
    dayButton(4).focus();

    await user.keyboard('{ArrowRight}');
    expect(dayButton(5)).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(dayButton(3)).toHaveFocus();
    await user.keyboard('{End}');
    expect(dayButton(31)).toHaveFocus();
    await user.keyboard('{Home}');
    expect(dayButton(1)).toHaveFocus();
    // Moving is not choosing
    expect(onSelect).not.toHaveBeenCalled();

    await user.keyboard('{ArrowRight}{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith('2026-12-02');
    await user.keyboard('{ArrowRight}[Space]');
    expect(onSelect).toHaveBeenLastCalledWith('2026-12-03');
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('stays on the first and on the last day when an arrow goes past them', async () => {
    const { user } = renderChart();
    dayButton(1).focus();

    await user.keyboard('{ArrowLeft}');
    expect(dayButton(1)).toHaveFocus();
    await user.keyboard('{End}{ArrowRight}');
    expect(dayButton(31)).toHaveFocus();
  });

  it('keeps the keys that move along the days from scrolling the page, and leaves the others alone', () => {
    renderChart();

    // fireEvent answers false when the browser is told not to do what the key usually does
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) expect(fireEvent.keyDown(dayButton(4), { key })).toBe(false);
    for (const key of ['ArrowDown', 'PageDown', 'Tab']) expect(fireEvent.keyDown(dayButton(4), { key })).toBe(true);
  });

  it('is one stop for the Tab key, and the way back leads to the day that had the focus last', async () => {
    const { user } = renderChart();

    await user.tab();
    await user.keyboard('{ArrowLeft}');
    expect(dayButton(23)).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'After the chart' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(dayButton(23)).toHaveFocus();
  });

  it.each([
    ['the chosen day', { selected: '2026-12-05' }, 5],
    ['today without a chosen day', {}, 24],
    ['the 1st in another month', { month: '2026-11', days: makeDays('2026-11') }, 1],
  ])('takes the Tab key to %s', async (_name, props, day) => {
    const { user } = renderChart(props);

    await user.tab();
    expect(dayButton(day)).toHaveFocus();
  });
});

describe('today in the daily chart', () => {
  it('marks the day of today, and only that one', () => {
    renderChart();

    expect(screen.getByRole('button', { current: 'date' })).toBe(dayButton(24));
  });

  it('is the day in Vietnam, also while it is still the day before in UTC', () => {
    vi.setSystemTime(new Date('2026-12-24T17:30:00.000Z')); // 00:30 on the 25th in Vietnam
    renderChart();

    expect(screen.getByRole('button', { current: 'date' })).toBe(dayButton(25));
  });

  it('is not marked in another month', () => {
    renderChart({ month: '2026-11', days: makeDays('2026-11') });

    expect(screen.queryByRole('button', { current: 'date' })).not.toBeInTheDocument();
  });
});

describe('the card with the amounts of a day', () => {
  afterEach(() => vi.restoreAllMocks());

  // What the card says, line by line ("Savings 2,000,000 ₫"); no line while there is no card
  function cardLines() {
    const card = screen.queryByText('Total expense')?.closest('div');
    const read = (node) => node.textContent.replace(/\s/g, ' ');
    return [...(card?.children ?? [])].map((line) => [...line.childNodes].map(read).filter(Boolean).join(' '));
  }

  it('is about the day under the mouse, and goes away with the mouse', async () => {
    const { user } = renderChart();
    expect(cardLines()).toEqual([]);

    await user.hover(dayButton(2));
    expect(cardLines()).toEqual([
      '2 December 2026',
      'Actually spent 200,000 ₫',
      'Savings 2,000,000 ₫',
      'Total expense 2,200,000 ₫',
    ]);
    await user.hover(dayButton(3));
    expect(cardLines()).toEqual(['3 December 2026', 'Actually spent 0 ₫', 'Savings 0 ₫', 'Total expense 0 ₫']);

    await user.unhover(dayButton(3));
    expect(cardLines()).toEqual([]);
  });

  it('is about the day reached with the Tab key, until the focus leaves the chart', async () => {
    const { user } = renderChart({ selected: '2026-12-09' });

    await user.tab();
    expect(cardLines()).toEqual(['9 December 2026', 'Actually spent 0 ₫', 'Savings 500,000 ₫', 'Total expense 500,000 ₫']);
    await user.tab();
    expect(cardLines()).toEqual([]);
  });

  it('moves along with the arrows', async () => {
    // A browser shows the focus for as long as the keyboard is used; jsdom only does after a Tab
    const { matches } = HTMLElement.prototype;
    vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function matchesLikeABrowser(selector) {
      return selector === ':focus-visible' ? this === document.activeElement : matches.call(this, selector);
    });
    const { user } = renderChart({ selected: '2026-12-02' });

    await user.tab();
    expect(cardLines()[0]).toBe('2 December 2026');
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(cardLines()).toEqual(['5 December 2026', 'Actually spent 350,000 ₫', 'Savings 0 ₫', 'Total expense 350,000 ₫']);
  });

  it('stays away under a finger: a tap chooses the day, and its details open instead', async () => {
    const { onSelect, user } = renderChart();

    // The finger goes down, then up again
    await user.pointer({ keys: '[TouchA>]', target: dayButton(2) });
    expect(cardLines()).toEqual([]);
    await user.pointer({ keys: '[/TouchA]' });
    expect(onSelect).toHaveBeenCalledWith('2026-12-02');
    expect(cardLines()).toEqual([]);
  });
});

describe('the daily chart in Vietnamese', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('writes the 0 of a day and the amounts with đ', async () => {
    await i18n.changeLanguage('vi');
    renderChart();

    expect(within(dayButton(3)).getByText('0đ')).toBeInTheDocument();
    // How the date itself is written depends on the version of Node
    expect(dayButton(3)).toHaveAccessibleName(/^3 tháng 12\D*2026: không chi tiêu$/);
    expect(dayButton(2)).toHaveAccessibleName(/2026: 2\.200\.000đ \(chi thực tế 200\.000đ, tiết kiệm 2\.000\.000đ\)$/);
  });
});
