import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultMoney, ensureMoney, validateMoney, accountBalance, totalWealth,
  periodBounds, wealthSeries, monthSummary, budgetStatus,
  advanceRecurringDate, recurringInMonth, parseMoneyCsv,
  unimportedShiftPayPayouts, moneyCsv,
} from '../src/money/model.js';
import { initial, validate } from '../src/storage.js';

function sampleMoney() {
  const m = defaultMoney();
  m.cycleDay = 1;
  m.totalBudget = 160000; // €1,600
  m.accounts = [
    { id: 'acc-main', name: 'Main Bank (Manual)', type: 'checking', currency: 'EUR', balance: 200000 },
    { id: 'acc-save', name: 'Emergency Savings', type: 'savings', currency: 'EUR', balance: 150000 },
    { id: 'acc-gbp', name: 'UK Cash', type: 'wallet', currency: 'GBP', balance: 10000 },
  ];
  m.transactions = [
    { id: 'tx-1', kind: 'income', amount: 120000, currency: 'EUR', date: '2027-01-05', title: 'Shift Pay Payout', categoryId: 'cat-shiftpay', accountId: 'acc-main', source: 'shiftpay', sourceId: 'pay-1' },
    { id: 'tx-2', kind: 'expense', amount: 65000, currency: 'EUR', date: '2027-01-02', title: 'Rent & Housing', categoryId: 'cat-rent', accountId: 'acc-main', source: 'manual' },
    { id: 'tx-3', kind: 'expense', amount: 25000, currency: 'EUR', date: '2027-01-08', title: 'Lidl Groceries', categoryId: 'cat-groceries', accountId: 'acc-main', source: 'manual' },
    { id: 'tx-4', kind: 'transfer', amount: 30000, currency: 'EUR', date: '2027-01-10', title: 'Save', accountId: 'acc-main', toAccountId: 'acc-save', source: 'manual' },
    { id: 'tx-prev', kind: 'expense', amount: 100000, currency: 'EUR', date: '2026-12-10', title: 'Dec Expenses', categoryId: 'cat-rent', accountId: 'acc-main', source: 'manual' },
    { id: 'tx-gbp', kind: 'expense', amount: 2500, currency: 'GBP', date: '2027-01-06', title: 'London Coffee', categoryId: 'cat-dining', accountId: 'acc-gbp', source: 'manual' },
  ];
  m.budgets = [
    { id: 'b-rent', categoryId: 'cat-rent', currency: 'EUR', limit: 65000 },
    { id: 'b-groc', categoryId: 'cat-groceries', currency: 'EUR', limit: 20000 }, // over budget!
  ];
  m.recurring = [
    { id: 'r-rent', title: 'Rent', kind: 'expense', amount: 65000, currency: 'EUR', frequency: 'monthly', nextDate: '2027-01-01', categoryId: 'cat-rent', accountId: 'acc-main', active: true },
    { id: 'r-pay', title: 'Shift Pay', kind: 'income', amount: 48000, currency: 'EUR', frequency: 'weekly', nextDate: '2027-01-04', categoryId: 'cat-shiftpay', accountId: 'acc-main', active: true },
  ];
  return m;
}

test('defaultMoney and ensureMoney preserve backwards compatibility', () => {
  const m = defaultMoney();
  assert.equal(m.cycleDay, 1);
  assert.equal(m.totalBudget, 0);
  assert.equal(m.accounts.length, 0);
  assert.ok(m.categories.length >= 10);
  const ensured = ensureMoney(initial());
  assert.equal(ensured.accounts.length, 0);
  assert.doesNotThrow(() => validate({ ...initial(), money: m }));
});

test('validateMoney rejects invalid entries and duplicate IDs', () => {
  const bad = defaultMoney();
  bad.transactions.push({
    id: 't1', kind: 'expense', amount: 0, currency: 'EUR', date: '2027-01-01', title: 'Zero', categoryId: 'cat-rent', accountId: 'a1',
  });
  assert.throws(() => validateMoney(bad), /positive/);

  const badTransfer = defaultMoney();
  badTransfer.transactions.push({
    id: 't2', kind: 'transfer', amount: 500, currency: 'EUR', date: '2027-01-01', title: 'Self', accountId: 'a1', toAccountId: 'a1',
  });
  assert.throws(() => validateMoney(badTransfer), /transfer target/);

  const dup = defaultMoney();
  dup.accounts = [
    { id: 'same', name: 'A', type: 'cash' === 'x' ? 'wallet' : 'wallet', currency: 'EUR', balance: 0 },
    { id: 'same', name: 'B', type: 'wallet', currency: 'EUR', balance: 0 },
  ];
  assert.throws(() => validateMoney(dup), /duplicate/);

  const badCycle = defaultMoney();
  badCycle.cycleDay = 31;
  assert.throws(() => validateMoney(badCycle), /cycle day/);
});

test('accountBalance and totalWealth isolate currencies and handle transfers net-zero', () => {
  const m = sampleMoney();
  // Main: 2000 + 1200 - 650 - 250 - 300 - 1000(dec) = 1000
  assert.equal(accountBalance(m, 'acc-main'), 100000);
  // Savings: 1500 + 300 = 1800
  assert.equal(accountBalance(m, 'acc-save'), 180000);
  // Total EUR wealth: 2800 (GBP excluded!)
  assert.equal(totalWealth(m, 'EUR'), 280000);
  assert.equal(totalWealth(m, 'GBP'), 7500);
});

test('periodBounds supports custom cycle start days', () => {
  const p1 = periodBounds('2027-01-10', 1);
  assert.equal(p1.start, '2027-01-01');
  assert.equal(p1.end, '2027-01-31');

  const p2 = periodBounds('2027-01-10', 15);
  assert.equal(p2.start, '2026-12-15');
  assert.equal(p2.end, '2027-01-14');

  const p3 = periodBounds('2027-01-20', 15);
  assert.equal(p3.start, '2027-01-15');
  assert.equal(p3.end, '2027-02-14');
});

test('monthSummary computes cash flow, deltas, donut shares summing to 100%, and buckets', () => {
  const m = sampleMoney();
  const s = monthSummary(m, 'EUR', '2027-01-15');
  assert.equal(s.inflow, 120000);
  assert.equal(s.outflow, 90000); // 650 + 250 (transfer & GBP excluded!)
  assert.equal(s.net, 30000);
  assert.equal(s.prevOutflow, 100000);
  assert.equal(s.expenseDeltaPct, -10);
  assert.equal(s.buckets.length, 6);
  const pctSum = s.expensesByCategory.reduce((acc, c) => acc + c.pct, 0);
  assert.equal(pctSum, 100);
});

test('budgetStatus tracks total gauge and flags over-budget categories', () => {
  const m = sampleMoney();
  const b = budgetStatus(m, 'EUR', '2027-01-15');
  assert.equal(b.totalSpent, 90000);
  assert.equal(b.pct, 56);
  assert.equal(b.overBudget, false);
  const groc = b.categories.find((c) => c.categoryId === 'cat-groceries');
  assert.equal(groc.overBudget, true);
  assert.equal(groc.pct, 125);
});

test('recurringInMonth expands weekly/monthly items accurately', () => {
  const m = sampleMoney();
  assert.equal(advanceRecurringDate('2027-01-31', 'monthly'), '2027-02-28');
  const jan = recurringInMonth(m, 'EUR', '2027-01');
  // 1 rent + 4 weekly payouts (Jan 4, 11, 18, 25) = 5 items
  assert.equal(jan.items.length, 5);
  assert.equal(jan.expense, 65000);
  assert.equal(jan.income, 192000);
  assert.equal(jan.net, 127000);
});

test('wealthSeries generates range points cleanly', () => {
  const m = sampleMoney();
  const w7 = wealthSeries(m, 'EUR', '7D', '2027-01-15');
  assert.ok(w7.points.length >= 2);
  assert.equal(w7.current, 280000);
});

test('parseMoneyCsv parses quoted CSV and flags duplicates', () => {
  const m = sampleMoney();
  const csvText = `Date,Description,Amount\n2027-01-08,"Lidl Groceries",-250.00\n2027-01-12,"Dublin Bus Leap",-28.50\n14/01/2027,"Refund, Shop",19.99`;
  const res = parseMoneyCsv(csvText, m.transactions, 'EUR');
  assert.equal(res.error, null);
  assert.equal(res.rows.length, 3);
  assert.equal(res.rows[0].duplicate, true);
  assert.equal(res.rows[0].selected, false);
  assert.equal(res.rows[1].kind, 'expense');
  assert.equal(res.rows[1].amount, 2850);
  assert.equal(res.rows[2].kind, 'income');
  assert.equal(res.rows[2].date, '2027-01-14');

  const bad = parseMoneyCsv('Foo,Bar\n1,2', [], 'EUR');
  assert.ok(bad.error);
});

test('unimportedShiftPayPayouts finds only unlinked payouts in matching currency', () => {
  const m = sampleMoney();
  const payouts = [
    { id: 'pay-1', date: '2027-01-05', week: '2027-01-04', currency: 'EUR', amount: 120000, notes: 'Already synced' },
    { id: 'pay-2', date: '2027-01-12', week: '2027-01-11', currency: 'EUR', amount: 48000, notes: 'New payout' },
    { id: 'pay-3', date: '2027-01-12', week: '2027-01-11', currency: 'GBP', amount: 30000, notes: 'Wrong cur' },
  ];
  const pending = unimportedShiftPayPayouts(payouts, m, 'EUR');
  assert.equal(pending.length, 1);
  assert.equal(pending[0].id, 'pay-2');
});

test('moneyCsv neutralizes spreadsheet formula injection', () => {
  const m = defaultMoney();
  m.accounts = [{ id: 'a1', name: 'Cash', type: 'wallet', currency: 'EUR', balance: 0 }];
  m.transactions = [{
    id: 't1', kind: 'expense', amount: 500, currency: 'EUR', date: '2027-01-01', title: '=CMD("calc")', categoryId: 'cat-other-exp', accountId: 'a1', notes: '+bad',
  }];
  const out = moneyCsv(m);
  assert.ok(out.includes('"\'=CMD(""calc"")"'));
  assert.ok(out.includes('"\'+bad"'));
});
