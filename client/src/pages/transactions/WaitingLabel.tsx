import { useTranslation } from 'react-i18next';
import LabelPill from './LabelPill.tsx';

// Beside the category of a transaction that is only on this device so far (outbox/)
export default function WaitingLabel({ waiting }: { waiting?: boolean }) {
  const { t } = useTranslation();
  return waiting ? <LabelPill icon="history">{t('outbox.waiting')}</LabelPill> : null;
}
