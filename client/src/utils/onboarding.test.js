import { describe, expect, it } from 'vitest';
import { getStartedSteps } from './onboarding.ts';

const doneOf = (steps) => steps.map((step) => step.done);

describe('getStartedSteps', () => {
  it('has the four steps in order, each with the page where it is done', () => {
    const steps = getStartedSteps();
    expect(steps.map((step) => step.key)).toEqual(['wallet', 'transaction', 'budget', 'goal']);
    expect(steps.map((step) => step.to)).toEqual(['/wallets', '/transactions', '/budgets', '/savings']);
  });

  it('ticks nothing for a brand new account', () => {
    expect(doneOf(getStartedSteps())).toEqual([false, false, false, false]);
    expect(doneOf(getStartedSteps({ hasMoney: false, hasTransactions: false, budgetCount: 0, goalCount: 0 }))).toEqual([false, false, false, false]);
  });

  it('ticks a step as soon as its thing exists', () => {
    expect(doneOf(getStartedSteps({ hasMoney: true }))).toEqual([true, false, false, false]);
    expect(doneOf(getStartedSteps({ hasTransactions: true }))).toEqual([false, true, false, false]);
    expect(doneOf(getStartedSteps({ budgetCount: 2 }))).toEqual([false, false, true, false]);
    expect(doneOf(getStartedSteps({ goalCount: 1 }))).toEqual([false, false, false, true]);
  });

  it('ticks all four when everything is set up', () => {
    expect(doneOf(getStartedSteps({ hasMoney: true, hasTransactions: true, budgetCount: 1, goalCount: 1 }))).toEqual([true, true, true, true]);
  });
});
