import { useTranslation } from 'react-i18next';
import { exportTransactions } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { downloadFile } from '../../utils/downloadFile.js';
import Button from '../../components/Button/Button.jsx';
import { toApiFilters } from './transactionFilters.js';

// Downloads every transaction that matches the current filters (not just this page; the server stops at 5000).
export default function ExportButton({ filters, disabled }) {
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
    <Button needsNetwork variant="secondary" icon="download" onClick={handleExport} disabled={disabled || exporting}>
      {exporting ? t('transactions.exporting') : t('transactions.export')}
    </Button>
  );
}
