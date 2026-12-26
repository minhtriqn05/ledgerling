import { useTranslation } from 'react-i18next';
import Scene from '../../components/Scene/Scene.tsx';
import scenes from './Scenes.module.css';
import styles from './Ours.module.css';

const POINTS = [
  { name: 'gifts', light: 'dusk' },
  { name: 'debts', light: 'noon' },
  { name: 'languages', light: 'dawn' },
  { name: 'offline', light: 'night' },
  { name: 'free', light: 'noon' },
] as const;

// What Ledgerling has of its own. Only things that are in the app today.
export default function Ours() {
  const { t } = useTranslation();

  return (
    <section className={styles.ours} aria-labelledby="welcome-ours">
      <h2 id="welcome-ours" className={scenes.title}>
        {t('welcome.ours.title')}
      </h2>
      {/* On a phone the list scrolls sideways, so the keyboard has to reach it */}
      <ul className={styles.points} tabIndex={0} aria-labelledby="welcome-ours">
        {POINTS.map(({ name, light }) => (
          <li key={name} data-point={name}>
            <Scene panel lazy light={light} />
            <h3>{t(`welcome.ours.${name}.title`)}</h3>
            <p>{t(`welcome.ours.${name}.text`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
