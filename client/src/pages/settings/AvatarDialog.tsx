import { useRef, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '../../api/types.ts';
import { ACCEPTED_TYPES } from '../../utils/avatarImage.ts';
import Avatar from '../../components/Avatar/Avatar.tsx';
import Button from '../../components/Button/Button.tsx';
import DialogActions from '../../components/Dialog/DialogActions.tsx';
import FieldProblem from '../../components/Form/FieldProblem.tsx';
import Modal from '../../components/Modal/Modal.tsx';
import ModalBody from '../../components/Modal/ModalBody.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import AvatarChoices from './AvatarChoices.tsx';
import CropBox from './CropBox.tsx';
import { useAvatar } from './useAvatar.ts';
import styles from './AvatarDialog.module.css';

// "Your picture": what is picked in a big circle, the ready-made ones in four groups below, and a photo from the device that is dragged
// and zoomed in that circle first
export default function AvatarDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const { t } = useTranslation();
  const { picked, file, crop, busy, error, choose, openFile, save, remove } = useAvatar(user, onClose);
  const fileInput = useRef<HTMLInputElement>(null);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    // The same file can be picked twice in a row
    event.target.value = '';
    if (chosen) openFile(chosen);
  }

  return (
    <Modal title={t('avatar.title')} onClose={onClose} busy={busy}>
      <ModalBody>
        <div className={styles.picked}>
          {file ? (
            <CropBox crop={crop} disabled={busy} />
          ) : (
            <div className={styles.big}>
              <Avatar name={user.name} avatar={picked} size="fill" />
            </div>
          )}
        </div>
        <AvatarChoices name={user.name} picked={file ? null : picked} disabled={busy} onChoose={choose} />
        {user.avatar && (
          <Button needsNetwork variant="secondary" size="sm" className={styles.remove} onClick={remove} disabled={busy}>
            {t('avatar.remove')}
          </Button>
        )}
        {error && <FieldProblem fieldId="avatar">{error}</FieldProblem>}
      </ModalBody>
      <DialogActions>
        <Button needsNetwork variant="secondary" icon="upload" onClick={() => fileInput.current!.click()} disabled={busy}>
          {t('avatar.upload')}
        </Button>
        <Button needsNetwork onClick={save} disabled={busy || Boolean(file && !crop.photo)}>
          {busy ? t('common.saving') : t('avatar.usePhoto')}
        </Button>
        {/* The real input is hidden: the button opens it. It stays in the page for tests and screen readers. */}
        <SrOnly
          as="input"
          ref={fileInput}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          data-testid="avatar-file"
          aria-label={t('avatar.upload')}
          tabIndex={-1}
          onChange={handleFile}
        />
      </DialogActions>
    </Modal>
  );
}
