import dawnTall from '../../assets/welcome/dawn-day-tall.webp';
import dawnWide from '../../assets/welcome/dawn-day-wide.webp';
import duskTall from '../../assets/welcome/dusk-day-tall.webp';
import duskWide from '../../assets/welcome/dusk-day-wide.webp';
import nightTall from '../../assets/welcome/night-day-tall.webp';
import nightWide from '../../assets/welcome/night-day-wide.webp';
import noonTall from '../../assets/welcome/noon-day-tall.webp';
import noonWide from '../../assets/welcome/noon-day-wide.webp';
import styles from './DayScene.module.css';

const PICTURES = {
  night: { wide: nightWide, tall: nightTall },
  dawn: { wide: dawnWide, tall: dawnTall },
  noon: { wide: noonWide, tall: noonTall },
  dusk: { wide: duskWide, tall: duskTall },
};
export type DayLight = keyof typeof PICTURES;

// The rice terraces under one light of the day, behind a card of the landing page. It is loaded when somebody comes near it.
// The shade over it keeps the text readable.
export default function DayScene({ light }: { light: DayLight }) {
  const { wide, tall } = PICTURES[light];
  return (
    <div className={styles.scene} data-light={light} aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" srcSet={tall} width="900" height="780" />
        <img src={wide} width="1080" height="1240" alt="" decoding="async" loading="lazy" />
      </picture>
    </div>
  );
}
