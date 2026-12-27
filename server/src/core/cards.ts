// An answer often shows another document in the place of its id: a transaction has the name and the color of its category.
// populate() asks the database for each of them; these two do the same with documents that were read already.

type Card = Record<string, unknown>;
type Cards = Record<string, (id: unknown) => Card | null>;

// cardsOf(wallets, "name color") returns (id) => { _id, name, color }, or null for an id that is not in the list.
// select is the one populate() takes.
export function cardsOf(documents: readonly { _id: unknown }[], select: string) {
  const fields = ["_id", ...select.split(" ")];
  const cards = new Map<string, Card>(
    documents.map((document) => [String(document._id), Object.fromEntries(fields.map((field) => [field, (document as Card)[field]]))])
  );
  return (id: unknown) => cards.get(String(id)) ?? null;
}

// withCards(budget.toJSON(), { category: cardsOf(categories, "name color") }): a field that has no id stays as it is
export function withCards<Json extends object>(json: Json, cards: Cards): Json {
  const fields = Object.entries(cards).filter(([field]) => (json as Card)[field]);
  return { ...json, ...Object.fromEntries(fields.map(([field, cardOf]) => [field, cardOf((json as Card)[field])])) };
}
