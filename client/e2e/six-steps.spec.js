import { expect, test } from '@playwright/test';
import { keepTheCode } from './helpers/account.js';
import { goTo } from './helpers/device.js';
import { entrySheet, rowsWith } from './helpers/entry.js';

// The six steps that the requirements of the project count through, done by hand from the first page to the last number, in the
// language they are written in. Then the same account is changed, and it has to follow at once.

// 2000000 -> "2.000.000đ", and nothing else
const vnd = (amount) => `${amount.toLocaleString('de-DE').replace('-', '−')}đ`;
const wait = { timeout: 15000 };

async function signUp(page, testInfo, label) {
  await page.addInitScript(() => localStorage.setItem('ledgerling.language', 'vi'));
  await page.goto('/register');
  await page.getByLabel('Tên').fill('Minh Anh');
  await page.getByLabel('Email').fill(`e2e-${label}-${testInfo.project.name}-${crypto.randomUUID().slice(0, 13)}@example.com`);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('secret123');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await keepTheCode(page, { title: 'Giữ kỹ mã này', kept: 'Mình đã lưu mã' });
  await expect(page.getByRole('heading', { name: 'Tổng quan', level: 1 })).toBeVisible();
}

// 10,000,000 in the account, 2,000,000 at most for food, and one goal, with the first steps the Dashboard offers
async function prepare(page) {
  const steps = page.getByTestId('get-started');
  await steps.getByRole('button', { name: 'Nhập số dư' }).click();
  const wallet = page.getByRole('dialog', { name: 'Sửa ví' });
  await wallet.getByLabel('Số dư ban đầu').fill('10000000');
  await wallet.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(wallet).toBeHidden();

  await steps.getByRole('button', { name: 'Đặt hạn mức' }).click();
  const budget = page.getByRole('dialog', { name: 'Đặt hạn mức' });
  await budget.getByLabel('Hạn mức mỗi tháng').fill('2000000');
  await budget.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(budget).toBeHidden();

  await goTo(page, 'Tiết kiệm');
  await page.getByRole('button', { name: 'Tạo quỹ đầu tiên' }).click();
  const goal = page.getByRole('dialog', { name: 'Quỹ mới' });
  await goal.getByLabel('Để dành cho việc gì').fill('Chuyến đi Huế');
  await goal.getByLabel('Cần bao nhiêu').fill('20000000');
  await goal.getByRole('button', { name: 'Tạo quỹ' }).click();
  await expect(goal).toBeHidden();
}

const amountIn = (sheet) => sheet.getByRole('textbox', { name: 'Số tiền' });
const saveButton = (sheet) => sheet.getByRole('button', { name: /^Lưu/ });
async function write(page, amount) {
  const sheet = entrySheet(page);
  await amountIn(sheet).fill(String(amount));
  await saveButton(sheet).click();
  await expect(sheet).toBeHidden();
}

async function openEntry(page) {
  await page.getByRole('button', { name: 'Ghi khoản mới', exact: true }).filter({ visible: true }).click();
  await expect(entrySheet(page)).toBeVisible();
  return entrySheet(page);
}

const goalCard = (page) => page.getByTestId('goal-card').filter({ hasText: 'Chuyến đi Huế' });
async function setAside(page, amount) {
  await goTo(page, 'Tiết kiệm');
  await goalCard(page).getByRole('button', { name: 'Thêm', exact: true }).click();
  await write(page, amount);
}

async function startDebt(page, { kind, field, person, amount }) {
  await goTo(page, 'Vay nợ');
  await page.getByRole('button', { name: kind, exact: true }).click();
  await entrySheet(page).getByLabel(field).fill(person);
  await write(page, amount);
}

// The way the requirements describe it: Chi tiêu → Trả nợ, or Thu nhập → Thu nợ, and then whose debt it is
async function openPayment(page, { kind, what, whose, debt }) {
  const sheet = await openEntry(page);
  await sheet.getByRole('button', { name: kind, exact: true }).click();
  await sheet.getByRole('group', { name: 'Danh mục' }).getByRole('button', { name: what, exact: true }).click();
  await sheet.getByRole('group', { name: whose, exact: true }).getByRole('button', { name: debt }).click();
  return sheet;
}
const REPAY = { kind: 'Chi tiêu', what: 'Trả nợ', whose: 'Trả cho ai' };
const COLLECT = { kind: 'Thu nhập', what: 'Thu nợ', whose: 'Ai trả bạn' };

// Every number of the Dashboard. The page is opened from the menu, never loaded again: what was saved is there at once.
async function expectNumbers(page, { balance, available, saved, payable, receivable, spent, saving, income = 0 }) {
  await goTo(page, 'Tổng quan');
  const numbers = { balance, available, saved, payable, receivable, income, expense: spent + saving, 'expense-actual': spent, 'expense-saving': saving };
  for (const [name, amount] of Object.entries(numbers)) {
    await expect(page.getByTestId(`stat-${name}`), name).toHaveText(vnd(amount), wait);
  }
}

const foodBudget = (page) => page.getByRole('listitem').filter({ has: page.getByRole('progressbar', { name: 'Ăn uống' }) });
const today = () => String(Number(new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(8, 10)));

// The column of today in the chart by day says what was spent and what was set aside
async function expectToday(page, spent, saving) {
  const day = page.getByRole('toolbar', { name: /^Chi tiêu từng ngày trong/ }).getByRole('button').nth(Number(today()) - 1);
  await expect(day).toHaveAccessibleName(new RegExp(`: ${vnd(spent + saving)} \\(chi thực tế ${vnd(spent)}, tiết kiệm ${vnd(saving)}\\)$`));
}

const AFTER = { balance: 12200000, available: 10200000, saved: 2000000, payable: 3000000, receivable: 600000, spent: 200000, saving: 2000000 };

async function takeTheSixSteps(page) {
  await test.step('1. Tiết kiệm 2.000.000đ', async () => {
    await setAside(page, 2000000);
    await expectNumbers(page, { balance: 10000000, available: 8000000, saved: 2000000, payable: 0, receivable: 0, spent: 0, saving: 2000000 });
  });
  await test.step('2. Đi vay 5.000.000đ', async () => {
    await startDebt(page, { kind: 'Đi vay', field: 'Vay của ai', person: 'Anh Nam', amount: 5000000 });
    await expectNumbers(page, { balance: 15000000, available: 13000000, saved: 2000000, payable: 5000000, receivable: 0, spent: 0, saving: 2000000 });
  });
  await test.step('3. Trả nợ 2.000.000đ', async () => {
    await openPayment(page, { ...REPAY, debt: /^Anh Nam\s*còn 5\.000\.000đ$/ });
    await write(page, 2000000);
    await expectNumbers(page, { balance: 13000000, available: 11000000, saved: 2000000, payable: 3000000, receivable: 0, spent: 0, saving: 2000000 });
  });
  await test.step('4. Cho vay 1.000.000đ', async () => {
    await startDebt(page, { kind: 'Cho vay', field: 'Cho ai vay', person: 'Chị Lan', amount: 1000000 });
    await expectNumbers(page, { balance: 12000000, available: 10000000, saved: 2000000, payable: 3000000, receivable: 1000000, spent: 0, saving: 2000000 });
  });
  await test.step('5. Thu nợ 400.000đ', async () => {
    await openPayment(page, { ...COLLECT, debt: /^Chị Lan\s*còn 1\.000\.000đ$/ });
    await write(page, 400000);
    await expectNumbers(page, { balance: 12400000, available: 10400000, saved: 2000000, payable: 3000000, receivable: 600000, spent: 0, saving: 2000000 });
  });
  await test.step('6. Ăn uống 200.000đ', async () => {
    const sheet = await openEntry(page);
    await sheet.getByRole('group', { name: 'Danh mục' }).getByRole('button', { name: 'Ăn uống', exact: true }).click();
    await write(page, 200000);
    // Tổng chi tiêu 2.200.000đ = 200.000đ + 2.000.000đ, Tổng thu nhập 0đ
    await expectNumbers(page, AFTER);
    await expectBudget(page, { spent: 200000, percent: 10, left: 1800000 });
    await expectToday(page, 200000, 2000000);
  });
}

async function expectBudget(page, { spent, percent, left }) {
  const row = foodBudget(page);
  await expect(row).toContainText(new RegExp(`${percent}%.*${vnd(spent)} / ${vnd(2000000)}`));
  await expect(row).toContainText(`còn ${vnd(left)}`);
  await expect(row).toContainText('Trong tầm kiểm soát');
}

// The details of a transaction, on the page with all of them
async function openDetails(page, words, title) {
  await goTo(page, 'Giao dịch');
  await rowsWith(page, words).getByRole('button', { name: /^Mở chi tiết/ }).click();
  const details = page.getByRole('dialog', { name: title });
  await expect(details).toBeVisible();
  return details;
}

test('sáu bước, rồi sửa, xoá và hoàn tác: mọi con số đổi theo ngay', async ({ page }, testInfo) => {
  test.setTimeout(240000);
  await signUp(page, testInfo, 'six');
  await prepare(page);
  await takeTheSixSteps(page);

  await test.step('Vay nợ vẫn nằm trong lịch sử, có nhãn riêng', async () => {
    await goTo(page, 'Giao dịch');
    await expect(rowsWith(page, /Trả nợ.*Vay nợ · Tiền mặt.*−2\.000\.000đ/)).toHaveCount(1);
    await expect(rowsWith(page, /Thu nợ.*Vay nợ · Tiền mặt.*\+400\.000đ/)).toHaveCount(1);
    await expect(rowsWith(page, /Tiết kiệm 2\.000\.000đ cho Chuyến đi Huế/)).toHaveCount(1);
  });

  await test.step('Sửa bữa ăn thành 500.000đ', async () => {
    const details = await openDetails(page, /Ăn uống.*200\.000đ/, 'Ăn uống');
    await details.getByRole('button', { name: 'Sửa', exact: true }).click();
    await write(page, 500000);
    await expectNumbers(page, { ...AFTER, balance: 11900000, available: 9900000, spent: 500000 });
    await expectBudget(page, { spent: 500000, percent: 25, left: 1500000 });
    await expectToday(page, 500000, 2000000);
  });

  await test.step('Xoá rồi hoàn tác', async () => {
    const details = await openDetails(page, /Ăn uống.*500\.000đ/, 'Ăn uống');
    await details.getByRole('button', { name: 'Xoá', exact: true }).click();
    await expect(rowsWith(page, /Ăn uống.*500\.000đ/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Hoàn tác' }).click();
    await expectNumbers(page, { ...AFTER, balance: 11900000, available: 9900000, spent: 500000 });
    await expectBudget(page, { spent: 500000, percent: 25, left: 1500000 });
  });

  await test.step('Xoá hẳn bữa ăn và lần trả nợ', async () => {
    let details = await openDetails(page, /Ăn uống.*500\.000đ/, 'Ăn uống');
    await details.getByRole('button', { name: 'Xoá', exact: true }).click();
    await expect(rowsWith(page, /Ăn uống.*500\.000đ/)).toHaveCount(0);
    details = await openDetails(page, /Trả nợ.*2\.000\.000đ/, 'Trả nợ');
    await details.getByRole('button', { name: 'Xoá', exact: true }).click();
    await expect(rowsWith(page, /Trả nợ.*2\.000\.000đ/)).toHaveCount(0);
    await expectNumbers(page, { ...AFTER, balance: 14400000, available: 12400000, payable: 5000000, spent: 0 });
    await expectBudget(page, { spent: 0, percent: 0, left: 2000000 });
    await expectToday(page, 0, 2000000);
  });

  await test.step('Rút 500.000đ từ quỹ: để dành giảm, có thể sử dụng tăng, phần tiết kiệm trong chi tiêu giảm', async () => {
    await goTo(page, 'Tiết kiệm');
    await goalCard(page).getByRole('button', { name: 'Rút', exact: true }).click();
    await write(page, 500000);
    await expectNumbers(page, { ...AFTER, balance: 14400000, available: 12900000, saved: 1500000, payable: 5000000, spent: 0, saving: 1500000 });
  });
});

test('không trả quá số nợ, không để dành quá số có thể sử dụng, không xoá bốn mục vay nợ', async ({ page }, testInfo) => {
  test.setTimeout(120000);
  await signUp(page, testInfo, 'forbidden');
  await prepare(page);

  await test.step('Để dành quá số có thể sử dụng', async () => {
    await goalCard(page).getByRole('button', { name: 'Thêm', exact: true }).click();
    const sheet = entrySheet(page);
    await amountIn(sheet).fill('10000001');
    await expect(sheet.getByText('Tiền mặt chỉ còn 10.000.000đ có thể sử dụng.')).toBeVisible();
    await expect(saveButton(sheet)).toBeDisabled();
    await amountIn(sheet).fill('10000000');
    await expect(saveButton(sheet)).toBeEnabled();
    await write(page, 4000000);
  });

  await test.step('Trả quá số còn nợ, thu quá số còn phải thu', async () => {
    await startDebt(page, { kind: 'Đi vay', field: 'Vay của ai', person: 'Anh Nam', amount: 1000000 });
    await startDebt(page, { kind: 'Cho vay', field: 'Cho ai vay', person: 'Chị Lan', amount: 300000 });
    for (const [side, person, left] of [[REPAY, 'Anh Nam', 1000000], [COLLECT, 'Chị Lan', 300000]]) {
      const sheet = await openPayment(page, { ...side, debt: new RegExp(`^${person}`) });
      await amountIn(sheet).fill(String(left + 1));
      await expect(sheet.getByText(`${person} chỉ còn ${vnd(left)}. Tiền lãi thì ghi riêng.`)).toBeVisible();
      await expect(saveButton(sheet)).toBeDisabled();
      // Everything that is left settles it
      await write(page, left);
      await expect(page.getByText(`Xong nợ với ${person} rồi`)).toBeVisible();
    }
    await goTo(page, 'Vay nợ');
    await expect(page.getByTestId('settled-debt')).toHaveCount(2);
    await expectNumbers(page, { balance: 10000000, available: 6000000, saved: 4000000, payable: 0, receivable: 0, spent: 0, saving: 4000000 });
  });

  await test.step('Bốn mục vay nợ chỉ đổi tên được', async () => {
    await goTo(page, 'Danh mục');
    for (const name of ['Cho vay', 'Đi vay', 'Thu nợ', 'Trả nợ']) {
      await page.getByRole('main').getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
      const dialog = page.getByRole('dialog', { name: 'Sửa danh mục' });
      await expect(dialog.getByText('Mục này gắn với cách tính nợ nên chỉ đổi tên được.')).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Xoá' })).toHaveCount(0);
      await dialog.getByRole('button', { name: 'Đóng' }).click();
      await expect(dialog).toBeHidden();
    }
  });
});
