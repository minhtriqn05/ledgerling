import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The sums of a month follow its transactions because one file writes them all (store.ts). Another file that saves, changes or
// deletes one by itself would leave the sums behind, and nobody would see it until a balance is wrong.

const SOURCE = new URL("../../", import.meta.url);
const ALLOWED = new Set(["modules/ledger/store.ts"]);

const WRITES = /\b(?:Transaction|Transfer)\s*\.\s*(?:create|insert\w+|update\w+|delete\w+|replace\w+|bulk\w+|findOneAnd\w+|findByIdAnd\w+|collection)\b|\bnew (?:Transaction|Transfer)\(/;
// A document that was read with one of the models, and is then changed by itself
const WRITES_ITSELF = /\b(?:transaction|transfer|line|payment|opening)s?\.(?:save|updateOne|deleteOne|set)\(/i;

it("no other file writes a transaction or a transfer", () => {
  const files = globSync("**/*.ts", { cwd: SOURCE }).map((file) => file.replaceAll("\\", "/"));
  expect(files.length).toBeGreaterThan(100);
  const found = files
    .filter((file) => !ALLOWED.has(file))
    .flatMap((file) => readFileSync(new URL(file, SOURCE), "utf8").split("\n").map((line, i) => [`${file}:${i + 1}`, line]))
    .filter(([, line]) => (WRITES.test(line) || WRITES_ITSELF.test(line)) && !line.trimStart().startsWith("//"))
    .map(([place, line]) => `${place} ${line.trim()}`);
  expect(found).toEqual([]);
});

it("and store.ts is where they are written", () => {
  const store = readFileSync(new URL("modules/ledger/store.ts", SOURCE), "utf8");
  expect(store).toMatch(WRITES);
  expect(store).toMatch(WRITES_ITSELF);
});
