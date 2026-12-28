import { useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '../../hooks/useMediaQuery.ts';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './FileDropZone.module.css';

const RECEIPT = { name: '', icon: 'receipt' };
// The id of the words below the zone that say what kind of file it takes
export const FILE_HINT = 'file-hint';

interface FileInputProps {
  accept: string;
  disabled: boolean;
  onFile: (file: File | undefined) => void;
}

// The real <input type="file"> around what opens it (children): hidden from view, but still reachable with the keyboard and screen
// readers. onFile(file) gets the chosen one.
function FileInput({ accept, disabled, onFile, className, children }: FileInputProps & { className?: string; children: ReactNode }) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleChoose(event: ChangeEvent<HTMLInputElement>) {
    // A file input always has its list of files
    onFile(event.target.files![0]);
    event.target.value = ''; // the same file can be chosen again
  }

  return (
    <label className={className} aria-disabled={disabled || undefined}>
      <SrOnly
        as="input"
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChoose}
        disabled={disabled}
        aria-describedby={FILE_HINT}
        data-autofocus
      />
      {children}
    </label>
  );
}

// The file whose content is on the screen, and the way to another one. text: what was found in it.
export function ChosenFile({ name, text, ...input }: FileInputProps & { name: string; text: string }) {
  const { t } = useTranslation();
  return (
    <div className={styles.chosen}>
      <CategoryMark category={RECEIPT} size={48} />
      <div className={styles.words}>
        <b>{name}</b>
        <small role="status">{text}</small>
      </div>
      <FileInput className={styles.change} {...input}>
        {t('import.change')}
      </FileInput>
    </div>
  );
}

// For what stands around the card: it takes the drop too, so a file that misses the card is read and not opened by the browser, which
// would leave the app. area: the props of that element. dragging and onDragging go to the card.
export function useFileDrop({ disabled, onFile }: Pick<FileInputProps, 'disabled' | 'onFile'>) {
  const [dragging, setDragging] = useState(false);
  const area = {
    onDragOver: (event: DragEvent) => event.preventDefault(),
    onDrop(event: DragEvent) {
      event.preventDefault();
      setDragging(false);
      if (!disabled) onFile(event.dataTransfer.files[0]);
    },
  };
  return { area, dragging, onDragging: setDragging };
}

// A large card that opens the file chooser. A file can be dragged onto it too (useFileDrop).
// dragging: a file is over the card; onDragging(true or false) is called when one comes or leaves.
interface FileDropZoneProps extends FileInputProps {
  title: string;
  dragging: boolean;
  onDragging: (dragging: boolean) => void;
}

export default function FileDropZone({ title, dragging, onDragging, ...input }: FileDropZoneProps) {
  const { t } = useTranslation();
  const touch = useMediaQuery('(hover: none)');

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    // What the pointer moves to is an element of the page, or nothing
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onDragging(false);
  }

  return (
    <div onDragOver={() => !input.disabled && onDragging(true)} onDragLeave={handleDragLeave}>
      <FileInput className={`${styles.zone} ${dragging ? styles.dragging : ''}`} {...input}>
        <CategoryMark category={RECEIPT} size={84} />
        <b>{dragging ? t('import.dropNow') : title}</b>
        {/* A finger cannot drag a file onto the card */}
        <span>{touch ? t('import.nothingYet') : t('import.dropOr')}</span>
      </FileInput>
    </div>
  );
}
