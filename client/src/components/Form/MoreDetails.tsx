import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from '../Icon.tsx';
import styles from './MoreDetails.module.css';

// What a form does not need every day stays folded. open: there is something in it already.
export default function MoreDetails({ open = false, children }: { open?: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <details className={styles.details} open={open || undefined}>
      <summary>
        {t('entry.more')}
        <Icon name="chevronRight" size={18} />
      </summary>
      <div className={styles.fields}>{children}</div>
    </details>
  );
}
