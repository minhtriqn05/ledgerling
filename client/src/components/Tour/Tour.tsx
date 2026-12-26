import { useEffect, useEffectEvent, useId, useRef, useState, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { TOUR_STEPS, type TourStep } from '../../utils/tour.ts';
import { useModal } from '../../hooks/useModal.ts';
import Button from '../Button/Button.tsx';
import { useTourPlace } from './useTourPlace.ts';
import styles from './Tour.module.css';

// The dark page with a hole where the element is, or all dark when the element is not on screen
function Shade({ hole }: { hole: DOMRect | null }) {
  if (!hole) return <span className={styles.dim} aria-hidden="true" />;
  const box = { width: hole.width + 12, height: hole.height + 12, transform: `translate(${hole.left - 6}px, ${hole.top - 6}px)` };
  return <span className={styles.spot} style={box} aria-hidden="true" />;
}

interface TourProps {
  onClose: () => void;
  onStepChange?: (step: TourStep) => void;
  menuOpen: boolean;
}

// The guided tour, written by hand: the page goes dark except for one element, with a card next to it that explains it.
// A native <dialog> keeps the keyboard inside and lets Escape skip; the hole is a big shadow around a transparent box.
// onStepChange(step): AppLayout opens or closes the phone menu, where most of the elements live.
// menuOpen: the state of that menu.
export default function Tour({ onClose, onStepChange, menuOpen }: TourProps) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [index, setIndex] = useState(0);
  const step = TOUR_STEPS[index]!; // index stays inside the steps
  const isLast = index === TOUR_STEPS.length - 1;
  // Before the effect that measures the card: inside a closed <dialog> the card has no size yet
  useModal(dialogRef);
  const { spot, place } = useTourPlace(step, menuOpen, cardRef);

  const tellStep = useEffectEvent(() => onStepChange?.(step));
  useEffect(() => {
    tellStep();
    // The main button keeps the focus from step to step, also when Back disappears on the first one
    dialogRef.current!.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [step]);

  // Escape fires "cancel"; the page closes the tour through onClose instead of the browser
  function handleCancel(event: SyntheticEvent) {
    event.preventDefault();
    onClose();
  }

  return (
    <dialog ref={dialogRef} className={styles.overlay} aria-labelledby={titleId} data-keep-menu data-testid="tour" onCancel={handleCancel}>
      <Shade hole={spot} />
      <div ref={cardRef} className={styles.card} style={place ?? { visibility: 'hidden' }}>
        <p className={styles.counter}>{t('tour.counter', { step: index + 1, total: TOUR_STEPS.length })}</p>
        <h2 id={titleId} className={styles.title}>
          {t(`tour.steps.${step.id}.title`)}
        </h2>
        <p className={styles.text}>{t(`tour.steps.${step.id}.text`)}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.skip} onClick={onClose}>
            {t('tour.skip')}
          </button>
          <span className={styles.moves}>
            {index > 0 && (
              <Button variant="secondary" onClick={() => setIndex(index - 1)}>
                {t('common.back')}
              </Button>
            )}
            <Button data-autofocus onClick={() => (isLast ? onClose() : setIndex(index + 1))}>
              {isLast ? t('tour.done') : t('tour.next')}
            </Button>
          </span>
        </div>
      </div>
    </dialog>
  );
}
