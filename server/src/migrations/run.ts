import Migration from "../core/db/Migration.ts";
import { MIGRATIONS } from "./index.ts";

// Every migration this database has not had yet, in their order. isForReal: does it and remembers it. Otherwise it only says
// what it would do. tell: one line for the person in front of the screen.
export async function runMigrations(isForReal: boolean, tell: (line: string) => void) {
  const had = new Set((await Migration.find().lean()).map(({ _id }) => _id));
  const open = Object.entries(MIGRATIONS).filter(([name]) => !had.has(name));
  tell(`${open.length} of ${Object.keys(MIGRATIONS).length} migrations are new.`);

  for (const [name, { title, preview, apply }] of open) {
    tell(`\n${name}: ${title}`);
    const result = isForReal ? await apply() : await preview();
    if (isForReal) await Migration.create({ _id: name, result });
    tell(result);
  }
  if (!isForReal && open.length > 0) tell("\nNothing was written. To do it: npm run migrate -- --apply");
}
