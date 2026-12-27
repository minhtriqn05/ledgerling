import api, { RequestError, type ErrorBody } from './client.ts';
import { call, callForAll } from './call.ts';
import { askTogether } from './together.ts';
import type { BodyOf, QueryOf } from './types.ts';

// The /transactions endpoints (docs/api-plan.md, "Transactions")

// month: 'YYYY-MM' (the current one by default; not together with from / to). from, to: 'YYYY-MM-DD', both days included.
// q: search in the note. totals: true adds the income and the expense of the whole month to meta (not with from / to).
export type TransactionFilters = QueryOf<'GET /transactions'>;
export type NewTransaction = BodyOf<'POST /transactions'>;

// One page: { items, meta }, where meta.total counts the matches on all pages
export async function getTransactions(filters: TransactionFilters = {}) {
  const { data, meta } = await callForAll('GET /transactions', { query: filters });
  return { items: data, meta };
}

// The newest of a month, for the Dashboard
export async function getRecentTransactions(month: string, limit: number) {
  return { items: await askTogether('recent', '/transactions', { month, limit }) };
}

// A question for a file gets the raw bytes, also when it fails: the error is read again, so getErrorMessage() keeps working
async function withReadableError(error: unknown) {
  if (error instanceof RequestError && error.response?.data instanceof Blob) {
    // Not JSON: the generic message is shown
    error.response.data = await error.response.data.text().then((text) => JSON.parse(text) as ErrorBody).catch(() => undefined);
  }
  return error;
}

// The CSV for the same filters as getTransactions (the server ignores page and limit). Save it with downloadFile().
export async function exportTransactions(filters: TransactionFilters = {}) {
  try {
    const response = await api.get<Blob>('/transactions/export', { params: filters, responseType: 'blob' });
    // The server names the file (e.g. ledgerling-2026-10.csv) in the Content-Disposition header
    const name = /filename="([^"]+)"/.exec(response.headers['content-disposition'] ?? '')?.[1];
    return { blob: response.data, filename: name ?? 'ledgerling.csv' };
  } catch (error) {
    throw await withReadableError(error);
  }
}

// The type comes from the category; the currency defaults to VND, the wallet to the default one. debtId: the debt a payment
// (Trả nợ, Thu nợ) is for.
// how: see call.ts
type How = { timeout?: number; kept?: boolean };
export const createTransaction = (body: NewTransaction, how?: How) => call('POST /transactions', { body, how });

export const updateTransaction = (id: string, body: BodyOf<'PATCH /transactions/{id}'>, how?: How) =>
  call('PATCH /transactions/{id}', { path: { id }, body, how });

export const deleteTransaction = (id: string, how?: How) => call('DELETE /transactions/{id}', { path: { id }, how });

// The rows of a CSV file (utils/csvImport.ts), 1 to 500. Good rows are saved even when others fail, so an answer with errors
// is not a thrown error. Row 1 is the first row sent.
export const importTransactions = (rows: BodyOf<'POST /transactions/import'>['rows']) => call('POST /transactions/import', { body: { rows } });

// 1 to 200 ids
export const bulkDeleteTransactions = (ids: string[]) => call('POST /transactions/bulk-delete', { body: { ids } });

export const bulkChangeCategory = (ids: string[], categoryId: string) => call('PATCH /transactions/bulk-category', { body: { ids, categoryId } });
