// The four kinds of a debt category and how each one moves money (docs/api-plan.md, "Debts"):
//   borrow  (Đi vay)  money comes into the wallet, the user owes more     ("still to pay" goes up)
//   repay   (Trả nợ)  money leaves the wallet, the user owes less         ("still to pay" goes down)
//   lend    (Cho vay) money leaves the wallet, the user is owed more      ("still to collect" goes up)
//   collect (Thu nợ)  money comes into the wallet, the user is owed less  ("still to collect" goes down)
export const DEBT_KINDS = ["lend", "borrow", "collect", "repay"];

// The kinds that open a debt (POST /debts) and the kinds of the payments that pay one back (POST /transactions)
export const OPENING_KINDS = ["borrow", "lend"];
export const PAYMENT_KINDS = ["repay", "collect"];

// Which way the money goes in the wallet
export const MONEY_IN_KINDS = ["borrow", "collect"];
export const MONEY_OUT_KINDS = ["lend", "repay"];

// The kind of payment that pays back each kind of debt, and the other way round
export const PAYMENT_KIND_OF = { borrow: "repay", lend: "collect" };
export const DEBT_KIND_OF_PAYMENT = { repay: "borrow", collect: "lend" };
