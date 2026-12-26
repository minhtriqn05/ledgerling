// A language that nobody speaks: every text of the app 40% longer than in Vietnamese. German and French are longer than
// English by about that much, and the next language may be longer still. It takes the place of the Vietnamese files, so the
// texts go the same way through the app as the real ones.
const LONGER = 0.4;

const long = (value) => {
  if (Array.isArray(value)) return value.map(long);
  if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, long(child)]));
  if (typeof value !== 'string') return value;
  const letters = value.replace(/\{\{.*?\}\}|<.*?>/g, '').length;
  return `${value}${' ẫm'.repeat(Math.ceil((letters * LONGER) / 3))}`;
};

// Each part of a language is a file of the build that only holds its texts (scripts/localeParts.js)
export async function speakLongTexts(page) {
  let files = 0;
  await page.route(/\/assets\/vi-[\w-]+\.js$/, async (route) => {
    const response = await route.fetch();
    const texts = await import(`data:text/javascript,${encodeURIComponent(await response.text())}`);
    const exported = Object.entries(texts).map(([name, value]) => `const t_${name} = ${JSON.stringify(long(value))}; export { t_${name} as ${name} };`);
    files += 1;
    await route.fulfill({ response, body: exported.join('\n') });
  });
  await page.evaluate(() => localStorage.setItem('ledgerling.language', 'vi'));
  return () => files;
}
