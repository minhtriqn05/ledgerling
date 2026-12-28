import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { i18n as I18n, TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { Insight, MonthlyReport } from '../../api/types.ts';
import { insightsOf } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { formatDayMonth, formatNumber, formatVnd } from '../../utils/format.ts';
import { formatMonth, fromDateInput } from '../../utils/vnDate.ts';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import Icon from '../../components/Icon.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import lineStyles from '../../components/TransactionLine/TransactionLine.module.css';
import CardNote from '../dashboard/CardNote.tsx';

// The picture of each kind of tip, and the word for how it is meant: a screen reader says it, the picture only shows what it is about
const PICTURES: Record<Insight['type'], string> = {
  'category-up': 'shopping-basket',
  'category-down': 'sprout',
  'budget-forecast': 'percent',
  'no-spend-days': 'calendar',
  'savings-rate': 'piggy-bank',
  'largest-expense': 'receipt',
};
const WORDS: Record<Insight['severity'], string> = { warning: 'insights.warning', success: 'insights.goodNews', info: 'insights.info' };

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

function Row({ picture, to, children }: { picture: string; to: string; children: ReactNode }) {
  return (
    <li>
      <Link to={to} className={lineStyles.line}>
        <CategoryMark category={{ name: '', icon: picture }} size={44} />
        <span className={lineStyles.words}>{children}</span>
        <Icon name="chevronRight" size={18} />
      </Link>
    </li>
  );
}

// What is worth knowing about a month: up to 6 tips that the API builds from simple rules (GET /api/insights), and the tags that cost
// the most. report: undefined while it loads.
export default function WorthKnowing({ month, report }: { month: string; report?: MonthlyReport }) {
  const { t, i18n } = useTranslation();
  const { data, loading, error, reload } = useAnswer(insightsOf(month));
  const tags = report?.topTags ?? [];

  function renderTips() {
    if (loading) return <LoadingState skeleton="rows" count={5} height="60px">{t('insights.loading')}</LoadingState>;
    if (error) return <CardNote text={t('insights.failed')} onRetry={reload} />;
    // Not loading and no error: the answer is there
    if (data!.insights.length === 0) return <CardNote text={t('insights.empty', { month: formatMonth(month) })} />;
    return (
      <ul className={lineStyles.list}>
        {data!.insights.map((insight) => (
          <Row key={`${insight.type}-${insight.message}`} picture={PICTURES[insight.type]} to={insight.link}>
            <span>
              <SrOnly>{t(WORDS[insight.severity])}: </SrOnly>
              {insightText(insight, t, i18n)}
            </span>
          </Row>
        ))}
      </ul>
    );
  }

  return (
    <>
      <SideSection title={t('insights.title')}>{renderTips()}</SideSection>
      {tags.length > 0 && (
        <SideSection title={t('reports.topTags')}>
          <ul className={lineStyles.list}>
            {tags.map(({ tag, total, count }) => (
              <Row key={tag} picture="tag" to={`/transactions?month=${month}&tag=${encodeURIComponent(tag)}`}>
                <b>#{tag}</b>
                <small className={lineStyles.about}>
                  {t('transactions.count', { count })}, {formatVnd(total)}
                </small>
              </Row>
            ))}
          </ul>
        </SideSection>
      )}
    </>
  );
}
