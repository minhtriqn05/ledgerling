import { useTranslation } from 'react-i18next';
import { exportTransactions } from '../../api/transactions.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import { downloadFile } from '../../utils/downloadFile.ts';
import Button from '../../components/Button/Button.tsx';
import { toApiFilters, type Filters } from './transactionFilters.ts';

interface FileActionsProps {
  filters: Filters;
  empty: boolean; // there is nothing to export
  onImport: () => void;
}

// Bringing transactions in from a file, and saving every one that matches the filters, not just this page
export default function FileActions({ filters, empty, onImport }: FileActionsProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const { busy: exporting, run } = useRequest();

  function handleExport() {
    run(async () => {
      const { blob, filename } = await exportTransactions(toApiFilters(filters));
      downloadFile(blob, filename);
    }, toast.error);
  }

  return (
    <>
      <Button needsNetwork variant="secondary" size="sm" icon="upload" onClick={onImport}>
        {t('import.title')}
      </Button>
      <Button needsNetwork variant="secondary" size="sm" icon="download" onClick={handleExport} disabled={empty || exporting}>
        {exporting ? t('transactions.exporting') : t('transactions.export')}
      </Button>
    </>
  );
}
