import api, { type Answer, type RequestOptions } from './client.ts';
import type { AnswerOf, BodyOf, MetaOf, QueryOf, Route } from './types.ts';

// Calls one route of the API by the name it has in the documentation:
//   call('PATCH /debts/{id}', { path: { id }, body: changes })
// What it takes and what it answers is known from the description the server gives of itself (schema.ts). A request that
// fails throws: show the error with getErrorMessage() from client.ts.

type NamesIn<Path extends string> = Path extends `${string}{${infer Name}}${infer Rest}` ? Name | NamesIn<Rest> : never;
type PathOf<R extends Route> = [NamesIn<R>] extends [never] ? { path?: never } : { path: Record<NamesIn<R>, string> };
type Sent<R extends Route> = [BodyOf<R>] extends [never] ? { body?: never } : { body: BodyOf<R> };
type Asked<R extends Route> = [QueryOf<R>] extends [never] ? { query?: never } : { query?: QueryOf<R> };
// How it is sent, for the few that are not sent like all others
type How = Pick<RequestOptions, 'timeout' | 'kept'>;
type Options<R extends Route> = PathOf<R> & Sent<R> & Asked<R> & { how?: How };
// Only a route that needs something has to be given something
type Given<R extends Route> = object extends Options<R> ? [options?: Options<R>] : [options: Options<R>];

interface AnyOptions {
  path?: Record<string, string>;
  body?: unknown;
  query?: Record<string, unknown>;
  how?: How;
}

const asked = (how?: How): [How?] => (how ? [how] : []);
const METHODS = {
  GET: (url: string, { query }: AnyOptions) => (query ? api.get(url, { params: query }) : api.get(url)),
  POST: (url: string, { body, how }: AnyOptions) => (body === undefined ? api.post(url) : api.post(url, body, ...asked(how))),
  PUT: (url: string, { body }: AnyOptions) => api.put(url, body),
  PATCH: (url: string, { body, how }: AnyOptions) => (body === undefined ? api.patch(url) : api.patch(url, body, ...asked(how))),
  DELETE: (url: string, { body, how }: AnyOptions) =>
    body === undefined ? api.delete(url, ...asked(how)) : api.delete(url, { ...how, data: body }),
};

// The whole answer: { data, meta }
export async function callForAll<R extends Route>(route: R, ...given: Given<R>): Promise<{ data: AnswerOf<R>; meta: MetaOf<R> }> {
  const options: AnyOptions = given[0] ?? {};
  const [method, address] = route.split(' ') as [keyof typeof METHODS, string];
  const url = address.replace(/\{(\w+)\}/g, (_, name: string) => options.path?.[name] ?? '');
  const { data }: Answer = await METHODS[method](url, options);
  return data as { data: AnswerOf<R>; meta: MetaOf<R> };
}

export async function call<R extends Route>(route: R, ...given: Given<R>): Promise<AnswerOf<R>> {
  return (await callForAll(route, ...given)).data;
}
