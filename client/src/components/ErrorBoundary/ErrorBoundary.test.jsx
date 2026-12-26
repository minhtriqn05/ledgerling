import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ErrorBoundary from './ErrorBoundary.jsx';

function Broken() {
  throw new Error('no such thing');
}

// React and the boundary both write the error to the console
beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));

describe('ErrorBoundary', () => {
  it('shows what is in it as long as nothing goes wrong', () => {
    render(<ErrorBoundary><p>The page</p></ErrorBoundary>);
    expect(screen.getByText('The page')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('shows a message with a way out instead of a blank page, and leaves what is around it alone', () => {
    render(
      <>
        <nav>The menu</nav>
        <ErrorBoundary><Broken /></ErrorBoundary>
      </>
    );
    expect(screen.getByRole('heading', { name: 'Something went wrong', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(screen.getByText('The menu')).toBeInTheDocument();
  });

  it('can say it in other words, in the room of what failed', () => {
    render(<ErrorBoundary as={() => <p>No chart</p>}><Broken /></ErrorBoundary>);
    expect(screen.getByText('No chart')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
