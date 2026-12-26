import { useTranslation } from 'react-i18next';
import Icon, { type IconName } from '../../components/Icon.tsx';
import styles from './TrustList.module.css';

const TRUST: { key: string; icon: IconName }[] = [
  { key: 'languages', icon: 'globe' },
  { key: 'install', icon: 'smartphone' },
  { key: 'sync', icon: 'repeat' },
  { key: 'themes', icon: 'moon' },
];

// Four small facts about the app, under the hero
export default function TrustList() {
  const { t } = useTranslation();

  return (
    <ul className={styles.trust} aria-label={t('welcome.trust.label')}>
      {TRUST.map((item) => (
        <li key={item.key}>
          <Icon name={item.icon} size={18} />
          {t(`welcome.trust.${item.key}`)}
        </li>
      ))}
    </ul>
  );
}
