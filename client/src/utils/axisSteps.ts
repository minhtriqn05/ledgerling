// The steps of a chart axis: from 0 up to at least `top`, about 4 of them, each one of `sizes` times 1, 10, 100...
function stepsTo(top: number, sizes: number[]) {
  const rawStep = top / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step = sizes.map((size) => size * magnitude).find((size) => size >= rawStep) ?? magnitude * 10;
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step);
}

// Amounts: round steps that read naturally (0, 6M, 12M... instead of 5.5M, 16.5M...)
export function amountSteps(max: number) {
  return max > 0 ? stepsTo(max, [1, 2, 2.5, 3, 4, 5, 6, 8, 10]) : [0, 1];
}

// Counts: whole numbers only (1, 2, 5, 10, 20, 50...), at least up to 4 so a tiny maximum does not give steps like 0.8.
// countSteps(3) -> [0, 1, 2, 3, 4], countSteps(230) -> [0, 100, 200, 300]
export function countSteps(max: number) {
  return stepsTo(Math.max(Math.ceil(max), 4), [1, 2, 5, 10]);
}
