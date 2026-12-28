// The first steps of an empty Dashboard: three of them, each with a tick once it is done.
// key: the translation key under "onboarding.steps". picture: that of a category (components/CategoryMark).
interface Progress {
  hasMoney: boolean; // some wallet knows what is in it
  hasTransactions: boolean;
  budgetCount: number;
}
export type StepName = 'wallet' | 'transaction' | 'budget';
const STEPS: { key: StepName; picture: string; doneWhen: (progress: Progress) => boolean }[] = [
  { key: 'wallet', picture: 'wallet', doneWhen: ({ hasMoney }) => hasMoney },
  { key: 'transaction', picture: 'receipt', doneWhen: ({ hasTransactions }) => hasTransactions },
  { key: 'budget', picture: 'utensils', doneWhen: ({ budgetCount }) => budgetCount > 0 },
];

// progress: { hasMoney, hasTransactions, budgetCount } -> [{ key, picture, done }] in the order of the steps
export function getStartedSteps({ hasMoney = false, hasTransactions = false, budgetCount = 0 }: Partial<Progress> = {}) {
  const progress = { hasMoney, hasTransactions, budgetCount };
  return STEPS.map(({ key, picture, doneWhen }) => ({ key, picture, done: doneWhen(progress) }));
}
