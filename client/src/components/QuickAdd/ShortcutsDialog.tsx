import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import { filterCommands } from '../../utils/commands.ts';
import Button from '../Button/Button.tsx';
import DialogActions from '../Dialog/DialogActions.tsx';
import Modal from '../Modal/Modal.tsx';
import ModalBody from '../Modal/ModalBody.tsx';
import TextField from '../TextField/TextField.tsx';
import { shortcutGroups, type Shortcut } from './shortcutList.ts';
import styles from './ShortcutsDialog.module.css';

function Keys({ keys, then }: Pick<Shortcut, 'keys' | 'then'>) {
  const { t } = useTranslation();
  return keys.map((key, index) => (
    <Fragment key={key}>
      {index > 0 && <span className={styles.between}>{then ? t('shortcuts.then') : '/'}</span>}
      <kbd className={styles.key}>{key}</kbd>
    </Fragment>
  ));
}

// The list of keyboard shortcuts (opened with the ? key or the link in the footer), with a box that narrows it
export default function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  // A key finds its shortcut too: "f2", "g t"
  const groups = shortcutGroups(user, t)
    .map(({ name, shortcuts }) => ({ name, found: filterCommands(shortcuts.map((row) => ({ ...row, also: row.keys.join(' ') })), query) }))
    .filter(({ found }) => found.length > 0);

  return (
    <Modal title={t('shortcuts.title')} onClose={onClose}>
      <TextField
        label={t('shortcuts.find')}
        hideLabel
        type="search"
        autoComplete="off"
        placeholder={t('shortcuts.find')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        data-autofocus
      />
      <ModalBody>
        {groups.map(({ name, found }) => (
          <section key={name} aria-labelledby={`shortcuts-${name}`}>
            <h3 id={`shortcuts-${name}`} className={styles.group}>
              {t(`shortcuts.groups.${name}`)}
            </h3>
            <dl className={styles.list}>
              {found.map(({ keys, label, then }) => (
                <div key={label} className={styles.row}>
                  <dt>
                    <Keys keys={keys} then={then} />
                  </dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p className={styles.note} role="status">
          {groups.length === 0 ? t('shortcuts.none') : t('shortcuts.note')}
        </p>
      </ModalBody>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      </DialogActions>
    </Modal>
  );
}
