import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../../utils/format.js';
import Amount from '../Amount/Amount.jsx';
import Button from '../Button/Button.jsx';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx';
import DialogActions from '../Dialog/DialogActions.jsx';
import ErrorState from '../ErrorState/ErrorState.jsx';
import IconButton from '../IconButton/IconButton.jsx';
import LoadingState from '../LoadingState/LoadingState.jsx';
import LongList from '../LongList/LongList.jsx';
import Modal from '../Modal/Modal.jsx';
import ModalBody from '../Modal/ModalBody.jsx';
import styles from './MoneyHistoryDialog.module.css';

const placeOf = ({ date, wallet, note }) => [formatDate(date), wallet?.name, note].filter(Boolean).join(' · ');

// One line: what happened, the day with the account and the note, and the amount. Without a deleteLabel it has no button.
function Entry({ entry, kind, amount, tone, deleteLabel, onDelete }) {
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
export default function MoneyHistoryDialog(props) {
  const { title, state, loadingText, summary, entries, emptyText, describe, question, onDelete, onClose } = props;
  const { t } = useTranslation();
  const [asked, setAsked] = useState(null); // the entry of the question
  const stopAsking = () => setAsked(null);

  function renderBody() {
    if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
    if (!state.data) return <LoadingState>{loadingText}</LoadingState>;

    return (
      <>
        <p className={styles.summary}>{summary}</p>
        {entries.length === 0 ? (
          <p className={styles.empty}>{emptyText}</p>
        ) : (
          <LongList items={entries}>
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
