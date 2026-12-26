import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Pager from './Pager.jsx';

const button = (name) => screen.getByRole('button', { name });

describe('Pager', () => {
  it('goes to the page before and to the next one', async () => {
    const onPage = vi.fn();
    render(<Pager meta={{ page: 2, limit: 20, total: 47, totalPages: 3 }} onPage={onPage} />);

    expect(screen.getByText('47 transactions')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent('Page 2 of 3');
    await userEvent.click(button('Previous'));
    expect(onPage).toHaveBeenLastCalledWith(1);
    await userEvent.click(button('Next'));
    expect(onPage).toHaveBeenLastCalledWith(3);
  });

  it('stops at both ends', () => {
    const { rerender } = render(<Pager meta={{ page: 1, limit: 20, total: 47, totalPages: 3 }} onPage={vi.fn()} />);
    expect(button('Previous')).toBeDisabled();
    expect(button('Next')).toBeEnabled();

    rerender(<Pager meta={{ page: 3, limit: 20, total: 47, totalPages: 3 }} onPage={vi.fn()} />);
    expect(button('Previous')).toBeEnabled();
    expect(button('Next')).toBeDisabled();
  });

  it('only counts a list that fits on one page: there is nowhere to go', () => {
    render(<Pager meta={{ page: 1, limit: 10, total: 4, totalPages: 1 }} onPage={vi.fn()} countKey="wallets.transfer.count" />);

    expect(screen.getByText('4 transfers')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
