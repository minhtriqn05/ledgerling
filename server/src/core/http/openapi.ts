import { z } from "zod";
import { ERRORS, type ErrorCode } from "../errors.ts";
import { accessOf, type Route, type RouteGroup } from "./route.ts";

// Writes the OpenAPI description of the API from its routes (core/http/route.ts): the page /api-docs shows it.

type Json = Record<string, unknown>;
const REF = "#/components/schemas/";

// A schema with a name (.meta({ id })) stands once under components, and everywhere else is a link to it
function describe(schema: z.ZodType, io: "input" | "output", schemas: Json): Json {
  const { definitions = {}, ...shape } = z.toJSONSchema(schema, {
    target: "openapi-3.0",
    io,
    unrepresentable: "any",
    override: ({ jsonSchema }) => {
      // A field that is never allowed is not part of what can be sent
      const properties = jsonSchema.properties as Record<string, Json> | undefined;
      for (const [name, property] of Object.entries(properties ?? {})) if (property.not) delete properties?.[name];
      // "null" has no name of its own in OpenAPI 3.0: what is left of it says "anything"
      if (jsonSchema.anyOf) jsonSchema.anyOf = jsonSchema.anyOf.filter((one) => Object.keys(one).length > 0);
    },
  }) as Json & { definitions?: Json };
  const linked = (value: unknown): unknown => JSON.parse(JSON.stringify(value).replaceAll('"#/definitions/', `"${REF}`));
  for (const [name, definition] of Object.entries(definitions)) schemas[name] ??= linked(definition);
  return linked(shape) as Json;
}

const json = (schema: Json) => ({ "application/json": { schema } });

function answerOf(route: Route, schemas: Json): Json {
  if (route.file) return { description: route.summary, content: { [route.file]: { schema: { type: "string" } } } };
  const properties: Json = { success: { type: "boolean", example: true } };
  if (route.answer) properties.data = describe(route.answer, "output", schemas);
  if (route.meta) properties.meta = describe(route.meta, "output", schemas);
  return { description: "OK", content: json({ type: "object", properties }) };
}

// One answer for each status, with the codes a client can meet
function errorsOf(codes: readonly ErrorCode[]): Json {
  const byStatus = Map.groupBy(codes, (code) => ERRORS[code]);
  return Object.fromEntries(
    [...byStatus].map(([status, list]) => [
      status,
      { description: list.join(", "), content: json({ allOf: [{ $ref: `${REF}ErrorResponse` }], properties: { code: { enum: list } } }) },
    ])
  );
}

function parametersOf(route: Route, schemas: Json): Json[] {
  return (["params", "query"] as const).flatMap((place) => {
    const schema = route[place];
    if (!schema) return [];
    const { properties = {}, required = [] } = describe(schema, "input", schemas) as { properties?: Record<string, Json>; required?: string[] };
    return Object.entries(properties).map(([name, { description, ...shape }]) => ({
      in: place === "params" ? "path" : "query",
      name,
      required: place === "params" || required.includes(name),
      ...(description !== undefined && { description }),
      schema: shape,
    }));
  });
}

// What every route of a kind can answer, without writing it down each time
export const alwaysPossible = (group: RouteGroup, route: Route): ErrorCode[] => [
  ...(route.body || route.query ? (["VALIDATION_ERROR"] as const) : []),
  ...(accessOf(group, route) === "public" ? [] : (["TOKEN_MISSING", "TOKEN_INVALID"] as const)),
  ...(accessOf(group, route) === "admin" ? (["FORBIDDEN"] as const) : []),
  ...(route.method === "post" && accessOf(group, route) !== "public" ? (["IDEMPOTENCY_KEY_INVALID", "IDEMPOTENCY_KEY_REUSED"] as const) : []),
  ...(route.notForDemo ? (["DEMO_READ_ONLY"] as const) : []),
  "RATE_LIMITED",
  "INTERNAL_ERROR",
];

// "/goals" and "/:id" → "/goals/:id"
export const addressOf = (group: RouteGroup, route: Route) => [group.path, route.path].filter((part) => part !== "/").join("") || "/";

export function describeApi(groups: readonly RouteGroup[], info: Json): Json {
  const schemas: Json = {};
  const paths: Record<string, Json> = {};
  for (const group of groups) {
    for (const route of group.routes) {
      const path = addressOf(group, route).replace(/:(\w+)/g, "{$1}");
      const parameters = parametersOf(route, schemas);
      (paths[path] ??= {})[route.method] = {
        summary: route.summary,
        ...(route.description && { description: route.description }),
        tags: [group.tag],
        ...(accessOf(group, route) !== "public" && { security: [{ bearerAuth: [] }] }),
        ...(parameters.length > 0 && { parameters }),
        ...(route.body && { requestBody: { required: true, content: json(describe(route.body, "input", schemas)) } }),
        responses: {
          [route.status ?? 200]: answerOf(route, schemas),
          ...errorsOf([...new Set([...(route.errors ?? []), ...alwaysPossible(group, route)])]),
        },
      };
    }
  }
  return { ...info, tags: groups.map(({ tag, description }) => ({ name: tag, description })), paths, components: { schemas } };
}
