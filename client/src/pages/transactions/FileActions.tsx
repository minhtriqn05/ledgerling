import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { exportTransactions } from '../../api/transactions.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { NARROW_SCREEN, useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import { useRequest } from '../../hooks/useRequest.ts';
import { downloadFile } from '../../utils/downloadFile.ts';
import ActionMenu, { type MenuPlace } from '../../components/ActionMenu/ActionMenu.tsx';
import MenuItem from '../../components/ActionMenu/MenuItem.tsx';
import Button from '../../components/Button/Button.tsx';
import { toApiFilters, type Filters } from './transactionFilters.ts';

interface FileActionsProps {
  filters: Filters;
  empty: boolean; // there is nothing to export
  onImport: () => void;
}

// Bringing transactions in from a file, and saving every one that matches the filters (not just this page; the server stops at 5000).
// A phone has no room for the words beside the month, and an arrow alone says nothing: there both are behind one button.
export default function FileActions({ filters, empty, onImport }: FileActionsProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const { locked, note } = useOfflineLock();
  const isPhone = useMediaQuery(NARROW_SCREEN);
  const { busy: exporting, run } = useRequest();
  const ref = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<MenuPlace | null>(null);
  const exportText = exporting ? t('transactions.exporting') : t('transactions.export');

  function handleExport() {
    run(async () => {
      const { blob, filename } = await exportTransactions(toApiFilters(filters));
      downloadFile(blob, filename);
    }, toast.error);
  }

  if (!isPhone) {
    return (
      <>
        <Button needsNetwork variant="secondary" icon="upload" onClick={onImport}>
          {t('import.title')}
        </Button>
        <Button needsNetwork variant="secondary" icon="download" onClick={handleExport} disabled={empty || exporting}>
          {exportText}
        </Button>
      </>
    );
  }
  return (
    <span ref={ref}>
      <Button iconOnPhone variant="secondary" icon="more" aria-haspopup="menu" aria-expanded={place !== null} onClick={() => setPlace(ref.current)}>
        {t('transactions.files')}
      </Button>
      <ActionMenu place={place} label={t('transactions.files')} onClose={() => setPlace(null)}>
        <MenuItem icon="upload" disabled={locked} title={note} onClick={onImport}>
          {t('import.title')}
        </MenuItem>
        <MenuItem icon="download" disabled={locked || empty || exporting} title={note} onClick={handleExport}>
          {exportText}
        </MenuItem>
      </ActionMenu>
    </span>
  );
}
