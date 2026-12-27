import { Link } from 'react-router-dom';
import type { i18n as I18n, TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { Insight } from '../../api/types.ts';
import { insightsOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatDayMonth, formatNumber, formatVnd } from '../../utils/format.ts';
import { formatMonth, formatMonthTitle, fromDateInput } from '../../utils/vnDate.ts';
import CollapsibleCard from '../../components/CollapsibleCard/CollapsibleCard.tsx';
import Button from '../../components/Button/Button.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import Icon, { type IconName } from '../../components/Icon.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import CardNote from '../dashboard/CardNote.tsx';
import styles from './InsightsCard.module.css';

// Icon and word for each severity. The word is read by screen readers, so color is never the only signal.
const SEVERITY: Record<Insight['severity'], { icon: IconName; wordKey: string }> = {
  warning: { icon: 'alert', wordKey: 'insights.warning' },
  success: { icon: 'check', wordKey: 'insights.goodNews' },
  info: { icon: 'info', wordKey: 'insights.info' },
};

// The params of an insight that hold money, in the text of the user's language
const MONEY_PARAMS = ['amount', 'spent', 'budget', 'projected'];

// The sentence of one insight in the user's language, built from its code and params.
// Without a known code the English message of the API is shown.
function insightText(insight: Insight, t: TFunction, i18n: I18n) {
  const key = `insights.codes.${insight.code}`;
  // The params go along: a key with a count exists as key_one / key_other
  if (!insight.code || !i18n.exists(key, insight.params)) return insight.message;
  // Each code has its params: the money and the rates are numbers, the month and the day are text
  const values: Record<string, string | number> = { ...insight.params };
  MONEY_PARAMS.forEach((name) => {
    if (values[name] !== undefined) values[name] = formatVnd(values[name] as number);
  });
  // A percentage can have a decimal, which is written differently per language
  if (values.percent !== undefined) values.percent = formatNumber(values.percent as number);
  if (values.rate !== undefined) values.rate = formatNumber(values.rate as number);
  if (values.month) values.month = formatMonth(values.month as string);
  if (values.day) values.day = formatDayMonth(fromDateInput(values.day as string));
  return t(key, values);
}

// "Insights" card: up to 6 tips about a month, built by the API from simple rules (GET /api/insights).
// Used on the Dashboard and on the Monthly tab of Reports. Four states: loading, error, no insights, the list.
// cardId: each page remembers on its own whether the card is folded.
export default function InsightsCard({ month, cardId = 'dashboard.insights' }: { month: string; cardId?: string }) {
  const { t, i18n } = useTranslation();
  const { data, loading, error, reload } = useAnswer(insightsOf(month));

  function renderBody() {
    if (loading) return <LoadingState skeleton="rows" count={5} height="68px">{t('insights.loading')}</LoadingState>;
    if (error) {
      return (
        <CardNote text={t('insights.failed')}>
          <Button variant="secondary" onClick={reload}>
            {t('common.tryAgain')}
          </Button>
        </CardNote>
      );
    }
    // Not loading and no error: the answer is there
    if (data!.insights.length === 0) return <CardNote text={t('insights.empty', { month: formatMonth(month) })} />;

    return (
      <ul className={styles.list}>
        {data!.insights.map((insight) => {
          const severity = SEVERITY[insight.severity] ?? SEVERITY.info;
          return (
            <li key={`${insight.type}-${insight.message}`}>
              <Link to={insight.link} className={`${styles.item} ${styles[insight.severity]}`}>
                <span className={styles.tile}>
                  <Icon name={severity.icon} size={16} />
                </span>
                <span className={styles.message}>
                  <SrOnly>{t(severity.wordKey)}: </SrOnly>
                  {insightText(insight, t, i18n)}
                </span>
                <span className={styles.chevron}>
                  <Icon name="chevronRight" size={16} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <CollapsibleCard id={cardId} title={t('insights.title')} subtitle={formatMonthTitle(month)}>
      {renderBody()}
    </CollapsibleCard>
  );
}
