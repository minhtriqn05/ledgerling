import { act, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import PageArea from './PageArea.tsx';

function Broken() {
  throw new Error('no such thing');
}

function Layout() {
  return (
    <>
      <nav><Link to="/budgets">Budgets</Link></nav>
      <PageArea />
    </>
  );
}

it('a page that fails leaves the menu alone, and the next page opens as usual', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <MemoryRouter initialEntries={['/reports']}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/reports" element={<Broken />} />
          <Route path="/budgets" element={<h1>Budgets of December</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
  expect(screen.getByRole('heading', { name: 'This page did not open', level: 1 })).toBeInTheDocument();

  await act(async () => screen.getByRole('link', { name: 'Budgets' }).click());
  expect(screen.getByRole('heading', { name: 'Budgets of December', level: 1 })).toBeInTheDocument();
  expect(screen.queryByText('This page did not open')).not.toBeInTheDocument();
});
