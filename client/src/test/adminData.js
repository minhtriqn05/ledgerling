// Accounts and numbers as the /admin endpoints send them
export const user = (overrides) => ({
  _id: 'u1',
  name: 'Ann Lee',
  email: 'ann@example.com',
  role: 'user',
  isOwner: false,
  isDemo: false,
  status: 'active',
  createdAt: '2026-10-20T03:00:00.000Z',
  transactionCount: 1234,
  ...overrides,
});

export const rows = [
  user(),
  user({ _id: 'u2', name: 'Bob Stone', email: 'bob@example.com', status: 'disabled', transactionCount: 0 }),
  user({ _id: 'me', name: 'Boss', email: 'boss@example.com', role: 'admin', isOwner: true }),
  user({ _id: 'a2', name: 'Other Admin', email: 'other@example.com', role: 'admin' }),
  user({ _id: 'd1', name: 'Demo Person', email: 'demo@example.com', isDemo: true }),
];

export const page = (users, meta = {}) => ({ users, meta: { page: 1, limit: 10, total: users.length, totalPages: 1, ...meta } });

export const STATS = { totalUsers: 4, seenToday: 2, activeUsers7d: 2, totalTransactions: 1234, newUsersPerDay: [], transactionsPerDay: [] };

export const SITE = {
  isOwner: true,
  registrationOpen: true,
  storage: { used: 155_000_000, limit: 500_000_000, percent: 31, full: false },
  people: 6,
  announcementsLeft: 3,
};
