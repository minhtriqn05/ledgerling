import { useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.jsx';
import { ACCEPTED_TYPES } from '../../utils/avatarImage.js';
import Alert from '../../components/Alert/Alert.jsx';
import Avatar from '../../components/Avatar/Avatar.jsx';
import Button from '../../components/Button/Button.jsx';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import AvatarChoices from './AvatarChoices.jsx';
import AvatarCropDialog from './AvatarCropDialog.jsx';
import { useAvatar } from './useAvatar.js';
import styles from './AvatarPicker.module.css';

// "Your avatar" in Settings > Profile: a big preview, Upload photo and Remove, and the ready-made avatars below.
// The shared demo account keeps its one fixed avatar (the API answers 403), so it only gets the preview here.
export default function AvatarPicker() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { shown, busy, error, choose, remove, file, openFile, closeFile, savePhoto } = useAvatar();
  const fileInput = useRef(null);

  function handleFile(event) {
    const picked = event.target.files?.[0];
    // The same file can be picked twice in a row
    event.target.value = '';
    if (picked) openFile(picked);
  }

  return (
    <div className={styles.picker}>
      <div className={styles.top}>
        <Avatar name={user.name} avatar={shown} size="xl" />
        <div className={styles.topText}>
          <h3 className={styles.title}>{t('avatar.title')}</h3>
          <p className={styles.text}>{user.isDemo ? t('avatar.demoText') : t('avatar.text')}</p>
          {!user.isDemo && (
            <div className={styles.buttons}>
              <Button needsNetwork variant="secondary" icon="upload" onClick={() => fileInput.current.click()} disabled={busy}>
                {t('avatar.upload')}
              </Button>
              <Button needsNetwork variant="secondary" onClick={remove} disabled={busy || !user.avatar}>
                {t('avatar.remove')}
              </Button>
              {/* The real input is hidden: the Upload photo button opens it. It stays in the page for tests and screen readers. */}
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
            </div>
          )}
        </div>
      </div>

      {error && <Alert>{error}</Alert>}

      {!user.isDemo && <AvatarChoices avatar={shown} disabled={busy} onChoose={choose} />}

      <AnimatePresence>
        {file && <AvatarCropDialog key="crop" file={file} onSave={savePhoto} onClose={closeFile} />}
      </AnimatePresence>
    </div>
  );
}
