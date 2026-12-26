const worst = (values) => Math.max(...Object.values(values));
const itself = (value) => value;

// [step, what is measured, how to read it, the goal on a computer, the goal on a phone with a processor four times slower]
const GOALS = [
  ['back', 'Back to a page seen before (the slowest one), ms', worst, 50, 150],
  ['slowOpen', 'Opening the app again, API slow, ms', itself, 1000, 2000],
  ['asleepOpen', 'Opening the app again, API asleep, ms', itself, 1000, 2000],
  ['save', 'Save until the new line shows, ms', itself, 100, 200],
  ['slowSave', 'Save until the new line shows, API slow, ms', itself, 100, 200],
  ['dialog', 'First dialog, ms', itself, 100, 200],
  ['drawer', 'First details drawer, ms', itself, 100, 200],
  ['typing', 'Work for one key, search, ms', ({ search }) => search, 16, 50],
  ['typing', 'Work for one key, Quick add, ms', ({ quick }) => quick, 16, 50],
  ['scrolling', 'Longest frame while scrolling, ms', ({ longest }) => longest, 50, 50],
  ['shifts', 'Layout shift (the worst page)', worst, 0.02, 0.02],
  ['dashboard', 'Requests of the Dashboard', ({ requests }) => requests, 2, 2],
  ['dashboard', 'MongoDB commands of the Dashboard', ({ commands }) => commands, 15, 15],
  ['memory', 'Memory after 80 page changes, against 40, MB', (seen) => Number((seen[3].mb - seen[1].mb).toFixed(1)), 1, 1],
  ['open', 'Opening the app again, API quick, ms', itself, null, null],
];

function cell(value, goal) {
  if (value === null) return 'not counted';
  if (goal === null) return String(value);
  return `${value} (goal ${goal}) ${value <= goal ? 'ok' : '**too much**'}`;
}

export function toTable({ desktop, phone }) {
  const lines = GOALS.filter(([step]) => step in (desktop ?? phone)).map(([step, name, read, onDesktop, onPhone]) => {
    const cells = [[desktop, onDesktop], [phone, onPhone]].map(([all, goal]) => (all ? cell(read(all[step]), goal) : ''));
    return `| ${[name, ...cells].join(' | ')} |`;
  });
  return ['| What | 1440 px | 390 px, processor 4 times slower |', '|---|---|---|', ...lines].join('\n');
}
