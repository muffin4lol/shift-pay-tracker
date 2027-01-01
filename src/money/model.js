import { today, date as assertDate, addDays, cents } from '../pay.js';

export const MONEY_CURRENCIES = ['EUR', 'GBP', 'USD', 'CAD', 'AUD'];
export const ACCOUNT_TYPES = ['checking', 'wallet', 'savings', 'credit'];
export const TX_KINDS = ['expense', 'income', 'transfer'];
export const RECURRING_FREQS = ['weekly', 'monthly', 'yearly'];

export const DEFAULT_CATEGORIES = [
  { id: 'cat-rent', name: 'Rent & Housing', kind: 'expense', color: '#318460', icon: 'home' },
  { id: 'cat-groceries', name: 'Groceries', kind: 'expense', color: '#38c172', icon: 'shopping-cart' },
  { id: 'cat-transport', name: 'Transport', kind: 'expense', color: '#60a5fa', icon: 'bus' },
  { id: 'cat-dining', name: 'Eating out', kind: 'expense', color: '#f5b14c', icon: 'coffee' },
  { id: 'cat-bills', name: 'Bills & Utilities', kind: 'expense', color: '#f06a6a', icon: 'zap' },
  { id: 'cat-health', name: 'Health', kind: 'expense', color: '#a78bfa', icon: 'heart-pulse' },
  { id: 'cat-shopping', name: 'Shopping', kind: 'expense', color: '#fb923c', icon: 'shopping-bag' },
  { id: 'cat-other-exp', name: 'Other', kind: 'expense', color: '#8ea199', icon: 'tag' },
  { id: 'cat-shiftpay', name: 'Shift Pay', kind: 'income', color: '#38c172', icon: 'trending-up' },
  { id: 'cat-salary', name: 'Salary', kind: 'income', color: '#22c55e', icon: 'briefcase' },
  { id: 'cat-refund', name: 'Refund', kind: 'income', color: '#60a5fa', icon: 'rotate-ccw' },
  { id: 'cat-side', name: 'Side Income', kind: 'income', color: '#f5b14c', icon: 'sparkles' },
  { id: 'cat-other-inc', name: 'Other Income', kind: 'income', color: '#8ea199', icon: 'plus-circle' },
];

export const CATEGORY_COLORS = [
  '#38c172', '#2a5c47', '#60a5fa', '#f5b14c', '#f06a6a',
  '#a78bfa', '#fb923c', '#14b8a6', '#e879f9', '#8ea199',
];

export const defaultMoney = () => ({
  cycleDay: 1,
  totalBudget: 0,
  accounts: [],
  categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
  transactions: [],
  recurring: [],
  budgets: [],
});

export function ensureMoney(data) {
  if (!data?.money) return defaultMoney();
  return {
    cycleDay: data.money.cycleDay ?? 1,
    totalBudget: data.money.totalBudget ?? 0,
    accounts: Array.isArray(data.money.accounts) ? data.money.accounts : [],
    categories: Array.isArray(data.money.categories) && data.money.categories.length
      ? data.money.categories
      : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    transactions: Array.isArray(data.money.transactions) ? data.money.transactions : [],
    recurring: Array.isArray(data.money.recurring) ? data.money.recurring : [],
    budgets: Array.isArray(data.money.budgets) ? data.money.budgets : [],
  };
}

const assert = (cond, msg) => { if (!cond) throw Error(msg); };
const isText = (s, max = 200) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const isOptText = (s, max = 2000) => s === undefined || (typeof s === 'string' && s.length <= max);
const isInt = (n) => typeof n === 'number' && Number.isSafeInteger(n);
const isCurrency = (s) => MONEY_CURRENCIES.includes(s);
const isHex = (s) => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);

export function validateMoney(money) {
  assert(money && typeof money === 'object' && !Array.isArray(money), 'Invalid money manager data');
  assert(isInt(money.cycleDay) && money.cycleDay >= 1 && money.cycleDay <= 28, 'Invalid budget cycle day');
  assert(isInt(money.totalBudget) && money.totalBudget >= 0, 'Invalid total budget');

  for (const key of ['accounts', 'categories', 'transactions', 'recurring', 'budgets']) {
    assert(Array.isArray(money[key]) && money[key].length <= 50000, `Invalid money.${key}`);
    const ids = money[key].map((x) => x?.id);
    assert(ids.every((id) => isText(id, 200)) && new Set(ids).size === ids.length, `Invalid or duplicate IDs in money.${key}`);
  }

  for (const a of money.accounts) {
    assert(isText(a.name, 100), 'Invalid account name');
    assert(ACCOUNT_TYPES.includes(a.type), 'Invalid account type');
    assert(isCurrency(a.currency), 'Invalid account currency');
    assert(isInt(a.balance), 'Invalid account balance');
    if (a.archived !== undefined) assert(typeof a.archived === 'boolean', 'Invalid account archived flag');
  }

  for (const c of money.categories) {
    assert(isText(c.name, 80), 'Invalid category name');
    assert(['expense', 'income'].includes(c.kind), 'Invalid category kind');
    assert(isHex(c.color), 'Invalid category color');
    assert(isText(c.icon, 40), 'Invalid category icon');
  }

  for (const t of money.transactions) {
    assert(TX_KINDS.includes(t.kind), 'Invalid transaction kind');
    assert(isInt(t.amount) && t.amount > 0, 'Transaction amount must be positive');
    assert(isCurrency(t.currency), 'Invalid transaction currency');
    assertDate(t.date);
    assert(isText(t.title, 160), 'Invalid transaction title');
    assert(isOptText(t.notes, 2000), 'Invalid transaction notes');
    assert(isText(t.accountId, 200), 'Invalid transaction account');
    if (t.kind === 'transfer') {
      assert(isText(t.toAccountId, 200) && t.toAccountId !== t.accountId, 'Invalid transfer target account');
    } else {
      assert(isText(t.categoryId, 200), 'Invalid transaction category');
    }
    if (t.source !== undefined) assert(['manual', 'csv', 'shiftpay', 'recurring'].includes(t.source), 'Invalid transaction source');
    if (t.sourceId !== undefined) assert(isOptText(t.sourceId, 200), 'Invalid transaction sourceId');
  }

  for (const r of money.recurring) {
    assert(isText(r.title, 160), 'Invalid recurring title');
    assert(['expense', 'income'].includes(r.kind), 'Invalid recurring kind');
    assert(isInt(r.amount) && r.amount > 0, 'Invalid recurring amount');
    assert(isCurrency(r.currency), 'Invalid recurring currency');
    assert(RECURRING_FREQS.includes(r.frequency), 'Invalid recurring frequency');
    assertDate(r.nextDate);
    assert(isText(r.categoryId, 200) && isText(r.accountId, 200), 'Invalid recurring links');
    if (r.active !== undefined) assert(typeof r.active === 'boolean', 'Invalid recurring active flag');
  }

  for (const b of money.budgets) {
    assert(isText(b.categoryId, 200), 'Invalid budget category');
    assert(isCurrency(b.currency), 'Invalid budget currency');
    assert(isInt(b.limit) && b.limit > 0, 'Invalid budget limit');
  }

  return money;
}

export function accountBalance(money, accountId) {
  const acc = money.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  let bal = acc.balance;
  for (const t of money.transactions) {
    if (t.currency !== acc.currency) continue;
    if (t.kind === 'income' && t.accountId === accountId) bal += t.amount;
    else if (t.kind === 'expense' && t.accountId === accountId) bal -= t.amount;
    else if (t.kind === 'transfer') {
      if (t.accountId === accountId) bal -= t.amount;
      if (t.toAccountId === accountId) bal += t.amount;
    }
  }
  return bal;
}

export function totalWealth(money, currency) {
  return money.accounts
    .filter((a) => a.currency === currency && !a.archived)
    .reduce((sum, a) => sum + accountBalance(money, a.id), 0);
}

const pad2 = (n) => String(n).padStart(2, '0');
const makeIso = (y, m, d) => `${y}-${pad2(m)}-${pad2(d)}`;
const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function periodBounds(anchorIso = today(), cycleDay = 1) {
  const [y, m, d] = anchorIso.split('-').map(Number);
  const clamped = Math.min(28, Math.max(1, cycleDay || 1));
  let startY = y, startM = m;
  if (d < clamped) {
    startM -= 1;
    if (startM === 0) { startM = 12; startY -= 1; }
  }
  const start = makeIso(startY, startM, Math.min(clamped, daysInMonth(startY, startM)));
  let endY = startY, endM = startM + 1;
  if (endM === 13) { endM = 1; endY += 1; }
  const nextStart = makeIso(endY, endM, Math.min(clamped, daysInMonth(endY, endM)));
  const end = addDays(nextStart, -1);
  const startDate = new Date(`${start}T12:00:00`);
  const label = startDate.toLocaleDateString('en-IE', { month: 'long', year: 'numeric' });
  const shortLabel = startDate.toLocaleDateString('en-IE', { month: 'short' });
  return { start, end, label, shortLabel, cycleDay: clamped };
}

export function prevPeriodBounds(anchorIso = today(), cycleDay = 1) {
  const cur = periodBounds(anchorIso, cycleDay);
  return periodBounds(addDays(cur.start, -1), cycleDay);
}

export function wealthSeries(money, currency, range = '1M', anchorIso = today()) {
  const accs = money.accounts.filter((a) => a.currency === currency && !a.archived);
  const opening = accs.reduce((s, a) => s + a.balance, 0);
  const accIds = new Set(accs.map((a) => a.id));
  const txs = money.transactions
    .filter((t) => t.currency === currency && t.kind !== 'transfer' && accIds.has(t.accountId))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  let start;
  if (range === '7D') start = addDays(anchorIso, -6);
  else if (range === '1M') start = addDays(anchorIso, -29);
  else if (range === '1Y') start = addDays(anchorIso, -364);
  else start = txs.length ? (txs[0].date < addDays(anchorIso, -29) ? txs[0].date : addDays(anchorIso, -29)) : addDays(anchorIso, -29);

  // Sample evenly (at most 14 points for crisp lines)
  const totalDays = Math.max(1, Math.round((new Date(`${anchorIso}T12:00:00`) - new Date(`${start}T12:00:00`)) / 86400000));
  const steps = Math.min(totalDays, 12);
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const dayOffset = Math.round((i / steps) * totalDays);
    const iso = addDays(start, dayOffset);
    let val = opening;
    for (const t of txs) {
      if (t.date <= iso) val += t.kind === 'income' ? t.amount : -t.amount;
    }
    points.push({
      date: iso,
      label: new Date(`${iso}T12:00:00`).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' }),
      value: val,
    });
  }
  const first = points[0]?.value ?? 0;
  const last = points[points.length - 1]?.value ?? 0;
  const change = last - first;
  const changePct = first !== 0 ? Math.round((change / Math.abs(first)) * 1000) / 10 : (last > 0 ? 100 : 0);
  return { points, current: last, change, changePct, range };
}

export function monthSummary(money, currency, anchorIso = today()) {
  const cur = periodBounds(anchorIso, money.cycleDay);
  const prev = prevPeriodBounds(anchorIso, money.cycleDay);
  const inRange = (t, r) => t.currency === currency && t.date >= r.start && t.date <= r.end;

  const curTxs = money.transactions.filter((t) => inRange(t, cur));
  const prevTxs = money.transactions.filter((t) => inRange(t, prev));

  const inflow = curTxs.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
  const outflow = curTxs.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);
  const prevInflow = prevTxs.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
  const prevOutflow = prevTxs.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);

  const deltaPct = (now, before) => {
    if (before <= 0) return null;
    return Math.round(((now - before) / before) * 100);
  };

  // Expenses by category with percentages summing to 100
  const byCat = new Map();
  for (const t of curTxs) {
    if (t.kind !== 'expense') continue;
    byCat.set(t.categoryId, (byCat.get(t.categoryId) || 0) + t.amount);
  }
  const catLookup = new Map(money.categories.map((c) => [c.id, c]));
  const rawCats = [...byCat.entries()]
    .map(([categoryId, amount]) => {
      const cat = catLookup.get(categoryId) || { name: 'Other', color: '#8ea199', icon: 'tag' };
      return { categoryId, name: cat.name, color: cat.color, icon: cat.icon, amount };
    })
    .sort((a, b) => b.amount - a.amount);

  const expensesByCategory = rawCats.map((item) => ({
    ...item,
    pct: outflow > 0 ? Math.round((item.amount / outflow) * 100) : 0,
  }));
  if (expensesByCategory.length && outflow > 0) {
    const sumPct = expensesByCategory.reduce((s, x) => s + x.pct, 0);
    if (sumPct !== 100) expensesByCategory[0].pct += 100 - sumPct;
  }

  // 6 grouped buckets across the current period for Cash Flow bars
  const totalDays = Math.max(1, Math.round((new Date(`${cur.end}T12:00:00`) - new Date(`${cur.start}T12:00:00`)) / 86400000) + 1);
  const bucketCount = 6;
  const buckets = Array.from({ length: bucketCount }, (_, i) => {
    const bStart = addDays(cur.start, Math.floor((i * totalDays) / bucketCount));
    const bEnd = i === bucketCount - 1 ? cur.end : addDays(cur.start, Math.floor(((i + 1) * totalDays) / bucketCount) - 1);
    const bIn = curTxs.filter((t) => t.kind === 'income' && t.date >= bStart && t.date <= bEnd).reduce((s, t) => s + t.amount, 0);
    const bOut = curTxs.filter((t) => t.kind === 'expense' && t.date >= bStart && t.date <= bEnd).reduce((s, t) => s + t.amount, 0);
    return {
      label: new Date(`${bStart}T12:00:00`).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' }),
      inflow: bIn,
      outflow: bOut,
    };
  });

  // Cumulative income points inside period
  const incomePoints = [];
  let running = 0;
  for (let i = 0; i <= 7; i++) {
    const dayIdx = Math.round((i / 7) * (totalDays - 1));
    const iso = addDays(cur.start, dayIdx);
    const slice = curTxs.filter((t) => t.kind === 'income' && t.date <= iso).reduce((s, t) => s + t.amount, 0);
    running = slice;
    incomePoints.push({
      date: iso,
      label: new Date(`${iso}T12:00:00`).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' }),
      value: running,
    });
  }

  return {
    period: cur,
    prevPeriod: prev,
    inflow,
    outflow,
    net: inflow - outflow,
    prevInflow,
    prevOutflow,
    incomeDeltaPct: deltaPct(inflow, prevInflow),
    expenseDeltaPct: deltaPct(outflow, prevOutflow),
    expensesByCategory,
    buckets,
    incomePoints,
    transactions: curTxs.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '')),
  };
}

export function budgetStatus(money, currency, anchorIso = today()) {
  const cur = periodBounds(anchorIso, money.cycleDay);
  const expenses = money.transactions.filter(
    (t) => t.currency === currency && t.kind === 'expense' && t.date >= cur.start && t.date <= cur.end
  );
  const totalSpent = expenses.reduce((s, t) => s + t.amount, 0);
  const totalBudget = money.totalBudget || 0;
  const pct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  const catLookup = new Map(money.categories.map((c) => [c.id, c]));
  const spentByCat = new Map();
  for (const t of expenses) spentByCat.set(t.categoryId, (spentByCat.get(t.categoryId) || 0) + t.amount);

  const categories = money.budgets
    .filter((b) => b.currency === currency)
    .map((b) => {
      const cat = catLookup.get(b.categoryId) || { name: 'Category', color: '#38c172', icon: 'tag' };
      const spent = spentByCat.get(b.categoryId) || 0;
      const catPct = b.limit > 0 ? Math.round((spent / b.limit) * 100) : 0;
      return {
        id: b.id,
        categoryId: b.categoryId,
        name: cat.name,
        color: cat.color,
        icon: cat.icon,
        limit: b.limit,
        spent,
        pct: catPct,
        overBudget: spent > b.limit,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  return {
    period: cur,
    totalSpent,
    totalBudget,
    remaining: totalBudget > 0 ? totalBudget - totalSpent : 0,
    pct,
    overBudget: totalBudget > 0 && totalSpent > totalBudget,
    categories,
  };
}

export function advanceRecurringDate(iso, frequency) {
  const [y, m, d] = iso.split('-').map(Number);
  if (frequency === 'weekly') return addDays(iso, 7);
  if (frequency === 'monthly') {
    const ny = m === 12 ? y + 1 : y;
    const nm = m === 12 ? 1 : m + 1;
    return makeIso(ny, nm, Math.min(d, daysInMonth(ny, nm)));
  }
  const ny = y + 1;
  return makeIso(ny, m, Math.min(d, daysInMonth(ny, m)));
}

export function recurringInMonth(money, currency, yearMonth) {
  const [y, m] = yearMonth.split('-').map(Number);
  const start = makeIso(y, m, 1);
  const end = makeIso(y, m, daysInMonth(y, m));
  const items = [];
  for (const r of money.recurring) {
    if (r.currency !== currency || r.active === false) continue;
    let cursor = r.nextDate;
    let guard = 0;
    while (cursor <= end && guard < 60) {
      if (cursor >= start) items.push({ ...r, occDate: cursor });
      cursor = advanceRecurringDate(cursor, r.frequency);
      guard++;
    }
  }
  items.sort((a, b) => a.occDate.localeCompare(b.occDate));
  const income = items.filter((i) => i.kind === 'income').reduce((s, i) => s + i.amount, 0);
  const expense = items.filter((i) => i.kind === 'expense').reduce((s, i) => s + i.amount, 0);
  return { items, income, expense, net: income - expense, yearMonth, daysInMonth: daysInMonth(y, m), firstWeekday: (new Date(`${start}T12:00:00`).getDay() + 6) % 7 };
}

export function splitCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function normalizeDate(raw) {
  if (!raw) return null;
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dm = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dm) return `${dm[3]}-${pad2(Number(dm[2]))}-${pad2(Number(dm[1]))}`;
  return null;
}

export function parseMoneyCsv(text, existingTransactions, currency = 'EUR') {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { rows: [], error: 'CSV must include a header row and at least one transaction row.' };
  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.findIndex((h) => h.includes('date'));
  const descIdx = headers.findIndex((h) => h.includes('desc') || h.includes('title') || h.includes('name') || h.includes('merchant') || h.includes('note'));
  const amtIdx = headers.findIndex((h) => h.includes('amount') || h.includes('value') || h.includes('total'));
  if (dateIdx < 0 || amtIdx < 0) {
    return { rows: [], error: 'Could not find required Date and Amount columns in CSV header.' };
  }
  const existingKeys = new Set(
    existingTransactions.map((t) => `${t.date}|${t.kind === 'expense' ? -t.amount : t.amount}|${t.title.toLowerCase().trim()}`)
  );
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const iso = normalizeDate(cols[dateIdx]);
    const amtRaw = String(cols[amtIdx] || '').replace(/[€$£,\s]/g, '');
    const num = Number(amtRaw);
    if (!iso || !Number.isFinite(num) || num === 0) continue;
    const title = (descIdx >= 0 ? cols[descIdx] : '')?.trim() || 'Imported transaction';
    const kind = num < 0 ? 'expense' : 'income';
    const amount = cents(Math.abs(num));
    const dupKey = `${iso}|${kind === 'expense' ? -amount : amount}|${title.toLowerCase().trim()}`;
    const duplicate = existingKeys.has(dupKey);
    rows.push({
      id: `csv-${i}-${iso}-${amount}`,
      date: iso,
      title: title.slice(0, 160),
      kind,
      amount,
      currency,
      duplicate,
      selected: !duplicate,
    });
  }
  if (!rows.length) return { rows: [], error: 'No valid transaction rows found in CSV.' };
  return { rows, error: null };
}

export function unimportedShiftPayPayouts(payouts, money, currency) {
  const importedIds = new Set(
    money.transactions.filter((t) => t.source === 'shiftpay' && t.sourceId).map((t) => t.sourceId)
  );
  return payouts.filter((p) => p.currency === currency && p.amount > 0 && !importedIds.has(p.id));
}

export function moneyCsv(money) {
  const cell = (v) => '"' + String(v ?? '').replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""') + '"';
  const accMap = new Map(money.accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(money.categories.map((c) => [c.id, c.name]));
  return '\uFEFF' + [
    ['Date', 'Type', 'Title', 'Category', 'Account', 'To Account', 'Currency', 'Amount', 'Source', 'Notes'],
    ...money.transactions.map((t) => [
      t.date,
      t.kind,
      t.title,
      t.kind === 'transfer' ? 'Transfer' : (catMap.get(t.categoryId) || ''),
      accMap.get(t.accountId) || '',
      t.toAccountId ? (accMap.get(t.toAccountId) || '') : '',
      t.currency,
      (t.kind === 'expense' ? -t.amount : t.amount) / 100,
      t.source || 'manual',
      t.notes || '',
    ]),
  ].map((row) => row.map(cell).join(',')).join('\r\n');
}
