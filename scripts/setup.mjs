// npm run setup: installs the packages of the API, of the app and of the checks, exactly the versions of the lock files
import { spawnSync } from 'node:child_process';
import { inRepo } from './lib/repo.mjs';

const wanted = 24;
const major = Number(process.versions.node.split('.')[0]);
if (major < wanted) {
  console.error(`Ledgerling needs Node.js ${wanted} (this is ${process.versions.node}). With nvm: nvm install ${wanted} && nvm use ${wanted}`);
  process.exit(1);
}

for (const folder of ['.', 'server', 'client']) {
  console.log(`\nInstalling the packages of ${folder === '.' ? 'the project' : `${folder}/`} ...`);
  const { status } = spawnSync('npm ci', { cwd: inRepo(folder), shell: true, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}
console.log('\nReady. npm run demo starts Ledgerling with sample data.');
