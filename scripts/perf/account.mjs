// The account the measurements use: 5,000 transactions for every year of money, and something on every page.
const DAY_MS = 24 * 60 * 60 * 1000;
const ROWS_PER_IMPORT = 500;
const PER_YEAR = 5000;

// What stands on a page once its data is there, and nowhere else
export const LANDMARKS = {
  '/': 'Newest coffee',
  '/transactions': 'Newest coffee',
  '/budgets': 'Food',
  '/savings': 'A trip to the sea',
  '/debts': 'Lan Anh',
  '/recurring': 'The rent of the room',
  '/categories': 'Food',
  '/wallets': 'Savings bank',
  // Which categories a report names depends on the day; this stands under its numbers
  '/reports': 'vs the same period last month',
};

const vietnamDay = (daysAgo) => new Date(Date.now() + 7 * 60 * 60 * 1000 - daysAgo * DAY_MS).toISOString().slice(0, 10);

// Until yesterday. The amounts follow the position, so every run has the same account.
function rows(categories, count) {
  return Array.from({ length: count }, (_, index) => {
    const daysAgo = 1 + Math.floor((index * 365) / PER_YEAR);
    const income = index % 40 === 39;
    const { name } = income ? categories.income[0] : categories.expense[index % categories.expense.length];
    return {
      date: vietnamDay(daysAgo),
      type: income ? 'income' : 'expense',
      category: name,
      amount: income ? 9_000_000 : 15_000 + (index % 90) * 1000,
      note: `Line ${index}`,
      tags: index % 7 === 0 ? ['work'] : [],
    };
  });
}

// Makes the account through the API, like the app does. Gives its token.
export async function createAccount(apiUrl, transactions = PER_YEAR) {
  let token = '';
  async function send(method, path, body) {
    const response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Language': 'en', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    const answer = await response.json();
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${answer.message}`);
    return answer.data;
  }

  const account = await send('POST', '/auth/register', {
    name: 'Perf', email: `perf-${Date.now()}@example.com`, password: 'secret123', language: 'en',
  });
  token = account.token;

  const all = await send('GET', '/categories');
  const categories = { income: all.filter(({ type }) => type === 'income'), expense: all.filter(({ type }) => type === 'expense') };
  const [cash] = await send('GET', '/wallets');
  const bank = await send('POST', '/wallets', { name: LANDMARKS['/wallets'], type: 'bank', color: '#3DB383', initialBalance: 50_000_000 });
  await send('PATCH', `/wallets/${cash._id}`, { name: cash.name, type: cash.type, color: cash.color, initialBalance: 900_000_000 });

  const lines = rows(categories, transactions);
  for (let start = 0; start < lines.length; start += ROWS_PER_IMPORT) {
    const { failed, errors } = await send('POST', '/transactions/import', { rows: lines.slice(start, start + ROWS_PER_IMPORT) });
    if (failed) throw new Error(`The import refused ${failed} rows: ${errors[0].message}`);
  }

  const month = vietnamDay(0).slice(0, 7);
  for (const category of categories.expense.slice(0, 6)) await send('POST', '/budgets', { categoryId: category._id, month, amount: 3_000_000 });
  const goal = await send('POST', '/goals', { name: LANDMARKS['/savings'], targetAmount: 20_000_000, color: '#3DB383' });
  await send('POST', `/goals/${goal._id}/contributions`, { amount: 2_000_000, walletId: bank._id });
  await send('POST', '/debts', { kind: 'borrow', person: LANDMARKS['/debts'], amount: 5_000_000, walletId: cash._id });
  await send('POST', '/recurring', {
    categoryId: categories.expense[0]._id, amount: 2_500_000, note: LANDMARKS['/recurring'], frequency: 'monthly', startDate: vietnamDay(-1),
  });
  // Last, so it is at the top of every list of transactions
  await send('POST', '/transactions', {
    categoryId: categories.expense[0]._id, amount: 45_000, note: LANDMARKS['/transactions'], date: new Date().toISOString(),
  });
  return token;
}
