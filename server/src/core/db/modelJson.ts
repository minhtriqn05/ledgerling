import type { ToObjectOptions } from "mongoose";

type Json = Record<string, unknown>;

// What a document looks like in the answers of the API, for schema.set("toJSON", ...). userId is internal, so it never
// reaches the client. `names` gives the fields that hold another document their name in the answer
// ({ categoryId: "category" }: the services fill it in, with populate or core/cards.ts), and `change` may add or remove more.
// A document from before `version` existed has none: it was never changed since. (A populated one only shows what was asked for.)
export function publicJson(names: Record<string, string> = {}, change: (json: Json) => void = () => {}): ToObjectOptions {
  return {
    transform: (document: { isSelected(field: string): boolean }, json: Json) => {
      for (const [field, name] of Object.entries(names)) {
        if (json[field] !== undefined) json[name] = json[field];
        delete json[field];
      }
      delete json.userId;
      delete json.__v;
      if (document.isSelected("version")) json.version ??= 0;
      change(json);
      return json;
    },
  };
}
