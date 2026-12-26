import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Scene from '../../components/Scene/Scene.tsx';
import type { Daylight } from '../../utils/daylight.ts';
import { DAY_CARDS } from './DayCards.tsx';
import { LATE } from './pictures.ts';
import { useDayStory } from './useDayStory.ts';
import scenes from './Scenes.module.css';
import styles from './OneDay.module.css';

const MOMENTS: { name: keyof typeof DAY_CARDS; clock: string; light?: Daylight }[] = [
  { name: 'coffee', clock: '07:00', light: 'dawn' },
  { name: 'lunch', clock: '12:00', light: 'noon' },
  { name: 'fuel', clock: '17:00', light: 'dusk' },
  { name: 'tea', clock: '20:00', light: 'night' },
  { name: 'evening', clock: '23:00' },
];

// Five moments of a day, each with the light of its hour and with what the app has to say then. It plays by itself, once, while it
// is in the window; a click, a key or the mouse over it takes over (useDayStory.ts).
export default function OneDay() {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const { at, plays, choose, stage, tab } = useDayStory(ref, MOMENTS.length);
  const { name } = MOMENTS[at]!;
  const Card = DAY_CARDS[name];

  return (
    <section id="one-day" className={styles.day} aria-labelledby="welcome-day">
      <h2 id="welcome-day" className={scenes.title}>
        {t('welcome.oneDay.title')}
      </h2>
      <div ref={ref} {...stage}>
        <div id="welcome-moment" role="tabpanel" aria-labelledby={`moment-${name}`} className={styles.stage}>
          {MOMENTS.map((moment, index) => (
            <div key={moment.name} className={styles.light} data-shown={index === at || undefined}>
              {moment.light ? (
                <Scene panel lazy light={moment.light} />
              ) : (
                <img src={LATE} width="1080" height="1240" alt="" loading="lazy" decoding="async" className={styles.late} />
              )}
            </div>
          ))}
          <div key={name} className={styles.card}>
            <Card />
          </div>
        </div>

        <div role="tablist" aria-label={t('welcome.oneDay.moments')} className={styles.moments}>
          {MOMENTS.map((moment, index) => (
            <button
              key={moment.name}
              type="button"
              id={`moment-${moment.name}`}
              aria-controls="welcome-moment"
              className={styles.moment}
              data-state={index < at ? 'over' : index === at ? (plays ? 'plays' : 'over') : undefined}
              {...tab(index)}
              onClick={() => choose(index)}
            >
              <span className={styles.line} aria-hidden="true" />
              <time>{moment.clock}</time>
              <b>{t(`welcome.oneDay.${moment.name}.name`)}</b>
              <span className={styles.about}>{t(`welcome.oneDay.${moment.name}.text`)}</span>
            </button>
          ))}
        </div>
        {/* On a phone there is no room for five texts side by side: only that of the moment on the stage, under all of them */}
        <p className={styles.aboutNow} aria-hidden="true">
          <b>{t(`welcome.oneDay.${name}.name`)}.</b> {t(`welcome.oneDay.${name}.text`)}
        </p>
      </div>
      <p className={styles.note}>{t('welcome.oneDay.examples')}</p>
    </section>
  );
}
