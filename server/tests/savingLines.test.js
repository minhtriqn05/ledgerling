import { describe, expect, it } from "vitest";
import { lineAmounts } from "../src/utils/savingLines.js";

// How much each contribution of a savings goal counts in the expenses (utils/savingLines.js), with made-up numbers.

const CASH = "cash";
const BANK = "bank";

// [amount, wallet] per contribution; no wallet = made before savings came from wallets
function lines(...entries) {
  const contributions = entries.map(([amount, walletId], index) => ({ _id: `c${index}`, amount, ...(walletId ? { walletId } : {}) }));
  const amounts = lineAmounts(contributions, CASH);
  return contributions.map((entry) => amounts.get(entry._id));
}

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

describe("the amount of a savings line", () => {
  it("is the amount of the contribution, up and down", () => {
    expect(lines([500, CASH], [-200, CASH], [300, BANK], [-300, BANK])).toEqual([500, -200, 300, -300]);
    expect(lines()).toEqual([]);
  });

  it("is 0 for money set aside before savings came from wallets, and for taking that money back", () => {
    expect(lines([300], [-300, CASH])).toEqual([0, 0]);
    expect(lines([300], [-100], [-150, CASH])).toEqual([0, 0, 0]);
  });

  it("takes back the counted money first, then the older money", () => {
    // 100 was counted: the withdrawal of 150 takes it back, and 50 of the older money
    expect(lines([300], [100, CASH], [-150, CASH])).toEqual([0, 100, -100]);
    // What is left of the older money is 250; the next 80 are counted again
    expect(lines([300], [100, CASH], [-150, CASH], [80, CASH], [-90, CASH])).toEqual([0, 100, -100, 80, -80]);
  });

  it("only finds older money in the default wallet", () => {
    expect(lines([300], [100, BANK], [-100, BANK], [-300, CASH])).toEqual([0, 100, -100, 0]);
  });

  it("counts a withdrawal in full when its deposit was deleted and there is no older money", () => {
    // Deposits of 100 and 100 with a withdrawal of 100 between them, after the first deposit was deleted
    expect(lines([-100, CASH], [100, CASH])).toEqual([-100, 100]);
    expect(lines([30], [-100, CASH], [100, CASH])).toEqual([0, -70, 100]);
  });

  it("never changes the lines before a new contribution, and always adds up to the counted money", () => {
    // A small random generator with a fixed start, so a failure can be repeated
    let state = 20261225;
    const random = (max) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state % max;
    };
    for (let round = 0; round < 200; round += 1) {
      const older = random(3) * 100;
      const entries = older > 0 ? [[older]] : [];
      const held = { [CASH]: older, [BANK]: 0 };
      let before = lines(...entries);
      for (let step = 0; step < 12; step += 1) {
        const wallet = random(2) ? CASH : BANK;
        const amount = random(2) && held[wallet] > 0 ? -(1 + random(held[wallet])) : 1 + random(400);
        held[wallet] += amount;
        entries.push([amount, wallet]);
        const now = lines(...entries);
        expect(now.slice(0, -1)).toEqual(before);
        // Never below 0, and the difference to what the goal holds is what is left of the older money
        const left = held[CASH] + held[BANK] - sum(now);
        expect(sum(now)).toBeGreaterThanOrEqual(0);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left).toBeLessThanOrEqual(older);
        before = now;
      }
    }
  });
});
