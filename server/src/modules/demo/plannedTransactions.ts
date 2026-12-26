import { addDays, daysInMonth, monthDays } from "../../core/time/month.ts";
import { EVERYDAY_DECK, GROCERIES, MONTHLY, OFFICE_LUNCH, ONE_OFF, TODAY_SPENDING, type Item, type Spending } from "./plan.ts";

// The transactions of the demo that a person would have typed: the bills, the everyday spending and the one-off items of
// plan.ts, each on its day. The random numbers come from a fixed seed, so two runs on the same day give the same data.

const RANDOM_SEED = 2026;

type Random = () => number;

// A small random number generator (mulberry32): the same seed always gives the same numbers
function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const dayOf = (month: string, day: number) => `${month}-${String(day).padStart(2, "0")}`;
const SUNDAY = 0;
const MONDAY = 1;
const SATURDAY = 6;
const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const isWeekend = (day: string) => weekdayOf(day) === SUNDAY || weekdayOf(day) === SATURDAY;

// The first day on or after `day` that is a Saturday
export function firstSaturdayFrom(day: string): string {
  let result = day;
  while (weekdayOf(result) !== SATURDAY) result = addDays(result, 1);
  return result;
}

const pickOne = <T>(list: readonly T[], random: Random) => list[Math.floor(random() * list.length)]!;

// A shuffled copy (Fisher-Yates)
function shuffle<T>(list: readonly T[], random: Random): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

type Planned = Item & { day: string };

// One transaction of a kind on a day: a note, a price rounded to 1,000 VND, and its tags most of the time
function everydayItem(base: Spending, day: string, random: Random): Planned {
  const kind = base.weekend && isWeekend(day) ? base.weekend : base;
  const amount = "prices" in kind ? pickOne(kind.prices, random) : Math.round((kind.min + random() * (kind.max - kind.min)) / 1000) * 1000;
  const tags = kind.tags && random() < 0.65 ? kind.tags : [];
  return { day, category: kind.category, note: pickOne(kind.notes, random), amount, wallet: kind.wallet, tags };
}

// `count` of the days, spread evenly: the list is cut into `count` equal parts and one day is picked in each
function spreadDays(days: readonly string[], count: number, random: Random): string[] {
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor((i * days.length) / count);
    const end = Math.max(start + 1, Math.floor(((i + 1) * days.length) / count));
    return days[start + Math.floor(random() * (end - start))]!;
  });
}

// The groceries, the office lunches and the everyday spending of a month, up to today
function everydaySpending(month: string, today: string, random: Random): Planned[] {
  const days = monthDays(month).filter((day) => day <= today);
  const items: Planned[] = [];
  // Groceries every Sunday (today's groceries are in TODAY_SPENDING), office lunch every Monday
  for (const day of days) {
    if (weekdayOf(day) === SUNDAY && day < today) items.push(everydayItem(GROCERIES, day, random));
    if (weekdayOf(day) === MONDAY) items.push(everydayItem(OFFICE_LUNCH, day, random));
  }
  // The deck spread over the month; the current month gets its share of the days that have passed, one card less at most
  // because today's spending (TODAY_SPENDING) comes on top
  const isCurrent = month === today.slice(0, 7);
  const cards = isCurrent ? EVERYDAY_DECK.length - 1 : EVERYDAY_DECK.length;
  const count = Math.min(cards, Math.round((EVERYDAY_DECK.length * days.length) / daysInMonth(month)));
  const deck = shuffle(EVERYDAY_DECK, random).slice(0, count);
  return [...items, ...spreadDays(days, count, random).map((day, i) => everydayItem(deck[i]!, day, random))];
}

// Everything up to today. months: the months of the demo, the oldest first.
export function plannedTransactions(months: readonly string[], today: string): Planned[] {
  const random = createRandom(RANDOM_SEED);
  const everyMonth = months.flatMap((month, index) => [
    ...MONTHLY.map(({ day, amounts, ...item }) => ({ ...item, day: dayOf(month, day), amount: amounts[index % amounts.length]! })),
    ...everydaySpending(month, today, random),
  ]);
  const oneOff = ONE_OFF.map(({ month, day, ...item }) => ({ ...item, day: dayOf(months[month]!, day) }));
  const ofToday = TODAY_SPENDING.map((item) => ({ ...item, day: today }));
  return [...everyMonth, ...oneOff, ...ofToday].filter(({ day }) => day <= today);
}
