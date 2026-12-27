import { useTranslation } from 'react-i18next';
import Icon from '../Icon.tsx';
import styles from './SearchButton.module.css';

const KEYS = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';

// Opens the command palette; it looks like a quiet search box. In the top bar on a wide screen, in the menu on a phone.
export default function SearchButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className={styles.searchButton} onClick={onClick}>
      <Icon name="search" size={18} />
      <span className={styles.searchLabel}>{t('commandPalette.open')}</span>
      <kbd className={styles.searchKey} aria-hidden="true">
        {KEYS}
      </kbd>
    </button>
  );
}
