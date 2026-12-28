import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { updateNotificationSettings } from '../../api/notifications.ts';
import { getErrorMessage } from '../../api/client.ts';
import type { Preferences } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { usePush } from '../../hooks/usePush.ts';
import { ENTRY_HOURS, isSwitchedOn, NOTIFICATION_SWITCHES, USUAL_ENTRY_HOUR, type NotificationSwitch } from '../../utils/notifications.ts';
import Button from '../../components/Button/Button.tsx';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import PushNote from '../../components/Push/PushNote.tsx';
import PushPreview from '../../components/Push/PushPreview.tsx';
import Select from '../../components/Select/Select.tsx';
import Switch from '../../components/Switch/Switch.tsx';
import styles from './NotificationsPart.module.css';

type Choices = Partial<Preferences['notifications']>;

// What was chosen, saved as soon as it is pressed. It shows at once; if the server refuses, it goes back.
function useChoices() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  // What was pressed and is being saved: { budget: false }
  const [pending, setPending] = useState<Choices>({});

  async function choose(change: Choices) {
    setPending((current) => ({ ...current, ...change }));
    try {
      updateUser(await updateNotificationSettings(change));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
    setPending((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !(key in change))));
  }

  return { choices: { ...user?.preferences?.notifications, ...pending }, choose };
}

// About which hour the app asks for what was forgotten. "About": the server may have to be woken up first.
function EntryHour({ value, onChange }: { value: number; onChange: (hour: number) => void }) {
  const { t } = useTranslation();
  return (
    <Select
      label={t('notifications.push.entryHour')}
      value={String(value)}
      options={ENTRY_HOURS.map((hour) => ({ value: String(hour), label: t('notifications.push.hour', { hour }) }))}
      onChange={(hour) => onChange(Number(hour))}
    />
  );
}

// One switch per kind of notification. A kind that is off is never created by the server.
export default function NotificationsPart() {
  const { t } = useTranslation();
  const id = useId();
  const push = usePush();
  const { choices, choose } = useChoices();

  function press(key: NotificationSwitch, checked: boolean) {
    // The first yes to a kind is the moment to ask the browser (it only asks after a press)
    if (checked && key !== 'quiet') push.ask();
    void choose({ [key]: checked });
  }

  return (
    <SideSection
      id="settings-notifications"
      title={t('notifications.push.title')}
      text={t('notifications.push.text')}
      actions={
        push.state !== 'blocked' && (
          <Button needsNetwork size="sm" variant="secondary" icon="bellRing" disabled={push.busy} onClick={push.test}>
            {t('notifications.push.test')}
          </Button>
        )
      }
    >
      <PushNote state={push.state} />
      <ControlList>
        {NOTIFICATION_SWITCHES.map((key) => (
          // A fund that is full needs no more words
          <ControlRow key={key} nameId={`${id}${key}`} name={t(`notifications.settings.${key}`)} text={key !== 'goals' && t(`notifications.settings.${key}Hint`)}>
            <div className={styles.choice}>
              {key === 'entries' && <EntryHour value={choices.entryHour ?? USUAL_ENTRY_HOUR} onChange={(entryHour) => choose({ entryHour } as Choices)} />}
              <Switch checked={isSwitchedOn(choices, key)} aria-labelledby={`${id}${key}`} onChange={(checked) => press(key, checked)} />
            </div>
          </ControlRow>
        ))}
      </ControlList>
      {push.example > 0 && <PushPreview key={push.example} count={push.example} onClose={push.closeExample} />}
    </SideSection>
  );
}
