import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_ZOOM, MIN_ZOOM, photoScale } from '../../utils/avatarImage.ts';
import Icon from '../../components/Icon.tsx';
import { VIEW_SIZE, type AvatarCrop } from './useAvatarCrop.ts';
import styles from './CropBox.module.css';

// An arrow key moves the photo by this many pixels
const KEY_STEP = 12;
const MOVES: Record<string, [number, number]> = {
  ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP],
};
// One notch of a mouse wheel
const WHEEL_STEP = 1.08;

type Fingers = Map<number, { x: number; y: number }>;
function gapBetween(fingers: Fingers) {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a!.x - b!.x, a!.y - b!.y);
}

// One finger (or the mouse) drags the photo, two fingers zoom it
function useFingers({ photo, zoom, moveBy, zoomTo }: AvatarCrop, disabled: boolean) {
  const fingers = useRef<Fingers>(new Map());

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!photo || disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const from = fingers.current.get(event.pointerId);
    if (!from) return;
    const gap = fingers.current.size === 2 ? gapBetween(fingers.current) : 0;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (gap) zoomTo((zoom * gapBetween(fingers.current)) / gap);
    else moveBy(event.clientX - from.x, event.clientY - from.y);
  }

  const lift = (event: PointerEvent<HTMLDivElement>) => void fingers.current.delete(event.pointerId);
  return { onPointerDown, onPointerMove, onPointerUp: lift, onPointerCancel: lift };
}

function ZoomSlider({ crop: { zoom, zoomTo }, locked }: { crop: AvatarCrop; locked: boolean }) {
  const { t } = useTranslation();
  return (
    <label className={styles.zoom}>
      <Icon name="minus" size={18} />
      <input
        type="range"
        min={MIN_ZOOM}
        max={MAX_ZOOM}
        step="0.01"
        value={zoom}
        disabled={locked}
        aria-label={t('avatar.zoom')}
        onChange={(event) => zoomTo(Number(event.target.value))}
      />
      <Icon name="plus" size={18} />
    </label>
  );
}

// The round box with the photo, which is dragged and zoomed into place: what shows is what the avatar will look like.
// crop: what useAvatarCrop gives.
export default function CropBox({ crop, disabled }: { crop: AvatarCrop; disabled: boolean }) {
  const { t } = useTranslation();
  const { photo, zoom, offset, moveBy, zoomTo } = crop;
  const box = useRef<HTMLDivElement>(null);
  const fingers = useFingers(crop, disabled);
  const locked = !photo || disabled;

  // React listens to the wheel without being able to stop the page from scrolling
  useEffect(() => {
    const element = box.current!;
    function handleWheel(event: WheelEvent) {
      event.preventDefault();
      if (!locked) zoomTo(event.deltaY < 0 ? zoom * WHEEL_STEP : zoom / WHEEL_STEP);
    }
    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
  }, [locked, zoom, zoomTo]);

  // The arrow keys move the photo, so the box can be used without a mouse
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const move = MOVES[event.key];
    if (!move || locked) return;
    event.preventDefault();
    moveBy(...move);
  }

  return (
    <>
      <div
        ref={box}
        className={styles.box}
        style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
        role="group"
        tabIndex={0}
        aria-label={t('avatar.cropArea')}
        data-testid="avatar-crop-area"
        onKeyDown={handleKeyDown}
        {...fingers}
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
      </div>
      <ZoomSlider crop={crop} locked={locked} />
    </>
  );
}
