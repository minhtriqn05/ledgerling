// Packages with native parts bring one optional package per platform (@rolldown/binding-linux-x64-gnu ...). npm on Windows
// has written lock files without the ones of Linux before; `npm ci` then works here and fails on GitHub, Vercel and Render.

export function missingLinuxPackages(lock) {
  const names = Object.keys(lock.packages ?? {});
  const problems = [];
  for (const [path, info] of Object.entries(lock.packages ?? {})) {
    const wanted = Object.keys(info.optionalDependencies ?? {}).filter((name) => /linux/.test(name) && !/android/.test(name));
    for (const name of wanted) {
      const found = names.some((entry) => entry === `node_modules/${name}` || entry.endsWith(`/node_modules/${name}`));
      if (!found) problems.push(`${path || 'the project'} needs ${name}, which is not in the lock file`);
    }
  }
  return problems;
}
