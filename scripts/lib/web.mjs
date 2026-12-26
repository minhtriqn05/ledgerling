// Finds the addresses in a text and opens them

const ADDRESS = /https?:\/\/[\w-][^\s"'`<>\\|{}^[\]]*/g;
// Names for examples, this computer, templates and names of file formats: nothing to open
const NO_PAGE = [/\/\/(localhost|127\.0\.0\.1)/, /\/\/([\w-]+\.)*example(\.\w+)?([:/]|$)/, /\$|%s|\*|…/, /\/\/www\.w3\.org\/(\d{4}|TR\/xhtml)/, /\/\/www\.sitemaps\.org\/schemas/, /\/\/schema\.getpostman\.com/];
// Only opens a connection early (a server for files has no page at its bare address), or sends something
const NO_LINK = /rel="(?:preconnect|dns-prefetch)"|curl .*-X (?:POST|PATCH|PUT|DELETE)/;

export function addressesIn(text) {
  return text.split('\n').flatMap((content, index) =>
    [...(NO_LINK.test(content) ? '' : content).matchAll(ADDRESS)]
      .map(([found]) => {
        // The end of a sentence or of a Markdown link is no part of the address, but "(…)" inside one is
        let url = found.replace(/[.,;:!?*_~]+$/, '');
        while (url.endsWith(')') && url.split('(').length < url.split(')').length) url = url.slice(0, -1).replace(/[.,;:!?]+$/, '');
        // git clone takes the address with .git, a browser opens the one without
        return { url: url.split('#')[0].replace(/\.git$/, ''), line: index + 1 };
      })
      .filter(({ url }) => !NO_PAGE.some((pattern) => pattern.test(url)))
  );
}

const headers = { 'user-agent': 'Mozilla/5.0 (compatible; link-check)', accept: 'text/html,application/xhtml+xml,*/*;q=0.8' };

async function request(url) {
  const response = await fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(25000) });
  await response.body?.cancel();
  return response;
}

// state: ok, moved (every hop is a permanent redirect), blocked (the site refuses programs) or dead
export async function openAddress(url, tries = 2) {
  let current = url;
  let permanent = true;
  try {
    for (let hop = 0; hop < 8; hop += 1) {
      const { status, headers: answer } = await request(current);
      if (status >= 300 && status < 400 && answer.get('location')) {
        permanent &&= status === 301 || status === 308;
        current = new URL(answer.get('location'), current).href;
      } else if (status < 400) {
        const same = current.replace(/\/$/, '') === url.replace(/\/$/, '');
        return permanent && !same ? { state: 'moved', note: `→ ${current}` } : { state: 'ok', note: '' };
      } else if ([401, 403, 405, 429, 999].includes(status)) {
        return { state: 'blocked', note: `(${status})` };
      } else {
        throw new Error(`answers ${status}`);
      }
    }
    throw new Error('redirects without an end');
  } catch (error) {
    if (tries > 1) return openAddress(url, tries - 1);
    return { state: 'dead', note: `(${error.cause?.code ?? error.message})` };
  }
}
