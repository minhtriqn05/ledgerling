import { LANDMARKS } from './account.mjs';

const MAIN = 'main';
const DIALOG = 'dialog[open], [role="dialog"]';
const SLOW_MS = 800;
// Somebody who waits this long has left
const NEVER_MS = 15000;
const PAGE_CHANGES = 20;
const FRAME_LIMIT_MS = 50;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (value, digits = 0) => Number(value.toFixed(digits));

// The time from the press inside action() until `text` can be seen inside `selector`
async function timeFromPress(page, action, selector, text) {
  const seen = page.evaluate(([where, what]) => window.perfWatch.until(where, what), [selector, text]);
  const [at] = await Promise.all([seen, action()]);
  return at - (await page.evaluate(() => window.perfWatch.pressed));
}

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
}

// A click on the link of a page in the menu; a phone opens the menu first
async function menuLink(page, path, phone) {
  if (phone) await page.getByRole('button', { name: 'Open menu' }).click();
  const link = page.locator(`nav a[href="${path}"]`).first();
  await link.waitFor();
  return link;
}

async function goTo(page, path, phone) {
  const link = await menuLink(page, path, phone);
  const time = await timeFromPress(page, () => link.click(), MAIN, LANDMARKS[path]);
  await settle(page);
  return time;
}

// Opening the app at an address: from the start of the navigation until its content can be seen
async function openAt(page, url, text) {
  await page.goto(url, { waitUntil: 'commit' });
  return page.evaluate(([where, what]) => window.perfWatch.until(where, what), [MAIN, text]);
}

async function repeat(runs, once) {
  const values = [];
  for (let run = 0; run < runs; run += 1) values.push(await once(run));
  return round(median(values));
}

// The first visit of somebody who has the app open on another page: what one screen asks of the API and the database
async function askedByDashboard({ page, app, gate, commands, phone }) {
  await page.goto(`${app}/settings/profile`);
  await settle(page);
  gate.requests.length = 0;
  const before = await commands();
  await goTo(page, '/', phone);
  const requests = gate.requests.filter((line) => !/auth\/me|socket\.io/.test(line));
  return { requests: requests.length, commands: before === null ? null : (await commands()) - before, asked: requests };
}

async function backToEveryPage({ page, app, phone, runs }) {
  await page.goto(app);
  await settle(page);
  const times = {};
  for (let run = 0; run <= runs; run += 1) {
    for (const path of [...Object.keys(LANDMARKS).slice(1), '/']) {
      const time = await goTo(page, path, phone);
      // The first round fills whatever the app remembers
      if (run > 0) (times[path] ??= []).push(time);
    }
  }
  return Object.fromEntries(Object.entries(times).map(([path, values]) => [path, round(median(values))]));
}

// Each time in a page that was just loaded: the first dialog is the one that has to fetch its code
async function firstDialog({ page, app, runs }) {
  return repeat(runs, async () => {
    await page.goto(`${app}/transactions`);
    await settle(page);
    return timeFromPress(page, () => page.getByRole('button', { name: 'Add transaction' }).first().click(), DIALOG);
  });
}

async function firstDrawer({ page, app, runs }) {
  return repeat(runs, async () => {
    await page.goto(`${app}/transactions`);
    await settle(page);
    // The table and the list of a phone can both be in the page: the one on screen
    const row = page.locator(MAIN).getByText(LANDMARKS['/transactions']).filter({ visible: true }).first();
    return timeFromPress(page, () => row.click(), DIALOG, LANDMARKS['/transactions']);
  });
}

async function save({ page, app, runs }) {
  await page.goto(`${app}/transactions`);
  await settle(page);
  return repeat(runs, async () => {
    // The Dashboard finds its landmark at the top of the list also after these
    const note = `${LANDMARKS['/transactions']} ${Date.now()}`;
    await page.getByRole('button', { name: 'Add transaction' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Amount', { exact: false }).first().fill('25000');
    await dialog.getByRole('radio', { name: 'Food' }).or(dialog.getByRole('button', { name: 'Food' })).first().click();
    await dialog.getByLabel('Note', { exact: false }).fill(note);
    const time = await timeFromPress(page, () => dialog.getByRole('button', { name: 'Save transaction' }).click(), MAIN, note);
    await settle(page);
    return time;
  });
}

// The work of the main thread for one key, without the search that follows once the typing stops
async function workPerKey({ page, cdp }, box, text) {
  const busy = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return metrics.find(({ name }) => name === 'TaskDuration').value * 1000;
  };
  await box.click();
  await settle(page);
  const before = await busy();
  for (const key of text) await page.keyboard.press(key);
  const work = ((await busy()) - before) / text.length;
  await box.fill('');
  await settle(page);
  return work;
}

async function typing(context) {
  const { page, app, runs } = context;
  await page.goto(`${app}/transactions`);
  await settle(page);
  const search = await repeat(runs, () => workPerKey(context, page.getByRole('searchbox'), 'coffee'));
  await page.keyboard.press('Escape');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('n');
  const quick = await repeat(runs, () => workPerKey(context, page.getByRole('dialog').getByRole('textbox').first(), 'coffee 35k'));
  return { search, quick };
}

async function scrolling({ page, app }) {
  await page.goto(`${app}/transactions`);
  await settle(page);
  await page.evaluate(() => { window.perfStop = window.perfWatch.countFrames(); });
  const { width, height } = page.viewportSize();
  await page.mouse.move(width / 2, height / 2);
  for (const step of [240, -240]) {
    for (let turn = 0; turn < 60; turn += 1) {
      await page.mouse.wheel(0, step);
      await page.waitForTimeout(16);
    }
  }
  const gaps = await page.evaluate(() => {
    window.perfStop();
    return window.perfWatch.gaps;
  });
  return { longest: round(Math.max(...gaps)), slow: gaps.filter((gap) => gap > FRAME_LIMIT_MS).length, frames: gaps.length };
}

async function shifts({ page, app }) {
  const all = {};
  for (const [path, text] of Object.entries(LANDMARKS)) {
    await openAt(page, app + path, text);
    await settle(page);
    all[path] = round(await page.evaluate(() => window.perfWatch.shift), 3);
  }
  return all;
}

async function memory({ page, app, cdp, phone }) {
  const read = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const get = (wanted) => metrics.find(({ name }) => name === wanted).value;
    return { mb: round(get('JSHeapUsedSize') / 2 ** 20, 1), nodes: get('Nodes'), listeners: get('JSEventListeners') };
  };
  const paths = Object.keys(LANDMARKS);
  await page.goto(app);
  await settle(page);
  const seen = [];
  for (let round_ = 0; round_ < 4; round_ += 1) {
    for (let change = 0; change < PAGE_CHANGES; change += 1) await goTo(page, paths[(change + 1) % paths.length], phone);
    seen.push(await read());
  }
  return seen;
}

// The app is opened again by somebody who used it before, while the API is slow or still waking up
async function openAgain({ page, app, gate, runs }, slowDown) {
  await page.goto(app);
  await settle(page);
  return repeat(runs, async () => {
    slowDown();
    const time = await Promise.race([openAt(page, app, LANDMARKS['/']), page.waitForTimeout(NEVER_MS).then(() => NEVER_MS)]);
    gate.delay = 0;
    gate.wake();
    await page.goto(app);
    await settle(page);
    return time;
  });
}

// Everything that is measured on one screen
export async function measure(context) {
  const { page, cdp, app, gate, only, log, brake } = context;
  const result = { slower: {} };
  const step = async (name, run) => {
    if (only.length && !only.includes(name)) return;
    const { rate, real } = await brake({ page, cdp });
    result.slower[name] = round(real, 1);
    log(`${name} (brake ${round(rate, 2)}: ${round(real, 1)} times slower)`);
    result[name] = await run();
  };

  await step('open', () => repeat(context.runs, () => openAt(page, app, LANDMARKS['/'])));
  await step('dashboard', () => askedByDashboard(context));
  await step('back', () => backToEveryPage(context));
  await step('dialog', () => firstDialog(context));
  await step('drawer', () => firstDrawer(context));
  await step('save', () => save(context));
  await step('typing', () => typing(context));
  await step('scrolling', () => scrolling(context));
  await step('shifts', () => shifts(context));
  await step('memory', () => memory(context));
  await step('slowOpen', () => openAgain(context, () => { gate.delay = SLOW_MS; }));
  await step('asleepOpen', () => openAgain(context, () => gate.sleep()));
  gate.delay = SLOW_MS;
  await step('slowSave', () => save({ ...context, runs: 3 }));
  gate.delay = 0;
  return result;
}
