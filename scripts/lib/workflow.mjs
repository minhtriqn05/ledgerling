// Reads the workflow files of .github/workflows without a YAML library: maps, lists, [inline lists], quoted and plain
// values, comments and | blocks. That is all they use; anything else is an error with its line, never a guess.

// What cannot start a plain value, and ": " anywhere in it: GitHub refuses the whole file for that
const NOT_PLAIN = /^[&*!%@`{[|>'",\]}]|^[-?](\s|$)|:(\s|$)/;

const SINGLE = "'(?:[^']|'')*'";
const DOUBLE = '"(?:[^"\\\\]|\\\\.)*"';
const isWhole = (pattern, text) => new RegExp(`^${pattern}$`).test(text);

const value = (raw) => {
  const text = raw.trim();
  if (isWhole(SINGLE, text)) return text.slice(1, -1).replaceAll("''", "'");
  if (isWhole(DOUBLE, text)) return JSON.parse(text);
  if (/^\[.*\]$/.test(text)) return text.slice(1, -1).split(',').map((part) => value(part)).filter((part) => part !== '');
  if (/^(true|false)$/.test(text)) return text === 'true';
  if (/^\d+$/.test(text)) return Number(text);
  if (NOT_PLAIN.test(text)) throw new Error(`this script cannot read the value ${text}`);
  return text;
};

// A # starts a comment at the beginning of a line or after a space. Quotes protect it only around a whole value, or
// around one of a [list]: in the middle of a plain value they are letters like any other.
const START = /^\s*(?:- +)*(?:[\w-]+:(?:\s+|$))?/;
const PROTECTED = new RegExp(`^(?:[^'"#]|${SINGLE}|${DOUBLE}|(?<=\\S)#)*`);
function withoutComment(line) {
  const [start] = line.match(START);
  const rest = line.slice(start.length);
  const kept = /^["'[]/.test(rest) ? rest.match(PROTECTED)[0] : rest.replace(/(?:^|\s)#.*$/, '');
  // A quote without its partner stays in the line, so that reading it fails
  return (start + (kept || /^#/.test(rest) ? kept : rest)).trimEnd();
}

const indentOf = (line) => line.length - line.trimStart().length;

// The lines of "key: |", without the indentation of the first one, which is the least a line of the block may have
function readBlock(lines, start, parentIndent) {
  const indent = indentOf(lines.slice(start).find((line) => line.trim()) ?? '');
  let end = start;
  for (; end < lines.length && (!lines[end].trim() || indentOf(lines[end]) > parentIndent); end += 1) {
    if (lines[end].trim() && indentOf(lines[end]) < indent) throw new Error(`line ${end + 1}: less indented than the block it is in: ${lines[end].trim()}`);
  }
  return { end, text: `${lines.slice(start, end).map((line) => line.slice(indent)).join('\n').trimEnd()}\n` };
}

export function parseWorkflow(text) {
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  let at = 0;
  const fail = (message) => {
    throw new Error(`line ${at + 1}: ${message}`);
  };
  const read = (raw) => {
    try {
      return value(raw);
    } catch (error) {
      return fail(error.message);
    }
  };
  const skipEmpty = () => {
    while (at < lines.length && !withoutComment(lines[at]).trim()) at += 1;
  };

  function readMap(indent, map = {}) {
    for (skipEmpty(); at < lines.length && indentOf(lines[at]) === indent && !/^\s*- /.test(lines[at]); skipEmpty()) {
      if (lines[at].includes('\t')) fail('a tab');
      const match = withoutComment(lines[at]).match(/^\s*("[^"]+"|'[^']+'|[^\s:][^:]*):(?:\s+(.*))?$/);
      if (!match) fail(`not a "key: value" line: ${lines[at].trim()}`);
      const key = match[1].replace(/^['"]|['"]$/g, '');
      if (Object.hasOwn(map, key)) fail(`"${key}" is there twice`);
      const raw = (match[2] ?? '').trim();
      if (raw && raw !== '|') map[key] = read(raw);
      at += 1;
      if (raw === '|') ({ text: map[key], end: at } = readBlock(lines, at, indent));
      else if (!raw) map[key] = readNested(indent);
    }
    return map;
  }

  function readNested(parentIndent) {
    skipEmpty();
    if (at >= lines.length) return null;
    const indent = indentOf(lines[at]);
    if (/^\s*- /.test(lines[at]) && indent >= parentIndent) return readList(indent);
    return indent > parentIndent ? readMap(indent) : null;
  }

  function readList(indent) {
    const list = [];
    for (skipEmpty(); at < lines.length && indentOf(lines[at]) === indent && /^\s*- /.test(lines[at]); skipEmpty()) {
      const rest = withoutComment(lines[at]).slice(indent + 2);
      if (/^("[^"]+"|'[^']+'|[\w-]+):(\s|$)/.test(rest)) {
        // "- uses: x" starts a map whose keys stand two columns further in
        lines[at] = `${' '.repeat(indent + 2)}${rest}`;
        list.push(readMap(indent + 2));
      } else {
        list.push(read(rest));
        at += 1;
      }
    }
    return list;
  }

  const result = readMap(0);
  skipEmpty();
  if (at < lines.length) fail(`unexpected indentation: ${lines[at].trim()}`);
  return result;
}

// The values a matrix can take: { shard: [1, 2], include: [{ name: 'x' }] } → the names shard and name
const matrixKeys = (matrix = {}) => new Set([...Object.keys(matrix).filter((key) => key !== 'include'), ...(matrix.include ?? []).flatMap(Object.keys)]);

const stringsOf = (node) => (typeof node === 'string' ? [node] : Object.values(node ?? {}).flatMap((inner) => (typeof inner === 'object' || typeof inner === 'string' ? stringsOf(inner) : [])));

const packageOf = (folder) => (folder && folder !== '.' ? `${folder}/package.json` : 'package.json');

// What GitHub would only tell after a push: a job that needs an unknown job, a matrix value nobody sets, an npm script
// that does not exist. scriptsOf(path) returns the scripts of a package.json.
export function workflowProblems(workflow, scriptsOf) {
  const problems = [];
  const jobs = workflow.jobs ?? {};
  if (!workflow.name || !workflow.on) problems.push('a workflow needs "name" and "on"');
  const names = Object.values(jobs).map((job) => job.name);
  if (new Set(names).size !== names.length) problems.push('two jobs have the same name');

  for (const [id, job] of Object.entries(jobs)) {
    const report = (text) => problems.push(`job ${id}: ${text}`);
    // The job that runs whatever happens tells the result of all the others: one it does not need could be red unseen
    if (job.if === 'always()') for (const other of Object.keys(jobs)) if (other !== id && ![job.needs ?? []].flat().includes(other)) report(`does not wait for "${other}"`);
    if (!job.name) report('no name');
    if (!job['runs-on']) report('no runs-on');
    if (!job['timeout-minutes']) report('no timeout-minutes');
    for (const need of [job.needs ?? []].flat()) if (!jobs[need]) report(`needs the unknown job "${need}"`);

    const { include, exclude, ...lists } = job.strategy?.matrix ?? {};
    if (exclude || (include && Object.keys(lists).length)) report('a matrix with "exclude", or with both "include" and lists, which npm run ci:local cannot compare');
    const text = JSON.stringify(job);
    const known = matrixKeys(job.strategy?.matrix);
    for (const [, key] of text.matchAll(/\bmatrix\.([\w-]+)/g)) if (!known.has(key)) report(`matrix.${key} has no value`);
    for (const [, need] of text.matchAll(/\bneeds\.([\w-]+)\./g)) {
      if (![job.needs ?? []].flat().includes(need)) report(`reads the result of "${need}" without needing it`);
    }
    if (stringsOf(job).some((part) => /\$\{\{(?![^}]*\}\})/.test(part))) report('an expression ${{ }} is not closed');

    if (!job.steps?.length) report('no steps');
    for (const step of job.steps ?? []) {
      const label = step.name ?? step.run ?? step.uses;
      if (Boolean(step.uses) === Boolean(step.run)) report(`step "${label}" needs either "uses" or "run"`);
      if (step.uses && !/^[\w.-]+\/[\w./-]+@v\d+/.test(step.uses)) report(`step "${label}" names no version`);
    }
  }
  for (const { job, folder, run } of commandsOf(workflow)) {
    for (const [, script] of run.matchAll(/\bnpm run ([\w:-]+)/g)) {
      if (!Object.hasOwn(scriptsOf(packageOf(folder)), script)) problems.push(`job ${job}: "npm run ${script}" is no script of ${packageOf(folder)}`);
    }
  }
  return problems;
}

// Every combination of the values of a matrix: its include list, or each value of a list with each of the others
const combinationsOf = ({ include, ...lists } = {}) =>
  include ?? Object.entries(lists).reduce((all, [key, values]) => all.flatMap((one) => values.map((value) => ({ ...one, [key]: value }))), [{}]);

// The commands of every job in order, once for every combination of its matrix: { job, folder, run, env, unless }
// unless: what can make GitHub skip the command or ignore that it failed ("if: failure()"), or ''
export function commandsOf(workflow) {
  return Object.entries(workflow.jobs).flatMap(([job, { steps = [], defaults, strategy, env, ...jobKeys }]) =>
    combinationsOf(strategy?.matrix).flatMap((values) => {
      const fill = (text) => String(text).replace(/\$\{\{\s*matrix\.([\w-]+)\s*\}\}/g, (whole, key) => values[key] ?? whole);
      const folder = (defaults ?? workflow.defaults)?.run?.['working-directory'] ?? '.';
      return steps
        .filter((step) => step.run)
        .map((step) => ({
          job,
          folder: fill(step['working-directory'] ?? folder),
          run: fill(step.run.trim()),
          env: Object.fromEntries(Object.entries({ ...workflow.env, ...env, ...step.env }).map(([key, value]) => [key, fill(value)])),
          unless: [jobKeys, step].flatMap((node) => ['if', 'continue-on-error'].filter((key) => key in node).map((key) => `${key}: ${node[key]}`)).join(', '),
        }));
    })
  );
}
