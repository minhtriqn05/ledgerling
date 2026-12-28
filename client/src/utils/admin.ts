import type { AdminStats, AdminUser } from '../api/types.ts';
import { formatDate, formatDayMonth } from './format.ts';

// Helpers of the Admin page.

// The API sends [{ date: '2026-10-31', count: 3 }]; the charts want a short label for the axis and a long one for the tooltip.
export function toChartData(series: AdminStats['newUsersPerDay']) {
  return series.map(({ date, count }) => ({ date, label: formatDayMonth(date), fullLabel: formatDate(date), count }));
}

// What can be done with an account is offered for everybody but you, the demo and the owner, and for another admin only to the owner.
// The API refuses the other cases anyway; the buttons are hidden so nobody has to press one to find out.
export function canChange(user: AdminUser, me: { _id: string }, isOwner: boolean) {
  return user._id !== me._id && !user.isDemo && !user.isOwner && (user.role !== 'admin' || isOwner);
}

// The status the switch leads to
export function nextStatus(user: AdminUser) {
  return user.status === 'disabled' ? 'active' : 'disabled';
}
