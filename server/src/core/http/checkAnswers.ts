import type { ErrorCode } from "../errors.ts";
import { addressOf, alwaysPossible } from "./openapi.ts";
import type { Route, RouteGroup } from "./route.ts";

// Only in the tests: what a route really answers has to be what its documentation says. A field more, a field less, or an
// error code that is not on its list fails the test that asked for it (tests/setup.js looks here after every test).
export const problems: string[] = [];

const title = (group: RouteGroup, route: Route) => `${route.method.toUpperCase()} ${addressOf(group, route)}`;

export function checkAnswer(group: RouteGroup, route: Route, answer: { data?: unknown; meta?: unknown }) {
  // As the client gets it: ids and dates are text there, and what is undefined is not sent
  const sent = JSON.parse(JSON.stringify(answer)) as typeof answer;
  for (const part of ["data", "meta"] as const) {
    const schema = part === "data" ? route.answer : route.meta;
    if (!schema) {
      if (sent[part] !== undefined) problems.push(`${title(group, route)}: ${part} is sent but not documented`);
      continue;
    }
    const result = schema.safeParse(sent[part]);
    for (const issue of result.error?.issues ?? []) problems.push(`${title(group, route)}: ${part}.${issue.path.join(".")} ${issue.message}`);
  }
}

export function checkError(group: RouteGroup, route: Route, code: ErrorCode) {
  const known = [...(route.errors ?? []), ...alwaysPossible(group, route)];
  if (!known.includes(code)) problems.push(`${title(group, route)}: ${code} is not documented`);
}
