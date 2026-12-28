import type { TFunction } from 'i18next';
import type { Notification, Preferences } from '../api/types.ts';
import { formatDayMonth, formatPercent, formatVnd } from './format.ts';
import { formatMonth } from './vnDate.ts';

// What the Notifications page needs to know about a notification.

// The picture of each type, by its name among those of the categories (components/CategoryMark)
export const NOTIFICATION_PICTURES: Record<string, string> = {
  budget_warning: 'percent',
  budget_over: 'receipt',
  goal_completed: 'piggy-bank',
  recurring_created: 'calendar',
  weekly_summary: 'trending-up',
  announcement: 'pencil',
  password_reset: 'smartphone',
  entry_reminder: 'pencil',
  recurring_due: 'calendar',
  debt_due: 'hand-coins',
  monthly_summary: 'trending-up',
};
export const pictureOf = (type: string) => NOTIFICATION_PICTURES[type] ?? 'star';

export type NotificationSwitch = Exclude<keyof Preferences['notifications'], 'entryHour'>;
// The switches of the settings, in the order they are shown
export const NOTIFICATION_SWITCHES: NotificationSwitch[] = ['entries', 'recurring', 'debts', 'budget', 'goals', 'weekly', 'monthly', 'quiet'];
// Every one is on until somebody turns it off, also in an account from before it existed. Only the summary of a month has to be asked for.
export const isSwitchedOn = (choices: Partial<Preferences['notifications']> | undefined, key: NotificationSwitch) =>
  choices?.[key] ?? key !== 'monthly';

// About when the app asks for what was forgotten (server/src/modules/notifications/switches.ts)
export const ENTRY_HOURS = [19, 20, 21];
export const USUAL_ENTRY_HOUR = 21;

// What the server sends along with the notifications of each type (server/src/modules/notifications)
interface Params {
  categoryName?: string;
  month?: string;
  percent: number;
  spent: number;
  amount: number;
  goalName?: string;
  targetAmount: number;
  count?: number;
  total: number;
  topCategory?: string | null;
  which?: string;
  name?: string;
  wallet?: string;
  available: number;
  person?: string;
  difference: number;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// How old a moment is: { unit: 'now' } under a minute, then minutes, hours and days (up to 6), then { unit: 'date' }.
// `now` is a parameter so tests can pick the time.
export function ageOf(date: string, now = Date.now()) {
  // A clock that is a little behind the server would give a negative age: count it as "just now"
  const age = Math.max(0, now - new Date(date).getTime());
  if (age < MINUTE) return { unit: 'now' };
  if (age < HOUR) return { unit: 'minutes', count: Math.floor(age / MINUTE) };
  if (age < DAY) return { unit: 'hours', count: Math.floor(age / HOUR) };
  if (age < 7 * DAY) return { unit: 'days', count: Math.floor(age / DAY) };
  return { unit: 'date' };
}

// "Just now", "5m ago", "2h ago", "3d ago", and from a week on the date ("25 Oct")
export function formatAge(date: string, t: TFunction, now = Date.now()) {
  const age = ageOf(date, now);
  if (age.unit === 'now') return t('notifications.time.now');
  if (age.unit === 'date') return formatDayMonth(date);
  return t(`notifications.time.${age.unit}`, { count: age.count });
}

// The reminders and the summary of a month: `which` says which of the words of the type fit, some of them in the title
function reminderText(key: string, { which, month, ...params }: Params, t: TFunction) {
  const values = {
    name: params.name,
    person: params.person,
    wallet: params.wallet,
    month: month && formatMonth(month),
    amount: formatVnd(params.amount),
    available: formatVnd(params.available),
    spent: formatVnd(params.spent),
    difference: formatVnd(params.difference),
  };
  return {
    title: withCapital(t([`${key}.title_${which}`, `${key}.title`], values)),
    message: t([`${key}.message_${which}`, `${key}.message`], values),
  };
}

const withCapital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// The title and message in the user's language, built from the type and the numbers in `params`.
// A type or params this version does not know shows the English text the API stored.
export function notificationText(notification: Pick<Notification, 'type' | 'title' | 'message' | 'params'>, t: TFunction) {
  const { type } = notification;
  const params = (notification.params ?? {}) as unknown as Params;
  const fallback = { title: notification.title, message: notification.message };
  const key = `notifications.types.${type}`;

  switch (type) {
    case 'budget_warning':
    case 'budget_over': {
      if (params.categoryName == null || params.month == null) return fallback;
      const values = {
        category: params.categoryName,
        month: formatMonth(params.month),
        percent: formatPercent(params.percent),
        spent: formatVnd(params.spent),
        amount: formatVnd(params.amount),
      };
      return { title: t(`${key}.title`, values), message: t(`${key}.message`, values) };
    }
    case 'goal_completed': {
      if (params.goalName == null) return fallback;
      const values = { goal: params.goalName, target: formatVnd(params.targetAmount) };
      return { title: t(`${key}.title`, values), message: t(`${key}.message`, values) };
    }
    case 'recurring_created': {
      if (params.count == null) return fallback;
      return { title: t(`${key}.title`), message: t(`${key}.message`, { count: params.count }) };
    }
    case 'weekly_summary': {
      if (params.count == null) return fallback;
      const title = t(`${key}.title`);
      if (params.count === 0) return { title, message: t(`${key}.messageEmpty`) };
      const values = {
        total: formatVnd(params.total),
        count: params.count,
        category: params.topCategory ?? '',
      };
      return { title, message: t(`${key}.message`, values) };
    }
    case 'recurring_due':
    case 'debt_due':
    case 'monthly_summary':
      return params.which == null ? fallback : reminderText(key, params, t);
    case 'entry_reminder':
    case 'password_reset':
      return { title: t(`${key}.title`), message: t(`${key}.message`) };
    // An announcement is shown as it was written
    default:
      return fallback;
  }
}
