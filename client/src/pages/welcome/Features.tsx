import { useTranslation } from 'react-i18next';
import Icon, { type IconName } from '../../components/Icon.tsx';
import Reveal from '../../components/Motion/Reveal.tsx';
import FeaturePreview, { type Feature } from './FeaturePreview.tsx';
import shared from './Welcome.module.css';
import styles from './Features.module.css';

// The six cards of the bento grid: the key of their text in "welcome.features", an icon from components/Icon.tsx,
// and how wide they are. Each one has a small drawing of what it does (FeaturePreview).
const FEATURES: { key: Feature; icon: IconName; wide?: boolean; full?: boolean }[] = [
  { key: 'transactions', icon: 'transactions', wide: true },
  { key: 'budgets', icon: 'gauge' },
  { key: 'recurring', icon: 'repeat' },
  { key: 'goals', icon: 'target' },
  { key: 'reports', icon: 'reports' },
  { key: 'devices', icon: 'monitor', full: true },
];

export default function Features() {
  const { t } = useTranslation();

  return (
    <section className={shared.section} aria-labelledby="welcome-features">
      <h2 id="welcome-features" className={shared.sectionTitle}>
        {t('welcome.featuresTitle')}
      </h2>
      <ul className={styles.features}>
        {FEATURES.map(({ key, icon, wide, full }, index) => (
          <Reveal
            as="li"
            onScroll
            index={index}
            key={key}
            className={`${styles.feature} ${wide ? styles.featureWide : ''} ${full ? styles.featureFull : ''}`}
            data-spot
          >
            <div className={styles.featureText}>
              <span className={styles.featureIcon} aria-hidden="true">
                <Icon name={icon} size={20} />
              </span>
              <h3>{t(`welcome.features.${key}.title`)}</h3>
              <p>{t(`welcome.features.${key}.text`)}</p>
            </div>
            <div className={styles.featurePreview} aria-hidden="true">
              <FeaturePreview feature={key} />
            </div>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
