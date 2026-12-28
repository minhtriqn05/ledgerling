import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GoalCard from './GoalCard.tsx';

// A goal as the API returns it. Each test changes only what it needs.
function makeGoal(overrides = {}) {
  return {
    _id: 'g1',
    name: 'New laptop',
    targetAmount: 3000000,
    savedAmount: 1000000,
    deadline: '2027-01-28T05:00:00.000Z',
    color: '#4A9FE3',
    progress: 33.3,
    remaining: 2000000,
    completed: false,
    ...overrides,
  };
}

function renderCard(goal) {
  const props = { onAddMoney: vi.fn(), onWithdraw: vi.fn(), onHistory: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };
  render(<GoalCard goal={goal} {...props} />);
  return props;
}
// The menu of a right click on the card
function openMenu() {
  fireEvent.contextMenu(screen.getByTestId('goal-card'));
  return screen.getAllByRole('menuitem');
}

afterEach(() => vi.restoreAllMocks());

describe('GoalCard', () => {
  it('shows what is saved and the share of the target, for the eye and for a screen reader', () => {
    renderCard(makeGoal());

    expect(screen.getByRole('article', { name: 'New laptop' })).toBeInTheDocument();
    expect(screen.getByText('1,000,000 ₫')).toBeInTheDocument();
    expect(screen.getByText('33% of 3,000,000 ₫')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'New laptop' });
    expect(bar).toHaveAttribute('aria-valuenow', '33.3');
    expect(bar).toHaveAttribute('aria-valuetext', '33.3% saved');
  });

  it('never says 100% before all of it is there', () => {
    renderCard(makeGoal({ savedAmount: 2999999, progress: 99.9, remaining: 1 }));
    expect(screen.getByText(/^99% of/)).toBeInTheDocument();
  });

  it('says what its landscape looks like once the goal is reached, and can still get money and give it back', () => {
    renderCard(makeGoal({ scene: 'beach', savedAmount: 3000000, progress: 100, remaining: 0, completed: true }));

    expect(screen.getByText('You made it, the sea is deep blue')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    expect(screen.getByRole('button', { name: 'Add' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Take out' })).toBeEnabled();
  });

  it('can only take money out when something is saved', () => {
    renderCard(makeGoal({ savedAmount: 0, progress: 0, remaining: 3000000 }));
    expect(screen.getByRole('button', { name: 'Take out' })).toBeDisabled();
  });

  it('passes the goal to what its buttons and its menu do', async () => {
    const goal = makeGoal();
    const handlers = renderCard(goal);
    const press = (role, name) => userEvent.click(screen.getByRole(role, { name }));

    await press('button', 'Add');
    expect(handlers.onAddMoney).toHaveBeenCalledWith(goal);
    await press('button', 'Take out');
    expect(handlers.onWithdraw).toHaveBeenCalledWith(goal);
    await press('button', 'New laptop');
    expect(handlers.onHistory).toHaveBeenCalledWith(goal);
    await press('button', 'Edit New laptop');
    expect(handlers.onEdit).toHaveBeenCalledWith(goal);

    expect(openMenu().map((item) => item.textContent)).toEqual(['Add', 'History', 'Edit', 'Delete']);
    await press('menuitem', 'Delete');
    expect(handlers.onDelete).toHaveBeenCalledWith(goal);
  });

  it('locks everything that changes something while offline, and keeps the history open', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderCard(makeGoal());

    for (const name of ['Add', 'Take out', 'Edit New laptop']) expect(screen.getByRole('button', { name })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'New laptop' })).toBeEnabled();
    expect(openMenu().filter((item) => !item.disabled).map((item) => item.textContent)).toEqual(['History']);
  });
});
