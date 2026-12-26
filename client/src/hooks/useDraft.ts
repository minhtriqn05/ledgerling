import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../context/ToastContext.tsx';
import { dropDraft, formOpened, isFormOpen, keepDraft, markSent, readDraft } from '../utils/drafts.ts';
import { useFields } from './useFields.ts';

// Keeps what is typed into a form until it is saved or closed (utils/drafts.ts). value: what to keep, null while nobody has
// typed. A form that closes forgets it; one that goes because the session ended does not, for the time after the next login.
// saving: that of useSave.
export function useKeptDraft(name: string, value: object | null, saving: boolean) {
  useEffect(() => {
    if (value) keepDraft(name, value);
  }, [name, value]);
  useEffect(() => {
    if (!saving) return undefined;
    markSent(name, true);
    return () => markSent(name, false);
  }, [name, saving]);

  useEffect(() => {
    const closed = formOpened(name);
    return () => {
      closed();
      if (localStorage.getItem('token') && !isFormOpen(name)) dropDraft(name);
    };
  }, [name]);
}

// What was typed before the page was loaded again, or null
export function useFoundDraft<Value>(name: string) {
  const [found] = useState(() => (isFormOpen(name) ? null : readDraft<Value>(name)));
  return found;
}

// Says once that something was found, with a way to an empty form
export function useRestoredNote(found: unknown, startAgain: () => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const said = useRef(false);

  const say = useEffectEvent(() => {
    if (!found || said.current) return;
    said.current = true;
    toast.success(t('form.restored'), { action: { label: t('form.startAgain'), onClick: startAgain } });
  });
  useEffect(() => say(), []);
}

// useFields for a form whose words are worth keeping: const [fields, change] = useDraftFields('debt.new', () => startFields(), saving);
export function useDraftFields<Fields extends object>(name: string, startFields: () => Fields, saving: boolean) {
  const found = useFoundDraft<Fields>(name);
  const [fields, change] = useFields(() => ({ ...startFields(), ...found }));
  useRestoredNote(found, () => change(startFields()));
  const [start] = useState(fields);
  useKeptDraft(name, found || fields !== start ? fields : null, saving);
  return [fields, change] as const;
}
