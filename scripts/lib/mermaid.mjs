// Checks the grammar of the Mermaid diagrams this repository uses, so GitHub never shows "Unable to render rich display".
// It knows the statements of these diagrams only: a new kind of diagram or statement is reported until it is added here.

const QUOTED = '"[^"]*"';
// Brackets and | belong to the grammar: a text that has them needs quotes
const TEXT = `(?:${QUOTED}|[^()[\\]{}|"]+)`;
const NODE_TEXT = `(?:\\[\\(${QUOTED}\\)\\]|\\(\\[${QUOTED}\\]\\)|\\[${TEXT}\\]|\\(${TEXT}\\)|\\{${TEXT}\\})`;
const NODE = `(?!end(?![\\w-]))[A-Za-z][\\w-]*(?:${NODE_TEXT})?`;
const NODES = `${NODE}(?:\\s*&\\s*${NODE})*`;
const ARROW = '(?:<?-->|<?-\\.->|<?==>|---|-\\.-|<-->)';
const EDGE_TEXT = `(?:\\|${TEXT}\\|)?`;
const SUBGRAPH = new RegExp(`^subgraph [A-Za-z][\\w-]*(?:\\[${TEXT}\\])?$`);
const FLOW = [
  new RegExp(`^${NODES}(?:\\s*${ARROW}\\s*${EDGE_TEXT}\\s*${NODES})*$`),
  /^direction (?:TB|TD|BT|LR|RL)$/,
  /^(?:classDef|class|style|linkStyle) .+$/,
];
const CARDINALITY = '(?:\\|o|\\|\\||\\}o|\\}\\|)(?:--|\\.\\.)(?:o\\||\\|\\||o\\{|\\|\\{)';
const RELATION = new RegExp(`^[A-Z][A-Z0-9_]* ${CARDINALITY} [A-Z][A-Z0-9_]* : (?:${QUOTED}|[\\w-]+)$`);
const FIELD = new RegExp(`^[A-Za-z][\\w]* [A-Za-z_][\\w]*(?: (?:PK|FK|UK)(?:, ?(?:PK|FK|UK))*)?(?: ${QUOTED})?$`);
const PERSON = '[A-Za-z][\\w]*';
// A ";" ends the statement, so it cannot stand in a text
const SEQUENCE = [
  /^autonumber$/,
  new RegExp(`^(?:participant|actor) ${PERSON}(?: as [^;]+)?$`),
  new RegExp(`^(?:Note|note) (?:over|left of|right of) ${PERSON}(?:, ?${PERSON})?: [^;]+$`),
];
const MESSAGE = new RegExp(`^(${PERSON})\\s*(?:->>|-->>|->|-->|-x|--x|-\\)|--\\))\\s*([+-]?)(${PERSON})\\s*: [^;]+$`);
const ACTIVITY = new RegExp(`^(activate|deactivate) (${PERSON})$`);
const SEQUENCE_OPEN = /^(alt|opt|loop|par|critical|break|rect) [^;]+$/;
// What divides a block, and the only kind of block it may stand in
const SEQUENCE_MIDDLE = /^(else|and|option)(?: [^;]+)?$/;
const MIDDLE_OF = { else: 'alt', and: 'par', option: 'critical' };

function checkFlowchart(lines, report) {
  let depth = 0;
  for (const [number, line] of lines) {
    if (SUBGRAPH.test(line)) depth += 1;
    else if (line === 'end') {
      if (depth === 0) report(number, '"end" without a subgraph');
      depth = Math.max(0, depth - 1);
    } else if (!FLOW.some((rule) => rule.test(line))) report(number, line);
  }
  if (depth) report(lines.at(-1)?.[0] ?? 1, 'a subgraph without its "end"');
}

function checkEntities(lines, report) {
  let entity = null;
  for (const [number, line] of lines) {
    if (entity) {
      if (line === '}') entity = null;
      else if (!FIELD.test(line)) report(number, line);
    } else if (/^[A-Z][A-Z0-9_]* \{$/.test(line)) entity = line;
    else if (!RELATION.test(line)) report(number, line);
  }
  if (entity) report(lines.at(-1)[0], `${entity} is never closed`);
}

function checkSequence(lines, report) {
  const open = [];
  const active = {};
  const activate = (number, person, change) => {
    active[person] = (active[person] ?? 0) + change;
    if (active[person] >= 0) return;
    report(number, `${person} is not active here`);
    active[person] = 0;
  };
  for (const [number, line] of lines) {
    const [, block] = line.match(SEQUENCE_OPEN) ?? [];
    const [, middle] = line.match(SEQUENCE_MIDDLE) ?? [];
    const [, sender, sign, receiver] = line.match(MESSAGE) ?? [];
    const [, verb, person] = line.match(ACTIVITY) ?? [];
    if (block) open.push(block);
    else if (line === 'end') {
      if (!open.pop()) report(number, '"end" without a block');
    } else if (middle) {
      if (open.at(-1) !== MIDDLE_OF[middle]) report(number, `"${middle}" outside of "${MIDDLE_OF[middle]}"`);
    } else if (sender) {
      // ->>+ starts the work of the receiver, -->>- ends the work of the sender
      if (sign) activate(number, sign === '+' ? receiver : sender, sign === '+' ? 1 : -1);
    } else if (verb) activate(number, person, verb === 'activate' ? 1 : -1);
    else if (!SEQUENCE.some((rule) => rule.test(line))) report(number, line);
  }
  if (open.length) report(lines.at(-1)[0], 'a block without its "end"');
}

const KINDS = [
  [/^(?:flowchart|graph) (?:TB|TD|BT|LR|RL)$/, checkFlowchart],
  [/^erDiagram$/, checkEntities],
  [/^sequenceDiagram$/, checkSequence],
];

// Returns the problems of one diagram: { line, text }, with line counted from the first line of the diagram
export function mermaidProblems(diagram) {
  const problems = [];
  const lines = diagram
    .split('\n')
    .map((line, index) => [index + 1, line.trim()])
    .filter(([, line]) => line && !line.startsWith('%%'));
  if (!lines.length) return [{ line: 1, text: 'an empty diagram' }];
  const [[first, kind], ...rest] = lines;
  const check = KINDS.find(([pattern]) => pattern.test(kind))?.[1];
  if (!check) return [{ line: first, text: `unknown kind of diagram: ${kind}` }];
  check(rest, (line, text) => problems.push({ line, text }));
  return problems;
}
