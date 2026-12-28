import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Avatar, User } from '../../api/types.ts';
import { removeAvatar, setAvatar } from '../../api/users.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import { MAX_SOURCE_BYTES, isAcceptedImage } from '../../utils/avatarImage.ts';
import { useAvatarCrop } from './useAvatarCrop.ts';

// What is picked in the avatar sheet: a ready-made one, or a photo that is being cropped (file). Nothing is saved before "Use this
// picture". Every place that shows the avatar changes at once then, because the saved user goes into AuthContext.
export function useAvatar(user: User, onDone: () => void) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const toast = useToast();
  const { busy, error, setError, run } = useRequest({ leaves: true });
  const [picked, setPicked] = useState<Avatar | null>(user.avatar ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [wrong, setWrong] = useState(''); // why the file cannot be used

  const refuse = useCallback((why: 'type' | 'tooBig' | 'unreadable') => {
    setFile(null);
    setWrong(why);
  }, []);
  const crop = useAvatarCrop(file, useCallback(() => refuse('unreadable'), [refuse]));

  function pick(avatar: Avatar | null, photo: File | null) {
    setPicked(avatar);
    setFile(photo);
    setWrong('');
    setError('');
  }
  const choose = (id: string) => pick({ type: 'preset', value: id }, null);

  function openFile(chosen: File) {
    if (!isAcceptedImage(chosen)) return refuse('type');
    if (chosen.size > MAX_SOURCE_BYTES) return refuse('tooBig');
    pick(picked, chosen);
  }

  function send(request: () => Promise<User>, message: string) {
    run(async () => {
      updateUser(await request());
      toast.success(message);
      onDone();
    });
  }

  function save() {
    if (!file) return picked ? send(() => setAvatar(picked), t('avatar.saved')) : onDone();
    const value = crop.picture();
    if (!value) return refuse('unreadable');
    send(() => setAvatar({ type: 'upload', value }), t('avatar.saved'));
  }

  const remove = () => send(removeAvatar, t('avatar.removed'));

  return { picked, file, crop, busy, error: wrong ? t(`avatar.errors.${wrong}`) : error, choose, openFile, save, remove };
}
