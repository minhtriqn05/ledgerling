// One page of a list and the numbers of its pages. `query` is a Mongoose find() with its sort; the page and the total are
// read at the same time. `page` and `limit` were checked by the request validation.
export async function findPage(query, { page, limit }) {
  const [items, total] = await Promise.all([
    query.skip((page - 1) * limit).limit(limit),
    query.model.countDocuments(query.getFilter()),
  ]);
  return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
