import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Icon from '../Icon.tsx';
import styles from './BackButton.module.css';

// "‹ Back": one level up from a page below another one. With `to` it is a link; with `onClick` a button
// (something on top of the page closes, like the transaction drawer).
export default function BackButton({ to, onClick }: { to?: string; onClick?: () => void }) {
  const { t } = useTranslation();
  const content = (
    <>
      <Icon name="chevronLeft" size={16} />
      {t('common.back')}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={styles.back}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={styles.back} onClick={onClick}>
      {content}
    </button>
  );
}
