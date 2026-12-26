import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../Button/Button.jsx';
import Card from '../Card/Card.jsx';
import CardButtons from './CardButtons.jsx';
import CardTitle from './CardTitle.jsx';
import styles from './ItemCard.module.css';

// A card whose delete is confirmed inside it: its content swaps to a question with Cancel / Delete.
// children(askDelete) draws the usual content; its delete button calls askDelete.
// onDelete() deletes the thing and shows its own error. Any other prop (className, style) goes to the Card.
export default function DeletableCard({ question, text, onDelete, children, ...card }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const questionId = useId();

  async function handleDelete() {
    setDeleting(true);
    await onDelete();
    // On success the page has already removed this card. If the delete failed (the page shows the error),
    // the card goes back to normal.
    setDeleting(false);
    setAsking(false);
  }

  if (!asking) {
    return (
      <Card lift {...card}>
        {children(() => setAsking(true))}
      </Card>
    );
  }

  return (
    <Card role="group" aria-labelledby={questionId} {...card}>
      <CardTitle id={questionId}>{question}</CardTitle>
      <p className={styles.questionText}>{text}</p>
      <CardButtons>
        {/* autoFocus: keyboard users land on the safe choice */}
        <Button variant="secondary" onClick={() => setAsking(false)} disabled={deleting} autoFocus>
          {t('common.cancel')}
        </Button>
        <Button needsNetwork variant="danger" onClick={handleDelete} disabled={deleting}>
          {deleting ? t('common.deleting') : t('common.delete')}
        </Button>
      </CardButtons>
    </Card>
  );
}
