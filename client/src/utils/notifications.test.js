import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n/index.ts';
import { NOTIFICATION_PICTURES, NOTIFICATION_SWITCHES, ageOf, formatAge, isSwitchedOn, notificationText, pictureOf } from './notifications.ts';

const NOW = new Date('2026-10-31T10:00:00.000Z').getTime();
const ago = (ms) => new Date(NOW - ms).toISOString();
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

afterEach(() => i18n.changeLanguage('en'));

describe('ageOf', () => {
  it('is "now" under a minute, even for a time a little in the future', () => {
    expect(ageOf(ago(0), NOW)).toEqual({ unit: 'now' });
    expect(ageOf(ago(59 * 1000), NOW)).toEqual({ unit: 'now' });
    expect(ageOf(ago(-30 * 1000), NOW)).toEqual({ unit: 'now' });
  });

  it('counts whole minutes, hours and days, rounding down', () => {
    expect(ageOf(ago(MINUTE), NOW)).toEqual({ unit: 'minutes', count: 1 });
    expect(ageOf(ago(59 * MINUTE + 59 * 1000), NOW)).toEqual({ unit: 'minutes', count: 59 });
    expect(ageOf(ago(HOUR), NOW)).toEqual({ unit: 'hours', count: 1 });
    expect(ageOf(ago(2 * HOUR + 30 * MINUTE), NOW)).toEqual({ unit: 'hours', count: 2 });
    expect(ageOf(ago(DAY), NOW)).toEqual({ unit: 'days', count: 1 });
    expect(ageOf(ago(6 * DAY + 23 * HOUR), NOW)).toEqual({ unit: 'days', count: 6 });
  });

  it('switches to the date from 7 days on', () => {
    expect(ageOf(ago(7 * DAY), NOW)).toEqual({ unit: 'date' });
    expect(ageOf(ago(40 * DAY), NOW)).toEqual({ unit: 'date' });
  });
});

describe('formatAge', () => {
  it('writes "2h ago" and its relatives in English', () => {
    expect(formatAge(ago(10 * 1000), i18n.t, NOW)).toBe('Just now');
    expect(formatAge(ago(5 * MINUTE), i18n.t, NOW)).toBe('5m ago');
    expect(formatAge(ago(2 * HOUR), i18n.t, NOW)).toBe('2h ago');
    expect(formatAge(ago(3 * DAY), i18n.t, NOW)).toBe('3d ago');
  });

  it('shows the day and month after a week', () => {
    expect(formatAge('2026-10-20T05:00:00.000Z', i18n.t, NOW)).toBe('20 Oct');
  });

  it('follows the language', async () => {
    await i18n.changeLanguage('vi');
    expect(formatAge(ago(2 * HOUR), i18n.t, NOW)).toBe('2 giờ trước');
  });
});

describe('notificationText', () => {
  const t = (...args) => i18n.t(...args);

  it('builds a budget warning from its numbers', () => {
    const text = notificationText(
      {
        type: 'budget_warning',
        title: 'stored title',
        message: 'stored message',
        params: { categoryName: 'Food', month: '2026-10', percent: 85, spent: 850000, amount: 1000000 },
      },
      t
    );
    expect(text.title).toBe('Food has used 85% of its budget');
    expect(text.message).toBe('850,000 ₫ spent of 1,000,000 ₫ for October 2026.');
  });

  it('builds an over-budget alert', () => {
    const text = notificationText(
      {
        type: 'budget_over',
        params: { categoryName: 'Food', month: '2026-10', percent: 105, spent: 1050000, amount: 1000000 },
      },
      t
    );
    expect(text.title).toBe('Over budget: Food');
    expect(text.message).toContain('1,050,000 ₫ spent of 1,000,000 ₫');
  });

  it('builds a reached goal', () => {
    const text = notificationText({ type: 'goal_completed', params: { goalName: 'Trip', targetAmount: 5000000 } }, t);
    expect(text.title).toBe('Savings goal reached: Trip');
    expect(text.message).toBe('You saved 5,000,000 ₫ for "Trip". Well done!');
  });

  it('uses the singular and the plural for recurring transactions', () => {
    const one = notificationText({ type: 'recurring_created', params: { count: 1 } }, t);
    const many = notificationText({ type: 'recurring_created', params: { count: 3 } }, t);
    expect(one.message).toBe('1 recurring transaction was added.');
    expect(many.message).toBe('3 recurring transactions were added.');
  });

  it('builds the weekly summary, with a text of its own when nothing was spent', () => {
    const spent = notificationText(
      { type: 'weekly_summary', params: { total: 250000, count: 2, topCategory: 'Food', from: '2026-10-25', to: '2026-10-31' } },
      t
    );
    expect(spent.title).toBe('Your week in numbers');
    expect(spent.message).toBe('You spent 250,000 ₫ in 2 transactions in the last 7 days. Top category: Food.');

    const none = notificationText({ type: 'weekly_summary', params: { total: 0, count: 0, topCategory: null } }, t);
    expect(none.message).toBe('You did not spend anything in the last 7 days.');
  });

  it('writes the text in the language of the user', async () => {
    await i18n.changeLanguage('vi');
    const text = notificationText({ type: 'goal_completed', params: { goalName: 'Du lịch', targetAmount: 5000000 } }, t);
    expect(text.title).toBe('Du lịch đã đủ');
  });

  it('picks the words of a reminder that fit, in the title or in the message', () => {
    const due = (params) => notificationText({ type: 'recurring_due', params: { name: 'Rent', amount: 3500000, wallet: 'Bank', available: 200000, ...params } }, t);
    expect(due({ which: 'enough' })).toEqual({ title: 'Due tomorrow: Rent 3,500,000 ₫', message: 'There is enough in Bank to pay it.' });
    expect(due({ which: 'short' }).message).toBe('Bank only has 200,000 ₫ left to use.');
    const debt = notificationText({ type: 'debt_due', params: { which: 'lendToday', person: 'Nam', amount: 3000000 } }, t);
    expect(debt).toEqual({ title: 'Nam pays you back today', message: '3,000,000 ₫ left.' });
    expect(notificationText({ type: 'entry_reminder' }, t).title).toBe('Nothing written down today');
  });

  it('starts the summary of a month with a capital letter in every language', async () => {
    await i18n.changeLanguage('vi');
    const text = notificationText({ type: 'monthly_summary', params: { which: 'less', month: '2026-12', spent: 9850000, difference: 620000 } }, t);
    expect(text.title).toMatch(/^Tháng 12.* bạn chi 9\.850\.000đ$/);
    expect(text.message).toBe('Ít hơn tháng trước đó là 620.000đ.');
  });

  it('shows the stored English text for a type or params it does not know', () => {
    const stored = { title: 'Stored title', message: 'Stored message' };
    expect(notificationText({ type: 'something_new', params: {}, ...stored }, t)).toEqual(stored);
    expect(notificationText({ type: 'budget_over', params: {}, ...stored }, t)).toEqual(stored);
    expect(notificationText({ type: 'goal_completed', ...stored }, t)).toEqual(stored);
  });
});

describe('pictures and switches', () => {
  it('has a picture for every type, and a star for an unknown one', () => {
    for (const type of ['budget_warning', 'budget_over', 'goal_completed', 'recurring_created', 'weekly_summary', 'password_reset', 'announcement', 'entry_reminder', 'recurring_due', 'debt_due', 'monthly_summary']) {
      expect(NOTIFICATION_PICTURES[type]).toBeDefined();
    }
    expect(pictureOf('something_new')).toBe('star');
  });

  // Which types a switch turns off is the business of the server (SWITCH_OF_TYPE in modules/notifications/Notification.ts)
  it('has the eight switches in their order, each on until somebody turns it off, but for the summary of a month', () => {
    expect(NOTIFICATION_SWITCHES).toEqual(['entries', 'recurring', 'debts', 'budget', 'goals', 'weekly', 'monthly', 'quiet']);
    expect(NOTIFICATION_SWITCHES.filter((key) => !isSwitchedOn(undefined, key))).toEqual(['monthly']);
    expect(isSwitchedOn({ budget: false }, 'budget')).toBe(false);
    expect(isSwitchedOn({ monthly: true }, 'monthly')).toBe(true);
  });
});
