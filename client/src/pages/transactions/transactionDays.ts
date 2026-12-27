import type { MetaOf, Transaction } from '../../api/types.ts';
import { toDateInput } from '../../utils/vnDate.ts';

type DayNets = MetaOf<'GET /transactions'>['days'];
export interface Group<Row> {
  day: string | null; // null: one list without days
  net?: number; // what came in minus what went out that day, undefined until the API has said it
  rows: Row[];
}

// The rows under their day in Vietnam, in the order they come in. By amount the days would be torn apart, so there it stays
// one list. The sum of a day is that of the API: the rows of a page can be only a part of it.
export function groupByDay<Row extends Pick<Transaction, 'date'>>(rows: Row[], sort: string, nets: DayNets = []): Group<Row>[] {
  if (!sort.endsWith('date')) return [{ day: null, rows }];
  const groups: Group<Row>[] = [];
  for (const row of rows) {
    const day = toDateInput(row.date);
    const last = groups.at(-1);
    if (last?.day === day) last.rows.push(row);
    else groups.push({ day, net: nets.find((other) => other.day === day)?.net, rows: [row] });
  }
  return groups;
}
