import { useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { FileSpreadsheet, UploadCloud } from 'lucide-react';
import { formatNumber } from '../../utils/format.js';
import { EASE_OUT } from '../../components/Motion/ease.js';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import styles from './CsvDropZone.module.css';

// The invitation and the chosen file take each other's place
const SWAP = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.18, ease: EASE_OUT },
};

function ChosenFile({ file }) {
  const { t } = useTranslation();
  return (
    <motion.div className={styles.content} {...SWAP}>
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
    </motion.div>
  );
}

function Invitation({ dragging }) {
  const { t } = useTranslation();
  return (
    <motion.div className={styles.content} {...SWAP}>
      <motion.span
        className={styles.icon}
        animate={dragging ? { y: -4, scale: 1.08 } : { y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
      >
        <UploadCloud size={22} aria-hidden="true" />
      </motion.span>
      <span className={styles.text}>
        <strong>{dragging ? t('import.dropNow') : t('import.dropTitle')}</strong>
        <span className={styles.hint}>
          {t('import.dropOr')} <span className={styles.browse}>{t('import.browse')}</span>
        </span>
      </span>
    </motion.div>
  );
}

// A card that opens the file chooser on a click; onFile(file) gets the chosen one. A file can be dragged onto it too,
// but the dialog around it takes the drop, because it also reads a file that misses the card.
// file: { name, size } of the last file; good: its rows could be read.
// dragging: a file is over the card; onDragging(true or false) is called when one comes or leaves.
// The real <input type="file"> is hidden from view, but still reachable with the keyboard and screen readers.
export default function CsvDropZone({ id, describedBy, file, good, disabled, dragging, onDragging, onFile }) {
  const inputRef = useRef(null);

  function handleChoose(event) {
    onFile(event.target.files[0]);
    event.target.value = ''; // the same file can be chosen again
  }

  function handleClick(event) {
    if (event.target !== inputRef.current && !disabled) inputRef.current.click();
  }

  function handleDragOver(event) {
    event.preventDefault();
    if (!disabled) onDragging(true);
  }

  function handleDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) onDragging(false);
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
