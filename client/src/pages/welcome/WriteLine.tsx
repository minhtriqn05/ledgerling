import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDrawnHere } from '../../hooks/useDrawnHere.ts';
import { formatDate, formatSignedVnd } from '../../utils/format.ts';
import { parseQuickAdd } from '../../utils/quickAdd.ts';
import { todayInput } from '../../utils/vnDate.ts';
import { defaultsIn } from './defaultNames.ts';
import scenes from './Scenes.module.css';
import styles from './WriteLine.module.css';

const EXAMPLES = ['example1', 'example2', 'example3', 'example4'] as const;

// A line of Quick add to try out. It is read by the reader of the app itself (utils/quickAdd.ts), with the categories a new account
// gets, and nothing leaves the device.
export default function WriteLine() {
  const { t, i18n } = useTranslation();
  const id = useId();
  const knowsToday = useDrawnHere();
  const [typed, setTyped] = useState<string | null>(null);
  // Until somebody types, the first example follows the language
  const line = typed ?? t('welcome.write.example1');
  const categories = defaultsIn(i18n.language);
  const { amount, categoryId, date, note } = parseQuickAdd(line, { categories, language: i18n.language });
  const category = categories.find(({ _id }) => _id === categoryId);

  const answers = [
    { name: t('common.amount'), value: amount ? formatSignedVnd(amount, category?.type ?? 'expense') : t('welcome.write.noAmount') },
    { name: t('common.category'), value: category?.name ?? t('welcome.write.noCategory') },
    { name: t('common.date'), value: knowsToday ? formatDate(date ?? todayInput()) : '…' },
    { name: t('common.note'), value: note || t('welcome.write.noNote') },
  ];

  return (
    <section id="try" className={styles.write} aria-labelledby="welcome-write">
      <h2 id="welcome-write" className={scenes.title}>
        {t('welcome.write.title')}
      </h2>
      <p id={`${id}-about`}>{t('welcome.write.text')}</p>
      <input
        type="text"
        className={styles.line}
        value={line}
        maxLength={80}
        autoComplete="off"
        spellCheck={false}
        aria-label={t('welcome.write.label')}
        aria-describedby={`${id}-about`}
        onChange={(event) => setTyped(event.target.value)}
      />
      <div className={styles.examples}>
        {EXAMPLES.map((example) => (
          <button key={example} type="button" onClick={() => setTyped(t(`welcome.write.${example}`))}>
            {t(`welcome.write.${example}`)}
          </button>
        ))}
      </div>
      <dl className={styles.answers} aria-live="polite">
        {answers.map(({ name, value }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
