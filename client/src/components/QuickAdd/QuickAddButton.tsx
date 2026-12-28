import { useTranslation } from 'react-i18next';
import Icon from '../Icon.tsx';
import styles from './QuickAddButton.module.css';

// Opens the entry sheet from every signed-in page (the N key does too): a pill with its name in the menu, or
// `round`, only the plus, in the middle of the bar of a phone.
export default function QuickAddButton({ round = false, onClick }: { round?: boolean; onClick: () => void }) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      className={round ? styles.round : styles.pill}
      aria-label={t('entry.title')}
      title={t('entry.tooltip')}
      data-tour="quick-add"
      onClick={onClick}
    >
      <Icon name="plus" size={round ? 28 : 18} />
      {!round && <span className={styles.name}>{t('entry.title')}</span>}
    </button>
  );
}
