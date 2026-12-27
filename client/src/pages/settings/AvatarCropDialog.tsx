import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_ZOOM, MIN_ZOOM } from '../../utils/avatarImage.ts';
import Alert from '../../components/Alert/Alert.tsx';
import Button from '../../components/Button/Button.tsx';
import DialogActions from '../../components/Dialog/DialogActions.tsx';
import Modal from '../../components/Modal/Modal.tsx';
import CropBox from './CropBox.tsx';
import { useAvatarCrop } from './useAvatarCrop.ts';
import styles from './AvatarCropDialog.module.css';

// Step 2 of "Upload photo": the picked file is shown in a square box, where it can be dragged and zoomed. "Use this photo"
// gives the finished picture to onSave(dataUrl); the dialog stays open and shows the error if the save fails.
interface AvatarCropDialogProps {
  file: File;
  onSave: (dataUrl: string) => Promise<void>;
  onClose: () => void;
}

export default function AvatarCropDialog({ file, onSave, onClose }: AvatarCropDialogProps) {
  const { t } = useTranslation();
  const zoomId = useId();
  const crop = useAvatarCrop(file, onSave);
  const locked = !crop.photo || crop.saving;

  return (
    <Modal title={t('avatar.cropTitle')} onClose={onClose} busy={crop.saving}>
      <p className={styles.help}>{t('avatar.cropHelp')}</p>

      <CropBox crop={crop} />

      <div className={styles.zoom}>
        <label htmlFor={zoomId}>{t('avatar.zoom')}</label>
        <input
          id={zoomId}
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step="0.01"
          value={crop.zoom}
          disabled={locked}
          onChange={(event) => crop.zoomTo(Number(event.target.value))}
        />
      </div>

      {crop.error && <Alert>{crop.error}</Alert>}

      <DialogActions>
        <Button variant="secondary" onClick={onClose} disabled={crop.saving}>
          {t('common.cancel')}
        </Button>
        <Button needsNetwork onClick={crop.save} disabled={locked}>
          {crop.saving ? t('common.saving') : t('avatar.usePhoto')}
        </Button>
      </DialogActions>
    </Modal>
  );
}
