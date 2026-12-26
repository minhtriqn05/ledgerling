import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { exportTransactions } from '../../api/transactions.js';
import { useToast } from '../../context/ToastContext.jsx';
import { downloadFile } from '../../utils/downloadFile.js';
import Button from '../../components/Button/Button.jsx';

// Downloads every transaction that matches the current filters (not just this page; the server stops at 5000).
export default function ExportButton({ apiFilters, disabled }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      const { blob, filename } = await exportTransactions(apiFilters);
      downloadFile(blob, filename);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <Button needsNetwork variant="secondary" icon="download" onClick={handleExport} disabled={disabled || exporting}>
      {exporting ? t('transactions.exporting') : t('transactions.export')}
    </Button>
  );
}
