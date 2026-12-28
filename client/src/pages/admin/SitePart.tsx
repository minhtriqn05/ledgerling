import { useRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { openRegistration, refreshDemo } from '../../api/admin.ts';
import type { AdminSite } from '../../api/types.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { patch } from '../../data/patch.ts';
import { adminSite } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { NEAR, useOnScreen } from '../../hooks/useOnScreen.ts';
import { useQuickChange } from '../../hooks/useQuickChange.ts';
import { useRequest } from '../../hooks/useRequest.ts';
import { formatNumber, formatPercent } from '../../utils/format.ts';
import Button from '../../components/Button/Button.tsx';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import ProgressBar from '../../components/ProgressBar/ProgressBar.tsx';
import { WaitingText } from '../../components/Skeleton/Skeleton.tsx';
import Switch from '../../components/Switch/Switch.tsx';
import styles from './SitePart.module.css';

// "Refresh" of the demo: it is made again from its plan, a moment after the answer
function RefreshDemo() {
  const { t } = useTranslation();
  const toast = useToast();
  const { busy, run } = useRequest();
  async function refresh() {
    await refreshDemo();
    toast.success(t('admin.site.demoDone'));
  }
  return (
    <Button needsNetwork variant="secondary" size="sm" icon="repeat" disabled={busy} onClick={() => run(refresh, toast.error)}>
      {t('admin.site.refresh')}
    </Button>
  );
}

interface WholeSiteProps {
  site: AdminSite | null;
  place: RefObject<HTMLDivElement | null>;
  onMessage: () => void;
}

// What an admin does for everybody at once. While the settings load, only the switch is missing.
function WholeSite({ site, place, onMessage }: WholeSiteProps) {
  const { t } = useTranslation();
  const quickChange = useQuickChange();
  const setOpen = (registrationOpen: boolean) =>
    quickChange(
      () => patch<AdminSite>(adminSite.key, (before) => ({ ...before, registrationOpen })),
      () => openRegistration(registrationOpen)
    );
  const isFullDay = site?.announcementsLeft === 0;

  return (
    <SideSection title={t('admin.site.title')}>
      <div ref={place}>
        <ControlList>
          <ControlRow nameId="admin-open" name={t('admin.site.open')} text={t('admin.site.openText')}>
            {site && <Switch checked={site.registrationOpen} aria-labelledby="admin-open" onChange={setOpen} />}
          </ControlRow>
          <ControlRow name={t('admin.message.title')} text={t(isFullDay ? 'errors.ANNOUNCEMENT_LIMIT' : 'admin.site.messageText')}>
            <Button needsNetwork variant="secondary" size="sm" icon="edit" disabled={!site || isFullDay} onClick={onMessage}>
              {t('admin.message.write')}
            </Button>
          </ControlRow>
          <ControlRow name={t('admin.site.demo')} text={t('admin.site.demoText')}>
            <RefreshDemo />
          </ControlRow>
        </ControlList>
      </div>
    </SideSection>
  );
}

const MEGABYTE = 1_000_000;
const megabytes = (bytes: number) => formatNumber(Math.round(bytes / MEGABYTE));

function Storage({ storage }: { storage?: AdminSite['storage'] }) {
  const { t } = useTranslation();
  const title = t('admin.storage.title');
  return (
    <SideSection title={title} text={t('admin.storage.text')}>
      <div className={styles.storage}>
        <strong>{storage ? formatPercent(storage.percent) : <WaitingText />}</strong>
        <ProgressBar percent={Math.min(storage?.percent ?? 0, 100)} tone={storage?.full ? 'expense' : 'income'} aria-label={title} />
        <small>{storage ? t('admin.storage.used', { used: megabytes(storage.used), limit: megabytes(storage.limit) }) : <WaitingText />}</small>
      </div>
    </SideSection>
  );
}

// The site as a whole: its settings, and the room that is left in the database. It is below the accounts, so it asks when it is near.
export default function SitePart({ onMessage }: { onMessage: () => void }) {
  const place = useRef<HTMLDivElement>(null);
  const { data, error, reload } = useAnswer(adminSite, { enabled: useOnScreen(place, NEAR) });
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <WholeSite site={data} place={place} onMessage={onMessage} />
      <Storage storage={data?.storage} />
    </>
  );
}
