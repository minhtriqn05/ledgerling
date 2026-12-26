import dawnPanel from '../../assets/scene/dawn-panel.webp';
import dawnTall from '../../assets/scene/dawn-tall.webp';
import dawnWide from '../../assets/scene/dawn-wide.webp';
import duskPanel from '../../assets/scene/dusk-panel.webp';
import duskTall from '../../assets/scene/dusk-tall.webp';
import duskWide from '../../assets/scene/dusk-wide.webp';
import nightPanel from '../../assets/scene/night-panel.webp';
import nightTall from '../../assets/scene/night-tall.webp';
import nightWide from '../../assets/scene/night-wide.webp';
import noonPanel from '../../assets/scene/noon-panel.webp';
import noonTall from '../../assets/scene/noon-tall.webp';
import noonWide from '../../assets/scene/noon-wide.webp';
import { daylight, type Daylight } from '../../utils/daylight.ts';
import styles from './Scene.module.css';

const PICTURES: Record<Daylight, { wide: string; tall: string; panel: string }> = {
  night: { wide: nightWide, tall: nightTall, panel: nightPanel },
  dawn: { wide: dawnWide, tall: dawnTall, panel: dawnPanel },
  noon: { wide: noonWide, tall: noonTall, panel: noonPanel },
  dusk: { wide: duskWide, tall: duskTall, panel: duskPanel },
};

interface SceneProps {
  side?: 'left' | 'below'; // where the text stands, and so where the shade is
  panel?: boolean; // the high half of a page instead of a strip
  light?: Daylight;
  lazy?: boolean; // further down a page: it is loaded when somebody comes near it
  shown?: number; // from 0 to 1: how much of it is there, over another scene
}

// The rice terraces under the light of this hour in Vietnam, behind what stands on them: the head of the Dashboard and the
// login. It is a still picture that says nothing a screen reader has to know. The shade over it keeps the text readable.
export default function Scene({ side = 'left', panel = false, light = daylight(), lazy = false, shown }: SceneProps) {
  const pictures = PICTURES[light];
  const [width, height] = panel ? [1080, 1240] : [2000, 640];
  return (
    <div className={`${styles.scene} ${styles[side]}`} data-light={light} style={{ opacity: shown }} aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" srcSet={pictures.tall} width="900" height="780" />
        <img src={panel ? pictures.panel : pictures.wide} width={width} height={height} alt="" decoding="async" {...(lazy ? { loading: 'lazy' } : { fetchPriority: 'high' })} />
      </picture>
    </div>
  );
}
