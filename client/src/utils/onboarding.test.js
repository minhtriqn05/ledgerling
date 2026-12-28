import { describe, expect, it } from 'vitest';
import { getStartedSteps } from './onboarding.ts';

const doneOf = (steps) => steps.map((step) => step.done);

describe('getStartedSteps', () => {
  it('has the three steps in order, each with its picture', () => {
    const steps = getStartedSteps();
    expect(steps.map((step) => step.key)).toEqual(['wallet', 'transaction', 'budget']);
    expect(steps.map((step) => step.picture)).toEqual(['wallet', 'receipt', 'utensils']);
  });

  it('ticks nothing for a brand new account', () => {
    expect(doneOf(getStartedSteps())).toEqual([false, false, false]);
    expect(doneOf(getStartedSteps({ hasMoney: false, hasTransactions: false, budgetCount: 0 }))).toEqual([false, false, false]);
  });

  it('ticks a step as soon as its thing exists', () => {
    expect(doneOf(getStartedSteps({ hasMoney: true }))).toEqual([true, false, false]);
    expect(doneOf(getStartedSteps({ hasTransactions: true }))).toEqual([false, true, false]);
    expect(doneOf(getStartedSteps({ budgetCount: 2 }))).toEqual([false, false, true]);
  });

  it('ticks all of them when everything is set up', () => {
    expect(doneOf(getStartedSteps({ hasMoney: true, hasTransactions: true, budgetCount: 1 }))).toEqual([true, true, true]);
  });
});
