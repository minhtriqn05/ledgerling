import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/axios.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDate } from '../../utils/format.js';
import Amount from '../Amount/Amount.jsx';
import Button from '../Button/Button.jsx';
import DialogActions from '../Dialog/DialogActions.jsx';
import ErrorState from '../ErrorState/ErrorState.jsx';
import IconButton from '../IconButton/IconButton.jsx';
import LoadingState from '../LoadingState/LoadingState.jsx';
import Modal from '../Modal/Modal.jsx';
import styles from './MoneyHistoryDialog.module.css';

// One line: what happened, the day with the account and the note, and the amount. Without a deleteLabel it has no button.
function Entry({ entry, kind, amount, tone, deleteLabel, locked, onDelete }) {
  return (
    <li className={styles.row}>
      <div className={styles.main}>
        <span className={styles.kind}>{kind}</span>
        <span className={styles.meta}>{[formatDate(entry.date), entry.wallet?.name, entry.note].filter(Boolean).join(' · ')}</span>
      </div>
      <Amount tone={tone} vivid>
        {amount}
      </Amount>
      {deleteLabel && <IconButton needsNetwork icon="trash" size={16} danger label={deleteLabel} disabled={locked} onClick={onDelete} />}
    </li>
  );
}

// How the money of a savings goal or of a debt moved, the newest entry first, with a delete button for one made by mistake.
// state: what useLoad gives for the goal or the debt; summary and entries are needed once its data is there.
// describe(entry) gives what its line says: { kind, amount, tone, deleteLabel }, with tone 'income' or 'expense'.
// onDelete(entry) deletes one; when it throws, the dialog shows the error and keeps the entry.
export default function MoneyHistoryDialog({ title, state, loadingText, summary, entries, emptyText, describe, onDelete, onClose }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(entry) {
    setDeleting(true);
    try {
      await onDelete(entry);
    } catch (err) {
      // e.g. "Deleting this deposit would make the saved amount negative"
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  function renderBody() {
    if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
    if (!state.data) return <LoadingState>{loadingText}</LoadingState>;

    return (
      <>
        <p className={styles.summary}>{summary}</p>
        {entries.length === 0 ? (
          <p className={styles.empty}>{emptyText}</p>
        ) : (
          <ul className={styles.list}>
            {entries.map((entry) => (
              <Entry key={entry._id} entry={entry} {...describe(entry)} locked={deleting} onDelete={() => handleDelete(entry)} />
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <Modal title={title} onClose={onClose} busy={deleting}>
      <div className={styles.body}>
        {renderBody()}
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={deleting} data-autofocus>
            {t('common.done')}
          </Button>
        </DialogActions>
      </div>
    </Modal>
  );
}
