import { useTranslation } from 'react-i18next';
import { exportTransactions } from '../../api/transactions.ts';
import type { User } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { saveBackup, withBackup } from '../../data/backup.ts';
import { useRequest } from '../../hooks/useRequest.ts';
import { downloadFile } from '../../utils/downloadFile.ts';
import { formatDayMonth } from '../../utils/format.ts';
import Button from '../../components/Button/Button.tsx';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';

// A button that fetches a file and saves it
function Download({ label, download }: { label: string; download: () => Promise<void> }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { busy, run } = useRequest();

  return (
    <Button needsNetwork variant="secondary" size="sm" icon="download" onClick={() => run(download, toast.error)} disabled={busy}>
      {busy ? t('settings.data.working') : label}
    </Button>
  );
}

async function downloadCsv() {
  const { blob, filename } = await exportTransactions({});
  downloadFile(blob, filename);
}

interface DataPartProps {
  user: User;
  onImport: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

// What goes in and out as a file, and the end of the account
export default function DataPart({ user, onImport, onRestore, onDelete }: DataPartProps) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const downloadBackup = async () => updateUser(withBackup(user, await saveBackup()));
  const last = user.lastBackupAt && t('settings.data.lastBackup', { date: formatDayMonth(user.lastBackupAt) });
  return (
    <SideSection id="settings-data" title={t('settings.data.title')}>
      <ControlList>
        <ControlRow name={t('settings.data.import')} text={t('settings.data.importText')}>
          <Button needsNetwork variant="secondary" size="sm" icon="upload" onClick={onImport}>
            {t('import.title')}
          </Button>
        </ControlRow>
        <ControlRow name={t('settings.data.export')} text={t('settings.data.exportText')}>
          <Download label={t('transactions.export')} download={downloadCsv} />
        </ControlRow>
        <ControlRow name={t('settings.data.backup')} text={last || t('settings.data.backupText')}>
          <Download label={t('settings.data.download')} download={downloadBackup} />
        </ControlRow>
        {!user.isDemo && (
          <>
            <ControlRow name={t('settings.restore.title')} text={t('settings.restore.text')}>
              <Button needsNetwork variant="secondary" size="sm" icon="upload" onClick={onRestore}>
                {t('settings.restore.open')}
              </Button>
            </ControlRow>
            <ControlRow name={t('settings.danger.title')} text={t('settings.danger.short')}>
              <Button needsNetwork variant="danger" size="sm" onClick={onDelete}>
                {t('common.delete')}
              </Button>
            </ControlRow>
          </>
        )}
      </ControlList>
    </SideSection>
  );
}
