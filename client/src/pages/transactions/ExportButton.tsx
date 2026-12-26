import { useTranslation } from 'react-i18next';
import { exportTransactions } from '../../api/transactions.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { useRequest } from '../../hooks/useRequest.ts';
import { downloadFile } from '../../utils/downloadFile.ts';
import Button from '../../components/Button/Button.tsx';
import { toApiFilters, type Filters } from './transactionFilters.ts';

// Downloads every transaction that matches the current filters (not just this page; the server stops at 5000).
export default function ExportButton({ filters, disabled }: { filters: Filters; disabled: boolean }) {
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
    <Button needsNetwork iconOnPhone variant="secondary" icon="download" onClick={handleExport} disabled={disabled || exporting}>
      {exporting ? t('transactions.exporting') : t('transactions.export')}
    </Button>
  );
}
