import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readText } from '../lib/repo.mjs';
import { localSteps, workflowSteps } from '../lib/steps.mjs';
import { parseWorkflow, workflowProblems } from '../lib/workflow.mjs';

const sample = `name: Sample # the name
on:
  push:
    branches: [main]
jobs:
  test:
    name: Tests (\${{ matrix.zone }})
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    strategy:
      matrix:
        zone: [UTC, 'Asia/Ho_Chi_Minh']
    steps:
      - uses: actions/checkout@v5
      - run: |
          echo "one # no comment"
          npm run lint
  all:
    name: All
    needs: [test]
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - run: echo "\${{ needs.test.result }}"
`;
const problems = (text) => workflowProblems(parseWorkflow(text), () => ({ lint: 'eslint' }));

describe('the workflow files', () => {
  it('are read like GitHub reads them', () => {
    const workflow = parseWorkflow(sample);
    assert.equal(workflow.name, 'Sample');
    assert.deepEqual(workflow.on.push.branches, ['main']);
    assert.deepEqual(workflow.jobs.test.strategy.matrix.zone, ['UTC', 'Asia/Ho_Chi_Minh']);
    assert.equal(workflow.jobs.test.steps[1].run, 'echo "one # no comment"\nnpm run lint\n');
    assert.deepEqual(problems(sample), []);
  });

  it('a # ends a value, but not in quotes that hold the whole value or one of a list', () => {
    const { env } = parseWorkflow(`env:
  plain: the job's result # see above
  open: echo "issue #12"
  quoted: 'one # two' # three
  list: [a, 'b # c'] # d
  word: a#b
`);
    assert.deepEqual(env, { plain: "the job's result", open: 'echo "issue', quoted: 'one # two', list: ['a', 'b # c'], word: 'a#b' });
  });

  it('a mistake in them is found before the push', () => {
    assert.match(problems(sample.replace('needs: [test]', 'needs: [tests]')).join(), /needs the unknown job "tests"/);
    assert.match(problems(sample.replace('matrix.zone', 'matrix.area')).join(), /matrix\.area has no value/);
    assert.match(problems(sample.replace('npm run lint', 'npm run lnt')).join(), /"npm run lnt" is no script/);
    assert.match(problems(sample.replace('needs.test.result', 'needs.build.result')).join(), /reads the result of "build" without needing it/);
    assert.match(problems(sample.replace('    timeout-minutes: 5\n    strategy', '    strategy')).join(), /no timeout-minutes/);
    assert.match(problems(sample.replace('        zone: [', "        exclude: ['UTC']\n        zone: [")).join(), /a matrix with "exclude"/);
    assert.match(problems(sample.replace('        zone: [', '        include: [a]\n        zone: [')).join(), /both "include" and lists/);
    assert.match(problems(sample.replace('    needs: [test]\n', '    if: always()\n')).join(), /does not wait for "test"/);
    assert.throws(() => problems(sample.replace('    name: All', '     name: All')), /line \d+/);
  });

  it('what GitHub refuses to read is refused here too, with its line', () => {
    const refused = [
      ['name: All', 'name: All: of them'],
      ['name: All', "name: 'All' of 'them'"],
      ['npm run lint', 'npm run lint\n         echo less indented'],
      ['needs: [test]', 'needs: {}'],
      ['branches: [main]', 'branches: - main'],
    ];
    for (const [right, wrong] of refused) assert.throws(() => problems(sample.replace(right, wrong)), /^Error: line \d+: /, wrong);
  });

  it('npm run ci:local runs exactly the steps of ci.yml, in the same order', () => {
    const ci = readText('.github/workflows/ci.yml');
    const steps = (text) => workflowSteps(parseWorkflow(text));
    assert.deepEqual(localSteps(), steps(ci));

    // A test that runs here and not on GitHub: a part of the Chrome tests that is missing or there twice, a step that is
    // skipped or may fail
    const [part] = ci.match(/ {10}- name: Chrome, part 4 of 4\n(?: {12}.*\n)+/);
    const mistakes = [
      [part, ''],
      ['--shard=4/4', '--shard=3/4'],
      ['--shard=4/4', '--shard=4/5'],
      ['- run: npm run size', '- if: false\n        run: npm run size'],
      ['\nenv:\n', '\nenv:\n  TZ: Asia/Tokyo\n'],
      ['\njobs:\n', '\ndefaults:\n  run:\n    working-directory: client\njobs:\n'],
      ['- run: npm run size', '- continue-on-error: true\n        run: npm run size'],
    ];
    for (const [right, wrong] of mistakes) {
      assert.ok(ci.includes(right));
      assert.notDeepEqual(localSteps(), steps(ci.replace(right, wrong)), `${wrong} goes unnoticed`);
    }
  });
});
