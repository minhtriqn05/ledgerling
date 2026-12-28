import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as admin from '../../api/admin.ts';
import { page, rows, SITE, STATS } from '../../test/adminData.js';
import { EverythingIsNear } from '../../test/everythingIsNear.js';
import { renderInApp } from '../../test/inApp.jsx';
import AdminPage from '../AdminPage.tsx';

vi.mock('../../api/admin.ts');
vi.mock('../../api/client.ts', () => ({
  getErrorMessage: (error) => error.response?.data?.message ?? 'Cannot reach the server.',
  bodyOf: (error) => error.response?.data,
}));
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => ({ user: { _id: 'me', role: 'admin', name: 'Boss' } }) }));
// The real toasts need the popover API of a browser, which jsdom does not have
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const refusal = (message) => ({ response: { data: { message } } });
const LOG = [
  { _id: 'l1', action: 'linkMade', admin: 'Boss', person: 'Ann Lee', createdAt: new Date().toISOString() },
  { _id: 'l2', action: 'closed', admin: 'Boss', createdAt: '2026-10-20T03:00:00.000Z' },
];

// The sheets are code that comes later. Its first download is not what a test waits for.
beforeAll(() => import('./AdminDialogs.tsx'), 60000);
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('IntersectionObserver', EverythingIsNear);
  admin.getAdminStats.mockResolvedValue(STATS);
  admin.getAdminUsers.mockResolvedValue(page(rows));
  admin.getAdminSite.mockResolvedValue(SITE);
  admin.getAdminLog.mockResolvedValue({ entries: LOG, meta: { page: 1, total: 2, totalPages: 1 } });
});

const dialog = (name) => screen.findByRole('dialog', { name });
async function openAnn(person) {
  await person.click(await screen.findByRole('button', { name: /Ann Lee/ }));
  return within(await dialog('Ann Lee'));
}
// The step that asks for the password of the admin
async function confirm(person, title, button, password = 'secret123') {
  const step = within(await dialog(title));
  expect(step.getByRole('button', { name: button })).toBeDisabled();
  await person.type(step.getByLabelText('Your password'), password);
  await person.click(step.getByRole('button', { name: button }));
}

describe('what an admin does with an account', () => {
  it('makes a link for a new password, and shows it once among the other things', async () => {
    const person = userEvent.setup();
    admin.makeResetLink.mockResolvedValue({ token: 'tok_1', expiresAt: '2026-10-31T10:00:00.000Z' });
    renderInApp(<AdminPage />, '/admin');
    await person.click((await openAnn(person)).getByRole('button', { name: 'Make a link' }));
    await confirm(person, 'Forgot the password', 'Make a link');

    expect(admin.makeResetLink).toHaveBeenCalledWith('u1', 'secret123');
    const sheet = within(await dialog('Ann Lee'));
    expect(sheet.getByText(`${window.location.origin}/reset-password#tok_1`)).toBeInTheDocument();
    expect(sheet.queryByRole('button', { name: 'Make a link' })).not.toBeInTheDocument();
    await person.click(sheet.getByRole('button', { name: 'Copy the link' }));
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/reset-password#tok_1`);
  });

  it('says a wrong password in the step itself, which stays open', async () => {
    const person = userEvent.setup();
    admin.makeResetLink.mockRejectedValue(refusal('The password is incorrect'));
    renderInApp(<AdminPage />, '/admin');
    await person.click((await openAnn(person)).getByRole('button', { name: 'Make a link' }));
    await confirm(person, 'Forgot the password', 'Make a link', 'wrong');
    expect(await screen.findByRole('alert')).toHaveTextContent('The password is incorrect');
  });

  it('gives the role with the password, and says so', async () => {
    const person = userEvent.setup();
    renderInApp(<AdminPage />, '/admin');
    const sheet = await openAnn(person);
    await person.click(await sheet.findByRole('switch', { name: 'Make an admin' }));
    await confirm(person, 'Make this person an admin?', 'Give the admin role');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Ann Lee is an admin now'));
    expect(admin.setUserRole).toHaveBeenCalledWith('u1', 'admin', 'secret123');
  });

  it('deletes an account with the password', async () => {
    const person = userEvent.setup();
    renderInApp(<AdminPage />, '/admin');
    await person.click((await openAnn(person)).getByRole('button', { name: 'Delete' }));
    await confirm(person, 'Delete this account?', 'Delete the account');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('The account of Ann Lee was deleted'));
    expect(admin.deleteUser).toHaveBeenCalledWith('u1', 'secret123');
  });

  it('logs somebody out of every device at once', async () => {
    const person = userEvent.setup();
    renderInApp(<AdminPage />, '/admin');
    await person.click((await openAnn(person)).getByRole('button', { name: 'Log out' }));
    expect(admin.signOutUser).toHaveBeenCalledWith('u1');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Ann Lee was logged out of every device'));
  });
});

describe('the site as a whole', () => {
  it('shows how full the database is', async () => {
    renderInApp(<AdminPage />, '/admin');
    expect(await screen.findByText('31%')).toBeInTheDocument();
    expect(screen.getByText('155 MB of 500 MB')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Storage' })).toHaveAttribute('aria-valuenow', '31');
  });

  it('closes the site to new people at once, and opens it again when the server refuses', async () => {
    const person = userEvent.setup();
    let refuse;
    admin.openRegistration.mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
    renderInApp(<AdminPage />, '/admin');
    const open = await screen.findByRole('switch', { name: 'Let new people in' });
    await person.click(open);
    expect(admin.openRegistration).toHaveBeenCalledWith(false);
    expect(open).toHaveAttribute('aria-checked', 'false');
    refuse(refusal('Something went wrong'));
    await waitFor(() => expect(open).toHaveAttribute('aria-checked', 'true'));
    expect(toast.error).toHaveBeenCalledWith('Something went wrong');
  });

  it('sends a message to everybody, with a title and a text', async () => {
    const person = userEvent.setup();
    renderInApp(<AdminPage />, '/admin');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Write a message' })).toBeEnabled());
    await person.click(screen.getByRole('button', { name: 'Write a message' }));
    const sheet = within(await dialog('Write to everybody'));
    await person.click(await sheet.findByRole('button', { name: 'Send to 6 people' }));
    expect(sheet.getByText('Please enter a title.')).toBeInTheDocument();
    expect(admin.announce).not.toHaveBeenCalled();

    await person.type(sheet.getByLabelText('Title'), 'Backups');
    await person.type(sheet.getByLabelText('Message'), 'Your book fits in one file now.');
    await person.click(sheet.getByRole('button', { name: 'Send to 6 people' }));
    expect(admin.announce).toHaveBeenCalledWith({ title: 'Backups', text: 'Your book fits in one file now.' });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('The message is on its way to everybody'));
  });

  it('offers no fourth message on one day', async () => {
    admin.getAdminSite.mockResolvedValue({ ...SITE, announcementsLeft: 0 });
    renderInApp(<AdminPage />, '/admin');
    expect(await screen.findByText('Three messages were sent today, which is the most for one day.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Write a message' })).toBeDisabled();
  });

  it('refreshes the demo', async () => {
    const person = userEvent.setup();
    renderInApp(<AdminPage />, '/admin');
    await person.click(await screen.findByRole('button', { name: 'Refresh' }));
    expect(admin.refreshDemo).toHaveBeenCalled();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('The demo is being refreshed'));
  });
});

describe('the log', () => {
  it('says what was done, by whom and when', async () => {
    renderInApp(<AdminPage />, '/admin');
    const log = within(await screen.findByRole('region', { name: 'Log' }));
    expect(await log.findByText('Made a password link for Ann Lee')).toBeInTheDocument();
    expect(log.getByText('Today, Boss')).toBeInTheDocument();
    expect(log.getByText('Closed the site to new people')).toBeInTheDocument();
    expect(log.getByText('20 Oct, Boss')).toBeInTheDocument();
  });

  it('says so while there is nothing in it', async () => {
    admin.getAdminLog.mockResolvedValue({ entries: [], meta: { page: 1, total: 0, totalPages: 0 } });
    renderInApp(<AdminPage />, '/admin');
    expect(await screen.findByText('Nothing yet.')).toBeInTheDocument();
  });

  it('waits for its place on the page before it asks', async () => {
    vi.stubGlobal('IntersectionObserver', class extends EverythingIsNear { observe() {} });
    renderInApp(<AdminPage />, '/admin');
    await screen.findByRole('button', { name: /Ann Lee/ });
    expect(admin.getAdminLog).not.toHaveBeenCalled();
    expect(admin.getAdminSite).not.toHaveBeenCalled();
  });
});
