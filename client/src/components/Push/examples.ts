import type { TFunction } from 'i18next';
import type { Notification } from '../../api/types.ts';
import { currentMonth, shiftMonth } from '../../utils/vnDate.ts';

interface Example extends Pick<Notification, 'type' | 'params'> {
  link: string;
  action: string;
}

// What a phone would say, one after the other with every press: a notification as the server stores it, and the page it opens
export function pushExample(count: number, t: TFunction) {
  const name = (key: string) => t(`notifications.push.example.${key}`);
  const month = currentMonth();
  const examples: Example[] = [
    { type: 'entry_reminder', link: '/?quickAdd=1', action: 'entry' },
    { type: 'recurring_due', link: '/recurring', action: 'recurring', params: { which: 'enough', name: name('rent'), amount: 3500000, wallet: t('wallets.type.bank') } },
    { type: 'budget_warning', link: '/budgets', action: 'budget', params: { categoryName: name('food'), month, percent: 82, spent: 1640000, amount: 2000000 } },
    { type: 'debt_due', link: '/debts', action: 'debt', params: { which: 'borrowSoon', person: name('friend'), amount: 3000000 } },
    { type: 'goal_completed', link: '/savings', action: 'goal', params: { goalName: name('trip'), targetAmount: 6000000 } },
    { type: 'monthly_summary', link: '/reports', action: 'month', params: { which: 'less', month: shiftMonth(month, -1), spent: 9850000, difference: 620000 } },
  ];
  return examples[(count - 1) % examples.length]!;
}
