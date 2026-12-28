import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GOAL_SCENES, isNightScene, type GoalScene } from '../../utils/goalScenes.ts';
import ScenePreview from '../../components/FundScene/ScenePreview.tsx';
import { fundPicture } from '../../components/FundScene/pictures.ts';
import IconButton from '../../components/IconButton/IconButton.tsx';
import cardStyles from './GoalCard.module.css';
import styles from './ScenePicker.module.css';

// What the card of the goal will look like: its landscape from the first day to the last, with the name that is typed
export function GoalPreview({ name, scene }: { name: string; scene: GoalScene }) {
  const { t } = useTranslation();
  const [round, setRound] = useState(0);
  return (
    <div className={`${cardStyles.card} ${styles.preview}`} data-night={isNightScene(scene) || undefined}>
      <ScenePreview scene={scene} round={round} />
      <div className={cardStyles.words}>
        <h3>{name || t('goals.nameless')}</h3>
        <p>{t(`goals.scenes.${scene}.grows`)}</p>
      </div>
      <span className={`${cardStyles.edit} ${styles.again}`}>
        <IconButton icon="repeat" label={t('goals.playAgain')} onClick={() => setRound(round + 1)} />
      </span>
    </div>
  );
}

interface ScenePickerProps {
  value: GoalScene;
  onChange: (scene: GoalScene) => void;
  disabled?: boolean;
}

// The landscapes to choose from. On a phone they stand in one line, and the chosen one is brought into it.
export default function ScenePicker({ value, onChange, disabled }: ScenePickerProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [first] = useState(value);
  useLayoutEffect(() => {
    const list = ref.current!;
    const chosen = list.children[GOAL_SCENES.indexOf(first)] as HTMLElement;
    list.scrollLeft = chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2;
  }, [first]);

  return (
    <div ref={ref} className={styles.scenes} role="group" aria-label={t('goals.chooseScene')}>
      {GOAL_SCENES.map((scene) => (
        <button key={scene} type="button" aria-pressed={scene === value} disabled={disabled} data-testid={`scene-${scene}`} onClick={() => onChange(scene)}>
          <img src={fundPicture(scene, 'small')} width={116} height={88} alt="" decoding="async" />
          <span>{t(`goals.scenes.${scene}.name`)}</span>
        </button>
      ))}
    </div>
  );
}
