import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Legend from '../../components/Chart/Legend.tsx';
import Plot from '../../components/Chart/Plot.tsx';
import { formatCompact, formatVnd } from '../../utils/format.ts';
import { MONTH } from './example.ts';
import { defaultName } from './defaultNames.ts';
import { DAYS, MONTH_TOTAL, TOP, UP_TO, totalUpTo } from './fieldShapes.ts';
import { useRipening } from './useRipening.ts';
import ValleyPicture from './ValleyPicture.tsx';
import scenes from './Scenes.module.css';
import styles from './Fields.module.css';

const TICKS = [0, TOP / 3, (TOP / 3) * 2, TOP];
const NAMED_DAYS = [1, 8, 15, 22, 31];

// The edges of the rice fields straighten into a chart of the app while somebody scrolls. The chart is a real one: the mouse, a
// finger and the arrow keys read every day of it. Without the scroll (data-still) it is there from the start.
export default function Fields() {
  const { t, i18n } = useTranslation();
  const scene = useRef<HTMLElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  useRipening(scene, drawing);

  const bands = MONTH.map(({ category, text, color }) => ({
    key: color,
    name: category ? defaultName(category, i18n.language) : t(text!),
    color: `var(${color})`,
  }));
  const readings = Array.from({ length: DAYS }, (_, day) => ({
    title: t('welcome.fields.upTo', { day: `${day + 1}/12`, amount: formatVnd(totalUpTo(day)) }),
    // The upper band first, as they lie on each other
    rows: bands.map(({ name, color }, band) => ({ name, value: formatVnd(UP_TO[band]![day]!), color })).reverse(),
  }));

  return (
    <section ref={scene} id="chart" className={`${scenes.scene} ${styles.fields}`} aria-labelledby="welcome-fields">
      <div className={`${scenes.pinned} ${styles.pinned}`}>
        <div className={styles.valley}>
          <ValleyPicture hour="noon" />
        </div>
        <div className={styles.words}>
          <h2 id="welcome-fields" className={scenes.title}>
            {t('welcome.fields.title')}
          </h2>
          <p>{t('welcome.fields.text')}</p>
        </div>
        <Plot
          className={styles.plot}
          label={t('welcome.fields.label', { total: formatVnd(MONTH_TOTAL) })}
          readings={readings}
          names={readings.map((_, day) => (NAMED_DAYS.includes(day + 1) ? `${day + 1}/12` : ''))}
          ticks={TICKS}
          formatTick={formatCompact}
          start={DAYS - 1}
        >
          {(at) => (
            <>
              <svg ref={drawing} className={styles.bands} aria-hidden="true">
                {MONTH.map(({ terrace, color }) => (
                  <path key={color} style={{ '--field': `var(${terrace})`, '--data': `var(${color})` }} />
                ))}
              </svg>
              {at !== null && <i className={styles.cursor} style={{ left: `${((at + 0.5) / DAYS) * 100}%` }} />}
            </>
          )}
        </Plot>
        <div className={styles.legend}>
          <Legend items={bands} />
        </div>
      </div>
    </section>
  );
}
