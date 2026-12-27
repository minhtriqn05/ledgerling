// The neighbours with the same `group` together, to draw them under one name: [{ name, rows: [{ option, index }] }].
// index is the place in the flat list, which is what the arrow keys count.
export function groupOptions<Option extends { group: string }>(options: Option[]) {
  const groups: { name: string; rows: { option: Option; index: number }[] }[] = [];
  options.forEach((option, index) => {
    const current = groups.at(-1);
    if (current?.name === option.group) current.rows.push({ option, index });
    else groups.push({ name: option.group, rows: [{ option, index }] });
  });
  return groups;
}
