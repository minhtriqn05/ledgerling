import { call, callForAll } from './call.ts';
import { askTogether } from './together.ts';
import type { BodyOf, QueryOf } from './types.ts';

// The /wallets and /transfers endpoints (docs/api-plan.md, "Wallets")

// The default one first. `balance` is the money really there, `saved` what is set aside for savings goals, `available` the rest.
export const getWallets = () => askTogether('wallets', '/wallets');

export const createWallet = (body: BodyOf<'POST /wallets'>) => call('POST /wallets', { body });

export const updateWallet = (id: string, body: BodyOf<'PATCH /wallets/{id}'>) => call('PATCH /wallets/{id}', { path: { id }, body });

export const deleteWallet = (id: string) => call('DELETE /wallets/{id}', { path: { id } });

// One page, newest first
export async function getTransfers(filters: QueryOf<'GET /transfers'> = {}) {
  const { data, meta } = await callForAll('GET /transfers', { query: filters });
  return { items: data, meta };
}

export const createTransfer = (body: BodyOf<'POST /transfers'>) => call('POST /transfers', { body });

// The money goes back
export const deleteTransfer = (id: string) => call('DELETE /transfers/{id}', { path: { id } });
