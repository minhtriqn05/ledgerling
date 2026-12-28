import { AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';
import Button from '../components/Button/Button.tsx';
import MessageDialog from '../components/MessageDialog/MessageDialog.tsx';

interface UnsavedQuestionProps {
  isAsking: boolean;
  onStay: () => void;
  onLeave: () => void;
}

// "You have unsaved changes": the question of UnsavedChangesGuard, in a file of its own. The guard stands around the whole app,
// and the first download does not wait for the code of a dialog.
export default function UnsavedQuestion({ isAsking, onStay, onLeave }: UnsavedQuestionProps) {
  const { t } = useTranslation();
  return (
    <AnimatePresence>
      {isAsking && (
        <MessageDialog key="unsaved" title={t('unsaved.title')} text={t('unsaved.text')} onClose={onStay}>
          <Button variant="secondary" onClick={onStay} data-autofocus>
            {t('unsaved.stay')}
          </Button>
          <Button variant="danger" onClick={onLeave}>
            {t('unsaved.leave')}
          </Button>
        </MessageDialog>
      )}
    </AnimatePresence>
  );
}
