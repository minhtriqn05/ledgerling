// Names are the same whatever their case: "Food" and "food". The unique indexes of the models use this collation, and a
// query finds a name through them only when it asks for the same one.
export const NAME_COLLATION = { locale: "en", strength: 2 } as const;
