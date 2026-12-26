// The four kinds of a debt category and how each one moves money (docs/api-plan.md, "Debts"):
//   borrow  (Đi vay)  money comes into the wallet, the user owes more     ("still to pay" goes up)
//   repay   (Trả nợ)  money leaves the wallet, the user owes less         ("still to pay" goes down)
//   lend    (Cho vay) money leaves the wallet, the user is owed more      ("still to collect" goes up)
//   collect (Thu nợ)  money comes into the wallet, the user is owed less  ("still to collect" goes down)
export const DEBT_KINDS = ["lend", "borrow", "collect", "repay"] as const;
export type DebtKind = (typeof DEBT_KINDS)[number];

// The kinds that open a debt (POST /debts)
export const OPENING_KINDS = ["borrow", "lend"] as const;
export type OpeningKind = (typeof OPENING_KINDS)[number];
export const opensDebt = (kind: DebtKind | null | undefined): kind is OpeningKind => OPENING_KINDS.includes(kind as OpeningKind);

// The kind of the payments (POST /transactions) that pay back each of them
export const PAYMENT_KIND_OF = { borrow: "repay", lend: "collect" } as const satisfies Record<OpeningKind, DebtKind>;

// The money comes into the wallet; with the other two it leaves
export const MONEY_IN_KINDS: readonly DebtKind[] = ["borrow", "collect"];
