import { useState, type ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import type { Wallet } from '../../api/types.ts';
import { formatDate } from '../../utils/format.ts';
import Amount from '../Amount/Amount.tsx';
import Button from '../Button/Button.tsx';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import ErrorState from '../ErrorState/ErrorState.tsx';
import IconButton from '../IconButton/IconButton.tsx';
import LoadingState from '../LoadingState/LoadingState.tsx';
import LongList from '../LongList/LongList.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';
import styles from './MoneyHistoryDialog.module.css';

// What an entry of a goal and one of a debt have in common
interface Movement {
  _id: string;
  date: string;
  wallet?: Pick<Wallet, 'name'>;
  note?: string;
}
// What its line says
interface Line {
  kind?: string;
  amount: string;
  tone: 'income' | 'expense';
  deleteLabel?: string | null;
}

const placeOf = ({ date, wallet, note }: Movement) => [formatDate(date), wallet?.name, note].filter(Boolean).join(' · ');

// One line: what happened, the day with the account and the note, and the amount. Without a deleteLabel it has no button.
function Entry({ entry, kind, amount, tone, deleteLabel, onDelete }: Line & { entry: Movement; onDelete: () => void }) {
  return (
    <li className={styles.row}>
      <div className={styles.main}>
        <span className={styles.kind}>{kind}</span>
        <span className={styles.meta}>{placeOf(entry)}</span>
      </div>
      <Amount tone={tone} vivid>
        {amount}
      </Amount>
      {deleteLabel && <IconButton needsNetwork icon="trash" size={16} danger label={deleteLabel} onClick={onDelete} />}
    </li>
  );
}

// How the money of a savings goal or of a debt moved, the newest entry first, with a delete button for one made by mistake.
// state: what useAnswer gives for the goal or the debt; summary and entries are needed once its data is there.
// describe(entry) gives what its line says: { kind, amount, tone, deleteLabel }, with tone 'income' or 'expense'.
// question: { title, text } of "Are you sure?" before one is deleted. onDelete(entry) deletes it. When it throws, a toast says
// why ("Deleting this deposit would make the saved amount negative") and the entry stays.
interface MoneyHistoryDialogProps<Kept extends Movement> {
  title: string;
  state: { data: unknown; error: string; reload: () => void };
  loadingText: ReactNode;
  summary: ReactNode;
  entries?: Kept[];
  emptyText?: ReactNode;
  describe: (entry: Kept) => Line;
  question: { title: string; text: ReactNode };
  onDelete: (entry: Kept) => Promise<unknown>;
  onClose: () => void;
}

export default function MoneyHistoryDialog<Kept extends Movement>(props: MoneyHistoryDialogProps<Kept>) {
  const { title, state, loadingText, summary, entries, emptyText, describe, question, onDelete, onClose } = props;
  const { t } = useTranslation();
  const [asked, setAsked] = useState<Kept | null>(null); // the entry of the question
  const stopAsking = () => setAsked(null);

  function renderBody() {
    if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
    if (!state.data) return <LoadingState>{loadingText}</LoadingState>;

    return (
      <>
        <p className={styles.summary}>{summary}</p>
        {entries!.length === 0 ? (
          <p className={styles.empty}>{emptyText}</p>
        ) : (
          <LongList items={entries!}>
            {(shown) => (
              <ul className={styles.list}>
                {shown.map((entry) => (
                  <Entry key={entry._id} entry={entry} {...describe(entry)} onDelete={() => setAsked(entry)} />
                ))}
              </ul>
            )}
          </LongList>
        )}
      </>
    );
  }

  return (
    <>
      <Modal title={title} onClose={onClose}>
        <ModalBody>{renderBody()}</ModalBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose} data-autofocus>
            {t('common.done')}
          </Button>
        </DialogActions>
      </Modal>
      <AnimatePresence>
        {asked && (
          <ConfirmDialog
            {...question}
            name={`${describe(asked).kind} ${describe(asked).amount}`}
            details={placeOf(asked)}
            action={() => onDelete(asked)}
            onDone={stopAsking}
            onClose={stopAsking}
          />
        )}
      </AnimatePresence>
    </>
  );
}
