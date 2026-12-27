import { act } from '@testing-library/react';
import { expect } from 'vitest';
import { emptyOutbox } from '../outbox/outbox.ts';

// Transactions wait on the device until the API has them (outbox/actions.ts), and the device has to know whose they are. For tests of
// forms that save one: signIn in beforeEach, signOut in afterEach.
export function signIn() {
  localStorage.setItem('token', 'a-token');
  localStorage.setItem('ledgerling.cacheOwner', 'me');
}
export async function signOut() {
  await act(emptyOutbox);
  localStorage.clear();
}

// How the API is asked: a new transaction has an id from the device, and every request may outlive the page
export const asNew = (body) => ({ ...body, clientId: expect.any(String) });
export const KEPT = expect.objectContaining({ kept: true });
