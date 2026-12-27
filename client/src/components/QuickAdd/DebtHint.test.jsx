import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DebtHint from './DebtHint.tsx';

const open = (note, onClose) => render(<DebtHint note={note} onClose={onClose} />, { wrapper: MemoryRouter });

it('leads from "cho Nam vay" to the Debts page', () => {
  const onClose = vi.fn();
  open('cho Nam vay', onClose);
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('href', '/debts');
  fireEvent.click(link);
  expect(onClose).toHaveBeenCalledOnce();
});

it('says nothing about lunch', () => {
  open('Lunch', vi.fn());
  expect(screen.queryByRole('link')).toBeNull();
});
