import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsPage from './SettingsPage.tsx';
import { exportTransactions } from '../api/transactions.ts';
import { exportMyData, logoutAllDevices, updateProfile } from '../api/users.ts';
import { SETTINGS_SECTIONS, visibleSections } from '../config/settingsSections.ts';
import { downloadFile } from '../utils/downloadFile.ts';
import { renderInApp } from '../test/inApp.jsx';

const auth = vi.hoisted(() => ({ user: null, updateUser: vi.fn(), renewSession: vi.fn() }));
vi.mock('../context/AuthContext.tsx', () => ({ useAuth: () => auth }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../context/ToastContext.tsx', () => ({ useToast: () => toast }));
vi.mock('../api/users.ts', () => ({ exportMyData: vi.fn(), logoutAllDevices: vi.fn(), updateProfile: vi.fn(), updatePreferences: vi.fn() }));
vi.mock('../api/transactions.ts', () => ({ exportTransactions: vi.fn() }));
vi.mock('../utils/downloadFile.ts', () => ({ downloadFile: vi.fn() }));
// The theme and the light need the providers of the whole app, and have tests of their own; so do the dialogs
vi.mock('../components/More/ThemeChoice.tsx', () => ({ default: () => null }));
vi.mock('../components/More/LightChoice.tsx', () => ({ default: () => null }));
vi.mock('./settings/SettingsDialogs.tsx', () => ({ default: ({ dialogs }) => dialogs.list.map(({ id, name }) => <h2 key={id}>{name} dialog</h2>) }));

// Reading the code of the dialogs for the first time can take longer than findBy* waits
beforeAll(() => import('./settings/SettingsDialogs.tsx'), 60000);

const TRI = { _id: 'u1', name: 'Tri', email: 'tri@example.com', isDemo: false };
const part = (name) => screen.getByRole('heading', { name, level: 2 }).closest('section');
const row = (name) => screen.getByText(name).closest('li');
const press = (name, within_) => userEvent.click((within_ ? within(within_) : screen).getByRole('button', { name }));

function renderAt(address = '/settings', user = TRI) {
  auth.user = user;
  return renderInApp(<SettingsPage />, address, '/settings/:section?');
}

beforeEach(() => vi.resetAllMocks());

describe('SettingsPage', () => {
  it('has everything on one page, in five parts, under the address of the person', () => {
    renderAt();
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Appearance', 'Account', 'Phone notifications', 'Data', 'The app',
    ]);
    expect(screen.getByText('tri@example.com')).toBeInTheDocument();
    for (const { part: id } of SETTINGS_SECTIONS) expect(document.getElementById(`settings-${id}`)).toBeInTheDocument();
  });

  it.each([
    ['password', 'Change password'],
    ['import', 'Import CSV'],
    ['delete', 'Delete'],
  ])('opens the %s dialog', async (dialog, button) => {
    renderAt();
    await press(button);
    expect(await screen.findByRole('heading', { name: `${dialog} dialog` })).toBeInTheDocument();
  });

  it('leads to the picture, the tour, the shortcuts and the welcome page', async () => {
    const { lent, router } = renderAt();
    await press('Change the picture');
    expect(lent.openAvatar).toHaveBeenCalledOnce();
    await press('See', row('A look around'));
    expect(lent.startTour).toHaveBeenCalledOnce();
    await press('See', row('Keyboard shortcuts'));
    expect(lent.openShortcuts).toHaveBeenCalledOnce();
    await press('See', row('Welcome page'));
    expect(router.state.location.pathname).toBe('/welcome');
  });

  it('saves a new name; the button is there only while the name is another one', async () => {
    const saved = { ...TRI, name: 'Minh Tri' };
    updateProfile.mockResolvedValue(saved);
    renderAt();
    expect(within(part('Account')).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Name shown'));
    await press('Save');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(updateProfile).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Name shown'), ' Minh Tri ');
    await press('Save');
    expect(updateProfile).toHaveBeenCalledWith('Minh Tri');
    await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith(saved));
    expect(toast.success).toHaveBeenCalledWith('Name updated');
  });

  it('logs out every other device, and stays signed in here with the new token', async () => {
    logoutAllDevices.mockResolvedValue({ token: 'new' });
    renderAt();
    await press('Log out of all other devices');
    await waitFor(() => expect(auth.renewSession).toHaveBeenCalledWith({ token: 'new' }));
    expect(toast.success).toHaveBeenCalledWith('Logged out of all other devices.');
  });

  it('saves the transactions as CSV and the whole book as JSON, and says when that fails', async () => {
    const blob = new Blob(['a,b']);
    exportTransactions.mockResolvedValue({ blob, filename: 'transactions.csv' });
    exportMyData.mockResolvedValueOnce({ exportedAt: '2026-10-20T05:00:00.000Z' }).mockRejectedValueOnce(new Error('boom'));
    renderAt();
    await press('Export CSV');
    await waitFor(() => expect(downloadFile).toHaveBeenLastCalledWith(blob, 'transactions.csv'));
    await press('Download a copy');
    await waitFor(() => expect(downloadFile).toHaveBeenLastCalledWith(expect.any(Blob), 'ledgerling-data-2026-10-20.json'));
    await press('Download a copy');
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
  });

  it('opens at the part of a section in the address; an address that is no section opens the page', () => {
    // jsdom gives nothing a place: every part gets one, and the page tells which one it goes to (hooks/useOpensAt.ts)
    const PLACES = { 'settings-account': 500, 'settings-data': 900 };
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function place() {
      return PLACES[this.id] ?? 0;
    });
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    renderAt('/settings/security').unmount();
    renderAt('/settings/danger').unmount();
    renderAt('/settings/nonsense');
    expect(scroll.mock.calls.map(([{ top }]) => top)).toEqual([500, 900]);
    vi.restoreAllMocks();
    expect(part('Appearance')).toBeInTheDocument();
  });
});

describe('SettingsPage for the demo account', () => {
  const DEMO = { ...TRI, isDemo: true };

  it('has nothing that would hurt the others who use it, and says why', () => {
    renderAt('/settings', DEMO);
    for (const name of ['Change password', 'Log out of all other devices', 'Delete', 'Change the picture']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(screen.getByText(/^You are using the shared demo account/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeInTheDocument();
  });

  it('is not offered those sections in the search either', () => {
    const hidden = SETTINGS_SECTIONS.filter((section) => !visibleSections(DEMO).includes(section));
    expect(hidden.map(({ id }) => id)).toEqual(['security', 'danger']);
    expect(visibleSections(TRI)).toEqual(SETTINGS_SECTIONS);
  });
});
