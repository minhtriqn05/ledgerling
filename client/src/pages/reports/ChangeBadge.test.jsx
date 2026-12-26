import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import ChangeBadge from './ChangeBadge.jsx';

describe('ChangeBadge', () => {
  it('says "New" when there is nothing to compare with, and a screen reader hears why', () => {
    render(<ChangeBadge change={null} kind="expense" />);

    expect(screen.getByText('New')).toBeInTheDocument();
    expect(screen.getByText('Nothing in the same period last month')).toBeInTheDocument();
  });

  it('shows more expense as a red upward change, with the words for screen readers', () => {
    const { container } = render(<ChangeBadge change={13.6} kind="expense" />);

    expect(screen.getByText('Up 13.6% from the same period last month')).toBeInTheDocument();
    expect(container.firstChild.className).toMatch(/bad/);
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('shows more income as a green upward change', () => {
    const { container } = render(<ChangeBadge change={19.4} kind="income" />);

    expect(screen.getByText('Up 19.4% from the same period last month')).toBeInTheDocument();
    expect(container.firstChild.className).toMatch(/good/);
  });

  it('shows less expense as a green downward change', () => {
    const { container } = render(<ChangeBadge change={-20} kind="expense" />);

    expect(screen.getByText('Down 20% from the same period last month')).toBeInTheDocument();
    expect(container.firstChild.className).toMatch(/good/);
  });

  it('shows 0% as neutral without an arrow', () => {
    const { container } = render(<ChangeBadge change={0} kind="expense" />);

    expect(screen.getByText('No change from the same period last month')).toBeInTheDocument();
    expect(container.firstChild.className).toMatch(/neutral/);
    expect(container.querySelector('svg')).not.toBeInTheDocument();
  });
});
