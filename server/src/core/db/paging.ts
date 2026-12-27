import type { Query } from "mongoose";
import { fail } from "../errors.ts";
import { together } from "./change.ts";

// A list in pages. By their numbers, with the count of everything there is; or each one behind the other (after): that is as
// quick far down in a long list as at its start, and nothing is shown twice or left out when something is added meanwhile.

// Checked by the schema of the request (core/fields.ts)
export interface Paging {
  page: number;
  limit: number;
  after?: string | undefined;
}

type Direction = 1 | -1;
type Sort = [field: string, direction: Direction][];

// `query` is a find() with its sort, whose last field is _id: so no two documents have the same place
export async function findPage<Doc extends object>(query: Query<Doc[], unknown>, { page, limit, after }: Paging) {
  if (after !== undefined) return findBehind(query, after, limit);
  const [items, total] = await together(
    () => query.skip((page - 1) * limit).limit(limit),
    () => query.model.countDocuments(query.getFilter())
  );
  return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

// One more than asked for tells whether there is a next page
async function findBehind<Doc extends object>(query: Query<Doc[], unknown>, after: string, limit: number) {
  const sort = Object.entries(query.getOptions().sort as Record<string, Direction>);
  const found = await (after ? query.and([behind(sort, readPlace(after, sort))]) : query).limit(limit + 1);
  const items = found.slice(0, limit);
  return { items, meta: { limit, next: found.length > limit ? placeOf(items.at(-1)!, sort) : null } };
}

// The place of a document in the list: the values it is sorted by, after the name of the order they belong to
const nameOf = (sort: Sort) => sort.map(([field, direction]) => (direction === 1 ? field : `-${field}`)).join();
const placeOf = (document: object, sort: Sort) =>
  Buffer.from(JSON.stringify([nameOf(sort), ...sort.map(([field]) => (document as Record<string, unknown>)[field])])).toString("base64url");

type Value = string | number;
const isValue = (value: unknown): value is Value => typeof value === "string" || typeof value === "number";

// It comes back from the client, so it can be anything. Only plain values pass: an object could hold an operator of MongoDB.
function readPlace(place: string, sort: Sort): Value[] {
  let parts: unknown;
  try {
    parts = JSON.parse(Buffer.from(place, "base64url").toString("utf8"));
  } catch {
    // Not one of ours: refused below
  }
  const [name, ...values] = Array.isArray(parts) ? (parts as unknown[]) : [];
  if (name === nameOf(sort) && values.length === sort.length && values.every(isValue)) return values;
  throw fail("VALIDATION_ERROR", "After must be the next of an earlier answer, in the same sort");
}

// Everything that comes later in this order. A field only decides where all the ones before it are equal. The first field
// stands there once more on its own: with it, the database starts reading its index at the right place.
function behind(sort: Sort, values: Value[]) {
  const later = (direction: Direction) => (direction === 1 ? "$gt" : "$lt");
  const [[first, direction]] = sort as [Sort[number]];
  return {
    [first]: { [`${later(direction)}e`]: values[0] },
    $or: sort.map(([field, way], index) => ({
      ...Object.fromEntries(sort.slice(0, index).map(([before], i) => [before, values[i]])),
      [field]: { [later(way)]: values[index] },
    })),
  };
}
