// What is chosen in a form, by its id: from the list, or what the edited thing has already. The list may still be on its way
// (undefined), and an old category or wallet may not be in it.
export const chosenIn = (list, id, own) => [...(list ?? []), own].find((option) => option?._id === id);
