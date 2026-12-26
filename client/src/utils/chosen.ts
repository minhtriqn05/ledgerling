// What is chosen in a form, by its id: from the list, or what the edited thing has already. The list may still be on its way
// (undefined), and an old category or wallet may not be in it.
export const chosenIn = <Option extends { _id: string }>(list: Option[] | null | undefined, id: string | null | undefined, own?: Option | null) => [...(list ?? []), own].find((option) => option?._id === id);
