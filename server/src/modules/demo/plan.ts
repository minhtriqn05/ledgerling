// What the demo account holds: the money of a junior developer in Ho Chi Minh City who also tutors English at the weekend,
// written in Vietnamese like the default categories of an account made in Vietnamese.
// Only data: plannedTransactions.ts makes the days out of it, demoSeed.ts writes it into the database.
import type { GOAL_SCENES } from "../savings/goalScenes.ts";

export type WalletKey = "cash" | "bank" | "momo";

// A kind of spending: the notes to pick from, the price (one of `prices`, or from min to max), the wallet it is paid from,
// and tags that most of them get. `weekend` is the kind used instead on a Saturday or Sunday.
export type Spending = {
  category: string;
  wallet: WalletKey;
  notes: string[];
  tags?: string[];
  weekend?: Spending;
} & ({ prices: number[] } | { min: number; max: number });

// Something on a day of a month: month 0 is the oldest one
export type At = [month: number, day: number];

export interface Item {
  category: string;
  note: string;
  amount: number;
  wallet: WalletKey;
  tags?: string[];
}

// How many months of data, the current month included
export const MONTH_COUNT = 4;

// The categories of the demo, by a short key: the defaults (named in Vietnamese) and three of the demo user's own.
// A key of a default is its key in categories/defaultCategories.ts.
export const OWN_CATEGORIES: { key: string; name: string; type: "income" | "expense"; color: string; icon: string }[] = [
  { key: "transport", name: "Đi lại", type: "expense", color: "#4A9FE3", icon: "motorbike" },
  { key: "tutoring", name: "Dạy thêm", type: "income", color: "#4A9FE3", icon: "book-open" },
  { key: "freelance", name: "Làm thêm", type: "income", color: "#7D8CE8", icon: "briefcase" },
];

// The three wallets. Cash ("Tiền mặt") is the default wallet every user has (ensureDefaultWallet). They start with enough
// money for every day of the plan: no wallet goes below what is set aside in it, whatever day the demo is seeded on.
export const WALLETS = {
  cash: { initialBalance: 4000000 },
  bank: { name: "Vietcombank", type: "bank", color: "#4A9FE3", initialBalance: 8000000 },
  momo: { name: "MoMo", type: "ewallet", color: "#7D8CE8", initialBalance: 600000 },
} as const;

const WEEKEND_COFFEE: Spending = {
  category: "food", wallet: "momo", tags: ["ban-be"],
  notes: ["Cà phê cuối tuần với bạn", "Học bài ở quán cà phê", "Ăn sáng ở quận 1"],
  prices: [45000, 55000, 65000, 89000, 120000],
};
const COFFEE: Spending = {
  category: "food", wallet: "momo", tags: ["cong-ty"], weekend: WEEKEND_COFFEE,
  notes: ["Cà phê sữa đá", "Highlands Coffee", "Trà sữa Phúc Long", "Cà phê muối", "Cà phê dừa"],
  prices: [29000, 35000, 39000, 45000, 55000],
};
// Lunch at the office is ordered and paid for the whole week on Monday
export const OFFICE_LUNCH: Spending = {
  category: "food", wallet: "cash", tags: ["cong-ty"],
  notes: ["Tiền cơm trưa cả tuần"],
  prices: [250000, 275000, 300000],
};
const DINNER_OUT: Spending = {
  category: "food", wallet: "cash", tags: ["ban-be"],
  notes: ["Lẩu với bạn bè", "Đồ nướng với bạn bè", "Bánh xèo buổi tối", "Hải sản quận 4"],
  min: 150000, max: 420000,
};
const DELIVERY: Spending = {
  category: "food", wallet: "momo", tags: ["an-khuya"],
  notes: ["GrabFood - ăn khuya", "ShopeeFood - cơm chiên", "Giao trà sữa"],
  min: 55000, max: 135000,
};
const WEEKEND_RIDE: Spending = {
  category: "transport", wallet: "momo", tags: ["ban-be"],
  notes: ["Grab ra quận 1", "Be qua nhà bạn"],
  prices: [34000, 42000, 48000, 56000],
};
const RIDE: Spending = {
  category: "transport", wallet: "momo", tags: ["cong-ty"], weekend: WEEKEND_RIDE,
  notes: ["Grab bike đi làm", "Grab về nhà sau giờ làm", "Be đi làm", "GrabCar ngày mưa"],
  prices: [22000, 28000, 32000, 36000, 41000, 89000],
};
const PETROL: Spending = { category: "transport", wallet: "cash", notes: ["Đổ xăng"], prices: [80000, 85000, 90000, 95000] };
const FUN: Spending = {
  category: "leisure", wallet: "bank", tags: ["ban-be"],
  notes: ["Vé xem phim CGV", "Hát karaoke với bạn", "Quán board game", "Chơi bowling", "Nghe nhạc acoustic"],
  min: 90000, max: 360000,
};
export const GROCERIES: Spending = {
  category: "food", wallet: "cash", tags: ["nha"],
  notes: ["Đi chợ Bách Hóa Xanh", "Mua đồ ở Co.opmart", "Rau củ ở chợ", "WinMart - trứng, gạo, sữa"],
  min: 140000, max: 520000,
};

// The everyday spending of a full month, as a deck of cards: each month gets exactly these (the current month
// its share of the days that have passed), shuffled and spread over the days, so no month looks empty or lopsided
export const EVERYDAY_DECK = [COFFEE, COFFEE, DINNER_OUT, DINNER_OUT, RIDE, RIDE, FUN, DELIVERY, PETROL];
// Together with the weekly items (groceries on Sunday, office lunch on Monday, tutoring on Saturday), the monthly bills,
// the rules, the one-off items, the debts and the savings lines, a full month has about 30-38 transactions, never more
// than 40.

// Same day of every month. Amounts that differ per month are listed oldest month first.
export const MONTHLY: (Omit<Item, "amount"> & { day: number; amounts: number[] })[] = [
  { day: 2, category: "health", note: "Phí tập gym", amounts: [450000], wallet: "bank" },
  { day: 6, category: "growth", note: "Lớp IELTS buổi tối", amounts: [1500000], wallet: "bank", tags: ["hoc"] },
  { day: 7, category: "otherExpense", note: "Gửi tiền cho bố mẹ", amounts: [2000000], wallet: "bank", tags: ["gia-dinh"] },
  { day: 8, category: "home", note: "Internet FPT", amounts: [220000], wallet: "bank" },
  { day: 14, category: "home", note: "Tiền điện", amounts: [612400, 648900, 571300, 498700], wallet: "bank" },
];
// One-off items, by month (0 = the oldest month, 3 = the current one). Those after today are left out.
export const ONE_OFF: (Item & { month: number; day: number })[] = [
  { month: 0, day: 12, category: "freelance", note: "Làm website cho tiệm bánh", amount: 3200000, wallet: "bank", tags: ["lam-them"] },
  { month: 0, day: 21, category: "health", note: "Lấy cao răng", amount: 350000, wallet: "bank" },
  { month: 0, day: 27, category: "leisure", note: "Vé concert", amount: 650000, wallet: "bank", tags: ["ban-be"] },
  { month: 1, day: 9, category: "occasions", note: "Mừng cưới bạn thân", amount: 500000, wallet: "cash", tags: ["ban-be"] },
  { month: 1, day: 19, category: "clothing", note: "Giày chạy bộ", amount: 1190000, wallet: "bank" },
  { month: 1, day: 24, category: "bonus", note: "Thưởng hiệu suất nhóm", amount: 1500000, wallet: "bank", tags: ["cong-ty"] },
  { month: 2, day: 15, category: "freelance", note: "Landing page cho quán cà phê", amount: 2500000, wallet: "bank", tags: ["lam-them"] },
  { month: 2, day: 26, category: "growth", note: "Mua sách ở Fahasa", amount: 268000, wallet: "bank", tags: ["hoc"] },
  { month: 2, day: 28, category: "savingsInterest", note: "Lãi tiết kiệm Vietcombank", amount: 42000, wallet: "bank" },
  { month: 3, day: 2, category: "clothing", note: "Áo sơ mi đi làm", amount: 350000, wallet: "bank", tags: ["cong-ty"] },
  { month: 3, day: 3, category: "otherExpense", note: "Bàn phím cơ", amount: 1350000, wallet: "bank", tags: ["cong-ty"] },
  { month: 3, day: 9, category: "gifts", note: "Bố mẹ cho tiền sinh nhật", amount: 1000000, wallet: "cash", tags: ["gia-dinh"] },
];
// Spending of today, so the current month always reaches today and the budgets below have something to measure
export const TODAY_SPENDING: Item[] = [
  { category: "food", note: "Cà phê sữa đá", amount: 29000, wallet: "momo", tags: ["cong-ty"] },
  { category: "food", note: "Đi chợ Bách Hóa Xanh", amount: 186000, wallet: "cash", tags: ["nha"] },
];
// Money moved between the wallets, same day of every month
export const MONTHLY_TRANSFERS: { day: number; from: WalletKey; to: WalletKey; amount: number; note: string }[] = [
  { day: 5, from: "bank", to: "cash", amount: 2000000, note: "Rút tiền ATM" },
  { day: 7, from: "bank", to: "momo", amount: 500000, note: "Nạp tiền MoMo" },
];

// Debts, by month (0 = the oldest month) and day, like the one-off items. Each payment is the same, a later month or day.
// Interest is a transaction of its own (Ngân hàng / Tiền lãi), never part of a payment.
interface Payment {
  at: At;
  amount: number;
  wallet: WalletKey;
  note: string;
  interest?: number;
}
export const DEBTS: (Omit<Payment, "interest"> & { kind: "borrow" | "lend"; person: string; dueInDays?: number; payments: Payment[] })[] = [
  {
    kind: "lend", person: "Quang", amount: 500000, wallet: "momo", at: [0, 15], note: "Cho Quang mượn tiền đóng học",
    payments: [{ at: [1, 3], amount: 500000, wallet: "momo", note: "Quang trả đủ" }],
  },
  {
    kind: "borrow", person: "Anh Hùng", amount: 3000000, wallet: "bank", at: [1, 18], dueInDays: 30, note: "Mượn tiền sửa laptop",
    payments: [
      { at: [2, 20], amount: 1000000, wallet: "bank", note: "Trả anh Hùng đợt 1", interest: 30000 },
      { at: [3, 1], amount: 500000, wallet: "bank", note: "Trả anh Hùng đợt 2" },
    ],
  },
  {
    kind: "lend", person: "Minh Thư", amount: 1200000, wallet: "cash", at: [1, 26], dueInDays: 20, note: "Cho Minh Thư mượn tiền mua điện thoại",
    payments: [{ at: [3, 2], amount: 400000, wallet: "cash", note: "Minh Thư trả trước một phần" }],
  },
];

// Budgets of the current month, worked out from what was really spent, so the demo always shows Ăn uống over 100%,
// Hưởng thụ and Nhà cửa between 80% and 100%, and two healthy ones. target = the percent aimed at,
// min/max = the range it must stay in once the amount is rounded.
export const BUDGET_PLANS = [
  { category: "food", target: 108, min: 103, max: 118 },
  { category: "leisure", target: 86, min: 83, max: 92 },
  { category: "home", target: 89, min: 83, max: 95 },
  { category: "transport", target: 58, min: 40, max: 75 },
  { category: "clothing", target: 46, min: 30, max: 70 },
];

// Savings goals at three different stages, each a landscape of its own. Each contribution is set aside from a wallet on a [month, day] like the
// one-off items; the ones of the current month are on the 1st, so the stages hold on any day of the month.
interface PlannedGoal {
  name: string;
  targetAmount: number;
  deadlineInDays: number | null;
  color: string;
  scene: (typeof GOAL_SCENES)[number];
  contributions: [at: At, amount: number, wallet: WalletKey, note: string][];
}
export const GOALS: PlannedGoal[] = [
  {
    name: "Du lịch Đà Nẵng", targetAmount: 6000000, deadlineInDays: 60, color: "#4A9FE3", scene: "beach",
    contributions: [
      [[0, 17], 1500000, "bank", "Từ tiền làm website"], [[1, 19], 1200000, "bank", ""],
      [[2, 18], 1000000, "bank", "Từ tiền làm landing page"], [[3, 1], 1500000, "cash", "Để dành tháng này"],
    ],
  },
  {
    name: "Quỹ khẩn cấp", targetAmount: 30000000, deadlineInDays: null, color: "#3DB383", scene: "terraces",
    contributions: [
      [[0, 3], 3000000, "bank", "Lần đầu"], [[1, 3], 2500000, "bank", ""], [[2, 2], 2000000, "bank", ""],
      [[3, 1], 1500000, "bank", "Một phần tiền thưởng"],
    ],
  },
  {
    name: "Laptop mới", targetAmount: 25000000, deadlineInDays: 240, color: "#7D8CE8", scene: "city",
    contributions: [[[2, 14], 2000000, "bank", "Bắt đầu"], [[3, 1], 1500000, "bank", ""]],
  },
];

// They make their transactions themselves, like the rules of any user, so none of those is written by hand here.
// firstDay: of the oldest month, or the first Saturday of it. A transaction of a rule goes to the default wallet (cash);
// `wallet` moves those that are really paid through the bank.
interface PlannedRule {
  category: string;
  amount: number;
  note: string;
  frequency: "monthly" | "weekly";
  firstDay: number | "saturday";
  wallet?: WalletKey;
}
export const RULES: PlannedRule[] = [
  { category: "salary", amount: 15500000, note: "Lương tháng", frequency: "monthly", firstDay: 5, wallet: "bank" },
  { category: "home", amount: 4200000, note: "Tiền thuê phòng - Bình Thạnh", frequency: "monthly", firstDay: 1, wallet: "bank" },
  { category: "leisure", amount: 59000, note: "Spotify Premium", frequency: "monthly", firstDay: 1, wallet: "bank" },
  { category: "tutoring", amount: 350000, note: "Dạy tiếng Anh cuối tuần", frequency: "weekly", firstDay: "saturday" },
];

// What the demo user adds most often, for the chips of Quick add
export const TEMPLATES = [
  { name: "Cà phê sáng", category: "food", amount: 29000, note: "Cà phê sữa đá" },
  { name: "Grab đi làm", category: "transport", amount: 32000, note: "Grab bike đi làm" },
  { name: "Cơm trưa gần công ty", category: "food", amount: 45000, note: "Cơm tấm gần công ty" },
];
