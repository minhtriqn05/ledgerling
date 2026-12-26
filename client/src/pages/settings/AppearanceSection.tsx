import { useTranslation } from 'react-i18next';
import { useThemeChoice } from '../../hooks/useThemeChoice.ts';
import { THEME_OPTIONS } from '../../utils/theme.ts';
import Card, { CardHeader } from '../../components/Card/Card.tsx';
import Icon from '../../components/Icon.tsx';
import styles from './AppearanceSection.module.css';

// Light, Dark or System (follows the device). hooks/useThemeChoice.ts does the changing and the saving.
export default function AppearanceSection() {
  const { t } = useTranslation();
  const { theme, choose } = useThemeChoice();

  return (
    <Card>
      <CardHeader title={t('settings.appearance.title')} subtitle={t('settings.appearance.text')} />
      <div className={styles.themes} role="radiogroup" aria-label={t('settings.appearance.theme')}>
        {THEME_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={theme === option.value}
            className={`${styles.theme} ${theme === option.value ? styles.chosen : ''}`}
            onClick={(event) => choose(option.value, event.currentTarget)}
          >
            <Icon name={option.icon} size={22} />
            {t(`settings.appearance.${option.value}`)}
          </button>
        ))}
      </div>
    </Card>
  );
}
