// The shapes of the charts (components/Chart), as the d of an SVG <path>. Nothing here measures the page: a line lives in a
// box of 100 by 100 that is stretched over its chart, the ring in one of 100 by 100 that keeps its shape.

interface Point {
  x: number;
  y: number;
}
const round = (number: number) => Math.round(number * 100) / 100;

// How steep the line is at each point. A curve through the points must not rise above the highest or fall below the lowest
// of two neighbours: a day without spending would look like money that came back. So a peak and a valley are flat, and
// elsewhere the slope is held back (the monotone curve of Fritsch and Carlson).
function slopes(points: Point[]) {
  const steps = points.slice(1).map((point, index) => (point.y - points[index]!.y) / (point.x - points[index]!.x));
  return points.map((_, index) => {
    const before = steps[index - 1] ?? steps[index]!;
    const after = steps[index] ?? before;
    if (before * after <= 0) return 0;
    return Math.sign(before) * Math.min(Math.abs(before + after) / 2, 3 * Math.abs(before), 3 * Math.abs(after));
  });
}

// A smooth line through the points, from left to right. One point alone gives a line without a length.
export function linePath(points: Point[]) {
  const [first] = points;
  if (!first) return '';
  const steep = points.length > 1 ? slopes(points) : [];
  const curves = points.slice(1).map((point, index) => {
    const from = points[index]!;
    const third = (point.x - from.x) / 3;
    const handles = [from.x + third, from.y + steep[index]! * third, point.x - third, point.y - steep[index + 1]! * third];
    return `C${[...handles, point.x, point.y].map(round).join(' ')}`;
  });
  return `M${round(first.x)} ${round(first.y)}${curves.join('')}`;
}

// The room between that line and the ground of the chart
export function areaPath(points: Point[]) {
  const [first, last] = [points[0], points.at(-1)];
  return first && last ? `${linePath(points)}L${round(last.x)} 100L${round(first.x)} 100Z` : '';
}

const OUTER = 50;
const INNER = 37;
const CORNER = 4.5;
const GAP = (4 / 180) * Math.PI;
// The angle 0 is at the top, and they grow clockwise
const at = (radius: number, angle: number) => `${round(50 + radius * Math.sin(angle))} ${round(50 - radius * Math.cos(angle))}`;
const arc = (radius: number, large: boolean, clockwise: boolean, to: string) => `A${radius} ${radius} 0 ${Number(large)} ${Number(clockwise)} ${to}`;

// One slice of the ring alone is the whole ring: an arc cannot end where it starts, so it is made of halves
function wholeRing(corner: number) {
  const circle = (radius: number) =>
    `M${at(radius, 0)}${arc(radius, false, true, at(radius, Math.PI))}${arc(radius, false, true, at(radius, 0))}Z`;
  return `${circle(OUTER - corner)}${circle(INNER + corner)}`;
}

// The slices of a ring, the first one from the top on, with a small gap between two: [{ d, corner }]. A slice is drawn
// smaller by `corner` on every side and gets it back as a stroke with round joins, which makes its corners round.
export function ringSlices(values: number[]) {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (values.length === 1) return [{ d: wholeRing(CORNER), corner: CORNER }];
  let start = GAP / 2;

  return values.map((value) => {
    const sweep = total > 0 ? (value / total) * (2 * Math.PI - GAP * values.length) : 0;
    const [from, to] = [start, start + sweep];
    start = to + GAP;
    const corner = round(Math.min(CORNER, (sweep * INNER) / 2));
    const [outer, inner] = [OUTER - corner, INNER + corner];
    const large = sweep > Math.PI;
    const d = [
      `M${at(outer, from + corner / outer)}`,
      arc(outer, large, true, at(outer, to - corner / outer)),
      `L${at(inner, to - corner / inner)}`,
      arc(inner, large, false, at(inner, from + corner / inner)),
      'Z',
    ].join('');
    return { d, corner };
  });
}
