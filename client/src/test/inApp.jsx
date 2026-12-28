import { render } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { vi } from 'vitest';

// Draws a page or a part of one the way the app does: at an address, and with what the layout lends to it (AppLayout/appOutlet.ts).
//   const { lent, router } = renderInApp(<WalletsPage />, '/wallets');
//   expect(lent.openEntry).toHaveBeenCalled(); router.state.location.search
// path: the route it belongs to, when it reads a part of the address
export function renderInApp(element, at = '/', path = '*') {
  const lent = { openEntry: vi.fn(), openDetails: vi.fn(), openAvatar: vi.fn(), openShortcuts: vi.fn(), startTour: vi.fn() };
  const router = createMemoryRouter([{ element: <Outlet context={lent} />, children: [{ path, element }] }], { initialEntries: [at] });
  return { lent, router, ...render(<RouterProvider router={router} />) };
}
