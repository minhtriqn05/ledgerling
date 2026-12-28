import { useTranslation } from 'react-i18next';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import { formatPercent, formatSignedVnd, formatVnd } from '../../utils/format.ts';
import { AVAILABLE, CASH, DAY, FOOD, FUEL_BUDGET, LOAN, SPENT_TODAY } from './example.ts';
import { defaultName } from './defaultNames.ts';
import ExampleCard, { Amount, Line, Typed, Used } from './ExampleCard.tsx';

function Coffee() {
  const { t, i18n } = useTranslation();
  return (
    <ExampleCard title={t('welcome.oneDay.coffee.when')}>
      <Typed>{t('welcome.oneDay.coffee.line')}</Typed>
      <Line mark={<CategoryMark category={FOOD} size={34} />} end={formatSignedVnd(DAY.coffee, 'expense')}>
        {defaultName('Food', i18n.language)}
      </Line>
    </ExampleCard>
  );
}

function Lunch() {
  const { t } = useTranslation();
  return (
    <ExampleCard title={t('welcome.oneDay.lunch.wallet')}>
      <Amount>{formatVnd(CASH.actual)}</Amount>
      <Line end={formatSignedVnd(DAY.lunch, 'expense')}>{t('welcome.oneDay.lunch.name')}</Line>
      <Line end={formatVnd(CASH.saved)}>{t('welcome.oneDay.lunch.saved')}</Line>
      <Line end={<strong>{formatVnd(CASH.actual - CASH.saved)}</strong>}>{t('welcome.oneDay.evening.available')}</Line>
    </ExampleCard>
  );
}

function Fuel() {
  const { t } = useTranslation();
  const { limit, used } = FUEL_BUDGET;
  const percent = (used / limit) * 100;
  return (
    <ExampleCard title={t('welcome.oneDay.fuel.budget')}>
      <Amount>{formatVnd(used)}</Amount>
      <Used percent={percent} label={t('welcome.oneDay.fuel.budget')} color="var(--accent-sun)" />
      <Line end={t('welcome.cards.left', { amount: formatVnd(limit - used) })}>
        {t('welcome.cards.used', { percent: formatPercent(percent) })}
      </Line>
      <Line end="">{t('welcome.oneDay.fuel.added', { amount: formatVnd(DAY.fuel) })}</Line>
    </ExampleCard>
  );
}

function Tea() {
  const { t } = useTranslation();
  return (
    <ExampleCard title={t('welcome.cards.owes')}>
      <Amount>{formatVnd(LOAN.lent - LOAN.paid)}</Amount>
      <Used percent={(LOAN.paid / LOAN.lent) * 100} label={t('welcome.oneDay.tea.paid')} color="var(--color-income)" />
      <Line end={`${formatVnd(LOAN.paid)} / ${formatVnd(LOAN.lent)}`}>{t('welcome.oneDay.tea.paid')}</Line>
      <Line mark={<CategoryMark category={FOOD} size={34} />} end={formatSignedVnd(DAY.tea, 'expense')}>
        {t('welcome.oneDay.tea.name')}
      </Line>
    </ExampleCard>
  );
}

function Evening() {
  const { t } = useTranslation();
  return (
    <ExampleCard title={t('welcome.oneDay.evening.today')}>
      <Amount>{formatVnd(SPENT_TODAY)}</Amount>
      {(['coffee', 'lunch', 'fuel', 'tea'] as const).map((name) => (
        <Line key={name} end={formatVnd(DAY[name])}>
          {t(`welcome.oneDay.${name}.name`)}
        </Line>
      ))}
      <Line end={<strong>{formatVnd(AVAILABLE)}</strong>}>{t('welcome.oneDay.evening.available')}</Line>
    </ExampleCard>
  );
}

// What the app says at each moment of the day (OneDay.tsx)
export const DAY_CARDS = { coffee: Coffee, lunch: Lunch, fuel: Fuel, tea: Tea, evening: Evening };
