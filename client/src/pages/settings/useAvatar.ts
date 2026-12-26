import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Avatar, User } from '../../api/types.ts';
import { removeAvatar, setAvatar } from '../../api/users.ts';
import { getErrorMessage } from '../../api/client.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import { MAX_SOURCE_BYTES, isAcceptedImage } from '../../utils/avatarImage.ts';

// The avatar of the signed-in user and the ways to change it: a ready-made one is saved the moment it is clicked, a photo is
// cropped in a dialog first, and it can be removed. The menu changes at once because the saved user goes into AuthContext.
export function useAvatar() {
  const { t } = useTranslation();
  // Settings is only for somebody who is signed in, so there is a user
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const { busy, error, setError, run } = useRequest();
  const [next, setNext] = useState<Avatar | null>(null); // the avatar that is being saved, null while the old one is being removed
  const [file, setFile] = useState<File | null>(null); // the photo that is being cropped

  function change(avatar: Avatar | null, request: () => Promise<User>, message: string) {
    setNext(avatar);
    run(async () => {
      updateUser(await request());
      toast.success(message);
    });
  }

  function choose(id: string) {
    if (user!.avatar?.type === 'preset' && user!.avatar.value === id) return;
    const avatar: Avatar = { type: 'preset', value: id };
    change(avatar, () => setAvatar(avatar), t('avatar.saved'));
  }

  const remove = () => change(null, removeAvatar, t('avatar.removed'));

  function openFile(picked: File) {
    if (!isAcceptedImage(picked)) return setError(t('avatar.errors.type'));
    if (picked.size > MAX_SOURCE_BYTES) return setError(t('avatar.errors.tooBig'));
    setError('');
    setFile(picked);
  }

  const closeFile = () => setFile(null);

  // Called by the crop dialog with the finished 256x256 picture. The dialog shows the text of a thrown error.
  async function savePhoto(dataUrl: string) {
    try {
      updateUser(await setAvatar({ type: 'upload', value: dataUrl }));
    } catch (err) {
      throw new Error(getErrorMessage(err), { cause: err });
    }
    closeFile();
    toast.success(t('avatar.saved'));
  }

  // The preview shows the new avatar while the request is still on its way, so a click feels instant
  const shown = busy ? next : user!.avatar;

  return { shown, busy, error, choose, remove, file, openFile, closeFile, savePhoto };
}
