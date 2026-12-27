import { useTranslation } from 'react-i18next';
import { reloadPage } from '../../utils/leaving.ts';
import { useUpdateReady } from '../../utils/swUpdate.ts';
import Button from '../Button/Button.tsx';
import styles from './UpdatingPill.module.css';

// Invites to the new version. Whoever does not press it gets it the next time the app was out of sight (utils/swUpdate.ts). With
// something half written on the page, the browser asks first.
export default function UpdateInvite() {
  const { t } = useTranslation();
  if (!useUpdateReady()) return null;
  return (
    <span className={styles.invite}>
      {t('update.ready')}
      <Button size="sm" onClick={reloadPage}>
        {t('update.now')}
      </Button>
    </span>
  );
}
