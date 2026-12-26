import { findBudgetProgress } from "./budgetService.js";
import { bestEffort, money, notify } from "./notificationService.js";
import { VND } from "../utils/currency.js";
import { vietnamDay } from "../utils/month.js";

// Not in notificationService: a budget needs the recurring transactions, which make notifications themselves, so the three
// would import each other in a circle.

// Call after an expense was created or edited. Warns once when its budget (same category, same month)
// reaches 80% and once when it goes past 100%. Only VND expenses count, like on the Budgets page.
export function notifyBudgetThresholds(userId, transaction) {
  return bestEffort(async () => {
    if (transaction.type !== "expense" || transaction.currency !== VND) return;

    const month = vietnamDay(transaction.date).slice(0, 7);
    const categoryId = transaction.categoryId?._id ?? transaction.categoryId;
    const budget = await findBudgetProgress(userId, categoryId, month);
    if (!budget || budget.status === "ok") return;

    const isOver = budget.status === "over";
    const level = isOver ? 100 : 80;
    const name = budget.category.name;
    await notify(userId, {
      type: isOver ? "budget_over" : "budget_warning",
      title: isOver ? `Over budget: ${name}` : `Budget warning: ${name}`,
      message: `${name} has used ${budget.percent}% of its ${month} budget (${money(budget.spent)} of ${money(budget.amount)}).`,
      link: `/budgets?month=${month}`,
      params: { categoryName: name, month, percent: budget.percent, spent: budget.spent, amount: budget.amount },
      dedupeKey: `budget:${budget._id}:${month}:${level}`,
    });
  });
}
