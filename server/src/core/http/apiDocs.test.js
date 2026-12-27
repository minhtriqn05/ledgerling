import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import "../../app.ts";
import "../db/Migration.ts";
import "../jobs/Job.ts";
import { API, API_INFO } from "../../api.ts";
import { ERRORS } from "../errors.ts";
import { addressOf, describeApi } from "./openapi.ts";

// The descriptions of the API must agree with the code. The page /api-docs is written from the routes themselves; what people
// write by hand is checked here: docs/api-plan.md, docs/erd.md and the English texts of the client, which translates every
// error code. A route, a field or an error code that is added on one side only fails.

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");
const plan = read("../../../../docs/api-plan.md");
const spec = describeApi(API, API_INFO);
const ERROR_CODES = Object.keys(ERRORS);

// "/goals/:id/contributions/:contributionId" → "/goals/{id}/contributions/{contributionId}", the form of the OpenAPI text
const endpoint = (method, path) => `${method.toUpperCase()} ${path.replace(/:(\w+)/g, "{$1}")}`;
const code = API.flatMap((group) => group.routes.map((route) => endpoint(route.method, addressOf(group, route))));

// | 7 | GET | `/api/categories/:id` | Yes | Get one category |
const tableRows = [...plan.matchAll(/^\| (\d+) \| (GET|POST|PUT|PATCH|DELETE) \| `\/api([^`]*)` \|/gm)].map(([, number, method, path]) => ({
  number: Number(number),
  endpoint: endpoint(method, path || "/"),
}));
// ### 7. GET /api/categories/:id
const sections = [...plan.matchAll(/^### (\d+)\. (GET|POST|PUT|PATCH|DELETE) \/api(\S*)/gm)].map(([, number, method, path]) => ({
  number: Number(number),
  endpoint: endpoint(method, path || "/"),
}));

const operations = Object.entries(spec.paths).flatMap(([path, item]) =>
  Object.entries(item).map(([method, operation]) => ({ name: endpoint(method, path), operation }))
);

// The text of every file of src/ that is not a test
const sourceFiles = readdirSync(new URL("../..", import.meta.url), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
  .map((entry) => ({ name: entry.name, text: readFileSync(`${entry.parentPath}/${entry.name}`, "utf8") }));

describe("the API documentation", () => {
  it("docs/api-plan.md lists the endpoints of the code, each one once", () => {
    expect(new Set(code).size).toBe(code.length);
    expect(operations.map(({ name }) => name).sort()).toEqual([...code].sort());
    expect(tableRows.map((row) => row.endpoint).sort()).toEqual([...code].sort());
  });

  it("docs/api-plan.md has one numbered section per endpoint, with its number in the table", () => {
    const numberOf = new Map(tableRows.map((row) => [row.endpoint, row.number]));
    expect(new Set(tableRows.map((row) => row.number)).size).toBe(tableRows.length);
    expect(sections.map((section) => section.endpoint).sort()).toEqual([...numberOf.keys()].sort());
    for (const section of sections) expect(section.number, section.endpoint).toBe(numberOf.get(section.endpoint));
  });

  // A field that is a link to another schema, a choice or a yes/no explains itself; every other one shows an example
  it("every field of a request and of an answer has an example", () => {
    const without = [];
    const look = (schema, where) => {
      if (!schema || schema.$ref || schema.enum || "example" in schema || schema.type === "boolean") return;
      if (schema.properties) return Object.entries(schema.properties).forEach(([name, field]) => look(field, `${where}.${name}`));
      if (schema.items) return look(schema.items, `${where}[]`);
      const choices = schema.anyOf ?? schema.oneOf ?? schema.allOf;
      if (choices) return choices.some((choice) => "example" in choice) || choices.forEach((choice) => look(choice, where));
      // A list of anything, a map or an id says enough with its description
      if (schema.description || schema.format || schema.additionalProperties !== undefined) return;
      without.push(where);
    };
    for (const { name, operation } of operations) {
      look(operation.requestBody?.content["application/json"].schema, `${name} body`);
      for (const { name: parameter, schema } of operation.parameters ?? []) look(schema, `${name} ?${parameter}`);
      for (const [status, { content }] of Object.entries(operation.responses)) if (status < "300") look(content?.["application/json"]?.schema, name);
    }
    for (const [name, schema] of Object.entries(spec.components.schemas)) look(schema, name);
    expect(without).toEqual([]);
  });

  it("every operation has a summary, and one that needs a token says what happens without it", () => {
    for (const { name, operation } of operations) {
      expect(operation.summary, name).toBeTruthy();
      if (operation.security) expect(operation.responses, name).toHaveProperty("401");
    }
  });

  it("every error code is used somewhere in src/", () => {
    const text = sourceFiles.filter(({ name }) => name !== "errors.ts").map((file) => file.text).join("\n");
    expect(ERROR_CODES.filter((one) => !text.includes(`"${one}"`))).toEqual([]);
  });

  it("docs/api-plan.md lists the same codes under the same statuses", () => {
    const table = plan.slice(plan.indexOf("### Error codes"), plan.indexOf("### Validation rules"));
    // | 404 | `ROUTE_NOT_FOUND`, `USER_NOT_FOUND`, ... |
    const rows = [...table.matchAll(/^\| (\d{3}) \| (`[A-Z].*`) \|$/gm)].flatMap(([, status, codes]) =>
      [...codes.matchAll(/`([A-Z][A-Z0-9_]*)`/g)].map(([, one]) => `${status} ${one}`)
    );
    expect(rows.sort()).toEqual(Object.entries(ERRORS).map(([one, status]) => `${status} ${one}`).sort());
  });

  it("the client has an English text for every error code", () => {
    const { errors } = JSON.parse(read("../../../../client/src/locales/en.json"));
    expect([...ERROR_CODES, "IMPORT_CATEGORY_NOT_FOUND"].filter((one) => !errors[one])).toEqual([]);
  });

  it("docs/erd.md draws every model with exactly the fields of its schema", () => {
    const erd = read("../../../../docs/erd.md");
    // RecurringRule → RECURRING_RULE
    const entityOf = (name) => name.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    // The lines "        ObjectId userId FK" of the block "    CATEGORY { ... }": the second word is the field
    const fieldsOf = (entity) => {
      const block = erd.match(new RegExp(`^ {4}${entity} \\{\\r?\\n([\\s\\S]*?)^ {4}\\}`, "m"))?.[1];
      expect(block, `${entity} in docs/erd.md`).toBeDefined();
      return [...block.matchAll(/^\s+\S+ (\w+)/gm)].map(([, name]) => name).sort();
    };
    // "preferences.theme" → "preferences"
    const topLevel = (schema) => [...new Set(Object.keys(schema.paths).map((path) => path.split(".")[0]))].filter((path) => path !== "__v");

    const models = Object.values(mongoose.models);
    expect(models.length).toBe(sourceFiles.filter(({ text }) => /mongoose\.model\("/.test(text)).length);
    for (const { modelName, schema } of models) {
      const fields = topLevel(schema);
      // A list of documents with ids of their own (Goal.contributions) is its own entity (CONTRIBUTION); one without is a field
      const inner = fields.filter((path) => schema.path(path)?.$isMongooseDocumentArray && schema.path(path).schema.path("_id"));
      expect(fieldsOf(entityOf(modelName)), modelName).toEqual(fields.filter((path) => !inner.includes(path)).sort());
      for (const path of inner) {
        expect(fieldsOf(path.replace(/s$/, "").toUpperCase()), path).toEqual(topLevel(schema.path(path).schema).sort());
      }
    }
  });
});
