import { useId, type ReactNode } from 'react';
import styles from './Coin.module.css';

// One L: the quarter of the coin at the top left of the 64 x 64 box, with a corner of the square hole cut out.
// It is mirrored along its diagonal, and it reaches a little past the axes, so the glass of two L overlaps at each seam.
const BODY_PATH = 'M31.7 20.2H23.2A3 3 0 0 0 20.2 23.2V31.7H3.302A28.7 28.7 0 0 1 31.7 3.302Z';
const RIM_PATH = 'M3.175 28.816A29 29 0 0 1 28.816 3.175'; // the light along its round edge
const HOLE_EDGE_PATH = 'M20.4 31V21.6A1.2 1.2 0 0 1 21.6 20.4H31'; // the raised edge around the hole of a real coin
const COIN_PATH = 'M2 32a30 30 0 1 0 60 0a30 30 0 1 0 -60 0ZM22 22H42V42H22Z'; // the whole coin, for the light that sweeps over it

// Two gold L and two jade L, each opposite its twin: income and expense in balance.
// The gold comes first, so the jade lies over it at all four seams and the mirror lines of the coin hold.
const PIECES = [
  { angle: 0, tone: 'gold' },
  { angle: 180, tone: 'gold' },
  { angle: 90, tone: 'jade' },
  { angle: 270, tone: 'jade' },
];

interface PlateProps {
  id: string;
  className?: string;
  flat?: boolean;
  children?: ReactNode;
}

// One flat picture of the coin. Three of them stacked give it its thickness. flat: only the plain shapes, for the middle one.
function Plate({ id, className, flat = false, children }: PlateProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      {PIECES.map(({ angle, tone }) => {
        const paint = flat ? `var(--logo-${tone}-edge)` : `url(#${id}-${tone})`;
        return (
          <g key={angle} transform={`rotate(${angle} 32 32)`}>
            <g className={styles.piece} data-piece={angle} data-tone={tone}>
              <path d={BODY_PATH} fill={paint} stroke={paint} strokeWidth="3.6" strokeLinejoin="round" />
              {!flat && (
                <>
                  <circle cx="16.5" cy="16.5" r="8.5" fill={`url(#${id}-shine)`} />
                  <path d={RIM_PATH} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="1.15" strokeLinecap="round" />
                  <path d={HOLE_EDGE_PATH} fill="none" stroke="var(--logo-light)" strokeOpacity="0.55" strokeWidth="0.8" strokeLinecap="round" />
                </>
              )}
            </g>
          </g>
        );
      })}
      {children}
    </svg>
  );
}

// The gold, the jade and the lights the plates are painted with, and the shape of the coin
function Paints({ id }: { id: string }) {
  return (
    <defs>
      {['gold', 'jade'].map((tone) => (
        <linearGradient key={tone} id={`${id}-${tone}`} gradientUnits="userSpaceOnUse" x1="8" y1="8" x2="23" y2="23">
          <stop offset="0" stopColor={`var(--logo-${tone}-tip)`} />
          <stop offset="0.55" stopColor={`var(--logo-${tone}-mid)`} />
          <stop offset="1" stopColor={`var(--logo-${tone}-base)`} />
        </linearGradient>
      ))}
      <linearGradient id={`${id}-rim`} gradientUnits="userSpaceOnUse" x1="3" y1="32" x2="32" y2="3">
        <stop offset="0" stopColor="var(--logo-light)" stopOpacity="0.15" />
        <stop offset="0.5" stopColor="var(--logo-light)" stopOpacity="0.95" />
        <stop offset="1" stopColor="var(--logo-light)" stopOpacity="0.15" />
      </linearGradient>
      <radialGradient id={`${id}-shine`}>
        <stop offset="0" stopColor="var(--logo-light)" stopOpacity="0.42" />
        <stop offset="1" stopColor="var(--logo-light)" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}-sheen`}>
        <stop offset="0" stopColor="var(--logo-light)" stopOpacity="0" />
        <stop offset="0.5" stopColor="var(--logo-light)" stopOpacity="0.75" />
        <stop offset="1" stopColor="var(--logo-light)" stopOpacity="0" />
      </linearGradient>
      <clipPath id={`${id}-coin`}>
        <path d={COIN_PATH} clipRule="evenodd" />
      </clipPath>
    </defs>
  );
}

// The coin of the logo, standing still: Logo.tsx moves it.
export default function Coin() {
  const id = useId();
  return (
    <>
      <span className={styles.glow} />
      <Plate id={id} className={styles.back} />
      <Plate id={id} className={styles.edge} flat />
      <Plate id={id} className={styles.front}>
        <Paints id={id} />
        <g clipPath={`url(#${id}-coin)`}>
          <g transform="rotate(24 32 32)">
            <rect className={styles.sheen} x="0" y="-16" width="16" height="96" fill={`url(#${id}-sheen)`} />
          </g>
        </g>
      </Plate>
    </>
  );
}
