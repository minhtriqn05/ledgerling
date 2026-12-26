import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { photoScale } from '../../utils/avatarImage.ts';
import { VIEW_SIZE, type AvatarCrop } from './useAvatarCrop.ts';
import styles from './CropBox.module.css';

// An arrow key moves the photo by this many pixels
const KEY_STEP = 12;
const MOVES: Record<string, [number, number]> = {
  ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP],
};

// The square box with the photo, which is dragged into place. The round shape that is left clear is what the avatar will
// look like. crop: what useAvatarCrop gives.
export default function CropBox({ crop }: { crop: AvatarCrop }) {
  const { t } = useTranslation();
  const { photo, zoom, offset, moveTo, saving } = crop;
  const drag = useRef<{ startX: number; startY: number; x: number; y: number } | null>(null);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!photo || saving) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startY: event.clientY, x: offset.x, y: offset.y };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    moveTo(drag.current.x + event.clientX - drag.current.startX, drag.current.y + event.clientY - drag.current.startY);
  }

  function handlePointerEnd() {
    drag.current = null;
  }

  // The arrow keys move the photo, so the box can be used without a mouse
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const move = MOVES[event.key];
    if (!move || !photo || saving) return;
    event.preventDefault();
    moveTo(offset.x + move[0], offset.y + move[1]);
  }

  return (
    <div className={styles.stage}>
      <div
        className={styles.viewport}
        style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
        role="group"
        tabIndex={0}
        aria-label={t('avatar.cropArea')}
        data-autofocus
        data-testid="avatar-crop-area"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        {photo && (
          <img
            src={photo.url}
            alt=""
            draggable="false"
            className={styles.photo}
            style={{
              width: photo.size.width,
              height: photo.size.height,
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${photoScale({ ...photo.size, zoom })})`,
            }}
          />
        )}
        {/* The part outside the circle is dimmed: what stays clear is the avatar */}
        <span className={styles.mask} aria-hidden="true" />
      </div>
    </div>
  );
}
