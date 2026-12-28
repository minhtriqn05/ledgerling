import { useEffect, useState } from 'react';
import { MAX_ZOOM, MIN_ZOOM, centeredOffset, clampOffset, cropRect, loadImage, renderAvatar, zoomAround } from '../../utils/avatarImage.ts';

// The side of the round crop box on the screen, in pixels
export const VIEW_SIZE = 236;

interface Photo {
  file: Blob;
  image: HTMLImageElement;
  url: string;
  size: { width: number; height: number; viewSize: number };
}

// The picked photo in the crop box: how far it is zoomed in and where it lies. photo is null until the file is read; a file that is no
// picture is told to onUnreadable. picture() shrinks what is in the box to 256x256 (WebP) in the browser: the photo itself stays there.
export function useAvatarCrop(file: Blob | null, onUnreadable: () => void) {
  const [read, setRead] = useState<Photo | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const photo = read?.file === file ? read : null;

  // Read the file once. The object URL is released when another one is picked or the sheet closes.
  useEffect(() => {
    if (!file) return undefined;
    let cancelled = false;
    let objectUrl: string | null = null;
    loadImage(file)
      .then(({ image, url }) => {
        objectUrl = url;
        if (cancelled) return URL.revokeObjectURL(url);
        const size = { width: image.naturalWidth, height: image.naturalHeight, viewSize: VIEW_SIZE };
        setRead({ file, image, url, size });
        setZoom(MIN_ZOOM);
        setOffset(centeredOffset(size));
      })
      .catch(() => {
        if (!cancelled) onUnreadable();
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, onUnreadable]);

  // The box is moved and zoomed only once the photo is there
  function moveBy(x: number, y: number) {
    setOffset((from) => clampOffset({ ...photo!.size, zoom, x: from.x + x, y: from.y + y }));
  }

  function zoomTo(wanted: number) {
    const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, wanted));
    setOffset(zoomAround({ ...photo!.size, zoom, nextZoom, ...offset }));
    setZoom(nextZoom);
  }

  // The finished picture, or null when the browser cannot make one that is small enough. Its own message is in English.
  function picture() {
    try {
      return renderAvatar(photo!.image, cropRect({ ...photo!.size, zoom, ...offset }));
    } catch {
      return null;
    }
  }

  return { photo, zoom, offset, moveBy, zoomTo, picture };
}

export type AvatarCrop = ReturnType<typeof useAvatarCrop>;
