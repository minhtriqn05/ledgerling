import { useTranslation } from 'react-i18next';
import { useThemeChoice } from '../../hooks/useThemeChoice.ts';
import { THEME_OPTIONS } from '../../utils/theme.ts';
import Icon from '../Icon.tsx';
import styles from './ThemeRow.module.css';

// A quick switch of the theme in the user menu: the word, then one small button for each theme. The menu stays open.
export default function ThemeRow() {
  const { t } = useTranslation();
  const { theme, choose } = useThemeChoice();

  return (
    <div className={styles.row} role="group" aria-label={t('settings.appearance.theme')}>
      <span className={styles.label} aria-hidden="true">
        {t('settings.appearance.theme')}
      </span>
      <span className={styles.themes}>
        {THEME_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            role="menuitemradio"
            aria-checked={theme === option.value}
            aria-label={t(`settings.appearance.${option.value}`)}
            title={t(`settings.appearance.${option.value}`)}
            className={`${styles.theme} ${theme === option.value ? styles.chosen : ''}`}
            onClick={(event) => choose(option.value, event.currentTarget)}
          >
            <Icon name={option.icon} size={16} />
          </button>
        ))}
      </span>
    </div>
  );
}
