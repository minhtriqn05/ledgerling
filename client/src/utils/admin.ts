import type { AdminStats, AdminUser } from '../api/types.ts';
import { formatDate, formatDayMonth } from './format.ts';

// Helpers of the Admin page.

// The API sends [{ date: '2026-10-31', count: 3 }]; the charts want a short label for the axis and a long one for the tooltip.
export function toChartData(series: AdminStats['newUsersPerDay']) {
  return series.map(({ date, count }) => ({ date, label: formatDayMonth(date), fullLabel: formatDate(date), count }));
}

// Disable / Enable is offered for a normal user who is not you. The API refuses the other cases (403) anyway;
// the button is hidden so nobody has to press it to find out.
export function canChangeStatus(user: AdminUser, currentUserId: string | undefined) {
  return user.role !== 'admin' && user._id !== currentUserId;
}

// The status the Disable / Enable button leads to
export function nextStatus(user: AdminUser) {
  return user.status === 'disabled' ? 'active' : 'disabled';
}
