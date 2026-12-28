import { useTranslation } from 'react-i18next';
import { announce } from '../../api/admin.ts';
import { useFields } from '../../hooks/useFields.ts';
import { useRequest } from '../../hooks/useRequest.ts';
import AccountDialog from '../../components/AccountDialog/AccountDialog.tsx';
import TextArea from '../../components/TextField/TextArea.tsx';
import TextField from '../../components/TextField/TextField.tsx';

// As the server has it (server/src/modules/admin/adminSchema.ts)
const MAX_TITLE = 60;
const MAX_TEXT = 240;

interface AnnouncementDialogProps {
  people: number; // who it would reach
  onSent: (message: string) => void;
  onClose: () => void;
}

// A message to everybody who has an account. It arrives among their notifications.
export default function AnnouncementDialog({ people, onSent, onClose }: AnnouncementDialogProps) {
  const { t } = useTranslation();
  const [{ title, text }, change] = useFields(() => ({ title: '', text: '' }));
  const { busy, error, run } = useRequest({ leaves: true });
  const problems = {
    title: title.trim() ? undefined : t('admin.message.needsTitle'),
    text: text.trim() ? undefined : t('admin.message.needsText'),
  };

  function send() {
    void run(async () => {
      await announce({ title, text });
      onSent(t('admin.message.sent'));
    });
  }

  return (
    <AccountDialog
      title={t('admin.message.title')}
      busy={busy}
      error={error}
      problems={problems}
      submitLabel={busy ? t('admin.message.sending') : t('admin.message.send', { count: people })}
      onSubmit={send}
      onClose={onClose}
    >
      <TextField
        name="title"
        label={t('admin.message.subject')}
        placeholder={t('admin.message.subjectHint')}
        maxLength={MAX_TITLE}
        autoComplete="off"
        value={title}
        onChange={(event) => change({ title: event.target.value })}
      />
      <TextArea
        name="text"
        label={t('admin.message.text')}
        placeholder={t('admin.message.textHint')}
        rows={4}
        maxLength={MAX_TEXT}
        value={text}
        onChange={(event) => change({ text: event.target.value })}
      />
    </AccountDialog>
  );
}
