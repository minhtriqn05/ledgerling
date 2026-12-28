import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { useTopOfPage } from './useTopOfPage.ts';

let scrollTo;

beforeEach(() => {
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

function openAt(path) {
  const { result } = renderHook(
    () => {
      useTopOfPage();
      return useNavigate();
    },
    { wrapper: ({ children }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter> }
  );
  return (to) => act(async () => void result.current(to));
}

it('opens another page at its top, and leaves the first one and the way back to the browser', async () => {
  const go = openAt('/settings');
  expect(scrollTo).not.toHaveBeenCalled();

  await go('/welcome');
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' });

  await go(-1);
  expect(scrollTo).toHaveBeenCalledOnce();
});

it('stays where it is while only the filters or the section of Settings change', async () => {
  const go = openAt('/settings');
  await go('/settings/security');
  await go('/settings?x=1');
  expect(scrollTo).not.toHaveBeenCalled();
});
