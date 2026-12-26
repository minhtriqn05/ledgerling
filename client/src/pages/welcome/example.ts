// The day and the month the landing page tells about. They are examples (the page says so), but they add up: the four amounts of the
// day make the number of the first scene, and the six categories the total of the chart.
export const DAY = { coffee: 35_000, lunch: 45_000, fuel: 60_000, tea: 45_000 };
export const SPENT_TODAY = DAY.coffee + DAY.lunch + DAY.fuel + DAY.tea;

// The mark in front of what was eaten and drunk: the icon and the color of the default category (defaultCategories.ts on the server)
export const FOOD = { name: 'Food', icon: 'utensils', color: 'var(--accent-coral)' };

export const FOOD_BUDGET = { limit: 2_000_000, used: 1_240_000 };
export const FUEL_BUDGET = { limit: 600_000, used: 540_000 };
export const LOAN = { lent: 200_000, paid: 100_000 };
export const CASH = { actual: 1_655_000, saved: 500_000 };
export const AVAILABLE = 2_140_000;

// category: the English name of a default category. text: the key of a name the defaults do not have.
// terrace, color: the band while it is a field, and once it is data.
interface Band {
  category?: string;
  text?: string;
  total: number;
  terrace: string;
  color: string;
}
export const MONTH: Band[] = [
  { category: 'Food', total: 2_150_000, terrace: '--film-water-1', color: '--accent-coral' },
  { category: 'Home', total: 1_500_000, terrace: '--film-rice-1', color: '--accent-sky' },
  { text: 'welcome.oneDay.fuel.budget', total: 540_000, terrace: '--film-water-2', color: '--accent-teal' },
  { text: 'welcome.fields.shopping', total: 480_000, terrace: '--film-rice-2', color: '--accent-sun' },
  { text: 'welcome.fields.study', total: 390_000, terrace: '--film-water-3', color: '--accent-periwinkle' },
  { category: 'Entertainment', total: 360_000, terrace: '--film-rice-3', color: '--accent-mint' },
];
