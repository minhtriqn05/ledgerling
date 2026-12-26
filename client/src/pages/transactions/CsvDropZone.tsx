import { useRef, type ChangeEvent, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet, UploadCloud } from 'lucide-react';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import { formatNumber } from '../../utils/format.ts';
import { EASE_OUT } from '../../components/Motion/ease.ts';
import { useStill } from '../../components/Motion/useStill.ts';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import styles from './CsvDropZone.module.css';

// The invitation and the chosen file take each other's place
function Content({ children }: { children: ReactNode }) {
  const still = useStill();
  return (
    <m.div
      className={styles.content}
      initial={still ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    >
      {children}
    </m.div>
  );
}

interface CsvFile {
  name: string;
  size: number;
}

function ChosenFile({ file }: { file: CsvFile }) {
  const { t } = useTranslation();
  return (
    <Content>
      <span className={`${styles.icon} ${styles.fileIcon}`}>
        <FileSpreadsheet size={22} aria-hidden="true" />
      </span>
      <span className={styles.text}>
        <strong className={styles.fileName}>{file.name}</strong>
        <span className={styles.hint}>
          {t('import.fileSize', { size: formatNumber(Math.max(1, Math.round(file.size / 1024))) })}
          {' · '}
          <span className={styles.browse}>{t('import.change')}</span>
        </span>
      </span>
    </Content>
  );
}

function Invitation({ dragging }: { dragging: boolean }) {
  const { t } = useTranslation();
  const touch = useMediaQuery('(hover: none)');
  // A finger cannot drag a file onto the card
  const title = touch ? t('import.chooseFile') : t('import.dropTitle');

  return (
    <Content>
      <span className={styles.icon}>
        <UploadCloud size={22} aria-hidden="true" />
      </span>
      <span className={styles.text}>
        <strong>{dragging ? t('import.dropNow') : title}</strong>
        {!touch && (
          <span className={styles.hint}>
            {t('import.dropOr')} <span className={styles.browse}>{t('import.browse')}</span>
          </span>
        )}
      </span>
    </Content>
  );
}

// A card that opens the file chooser on a click; onFile(file) gets the chosen one. A file can be dragged onto it too,
// but the dialog around it takes the drop, because it also reads a file that misses the card.
// file: { name, size } of the last file; good: its rows could be read.
// dragging: a file is over the card; onDragging(true or false) is called when one comes or leaves.
// The real <input type="file"> is hidden from view, but still reachable with the keyboard and screen readers.
interface CsvDropZoneProps {
  id: string;
  describedBy: string;
  file: CsvFile | null;
  good: boolean;
  disabled: boolean;
  dragging: boolean;
  onDragging: (dragging: boolean) => void;
  onFile: (file: File | undefined) => void;
}

export default function CsvDropZone({ id, describedBy, file, good, disabled, dragging, onDragging, onFile }: CsvDropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleChoose(event: ChangeEvent<HTMLInputElement>) {
    // A file input always has its list of files
    onFile(event.target.files![0]);
    event.target.value = ''; // the same file can be chosen again
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target !== inputRef.current && !disabled) inputRef.current!.click();
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!disabled) onDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    // What the pointer moves to is an element of the page, or nothing
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onDragging(false);
  }

  return (
    <div
      className={`${styles.zone} ${dragging ? styles.dragging : ''} ${good ? styles.good : ''}`}
      onClick={handleClick}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      aria-disabled={disabled || undefined}
    >
      <SrOnly
        as="input"
        ref={inputRef}
        id={id}
        type="file"
        accept=".csv,text/csv"
        onChange={handleChoose}
        disabled={disabled}
        aria-describedby={describedBy}
        data-autofocus
      />
      <AnimatePresence mode="wait" initial={false}>
        {file && !dragging ? <ChosenFile key="file" file={file} /> : <Invitation key="empty" dragging={dragging} />}
      </AnimatePresence>
    </div>
  );
}
