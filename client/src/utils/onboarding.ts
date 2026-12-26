// The "Get started" card of an empty Dashboard: three steps, each with a tick once it is done.
// key: the translation key under "onboarding.steps"; to: the page where the step is done.
interface Progress {
  hasTransactions: boolean;
  budgetCount: number;
  goalCount: number;
}
const STEPS: { key: string; to: string; doneWhen: (progress: Progress) => boolean }[] = [
  { key: 'transaction', to: '/transactions', doneWhen: ({ hasTransactions }) => hasTransactions },
  { key: 'budget', to: '/budgets', doneWhen: ({ budgetCount }) => budgetCount > 0 },
  { key: 'goal', to: '/savings', doneWhen: ({ goalCount }) => goalCount > 0 },
];

// progress: { hasTransactions, budgetCount, goalCount } -> [{ key, to, done }] in the order of the steps
export function getStartedSteps({ hasTransactions = false, budgetCount = 0, goalCount = 0 }: Partial<Progress> = {}) {
  const progress = { hasTransactions, budgetCount, goalCount };
  return STEPS.map(({ key, to, doneWhen }) => ({ key, to, done: Boolean(doneWhen(progress)) }));
}
