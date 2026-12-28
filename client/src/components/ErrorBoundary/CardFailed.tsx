import i18n from '../../i18n/index.ts';
import Button from '../Button/Button.tsx';
import styles from './CardFailed.module.css';

// What stands in the place of a part of a page that failed (KeepApart.tsx): the rest of the page goes on
export default function CardFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.failed} role="alert">
      <p>{i18n.t('errorPage.card')}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        {i18n.t('common.tryAgain')}
      </Button>
    </div>
  );
}
