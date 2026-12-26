// An answer often shows another document in the place of its id: a transaction has the name and the color of its category.
// populate() asks the database for each of them; these two do the same with documents that were read already.

// cardsOf(wallets, "name color") returns (id) => { _id, name, color }, or null for an id that is not in the list.
// `select` is the one populate() takes.
export function cardsOf(documents, select) {
  const fields = ["_id", ...select.split(" ")];
  const cards = new Map(
    documents.map((document) => [String(document._id), Object.fromEntries(fields.map((field) => [field, document[field]]))])
  );
  return (id) => cards.get(String(id)) ?? null;
}

// withCards(budget.toJSON(), { category: cardsOf(categories, "name color") }): a field that has no id stays as it is
export function withCards(json, cards) {
  const fields = Object.keys(cards).filter((field) => json[field]);
  return { ...json, ...Object.fromEntries(fields.map((field) => [field, cards[field](json[field])])) };
}
