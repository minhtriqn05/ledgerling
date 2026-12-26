// What a document looks like in the answers of the API, for schema.set("toJSON", ...). userId and __v are internal, so they
// never reach the client. `names` gives the fields that hold another document their name in the answer
// ({ categoryId: "category" }: the services fill it in, with populate or utils/cards.js), and `change` may add or remove more.
export function publicJson(names = {}, change = () => {}) {
  return {
    transform: (_doc, ret) => {
      for (const [field, name] of Object.entries(names)) {
        if (ret[field] !== undefined) ret[name] = ret[field];
        delete ret[field];
      }
      change(ret);
      delete ret.userId;
      delete ret.__v;
      return ret;
    },
  };
}
