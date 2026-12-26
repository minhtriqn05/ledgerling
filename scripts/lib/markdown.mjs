import { posix } from 'node:path';

// Reads the parts of a Markdown file that can go wrong: headings, links, pictures, tables and code blocks.

// The same text with everything between ``` fences (and optionally `inline code`) blanked out, line by line, so the
// numbers of the lines stay right
export function withoutCode(text, { inline = true } = {}) {
  let fence = null;
  return text
    .split('\n')
    .map((line) => {
      const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
      if (mark && (!fence || mark.startsWith(fence))) {
        fence = fence ? null : mark;
        return '';
      }
      if (fence) return '';
      return inline ? line.replace(/(`+)(?!`).*?[^`]\1(?!`)/g, (code) => ' '.repeat(code.length)) : line;
    })
    .join('\n');
}

export function codeBlocks(text, language) {
  const blocks = [];
  let open = null;
  text.split('\n').forEach((line, index) => {
    const mark = line.match(/^\s*(`{3,})\s*(\w*)/);
    if (!mark) return open?.lines.push(line);
    if (!open) open = { language: mark[2], line: index + 1, lines: [] };
    else {
      blocks.push(open);
      open = null;
    }
    return undefined;
  });
  return blocks.filter((block) => !language || block.language === language).map((block) => ({ ...block, text: block.lines.join('\n') }));
}

const plain = (heading) =>
  heading
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[`*]/g, '')
    .trim();

// The headings with the anchor GitHub gives them: "CI/CD" → #cicd, the second "Added" → #added-1
export function headings(text) {
  const seen = new Map();
  return withoutCode(text, { inline: false })
    .split('\n')
    .flatMap((line, index) => {
      const match = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (!match) return [];
      const title = plain(match[2]);
      const base = title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\s-]/gu, '').replace(/\s/g, '-');
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      return [{ level: match[1].length, title, anchor: count ? `${base}-${count}` : base, line: index + 1 }];
    });
}

// Every target a reader can click or see: { line, url, picture }
export function links(text) {
  const found = [];
  withoutCode(text).split('\n').forEach((line, index) => {
    const add = (url, picture) => found.push({ line: index + 1, url: url.replace(/^<|>$/g, ''), picture });
    for (const [, url] of line.matchAll(/!\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)[^)]*\)/g)) add(url, true);
    // Without the pictures, so [![badge](picture)](page) gives its page too
    const rest = line.replace(/!\[[^\]]*\]\([^)]*\)/g, 'picture');
    for (const [, url] of rest.matchAll(/\]\(\s*(<[^>]+>|[^)\s]+)[^)]*\)/g)) add(url, false);
    for (const [, url] of rest.matchAll(/^\s*\[[^\]]+\]:\s*(\S+)/g)) add(url, false);
    for (const [, url] of rest.matchAll(/<a\s[^>]*href="([^"]+)"/g)) add(url, false);
    for (const [, name, url] of rest.matchAll(/<(img|source)\s[^>]*(?:src|srcset)="([^"\s]+)/g)) add(url, Boolean(name));
  });
  return found;
}

export const isExternal = (url) => /^(https?:|mailto:|tel:)/i.test(url);

// Links inside the repository that lead nowhere: a file that is not there or a heading that does not exist
export function brokenLinks(file, files, read) {
  const known = new Set(files);
  const folders = new Set(files.flatMap((path) => path.split('/').slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join('/'))));
  const problems = [];
  for (const { line, url } of links(read(file))) {
    if (isExternal(url)) continue;
    const [target, anchor] = url.split('#');
    const path = target ? posix.normalize(posix.join(posix.dirname(file), decodeURI(target))).replace(/\/$/, '') : file;
    if (!known.has(path) && !folders.has(path)) {
      // Links like ../../issues leave the repository: GitHub resolves them, this script cannot
      if (!path.startsWith('..')) problems.push(`${file}:${line}: ${url} does not exist`);
    } else if (anchor && path.endsWith('.md') && !headings(read(path)).some((heading) => heading.anchor === decodeURIComponent(anchor))) {
      problems.push(`${file}:${line}: ${url}: no heading gives this anchor`);
    }
  }
  return problems;
}

// The tables: { line, columns, rows } with the cells of each row
export function tables(text) {
  const found = [];
  let table = null;
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim());
  withoutCode(text, { inline: false }).split('\n').forEach((line, index) => {
    if (!/^\s*\|/.test(line)) {
      table = null;
    } else if (!table) {
      table = { line: index + 1, header: cells(line), rows: [] };
      found.push(table);
    } else if (!/^\s*\|[\s:|-]+\|\s*$/.test(line)) {
      table.rows.push(cells(line));
    }
  });
  return found.map((entry) => ({ ...entry, columns: entry.header.length }));
}
