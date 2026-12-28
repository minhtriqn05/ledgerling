import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import ReportsPage from './ReportsPage.tsx';

// The three reports are tested on their own; here they are stubs that show what they were given
const stubs = vi.hoisted(() => (name) => ({
  Words: ({ period }) => <p>{name} words for {period}</p>,
  Chart: ({ period }) => <p>{name} chart for {period}</p>,
  Rest: ({ period }) => <p>{name} rest for {period}</p>,
}));
vi.mock('./reports/MonthlyTab.tsx', () => {
  const { Words, Chart, Rest } = stubs('Monthly');
  return { MonthWords: Words, MonthChart: Chart, default: Rest };
});
vi.mock('./reports/YearlyTab.tsx', () => {
  const { Words, Chart, Rest } = stubs('Yearly');
  return { YearWords: Words, YearChart: Chart, default: Rest };
});
vi.mock('./reports/CalendarTab.tsx', () => {
  const { Words, Chart } = stubs('Calendar');
  return { CalendarWords: Words, default: Chart };
});

function Where() {
  const { search } = useLocation();
  return <p data-testid="search">{search}</p>;
}

function renderPage(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ReportsPage />
      <Where />
    </MemoryRouter>
  );
}

const tab = (name) => within(screen.getByRole('group', { name: 'Report type' })).getByRole('button', { name });
// The report on screen: its words in the head, its chart, and what stands below it
const shows = (...parts) => parts.forEach((part) => expect(screen.getByText(part)).toBeInTheDocument());

beforeEach(() => vi.restoreAllMocks());

describe('ReportsPage', () => {
  it('opens the Monthly tab of the month in the address', () => {
    renderPage('/reports?month=2026-03');

    expect(tab('Month')).toHaveAttribute('aria-pressed', 'true');
    shows('Monthly words for 2026-03', 'Monthly chart for 2026-03', 'Monthly rest for 2026-03');
  });

  it('opens the tab named in the address', () => {
    renderPage('/reports?tab=calendar&month=2026-03');

    expect(tab('Calendar')).toHaveAttribute('aria-pressed', 'true');
    shows('Calendar words for 2026-03', 'Calendar chart for 2026-03');
  });

  it('switches between the three tabs and keeps the address in step', async () => {
    renderPage('/reports?month=2026-03');

    await userEvent.click(tab('Year'));
    // The Yearly tab starts with the year of the chosen month
    shows('Yearly words for 2026', 'Yearly chart for 2026', 'Yearly rest for 2026');
    expect(screen.getByTestId('search')).toHaveTextContent('?tab=yearly&month=2026-03&year=2026');

    await userEvent.click(tab('Calendar'));
    shows('Calendar words for 2026-03', 'Calendar chart for 2026-03');
    expect(screen.getByTestId('search')).toHaveTextContent('?tab=calendar&month=2026-03');

    await userEvent.click(tab('Month'));
    shows('Monthly words for 2026-03', 'Monthly chart for 2026-03', 'Monthly rest for 2026-03');
  });

  it('switches with the keyboard, and the focus stays on the switch', async () => {
    renderPage('/reports?month=2026-03');

    tab('Month').focus();
    await userEvent.keyboard('{Tab}{Enter}');

    expect(tab('Year')).toHaveAttribute('aria-pressed', 'true');
    expect(tab('Year')).toHaveFocus();
  });

  it('changes the month with the arrows of the picker', async () => {
    renderPage('/reports?month=2026-03');

    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));

    shows('Monthly words for 2026-02', 'Monthly chart for 2026-02', 'Monthly rest for 2026-02');
  });

  it('changes the year with the arrows of the year picker', async () => {
    renderPage('/reports?tab=yearly&year=2026');

    await userEvent.click(screen.getByRole('button', { name: 'Next year' }));

    shows('Yearly words for 2027', 'Yearly chart for 2027', 'Yearly rest for 2027');
  });

  it('says that the six months are the last ones only when they are', () => {
    vi.useFakeTimers({ now: new Date('2026-10-20T05:00:00.000Z'), toFake: ['Date'] });
    renderPage('/reports?month=2026-10');
    expect(screen.getByRole('heading', { name: 'The last six months' })).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('names the six months of an older month by where they end', () => {
    renderPage('/reports?month=2025-03');
    expect(screen.getByRole('heading', { name: 'Six months up to this one' })).toBeInTheDocument();
  });

  it('falls back to the Monthly tab when the address is nonsense', () => {
    renderPage('/reports?tab=nonsense&month=banana&year=12');

    expect(tab('Month')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/^Monthly rest for \d{4}-\d{2}$/)).toBeInTheDocument();
  });

  it('prints the page with the Print button', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderPage('/reports');

    await userEvent.click(screen.getByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledOnce();
  });
});
