import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AdminLogEntry } from '../../api/types.ts';
import { adminLogOn } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { NEAR, useOnScreen } from '../../hooks/useOnScreen.ts';
import { formatDayMonth } from '../../utils/format.ts';
import { nearDay } from '../../utils/nearDay.ts';
import { toDateInput } from '../../utils/vnDate.ts';
import Changing from '../../components/Changing/Changing.tsx';
import ControlList, { ControlRow } from '../../components/ControlList/ControlList.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import Hint from '../../components/Form/Hint.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import Pager from '../../components/Pager/Pager.tsx';

// "Yesterday, Minh Tri": when it was, and which admin did it
function LogRow({ entry: { action, person, admin, createdAt } }: { entry: AdminLogEntry }) {
  const { t } = useTranslation();
  const day = nearDay(toDateInput(createdAt), t) ?? formatDayMonth(createdAt);
  return <ControlRow name={t(`admin.log.${action}`, { person })} text={`${day}, ${admin}`} />;
}

function Entries({ enabled }: { enabled: boolean }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, changing, error, reload } = useAnswer(adminLogOn(page), { enabled, keepPrevious: true });
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <LoadingState skeleton="rows" count={3} height="76px">{t('admin.log.loading')}</LoadingState>;
  if (data.entries.length === 0) return <Hint>{t('admin.log.empty')}</Hint>;
  return (
    <>
      <Changing busy={changing}>
        <ControlList>
          {data.entries.map((entry) => (
            <LogRow key={entry._id} entry={entry} />
          ))}
        </ControlList>
      </Changing>
      <Pager meta={data.meta} onPage={setPage} countKey="admin.log.count" />
    </>
  );
}

// What admins did, with whom and when. Nobody can change it here. It is the last thing on the page and asks when it is near.
export default function LogPart() {
  const { t } = useTranslation();
  const place = useRef<HTMLDivElement>(null);
  const near = useOnScreen(place, NEAR);
  return (
    <SideSection title={t('admin.log.title')} text={t('admin.log.text')}>
      <div ref={place}>
        <Entries enabled={near} />
      </div>
    </SideSection>
  );
}
