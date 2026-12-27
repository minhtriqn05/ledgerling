// Makes the processor of a page a number of times slower. The browser promises "4 times", but on some computers its brake
// slows the layout of a page down 15 times, so the brake is tried on an own page first and set to what really comes out.
import { constants, setPriority } from 'node:os';

const TRIES = 6;
const CLOSE_ENOUGH = 0.15;

// Runs in the page: the milliseconds of some arithmetic and of some layout, the median of three each
function timeOfWork() {
  const median = (work) => {
    const times = [1, 2, 3].map(() => {
      const start = performance.now();
      work();
      return performance.now() - start;
    });
    return times.sort((a, b) => a - b)[1];
  };
  const arithmetic = median(() => {
    let sum = 0;
    for (let i = 0; i < 1e7; i += 1) sum += i % 7;
    return sum;
  });
  const layout = median(() => {
    for (let i = 0; i < 4; i += 1) {
      document.documentElement.style.fontSize = i % 2 ? '16px' : '16.5px';
      document.body.getBoundingClientRect();
    }
  });
  return { arithmetic, layout };
}

export const timesSlower = (usual, now) => Math.sqrt((now.arithmetic / usual.arithmetic) * (now.layout / usual.layout));

// Halves the range between "no brake" and the asked number until `measure(rate)` is near `wanted`
export async function findRate(wanted, measure) {
  let [low, high] = [1, wanted];
  let best = null;
  for (let turn = 0; turn < TRIES; turn += 1) {
    const rate = turn === 0 ? high : (low + high) / 2;
    const real = await measure(rate);
    if (!best || Math.abs(real - wanted) < Math.abs(best.real - wanted)) best = { rate, real };
    if (Math.abs(real - wanted) <= wanted * CLOSE_ENOUGH) break;
    if (real > wanted) high = rate;
    else if (turn === 0) break;
    else low = rate;
  }
  return best;
}

// Without this the system moves the browser to slow or shared processor time whenever it likes, and the same work takes one
// to four times as long
async function goFirst(browser) {
  const session = await browser.newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  await session.detach();
  for (const { id } of processInfo) {
    try {
      setPriority(id, constants.priority.PRIORITY_HIGH);
    } catch {
      // A process that has just ended, or a system that does not allow it: the measurement still works
    }
  }
}

export async function openBrake(context, wanted) {
  if (wanted === 1) {
    return async () => {
      await goFirst(context.browser());
      return { rate: 1, real: 1 };
    };
  }
  const page = await context.newPage();
  await page.setContent('<div style="display:flex"><span>coffee and tea</span><b>12</b></div>'.repeat(400));
  const cdp = await context.newCDPSession(page);
  const at = async (rate) => {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    return page.evaluate(timeOfWork);
  };
  // The computer itself is not always equally quick, so this is done again before every step
  return async (target) => {
    await goFirst(context.browser());
    await page.bringToFront();
    const usual = await at(1);
    const best = await findRate(wanted, async (rate) => timesSlower(usual, await at(rate)));
    await at(1);
    await target.page.bringToFront();
    await target.cdp.send('Emulation.setCPUThrottlingRate', { rate: best.rate });
    return best;
  };
}
