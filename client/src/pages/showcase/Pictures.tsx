import type { ReactNode } from 'react';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import { fundPicture } from '../../components/FundScene/pictures.ts';
import { OBJECT_NAMES, objectPicture } from '../../components/GlassObject/objects.ts';
import { ICON_NAMES } from '../../utils/categoryIcons.ts';
import { GOAL_SCENES } from '../../utils/goalScenes.ts';
import Row from './Row.tsx';
import styles from './Pictures.module.css';

function Named({ name, children }: { name: string; children: ReactNode }) {
  return (
    <figure className={styles.picture}>
      {children}
      <figcaption>{name}</figcaption>
    </figure>
  );
}

export default function Pictures() {
  return (
    <>
      <Row name="Glass things">
        {OBJECT_NAMES.map((name) => (
          <Named key={name} name={name}>
            <img src={objectPicture(name)} width="96" height="96" alt="" loading="lazy" />
          </Named>
        ))}
      </Row>
      <Row name="Categories">
        {ICON_NAMES.map((icon) => (
          <Named key={icon} name={icon}>
            <CategoryMark category={{ name: icon, icon }} size={56} />
          </Named>
        ))}
      </Row>
      <Row name="Savings goals">
        {GOAL_SCENES.map((scene) => (
          <Named key={scene} name={scene}>
            <img src={fundPicture(scene, 'small')} width="104" height="78" alt="" loading="lazy" className={styles.scene} />
          </Named>
        ))}
      </Row>
    </>
  );
}
