import { useTranslation } from 'react-i18next';
import { exportMyData } from '../../api/users.js';
import { sectionLook } from '../../config/settingsSections.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { downloadFile } from '../../utils/downloadFile.js';
import Button from '../../components/Button/Button.jsx';
import Card, { CardHeader } from '../../components/Card/Card.jsx';
import styles from './Settings.module.css';

// "Download my data": everything the account owns, as one .json file. The password hash is never in it.
export default function DataSection() {
  const { t } = useTranslation();
  const toast = useToast();
  const { busy, run } = useRequest();

  async function download() {
    const data = await exportMyData();
    const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    downloadFile(file, `ledgerling-data-${data.exportedAt.slice(0, 10)}.json`);
    toast.success(t('settings.data.done'));
  }

  return (
    <Card>
      <CardHeader {...sectionLook('data')} title={t('settings.data.title')} subtitle={t('settings.data.text')} />
      <div className={styles.actions}>
        <Button needsNetwork variant="secondary" icon="download" onClick={() => run(download, toast.error)} disabled={busy}>
          {busy ? t('settings.data.working') : t('settings.data.download')}
        </Button>
      </div>
    </Card>
  );
}
