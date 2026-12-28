import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotificationsPart from './NotificationsPart.tsx';
import { updateNotificationSettings } from '../../api/notifications.ts';
import { useAuth } from '../../context/AuthContext.tsx';

vi.mock('../../api/notifications.ts', () => ({ updateNotificationSettings: vi.fn() }));
const push = vi.hoisted(() => ({ ask: vi.fn(), test: vi.fn(), state: 'off', example: 0 }));
vi.mock('../../hooks/usePush.ts', () => ({ usePush: () => push }));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: vi.fn() }));
// The real toasts need the popover API of a browser, which jsdom does not have
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const updateUser = vi.fn();

function renderSettings(notifications) {
  useAuth.mockReturnValue({ user: { preferences: notifications ? { notifications } : undefined }, updateUser });
  return render(<NotificationsPart />);
}

beforeEach(() => {
  updateNotificationSettings.mockReset();
  updateUser.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
  push.ask.mockReset();
  push.test.mockReset();
  push.state = 'off';
});

describe('NotificationsPart', () => {
  it('shows one switch per kind, all on but the monthly summary for an account without the field', () => {
    renderSettings(undefined);
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(8);
    expect(switches.filter((box) => box.getAttribute('aria-checked') !== 'true')).toEqual([screen.getByRole('switch', { name: 'Monthly summary' })]);
    expect(screen.getByRole('combobox', { name: 'Hour of the reminder' })).toHaveTextContent('21:00');
  });

  it('asks the browser with the first yes to a kind, not with a no and not for the quiet hours', async () => {
    updateNotificationSettings.mockResolvedValue({});
    renderSettings({ quiet: false });
    await userEvent.click(screen.getByRole('switch', { name: 'Goal reached' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Quiet hours' }));
    expect(push.ask).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('switch', { name: 'Monthly summary' }));
    expect(push.ask).toHaveBeenCalledOnce();
  });

  it('saves the hour of the reminder', async () => {
    updateNotificationSettings.mockResolvedValue({});
    renderSettings({ entryHour: 20 });
    const hour = screen.getByRole('combobox', { name: 'Hour of the reminder' });
    expect(hour).toHaveTextContent('20:00');
    await userEvent.click(hour);
    await userEvent.click(screen.getByRole('option', { name: '19:00', hidden: true }));
    expect(updateNotificationSettings).toHaveBeenCalledWith({ entryHour: 19 });
  });

  it('sends one to try it, and says how to allow them where they are blocked', async () => {
    const { rerender } = renderSettings({});
    await userEvent.click(screen.getByRole('button', { name: 'Try one' }));
    expect(push.test).toHaveBeenCalledOnce();
    push.state = 'blocked';
    rerender(<NotificationsPart key="blocked" />);
    expect(screen.queryByRole('button', { name: 'Try one' })).not.toBeInTheDocument();
    expect(screen.getByText(/are blocked/)).toBeInTheDocument();
  });

  it('shows the saved choices', () => {
    renderSettings({ budget: false, goals: true, recurring: true, weekly: false });
    expect(screen.getByRole('switch', { name: 'Close to a limit' })).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Goal reached' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Weekly summary' })).not.toBeChecked();
  });

  it('sends only the switch that was clicked, moves it at once and puts the new user in place', async () => {
    const saved = { preferences: { notifications: { budget: false, goals: true, recurring: true, weekly: true } } };
    // The answer comes later, so the switch has to move before it
    let answer;
    updateNotificationSettings.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderSettings({ budget: true, goals: true, recurring: true, weekly: true });

    await userEvent.click(screen.getByRole('switch', { name: 'Close to a limit' }));

    expect(screen.getByRole('switch', { name: 'Close to a limit' })).not.toBeChecked();
    expect(updateNotificationSettings).toHaveBeenCalledWith({ budget: false });
    answer(saved);
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith(saved));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('moves the switch back and shows the error when the server refuses', async () => {
    updateNotificationSettings.mockRejectedValue({});
    renderSettings({ budget: true, goals: true, recurring: true, weekly: true });

    await userEvent.click(screen.getByRole('switch', { name: 'Close to a limit' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Cannot reach the server. Please try again.'));
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Close to a limit' })).toBeChecked());
    expect(updateUser).not.toHaveBeenCalled();
  });
});
