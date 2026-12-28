import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ErrorBoundary from './ErrorBoundary.tsx';
import KeepApart from './KeepApart.tsx';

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
    expect(screen.getByRole('heading', { name: 'This page did not open', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(screen.getByText('The menu')).toBeInTheDocument();
  });

  it('can say it in other words, in the room of what failed', () => {
    render(<ErrorBoundary as={() => <p>No chart</p>}><Broken /></ErrorBoundary>);
    expect(screen.getByText('No chart')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});

describe('KeepApart', () => {
  it('keeps the other cards when one fails, and tries that one again when it is asked to', () => {
    let broken = true;
    const Card = () => (broken ? <Broken /> : <p>The debts</p>);
    render(
      <KeepApart>
        <p>The wallets</p>
        {false}
        <Card />
        <p>The savings</p>
      </KeepApart>
    );
    expect(screen.getByText('The wallets')).toBeInTheDocument();
    expect(screen.getByText('The savings')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('This card ran into a problem.');

    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('The debts')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
