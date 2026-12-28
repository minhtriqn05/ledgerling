import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminPage from './AdminPage.tsx';
import { getAdminSite, getAdminStats, getAdminUsers, setUserStatus } from '../api/admin.ts';
import { markChanged } from '../data/changes.ts';
import { page, rows, SITE, STATS, user } from '../test/adminData.js';
import { renderInApp } from '../test/inApp.jsx';
import { addDays } from '../utils/datePicker.ts';
import { todayInput } from '../utils/vnDate.ts';

vi.mock('../api/admin.ts', () => ({
  getAdminStats: vi.fn(), getAdminUsers: vi.fn(), setUserStatus: vi.fn(), getAdminSite: vi.fn(), getAdminLog: vi.fn(),
}));
vi.mock('../api/client.ts', () => ({
  getErrorMessage: (error) => error.response?.data?.message ?? 'Cannot reach the server.',
}));
vi.mock('../context/AuthContext.tsx', () => ({ useAuth: () => ({ user: { _id: 'me', role: 'admin', name: 'Boss' } }) }));
// The real toasts need the popover API of a browser, which jsdom does not have
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const openPage = () => renderInApp(<AdminPage />, '/admin');

// The line of an account opens its sheet, and that one asks before it locks or unlocks
const line = (name) => screen.findByRole('button', { name: new RegExp(name) });
async function openAccount(person, name) {
  await person.click(await line(name));
  return within(await screen.findByRole('dialog', { name }));
}
async function askTo(person, action, name) {
  const sheet = await openAccount(person, name);
  await person.click(sheet.getByRole('switch', { name: 'Lock the account' }));
  return within(await screen.findByRole('dialog', { name: `${action} this account?` }));
}

// The sheets are code that comes later. Its first download is not what a test waits for.
beforeAll(() => import('./admin/AdminDialogs.tsx'), 60000);
beforeEach(() => {
  getAdminStats.mockResolvedValue(STATS);
  getAdminSite.mockResolvedValue(SITE);
  getAdminUsers.mockReset();
  setUserStatus.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
  getAdminUsers.mockResolvedValue(page(rows));
});

describe('AdminPage: the accounts', () => {
  it('lists the accounts with role and status', async () => {
    openPage();
    expect(await line('Ann Lee')).toHaveTextContent('ann@example.com');
    expect(await line('Ann Lee')).not.toHaveTextContent('Disabled');
    expect(await line('Bob Stone')).toHaveTextContent('Disabled · bob@example.com');
    expect(await line('Other Admin')).toHaveTextContent('Admin · other@example.com');
    expect(await line('Boss')).toHaveTextContent('You · Admin');
    expect(screen.getByText('5 users')).toBeInTheDocument();
    expect(screen.getByText('4 accounts, 2 people were here today.')).toBeInTheDocument();
  });

  it('says when somebody was here the last time', async () => {
    getAdminUsers.mockResolvedValue(page([user({ seenOn: todayInput() }), user({ _id: 'u2', name: 'Bob Stone', seenOn: addDays(todayInput(), -1) })]));
    openPage();
    expect(await line('Ann Lee')).toHaveTextContent('Today');
    expect(await line('Bob Stone')).toHaveTextContent('Yesterday');
  });

  // locked: what the switch says, null where there is none
  it.each([
    ['Ann Lee', true, 'false'], ['Bob Stone', true, 'true'], ['Boss', true, null], ['Demo Person', true, null],
    ['Other Admin', true, 'false'], ['Other Admin', false, null],
  ])('offers to lock %s (the owner looks: %s): %s', async (name, isOwner, locked) => {
    getAdminSite.mockResolvedValue({ ...SITE, isOwner });
    openPage();
    const sheet = await openAccount(userEvent.setup(), name);
    await waitFor(() => expect(sheet.queryByRole('switch', { name: 'Lock the account' })?.getAttribute('aria-checked') ?? null).toBe(locked));
    // Only the owner can share the role
    expect(Boolean(sheet.queryByRole('switch', { name: 'Make an admin' }))).toBe(isOwner && locked !== null);
  });

  it('tells how much somebody uses the app, and never about their money', async () => {
    openPage();
    const sheet = await openAccount(userEvent.setup(), 'Ann Lee');
    expect(sheet.getByText('ann@example.com. Book opened in October, 1,234 entries written.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/₫/);
  });

  it('asks before disabling, and changes nothing when the dialog is cancelled', async () => {
    const person = userEvent.setup();
    openPage();
    const question = await askTo(person, 'Disable', 'Ann Lee');
    await person.click(question.getByRole('button', { name: 'Cancel' }));

    expect(setUserStatus).not.toHaveBeenCalled();
  });

  it('disables after the confirmation, shows a message and loads the list again', async () => {
    const person = userEvent.setup();
    // The API client says after every write what it changed (DATA_CHANGED_EVENT in api/client.ts)
    setUserStatus.mockImplementation(async () => {
      markChanged(['admin']);
      return user({ status: 'disabled' });
    });
    openPage();
    await person.click((await askTo(person, 'Disable', 'Ann Lee')).getByRole('button', { name: 'Disable' }));

    await waitFor(() => expect(setUserStatus).toHaveBeenCalledWith('u1', 'disabled'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Ann Lee was disabled'));
    expect(getAdminUsers).toHaveBeenCalledTimes(2);
  });

  it('enables a disabled account', async () => {
    const person = userEvent.setup();
    setUserStatus.mockResolvedValue(user({ _id: 'u2', status: 'active' }));
    openPage();
    await person.click((await askTo(person, 'Enable', 'Bob Stone')).getByRole('button', { name: 'Enable' }));

    await waitFor(() => expect(setUserStatus).toHaveBeenCalledWith('u2', 'active'));
  });

  it('shows the message of the API when the change is refused, and keeps the dialog open', async () => {
    const person = userEvent.setup();
    setUserStatus.mockRejectedValue({ response: { data: { message: 'You cannot disable another admin' } } });
    openPage();
    await person.click((await askTo(person, 'Disable', 'Ann Lee')).getByRole('button', { name: 'Disable' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('You cannot disable another admin'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('keeps the question about another account open when the change before it is refused', async () => {
    const person = userEvent.setup();
    let refuse;
    setUserStatus.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    openPage();
    await person.click((await askTo(person, 'Disable', 'Ann Lee')).getByRole('button', { name: 'Disable' }));
    // The list has the new status at once, and the question is out of sight
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await askTo(person, 'Enable', 'Bob Stone');

    await act(async () => refuse({ response: { data: { message: 'You cannot disable another admin' } } }));
    expect(toast.error).toHaveBeenCalledWith('You cannot disable another admin');
    expect(screen.getByText('Enable this account?')).toBeInTheDocument();
    expect(screen.getByText('Disable this account?')).toBeInTheDocument();
  });

  it('searches after the typing stopped, starting on the first page', async () => {
    const person = userEvent.setup();
    openPage();
    await screen.findByText('Ann Lee');
    expect(getAdminUsers).toHaveBeenLastCalledWith({ q: '', page: 1 });

    getAdminUsers.mockResolvedValue(page([rows[0]]));
    await person.type(screen.getByLabelText('Search by name or email'), 'ann');

    await waitFor(() => expect(getAdminUsers).toHaveBeenLastCalledWith({ q: 'ann', page: 1 }));
    await waitFor(() => expect(screen.queryByText('Bob Stone')).not.toBeInTheDocument());
    // One request per word, not per letter
    expect(getAdminUsers.mock.calls.filter(([args]) => args.q === 'a' || args.q === 'an')).toHaveLength(0);
  });

  it('says so when nothing matches the search', async () => {
    const person = userEvent.setup();
    openPage();
    await screen.findByText('Ann Lee');

    getAdminUsers.mockResolvedValue(page([], { total: 0, totalPages: 0 }));
    await person.type(screen.getByLabelText('Search by name or email'), 'zzz');

    expect(await screen.findByText('No users found')).toBeInTheDocument();
    expect(screen.getByText('No name or email matches “zzz”.')).toBeInTheDocument();
  });

  it('goes to the next page', async () => {
    const person = userEvent.setup();
    getAdminUsers.mockResolvedValue(page(rows, { total: 25, totalPages: 3 }));
    openPage();
    await screen.findByText('Ann Lee');
    expect(screen.getByText(/25 users/)).toBeInTheDocument();

    await person.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() => expect(getAdminUsers).toHaveBeenLastCalledWith({ q: '', page: 2 }));
  });

  it('shows the error with a Try again button', async () => {
    const person = userEvent.setup();
    getAdminUsers.mockRejectedValueOnce({ response: { data: { message: 'Internal server error' } } });
    openPage();

    expect(await screen.findByText('Internal server error')).toBeInTheDocument();
    await person.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Ann Lee')).toBeInTheDocument();
  });
});
