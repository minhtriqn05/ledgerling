import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LongList from './LongList.tsx';

const numbers = (count) => Array.from({ length: count }, (_, index) => index + 1);

function renderList(count) {
  return render(
    <LongList items={numbers(count)}>
      {(shown) => (
        <ul>
          {shown.map((number) => (
            <li key={number}>Row {number}</li>
          ))}
        </ul>
      )}
    </LongList>
  );
}

const rows = () => screen.getAllByRole('listitem').length;

describe('LongList', () => {
  it('shows a short list whole, without a button', () => {
    renderList(50);
    expect(rows()).toBe(50);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('draws the first 50 rows of a long one, then 50 more each time, until all are there', async () => {
    renderList(120);
    expect(rows()).toBe(50);

    await userEvent.click(screen.getByRole('button', { name: 'Show 50 more' }));
    expect(rows()).toBe(100);
    await userEvent.click(screen.getByRole('button', { name: 'Show 20 more' }));
    expect(rows()).toBe(120);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('puts the focus on the first new row, also when the button is gone', async () => {
    renderList(60);
    await userEvent.click(screen.getByRole('button', { name: 'Show 10 more' }));
    expect(screen.getByText('Row 51')).toHaveFocus();
  });
});
