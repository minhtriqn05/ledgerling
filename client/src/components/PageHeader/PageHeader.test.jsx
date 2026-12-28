import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PageHeader from './PageHeader.tsx';

describe('PageHeader', () => {
  it('has the title as the one big heading, and becomes the text of the browser tab', () => {
    render(<PageHeader object="gauge" title="Budgets" subtitle="November 2026" />);
    expect(screen.getByRole('heading', { name: 'Budgets', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(document.title).toContain('Budgets');
  });

  it('documentTitle names a part of the page instead', () => {
    render(<PageHeader object="gauge" title="Settings" documentTitle="Profile" />);
    expect(document.title).toContain('Profile');
    expect(screen.getByRole('heading', { name: 'Settings', level: 1 })).toBeInTheDocument();
  });

  it('keeps its one heading for a screen reader when it leads with a number', () => {
    render(<PageHeader object="piggy" title="Savings" lead={<p>2,500,000 ₫</p>} />);
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Savings', level: 1 })).toHaveClass('srOnly');
    expect(screen.getByText('2,500,000 ₫')).toBeInTheDocument();
  });

  it('shows what can be done here, and nothing empty without it', () => {
    const { rerender, container } = render(<PageHeader object="piggy" title="Goals" />);
    expect(container.querySelector('button, p')).toBeNull();
    rerender(
      <PageHeader object="piggy" title="Goals">
        <button type="button">New goal</button>
      </PageHeader>
    );
    expect(screen.getByRole('button', { name: 'New goal' })).toBeInTheDocument();
  });

  it('keeps the place of a count that is still on its way, without saying it', () => {
    render(<PageHeader object="arrows" title="Notifications" subtitle="All" subtitleReserve=" · 10 unread" />);
    expect(screen.getByText(/10 unread/)).toHaveAttribute('aria-hidden', 'true');
  });
});
