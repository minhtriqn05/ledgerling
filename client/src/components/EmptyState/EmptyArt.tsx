import { useId } from 'react';
import styles from './EmptyArt.module.css';

// What the picture says: 'rise', nothing is here yet and it can begin; 'lost', something was looked for and not found;
// 'rest', all is done
export type EmptyArtName = 'rise' | 'lost' | 'rest';

// How high the coin stands over the terraces
const HEIGHT: Record<EmptyArtName, number> = { rise: 62, lost: 50, rest: 32 };

// The edges of the fields, from the far one to the near one, over a picture of 240 x 120
const FIELDS = [
  'M0 82C42 66 78 90 120 78S204 62 240 76V120H0Z',
  'M0 96C50 84 92 104 136 92S208 84 240 92V120H0Z',
  'M0 109C58 100 104 114 150 106S214 102 240 107V120H0Z',
];
const MIST = ['M38 44H150', 'M84 57H206', 'M22 70H128'];

// The picture of an empty list: the coin over the rice terraces, drawn in a few flat shapes and the colors of the theme
export default function EmptyArt({ art }: { art: EmptyArtName }) {
  const id = useId();
  const y = HEIGHT[art];
  return (
    <svg className={styles.art} viewBox="0 0 240 120" aria-hidden="true" data-art={art}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--logo-gold-tip)" />
          <stop offset="1" stopColor="var(--logo-gold-base)" />
        </linearGradient>
      </defs>
      <circle className={styles.light} cx="120" cy={y} r="42" />
      {/* Round outside, square inside */}
      <path
        className={styles.coin}
        fill={`url(#${id})`}
        fillRule="evenodd"
        d={`M96 ${y}a24 24 0 1 0 48 0a24 24 0 1 0 -48 0ZM112 ${y - 8}h16v16h-16Z`}
      />
      {art === 'lost' && MIST.map((line) => <path key={line} className={styles.mist} d={line} />)}
      {FIELDS.map((field) => (
        <path key={field} className={styles.field} d={field} />
      ))}
    </svg>
  );
}
