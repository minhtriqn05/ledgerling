import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AvatarDialog from './AvatarDialog.tsx';
import { removeAvatar, setAvatar } from '../../api/users.ts';

vi.mock('../../api/users.ts', () => ({ setAvatar: vi.fn(), removeAvatar: vi.fn() }));
vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...(await importOriginal()),
  getErrorMessage: (error) => error.response?.data?.message ?? 'Cannot reach the server.',
}));
const updateUser = vi.fn();
vi.mock('../../context/AuthContext.tsx', () => ({ useAuth: () => ({ updateUser }) }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('../../context/ToastContext.tsx', () => ({ useToast: () => toast }));

const TRI = { _id: 'u1', name: 'Tri', email: 'tri@example.com', avatar: { type: 'preset', value: 'cat' } };
const onClose = vi.fn();
const renderDialog = (user = TRI) => render(<AvatarDialog user={user} onClose={onClose} />);
const groups = () => within(screen.getByRole('group', { name: 'Avatar groups' }));
const picture = (name) => screen.getByRole('button', { name });
const use = () => userEvent.click(screen.getByRole('button', { name: 'Use this picture' }));

beforeEach(() => vi.resetAllMocks());

describe('AvatarDialog', () => {
  it('opens on the group of the avatar the user has, which is marked', () => {
    renderDialog();
    expect(groups().getAllByRole('button').map((button) => button.textContent)).toEqual(['Landscapes', 'Things', 'Fun pictures', 'Letters']);
    expect(groups().getByRole('button', { pressed: true })).toHaveTextContent('Fun pictures');
    expect(within(screen.getByRole('group', { name: 'Fun pictures' })).getAllByRole('button')).toHaveLength(32);
    expect(picture('Cat')).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens on the landscapes for somebody without a picture, who has none to remove', () => {
    renderDialog({ ...TRI, avatar: undefined });
    expect(within(screen.getByRole('group', { name: 'Landscapes' })).getAllByRole('button')).toHaveLength(14);
    expect(screen.queryByRole('button', { name: /No picture/ })).not.toBeInTheDocument();
  });

  it('changes the group', async () => {
    renderDialog();
    await userEvent.click(groups().getByRole('button', { name: 'Letters' }));
    expect(within(screen.getByRole('group', { name: 'Letters' })).getAllByRole('button')).toHaveLength(8);
    expect(picture('Color 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cat' })).not.toBeInTheDocument();
  });

  it('only marks what is pressed, and saves it with "Use this picture"', async () => {
    const saved = { ...TRI, avatar: { type: 'preset', value: 'fox' } };
    setAvatar.mockResolvedValue(saved);
    renderDialog();

    await userEvent.click(picture('Fox'));
    expect(picture('Fox')).toHaveAttribute('aria-pressed', 'true');
    expect(picture('Cat')).toHaveAttribute('aria-pressed', 'false');
    expect(setAvatar).not.toHaveBeenCalled();

    await use();
    expect(setAvatar).toHaveBeenCalledWith({ type: 'preset', value: 'fox' });
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith(saved));
    expect(toast.success).toHaveBeenCalledWith('Avatar updated');
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows the error when the avatar cannot be saved, stays open and keeps the old one', async () => {
    setAvatar.mockRejectedValue({ response: { data: { message: 'That avatar does not exist.' } } });
    renderDialog();
    await userEvent.click(picture('Fox'));
    await use();

    expect(await screen.findByRole('alert')).toHaveTextContent('That avatar does not exist.');
    expect(updateUser).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('removes the picture', async () => {
    const removed = { ...TRI, avatar: undefined };
    removeAvatar.mockResolvedValue(removed);
    renderDialog();
    await userEvent.click(screen.getByRole('button', { name: 'No picture, use the first letter of the name' }));
    expect(removeAvatar).toHaveBeenCalledOnce();
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith(removed));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('refuses a file that is not a JPG, PNG or WebP image, before anything is sent', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderDialog();
    await user.upload(screen.getByTestId('avatar-file'), new File(['GIF89a'], 'cat.gif', { type: 'image/gif' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a JPG, PNG or WebP image.');
    expect(setAvatar).not.toHaveBeenCalled();
    // What was picked before is still there
    expect(picture('Cat')).toHaveAttribute('aria-pressed', 'true');
  });

  it('refuses a photo over 12 MB', async () => {
    renderDialog();
    const big = new File(['x'], 'big.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 13 * 1024 * 1024 });
    await userEvent.upload(screen.getByTestId('avatar-file'), big);
    expect(await screen.findByRole('alert')).toHaveTextContent('too big');
  });
});
