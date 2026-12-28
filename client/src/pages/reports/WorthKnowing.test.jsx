import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../../i18n/index.ts';
import WorthKnowing from './WorthKnowing.tsx';
import { getInsights } from '../../api/reports.ts';

// The real API client sends HTTP requests; here each test decides what the API answers.
vi.mock('../../api/reports.ts', () => ({ getInsights: vi.fn() }));

function renderCard(month = '2026-10', report = undefined) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<WorthKnowing month={month} report={report} />} />
        <Route path="/transactions" element={<p>Transactions page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  getInsights.mockReset();
});

describe('WorthKnowing', () => {
  it('asks for the insights of the month and shows loading first', async () => {
    getInsights.mockResolvedValue({ month: '2026-10', insights: [] });
    renderCard('2026-10');

    expect(screen.getByText('Loading insights…')).toBeInTheDocument();
    await screen.findByText(/No insights for October 2026 yet/);
    expect(getInsights).toHaveBeenCalledWith('2026-10');
  });

  it('lists each insight as a link with its severity in words', async () => {
    getInsights.mockResolvedValue({
      month: '2026-10',
      insights: [
        {
          type: 'category-up',
          severity: 'warning',
          message: 'You spent 200,000 ₫ (25%) more on Bills than last month.',
          link: '/transactions?month=2026-10',
        },
        { type: 'savings-rate', severity: 'success', message: 'Great! 94% of your income was not spent.', link: '/reports' },
      ],
    });
    renderCard();

    const warning = await screen.findByRole('link', { name: /You spent 200,000/ });
    expect(warning).toHaveAttribute('href', '/transactions?month=2026-10');
    // The severity is written out for screen readers, so the color is never the only signal
    expect(warning).toHaveTextContent('Warning: You spent 200,000');
    expect(screen.getByRole('link', { name: /Great! 94% of your income/ })).toHaveTextContent('Good news: Great! 94% of your income');
  });

  it('opens the page of an insight when it is clicked', async () => {
    getInsights.mockResolvedValue({
      month: '2026-10',
      insights: [{ type: 'largest-expense', severity: 'info', message: 'Your largest expense was big.', link: '/transactions?from=2026-10-10&to=2026-10-10' }],
    });
    renderCard();

    await userEvent.click(await screen.findByRole('link', { name: /Your largest expense/ }));

    expect(screen.getByText('Transactions page')).toBeInTheDocument();
  });

  it('lists the tags that cost the most, each leading to its transactions, and nothing about tags without any', async () => {
    getInsights.mockResolvedValue({ month: '2026-10', insights: [] });
    const { unmount } = renderCard('2026-10', { topTags: [{ tag: 'công việc', total: 200000, count: 2 }] });
    const tag = screen.getByRole('link', { name: /#công việc/ });
    expect(tag).toHaveTextContent('#công việc2 transactions, 200,000 ₫');
    expect(tag).toHaveAttribute('href', `/transactions?month=2026-10&tag=${encodeURIComponent('công việc')}`);
    unmount();

    renderCard('2026-10', { topTags: [] });
    await screen.findByText(/No insights/);
    expect(screen.queryByRole('heading', { name: 'Top tags' })).not.toBeInTheDocument();
  });

  it('shows a message and a retry button when the request fails', async () => {
    getInsights.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ month: '2026-10', insights: [] });
    renderCard();

    expect(await screen.findByText('Insights could not be loaded.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(/No insights for October 2026 yet/)).toBeInTheDocument();
    expect(getInsights).toHaveBeenCalledTimes(2);
  });
});

describe('WorthKnowing in another language', () => {
  afterEach(() => i18n.changeLanguage('en'));

  const insight = (fields) => ({ type: 'x', severity: 'info', link: '/transactions', ...fields });

  it('builds the sentence from the code and the params, also for a key with a plural', async () => {
    await i18n.changeLanguage('de');
    getInsights.mockResolvedValue({
      month: '2026-10',
      insights: [
        insight({ code: 'NO_SPEND_DAYS', message: 'English sentence 1', params: { count: 24, month: '2026-10' } }),
        insight({ code: 'CATEGORY_UP', message: 'English sentence 2', params: { amount: 200000, percent: 13.6, category: 'Bills' } }),
      ],
    });
    renderCard();

    expect(await screen.findByText(/Du hattest im Oktober 2026 24 Tage ohne Ausgaben/)).toBeInTheDocument();
    expect(screen.getByText(/200\.000.₫ \(13,6 %\) mehr für Bills/)).toBeInTheDocument();
    expect(screen.queryByText(/English sentence/)).not.toBeInTheDocument();
  });

  it('shows the message of the API for a code it does not know, or without a code', async () => {
    await i18n.changeLanguage('de');
    getInsights.mockResolvedValue({
      month: '2026-10',
      insights: [insight({ code: 'FROM_THE_FUTURE', message: 'First' }), insight({ message: 'Second' })],
    });
    renderCard();

    expect(await screen.findByText(/First/)).toBeInTheDocument();
    expect(screen.getByText(/Second/)).toBeInTheDocument();
  });
});
