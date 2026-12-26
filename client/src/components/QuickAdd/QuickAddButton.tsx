import { useTranslation } from 'react-i18next';
import Icon from '../Icon.tsx';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import styles from './QuickAddButton.module.css';

// Opens the Quick add dialog from every signed-in page (the N key does too): a pill with its name in the top bar, or
// `round`, only the plus, in the middle of the bar of a phone.
export default function QuickAddButton({ round = false, onClick }: { round?: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  const { locked, note } = useOfflineLock();

  return (
    <button
      type="button"
      className={round ? styles.round : styles.pill}
      aria-label={t('quickAdd.title')}
      title={note ?? t('quickAdd.tooltip')}
      disabled={locked}
      data-tour="quick-add"
      onClick={onClick}
    >
      <Icon name="plus" size={round ? 26 : 18} />
      {!round && <span className={styles.name}>{t('quickAdd.title')}</span>}
    </button>
  );
}
