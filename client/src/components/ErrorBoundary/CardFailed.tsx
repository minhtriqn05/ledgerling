import i18n from '../../i18n/index.ts';
import Button from '../Button/Button.tsx';
import Card from '../Card/Card.tsx';
import styles from './CardFailed.module.css';

// What stands in the place of a card that failed (KeepApart.tsx): the rest of the page goes on
export default function CardFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className={styles.failed} role="alert">
      <p>{i18n.t('errorPage.card')}</p>
      <Button variant="secondary" onClick={onRetry}>
        {i18n.t('common.tryAgain')}
      </Button>
    </Card>
  );
}
