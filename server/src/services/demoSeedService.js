import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import Budget from "../models/Budget.js";
import RecurringRule from "../models/RecurringRule.js";
import Goal from "../models/Goal.js";
import TransactionTemplate from "../models/TransactionTemplate.js";
import Notification from "../models/Notification.js";
import Wallet from "../models/Wallet.js";
import Transfer from "../models/Transfer.js";
import Debt from "../models/Debt.js";
import { DEMO_AVATAR, DEMO_EMAIL, DEMO_NAME } from "../utils/demo.js";
import { DEFAULT_CATEGORIES, defaultCategoryDoc } from "../utils/defaultCategories.js";
import { savingNote } from "../utils/savingNotes.js";
import { addDays, currentMonth, dayNoon, daysInMonth, monthRange, shiftMonth, todayInVietnam } from "../utils/month.js";
import { processDueRules } from "./recurringService.js";
import { ensureWeeklySummary, notifyBudgetThresholds } from "./notificationService.js";
import { ensureDefaultWallet } from "./walletService.js";
import { DATA_VERSION } from "./upgradeService.js";

// Fills the demo account (demo@example.com) with believable data for the landing page's "Try the demo" button:
// the money of a junior developer in Ho Chi Minh City who also tutors English at the weekend, written in Vietnamese
// like the default categories of an account made in Vietnamese.
// Only the demo user's own documents are deleted and made again; nobody else's data is touched.
// Dates are counted back from today (Vietnam time): the last 4 months, the current one up to today and never later.
// The random numbers come from a fixed seed, so two runs on the same day give the same data.

const SALT_ROUNDS = 10;
const LANGUAGE = "vi";
// Every collection that holds documents of a user (by userId). The User document itself is kept (see resetUser).
const OWNED_MODELS = [Transaction, Budget, RecurringRule, Goal, TransactionTemplate, Notification, Category, Wallet, Transfer, Debt];
const RANDOM_SEED = 2026;
// How many months of data, the current month included
const MONTH_COUNT = 4;

// The categories of the demo, by a short key: the defaults (named in Vietnamese) and three of the demo user's own.
// A key of a default is its key in utils/defaultCategories.js.
const OWN_CATEGORIES = [
  { key: "transport", name: "Đi lại", type: "expense", color: "#4A9FE3", icon: "motorbike" },
  { key: "tutoring", name: "Dạy thêm", type: "income", color: "#4A9FE3", icon: "book-open" },
  { key: "freelance", name: "Làm thêm", type: "income", color: "#7D8CE8", icon: "briefcase" },
];

// The three wallets. Cash ("Tiền mặt") is the default wallet every user has (ensureDefaultWallet). They start with enough
// money for every day of the plan: no wallet goes below what is set aside in it, whatever day the demo is seeded on.
const WALLETS = {
  cash: { initialBalance: 4000000 },
  bank: { name: "Vietcombank", type: "bank", color: "#4A9FE3", initialBalance: 8000000 },
  momo: { name: "MoMo", type: "ewallet", color: "#7D8CE8", initialBalance: 600000 },
};

// Kinds of spending: the notes to pick from, the price (one of `prices`, or from min to max),
// the wallet it is paid from, and tags that most of them get. `weekend` is the kind used instead on a Saturday or Sunday.
const WEEKEND_COFFEE = {
  category: "food", wallet: "momo", tags: ["friends"],
  notes: ["Cà phê cuối tuần với bạn", "Học bài ở quán cà phê", "Ăn sáng ở quận 1"],
  prices: [45000, 55000, 65000, 89000, 120000],
};
const COFFEE = {
  category: "food", wallet: "momo", tags: ["work"], weekend: WEEKEND_COFFEE,
  notes: ["Cà phê sữa đá", "Highlands Coffee", "Trà sữa Phúc Long", "Cà phê muối", "Cà phê dừa"],
  prices: [29000, 35000, 39000, 45000, 55000],
};
// Lunch at the office is ordered and paid for the whole week on Monday
const OFFICE_LUNCH = {
  category: "food", wallet: "cash", tags: ["work"],
  notes: ["Tiền cơm trưa cả tuần"],
  prices: [250000, 275000, 300000],
};
const DINNER_OUT = {
  category: "food", wallet: "cash", tags: ["friends"],
  notes: ["Lẩu với bạn bè", "Đồ nướng với bạn bè", "Bánh xèo buổi tối", "Hải sản quận 4"],
  min: 150000, max: 420000,
};
const DELIVERY = {
  category: "food", wallet: "momo", tags: ["food"],
  notes: ["GrabFood - ăn khuya", "ShopeeFood - cơm chiên", "Giao trà sữa"],
  min: 55000, max: 135000,
};
const WEEKEND_RIDE = {
  category: "transport", wallet: "momo", tags: ["friends"],
  notes: ["Grab ra quận 1", "Be qua nhà bạn"],
  prices: [34000, 42000, 48000, 56000],
};
const RIDE = {
  category: "transport", wallet: "momo", tags: ["work"], weekend: WEEKEND_RIDE,
  notes: ["Grab bike đi làm", "Grab về nhà sau giờ làm", "Be đi làm", "GrabCar ngày mưa"],
  prices: [22000, 28000, 32000, 36000, 41000, 89000],
};
const PETROL = { category: "transport", wallet: "cash", notes: ["Đổ xăng"], prices: [80000, 85000, 90000, 95000] };
const FUN = {
  category: "leisure", wallet: "bank", tags: ["friends"],
  notes: ["Vé xem phim CGV", "Hát karaoke với bạn", "Quán board game", "Chơi bowling", "Nghe nhạc acoustic"],
  min: 90000, max: 360000,
};
const GROCERIES = {
  category: "food", wallet: "cash", tags: ["home"],
  notes: ["Đi chợ Bách Hóa Xanh", "Mua đồ ở Co.opmart", "Rau củ ở chợ", "WinMart - trứng, gạo, sữa"],
  min: 140000, max: 520000,
};

// The everyday spending of a full month, as a deck of cards: each month gets exactly these (the current month
// its share of the days that have passed), shuffled and spread over the days, so no month looks empty or lopsided
const EVERYDAY_DECK = [COFFEE, COFFEE, DINNER_OUT, DINNER_OUT, RIDE, RIDE, FUN, DELIVERY, PETROL];
// Together with the weekly items (groceries on Sunday, office lunch on Monday, tutoring on Saturday), the monthly bills,
// the rules, the one-off items, the debts and the savings lines, a full month has about 30-38 transactions, never more
// than 40.

// Same day of every month. Amounts that differ per month are listed oldest month first.
const MONTHLY = [
  { day: 2, category: "health", note: "Phí tập gym", amounts: [450000], wallet: "bank" },
  { day: 6, category: "growth", note: "Lớp IELTS buổi tối", amounts: [1500000], wallet: "bank", tags: ["study"] },
  { day: 7, category: "otherExpense", note: "Gửi tiền cho bố mẹ", amounts: [2000000], wallet: "bank", tags: ["family"] },
  { day: 8, category: "home", note: "Internet FPT", amounts: [220000], wallet: "bank" },
  { day: 14, category: "home", note: "Tiền điện", amounts: [612400, 648900, 571300, 498700], wallet: "bank" },
];
// One-off items, by month (0 = the oldest month, 3 = the current one). Those after today are left out.
const ONE_OFF = [
  { month: 0, day: 12, category: "freelance", note: "Làm website cho tiệm bánh", amount: 3200000, wallet: "bank", tags: ["freelance"] },
  { month: 0, day: 21, category: "health", note: "Lấy cao răng", amount: 350000, wallet: "bank" },
  { month: 0, day: 27, category: "leisure", note: "Vé concert", amount: 650000, wallet: "bank", tags: ["friends"] },
  { month: 1, day: 9, category: "occasions", note: "Mừng cưới bạn thân", amount: 500000, wallet: "cash", tags: ["friends"] },
  { month: 1, day: 19, category: "clothing", note: "Giày chạy bộ", amount: 1190000, wallet: "bank" },
  { month: 1, day: 24, category: "bonus", note: "Thưởng hiệu suất nhóm", amount: 1500000, wallet: "bank", tags: ["work"] },
  { month: 2, day: 15, category: "freelance", note: "Landing page cho quán cà phê", amount: 2500000, wallet: "bank", tags: ["freelance"] },
  { month: 2, day: 26, category: "growth", note: "Mua sách ở Fahasa", amount: 268000, wallet: "bank", tags: ["study"] },
  { month: 2, day: 28, category: "savingsInterest", note: "Lãi tiết kiệm Vietcombank", amount: 42000, wallet: "bank" },
  { month: 3, day: 2, category: "clothing", note: "Áo sơ mi đi làm", amount: 350000, wallet: "bank", tags: ["work"] },
  { month: 3, day: 3, category: "otherExpense", note: "Bàn phím cơ", amount: 1350000, wallet: "bank", tags: ["work"] },
  { month: 3, day: 9, category: "gifts", note: "Bố mẹ cho tiền sinh nhật", amount: 1000000, wallet: "cash", tags: ["family"] },
];
// Spending of today, so the current month always reaches today and the budgets below have something to measure
const TODAY_SPENDING = [
  { category: "food", note: "Cà phê sữa đá", amount: 29000, wallet: "momo", tags: ["work"] },
  { category: "food", note: "Đi chợ Bách Hóa Xanh", amount: 186000, wallet: "cash", tags: ["home"] },
];
// Money moved between the wallets, same day of every month
const MONTHLY_TRANSFERS = [
  { day: 5, from: "bank", to: "cash", amount: 2000000, note: "Rút tiền ATM" },
  { day: 7, from: "bank", to: "momo", amount: 500000, note: "Nạp tiền MoMo" },
];

// Debts, by month (0 = the oldest month) and day, like the one-off items. Each payment is the same, a later month or day.
// Interest is a transaction of its own (Ngân hàng / Tiền lãi), never part of a payment.
const DEBTS = [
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
const BUDGET_PLANS = [
  { category: "food", target: 108, min: 103, max: 118 },
  { category: "leisure", target: 86, min: 83, max: 92 },
  { category: "home", target: 89, min: 83, max: 95 },
  { category: "transport", target: 58, min: 40, max: 75 },
  { category: "clothing", target: 46, min: 30, max: 70 },
];

// Savings goals at three different stages. Each contribution is set aside from a wallet on a [month, day] like the
// one-off items; the ones of the current month are on the 1st, so the stages hold on any day of the month.
const GOALS = [
  {
    name: "Du lịch Đà Nẵng", targetAmount: 6000000, deadlineInDays: 60, color: "#4A9FE3",
    contributions: [
      [[0, 17], 1500000, "bank", "Từ tiền làm website"], [[1, 19], 1200000, "bank", ""],
      [[2, 18], 1000000, "bank", "Từ tiền làm landing page"], [[3, 1], 1500000, "cash", "Để dành tháng này"],
    ],
  },
  {
    name: "Quỹ khẩn cấp", targetAmount: 30000000, deadlineInDays: null, color: "#3DB383",
    contributions: [
      [[0, 3], 3000000, "bank", "Lần đầu"], [[1, 3], 2500000, "bank", ""], [[2, 2], 2000000, "bank", ""],
      [[3, 1], 1500000, "bank", "Một phần tiền thưởng"],
    ],
  },
  {
    name: "Laptop mới", targetAmount: 25000000, deadlineInDays: 240, color: "#7D8CE8",
    contributions: [[[2, 14], 2000000, "bank", "Bắt đầu"], [[3, 1], 1500000, "bank", ""]],
  },
];

// A small random number generator (mulberry32): the same seed always gives the same numbers
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dayOf = (month, day) => `${month}-${String(day).padStart(2, "0")}`;
// 0 = Sunday ... 6 = Saturday
const weekdayOf = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();
const isWeekend = (day) => weekdayOf(day) === 0 || weekdayOf(day) === 6;

// Every day from `from` to `to`, both included
function daysBetween(from, to) {
  const days = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

const pickOne = (list, random) => list[Math.floor(random() * list.length)];

// A shuffled copy (Fisher-Yates)
function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// One transaction of a kind on a day: a note, a price rounded to 1,000 VND, and its tags most of the time
function everydayItem(baseKind, day, random) {
  const kind = baseKind.weekend && isWeekend(day) ? baseKind.weekend : baseKind;
  const amount = kind.prices ? pickOne(kind.prices, random) : Math.round((kind.min + random() * (kind.max - kind.min)) / 1000) * 1000;
  const tags = kind.tags && random() < 0.65 ? kind.tags : [];
  return { day, category: kind.category, note: pickOne(kind.notes, random), amount, wallet: kind.wallet, tags };
}

// `count` days between from and to, spread evenly: the range is cut into `count` equal parts and one day is picked in each
function spreadDays(from, to, count, random) {
  const days = daysBetween(from, to);
  return Array.from({ length: count }, (_, i) => {
    const start = Math.floor((i * days.length) / count);
    const end = Math.max(start + 1, Math.floor(((i + 1) * days.length) / count));
    return days[start + Math.floor(random() * (end - start))];
  });
}

// The transactions written by hand (the recurring rules make their own), as { day, category, note, amount, wallet, tags }
function buildTransactions(months, today, random) {
  const list = [];
  const add = (item) => item.day <= today && list.push({ tags: [], ...item });

  months.forEach((month, index) => {
    for (const item of MONTHLY) {
      add({ day: dayOf(month, item.day), category: item.category, note: item.note, amount: item.amounts[index % item.amounts.length], wallet: item.wallet, tags: item.tags ?? [] });
    }

    const isCurrent = month === today.slice(0, 7);
    const from = `${month}-01`;
    const to = isCurrent ? today : dayOf(month, daysInMonth(month));
    // Groceries every Sunday (today's groceries are in TODAY_SPENDING), office lunch every Monday
    for (const day of daysBetween(from, to)) {
      if (weekdayOf(day) === 0 && day < today) add(everydayItem(GROCERIES, day, random));
      if (weekdayOf(day) === 1) add(everydayItem(OFFICE_LUNCH, day, random));
    }
    // Everyday spending spread over the month; the current month gets its share of the days that have passed,
    // one card less at most because today's spending (TODAY_SPENDING) comes on top
    const cards = isCurrent ? EVERYDAY_DECK.length - 1 : EVERYDAY_DECK.length;
    const count = Math.min(cards, Math.round((EVERYDAY_DECK.length * daysBetween(from, to).length) / daysInMonth(month)));
    const deck = shuffle(EVERYDAY_DECK, random).slice(0, count);
    spreadDays(from, to, count, random).forEach((day, i) => add(everydayItem(deck[i], day, random)));
  });

  for (const item of ONE_OFF) add({ ...item, day: dayOf(months[item.month], item.day) });
  for (const item of TODAY_SPENDING) add({ ...item, day: today });
  return list;
}

// A round budget amount that puts `spent` at about `target` percent: the biggest step (500,000 down to 1,000)
// that still keeps the percent between min and max
function budgetAmount(spent, { target, min, max }) {
  for (const step of [500000, 100000, 50000, 10000, 1000]) {
    const amount = Math.round((spent * 100) / target / step) * step;
    const percent = amount > 0 ? (spent * 100) / amount : Infinity;
    if (percent >= min && percent < max) return amount;
  }
  return Math.max(1000, Math.round((spent * 100) / target / 1000) * 1000);
}

// What each expense category spent in the current month so far (the rules' transactions included)
async function spentThisMonth(userId, month) {
  const { from, to } = monthRange(month);
  const rows = await Transaction.aggregate([
    { $match: { userId, type: "expense", currency: "VND", date: { $gte: from, $lt: to } } },
    { $group: { _id: "$categoryId", total: { $sum: "$amount" } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.total]));
}

// The first day on or after `day` that is a Saturday
function firstSaturdayFrom(day) {
  let result = day;
  while (weekdayOf(result) !== 6) result = addDays(result, 1);
  return result;
}

// Deletes everything the demo user owns, and returns the user (made if it did not exist yet).
// Every delete is filtered by the demo user's _id, found by its fixed email, so no other account is ever touched.
// The same user document is kept, so a visitor who is signed in does not lose the session.
async function resetUser(password) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.findOneAndUpdate(
    { email: DEMO_EMAIL },
    {
      $set: {
        name: DEMO_NAME,
        passwordHash,
        avatar: DEMO_AVATAR,
        role: "user",
        status: "active",
        dataVersion: DATA_VERSION,
        "preferences.theme": "dark",
        "preferences.weekStartsOn": "monday",
        "preferences.notifications": { budget: true, goals: true, recurring: true, weekly: true },
      },
      // The language stays the visitor's own choice
      $unset: { "preferences.language": "" },
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  if (!user?._id) throw new Error("Could not find or create the demo user");
  await Promise.all(OWNED_MODELS.map((model) => model.deleteMany({ userId: user._id })));
  return user;
}

// Returns a short summary of what was made. `password` becomes the demo account's password (DEMO_PASSWORD in .env).
export async function seedDemo({ password }) {
  if (typeof password !== "string" || password.length < 6) {
    throw new Error("The demo password must be at least 6 characters (DEMO_PASSWORD)");
  }

  const user = await resetUser(password);
  const userId = user._id;
  const today = todayInVietnam();
  const thisMonth = currentMonth();
  // Oldest first: [3 months ago, 2 months ago, last month, this month]
  const months = Array.from({ length: MONTH_COUNT }, (_, i) => shiftMonth(thisMonth, i - (MONTH_COUNT - 1)));
  const firstDay = `${months[0]}-01`;
  const dayAt = ([month, day]) => dayOf(months[month], day);

  // Categories: the defaults in Vietnamese and the demo user's own, by key
  const definitions = [
    ...DEFAULT_CATEGORIES.map((definition) => ({ key: definition.key, doc: defaultCategoryDoc(definition, userId, LANGUAGE) })),
    ...OWN_CATEGORIES.map(({ key, ...fields }) => ({ key, doc: { ...fields, userId, debtKind: null, system: false } })),
  ];
  const categories = await Category.insertMany(definitions.map((item) => item.doc));
  const byKey = new Map(definitions.map((item, i) => [item.key, categories[i]]));
  const category = (key) => byKey.get(key);

  // Wallets
  const cash = await ensureDefaultWallet(userId, LANGUAGE);
  cash.initialBalance = WALLETS.cash.initialBalance;
  await cash.save();
  const [bank, momo] = await Wallet.insertMany([{ userId, ...WALLETS.bank }, { userId, ...WALLETS.momo }]);
  const wallets = { cash, bank, momo };

  const transfers = months.flatMap((month) =>
    MONTHLY_TRANSFERS.map((item) => ({ ...item, day: dayOf(month, item.day) })).filter((item) => item.day <= today)
  );
  await Transfer.insertMany(
    transfers.map((item) => ({
      userId,
      fromWalletId: wallets[item.from]._id,
      toWalletId: wallets[item.to]._id,
      amount: item.amount,
      note: item.note,
      date: dayNoon(item.day),
    }))
  );

  // Transactions written by hand
  const planned = buildTransactions(months, today, createRandom(RANDOM_SEED));
  await Transaction.insertMany(
    planned.map((item) => ({
      userId,
      categoryId: category(item.category)._id,
      walletId: wallets[item.wallet]._id,
      type: category(item.category).type,
      amount: item.amount,
      currency: "VND",
      note: item.note,
      date: dayNoon(item.day),
      tags: item.tags,
    }))
  );

  // Debts: the debt, its opening transaction, its payments and the interest paid on them (a separate expense)
  const debtTransactions = [];
  for (const plan of DEBTS) {
    const opened = dayAt(plan.at);
    if (opened > today) continue;
    const debt = await Debt.create({
      userId,
      kind: plan.kind,
      person: plan.person,
      dueDate: plan.dueInDays ? dayNoon(addDays(today, plan.dueInDays)) : null,
    });
    const line = (kind, amount, wallet, day, note) => ({
      userId, categoryId: category(kind)._id, walletId: wallets[wallet]._id, type: "debt", debtKind: kind, debtId: debt._id,
      amount, currency: "VND", note, date: dayNoon(day),
    });
    debtTransactions.push(line(plan.kind, plan.amount, plan.wallet, opened, plan.note));
    for (const payment of plan.payments) {
      const day = dayAt(payment.at);
      if (day > today) continue;
      debtTransactions.push(line(plan.kind === "borrow" ? "repay" : "collect", payment.amount, payment.wallet, day, payment.note));
      if (payment.interest) {
        debtTransactions.push({
          userId, categoryId: category("bank")._id, walletId: wallets[payment.wallet]._id, type: "expense",
          amount: payment.interest, currency: "VND", note: `Tiền lãi trả ${plan.person}`, date: dayNoon(day),
        });
      }
    }
  }
  await Transaction.insertMany(debtTransactions);

  // The four recurring rules. They make their transactions themselves (processDueRules), the same way the app
  // does for any user, so none of them is written by hand here.
  const rule = (key, amount, note, frequency, startDay) => ({
    userId, categoryId: category(key)._id, amount, note, frequency, startDate: dayNoon(startDay), nextRunDate: dayNoon(startDay),
  });
  const tutoringStart = firstSaturdayFrom(firstDay);
  const [salary, rent, spotify] = await RecurringRule.insertMany([
    rule("salary", 15500000, "Lương tháng", "monthly", dayOf(months[0], 5)),
    rule("home", 4200000, "Tiền thuê phòng - Bình Thạnh", "monthly", firstDay),
    rule("leisure", 59000, "Spotify Premium", "monthly", firstDay),
    rule("tutoring", 350000, "Dạy tiếng Anh cuối tuần", "weekly", tutoringStart),
  ]);
  await processDueRules(userId);
  // A rule's transactions go to the default wallet (Cash): the tutoring is paid in cash, the others go through the bank
  await Transaction.updateMany(
    { userId, recurringRuleId: { $in: [salary._id, rent._id, spotify._id] } },
    { walletId: bank._id }
  );

  // Savings goals: each contribution is set aside from a wallet and is also a savings line in the expenses (same _id)
  const savingCategory = category("saving");
  const goalDocs = [];
  const savingLines = [];
  for (const plan of GOALS) {
    const goalId = new mongoose.Types.ObjectId();
    const contributions = plan.contributions
      .filter(([at]) => dayAt(at) <= today)
      .map(([at, amount, wallet, note]) => ({
        _id: new mongoose.Types.ObjectId(), amount, note, date: dayNoon(dayAt(at)), walletId: wallets[wallet]._id,
      }));
    goalDocs.push({
      _id: goalId,
      userId,
      name: plan.name,
      targetAmount: plan.targetAmount,
      savedAmount: contributions.reduce((sum, item) => sum + item.amount, 0),
      deadline: plan.deadlineInDays ? dayNoon(addDays(today, plan.deadlineInDays)) : null,
      color: plan.color,
      contributions,
    });
    for (const item of contributions) {
      savingLines.push({
        _id: item._id, userId, categoryId: savingCategory._id, walletId: item.walletId, goalId, type: "expense",
        amount: item.amount, currency: "VND", note: savingNote({ amount: item.amount, goalName: plan.name, language: LANGUAGE, note: item.note }),
        date: item.date,
      });
    }
  }
  await Goal.insertMany(goalDocs);
  await Transaction.insertMany(savingLines);

  // Budgets of this month, from what was spent so far
  const spent = await spentThisMonth(userId, thisMonth);
  const budgets = BUDGET_PLANS.map((plan) => ({ plan, spent: spent.get(String(category(plan.category)._id)) ?? 0 }))
    .filter((item) => item.spent > 0)
    .map(({ plan, spent: amountSpent }) => ({ category: plan.category, amount: budgetAmount(amountSpent, plan) }));
  await Budget.insertMany(budgets.map((budget) => ({ userId, categoryId: category(budget.category)._id, month: thisMonth, amount: budget.amount })));

  // Templates for the transactions the demo user adds most often
  await TransactionTemplate.insertMany([
    { userId, name: "Cà phê sáng", categoryId: category("food")._id, amount: 29000, note: "Cà phê sữa đá" },
    { userId, name: "Grab đi làm", categoryId: category("transport")._id, amount: 32000, note: "Grab bike đi làm" },
    { userId, name: "Cơm trưa gần công ty", categoryId: category("food")._id, amount: 45000, note: "Cơm tấm gần công ty" },
  ]);

  // Notifications: made by the app's own functions, so the text and the numbers are the real ones
  // (processDueRules above already made the "Recurring transactions added" one)
  for (const budget of budgets) {
    await notifyBudgetThresholds(userId, { type: "expense", currency: "VND", date: dayNoon(today), categoryId: category(budget.category)._id });
  }
  await ensureWeeklySummary(userId);

  const count = (model) => model.countDocuments({ userId });
  const transactionsByMonth = {};
  for (const month of months) {
    const { from, to } = monthRange(month);
    transactionsByMonth[month] = await Transaction.countDocuments({ userId, date: { $gte: from, $lt: to } });
  }
  return {
    email: DEMO_EMAIL,
    today,
    categories: await count(Category),
    transactions: await count(Transaction),
    transactionsByMonth,
    budgets: await count(Budget),
    recurringRules: await count(RecurringRule),
    goals: await count(Goal),
    templates: await count(TransactionTemplate),
    notifications: await count(Notification),
    wallets: await count(Wallet),
    transfers: await count(Transfer),
    debts: await count(Debt),
  };
}
