import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MIN_ZOOM, centeredOffset, clampOffset, cropRect, loadImage, renderAvatar, zoomAround } from '../../utils/avatarImage.ts';

// The side of the square crop box on the screen, in pixels
export const VIEW_SIZE = 240;

interface Photo {
  image: HTMLImageElement;
  url: string;
  size: { width: number; height: number; viewSize: number };
}

// The picked photo in the crop box: how far it is zoomed in and where it lies. photo is null until the file is read.
// save() shrinks the square in the box to 256x256 (WebP) in the browser and calls onSave(dataUrl).
export function useAvatarCrop(file: Blob, onSave: (dataUrl: string) => Promise<void>) {
  const { t } = useTranslation();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Read the file once. The object URL is released when the dialog closes.
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    loadImage(file)
      .then(({ image, url }) => {
        objectUrl = url;
        if (cancelled) return URL.revokeObjectURL(url);
        const size = { width: image.naturalWidth, height: image.naturalHeight, viewSize: VIEW_SIZE };
        setPhoto({ image, url, size });
        setOffset(centeredOffset(size));
      })
      .catch(() => {
        if (!cancelled) setError(t('avatar.errors.unreadable'));
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, t]);

  // The box is moved, zoomed and saved only once the photo is there
  function moveTo(x: number, y: number) {
    setOffset(clampOffset({ ...photo!.size, zoom, x, y }));
  }

  function zoomTo(nextZoom: number) {
    setOffset(zoomAround({ ...photo!.size, zoom, nextZoom, ...offset }));
    setZoom(nextZoom);
  }

  // The finished picture, or null when the browser cannot make one that is small enough. Its own message is in English.
  function finishedPicture() {
    try {
      return renderAvatar(photo!.image, cropRect({ ...photo!.size, zoom, ...offset }));
    } catch {
      return null;
    }
  }

  async function save() {
    const picture = finishedPicture();
    if (!picture) return setError(t('avatar.errors.unreadable'));
    setError('');
    setSaving(true);
    try {
      await onSave(picture);
    } catch (err) {
      setError((err as Error).message); // the translated text of the API error
      setSaving(false);
    }
  }

  return { photo, zoom, offset, moveTo, zoomTo, save, saving, error };
}

export type AvatarCrop = ReturnType<typeof useAvatarCrop>;
