import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell, Search, SlidersHorizontal, Plus, ChevronRight, Home, Wallet,
  PieChart, BarChart3, MoreHorizontal, Calendar, ListFilter, Upload,
  Settings, Pencil, Trash2, ShieldCheck, AlertTriangle, Check, Download,
  TrendingUp, Clock, Moon, Sun, ArrowLeftRight,
} from 'lucide-react';
import { today } from '../pay';
import { download } from '../storage';
import FloatingSelect from '../components/FloatingSelect';
import {
  ensureMoney, defaultMoney, accountBalance, totalWealth, wealthSeries,
  monthSummary, budgetStatus, recurringInMonth, advanceRecurringDate,
  parseMoneyCsv, unimportedShiftPayPayouts, moneyCsv, CATEGORY_COLORS,
} from './model';
import {
  CategoryIcon, AccountIcon, TxKindIcon, formatMoney,
  WealthAreaChart, CashFlowBarsChart, ExpensesDonutChart, LiquidWaveGauge,
} from './MoneyCharts';
import {
  TransactionModal, AccountModal, TotalBudgetModal, CategoryBudgetModal,
  RecurringModal, DeleteConfirmModal, CommandPaletteModal,
} from './MoneyModals';

const uid = () => crypto.randomUUID();
const pretty = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' });

const MM_TITLES = {
  'MM:Home': 'Home',
  'MM:Accounts': 'Accounts',
  'MM:Overview': 'Overview',
  'MM:Budgets': 'Budgets',
  'MM:Scheduled': 'Scheduled',
  'MM:Transactions': 'Transactions',
  'MM:Import': 'CSV Import',
  'MM:Settings': 'Settings',
  'MM:More': 'More',
};

export default function MoneyManager({
  data, currency, theme, tab, setTab, onChangeTheme, onChangeCurrency, onSaveData, currencies, isAdmin,
}) {
  const money = useMemo(() => ensureMoney(data), [data]);
  const [modal, setModal] = useState(null);
  const [range, setRange] = useState('1M');
  const [searchText, setSearchText] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('all');
  const [txCatFilter, setTxCatFilter] = useState('');
  const [txAccFilter, setTxAccFilter] = useState('');
  const [csvState, setCsvState] = useState({ fileName: '', rows: [], error: '' });
  const [newCatName, setNewCatName] = useState('');
  const [newCatKind, setNewCatKind] = useState('expense');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0]);
  const [notice, setNotice] = useState('');
  const [showAlerts, setShowAlerts] = useState(false);

  const curMonth = today().slice(0, 7);
  const summary = useMemo(() => monthSummary(money, currency, today()), [money, currency]);
  const wealth = useMemo(() => totalWealth(money, currency), [money, currency]);
  const wSeries = useMemo(() => wealthSeries(money, currency, range, today()), [money, currency, range]);
  const budgets = useMemo(() => budgetStatus(money, currency, today()), [money, currency]);
  const sched = useMemo(() => recurringInMonth(money, currency, curMonth), [money, currency, curMonth]);
  const bridgePayouts = useMemo(() => unimportedShiftPayPayouts(data.payouts || [], money, currency), [data.payouts, money, currency]);

  const curAccounts = useMemo(() => money.accounts.filter((a) => !a.archived && a.currency === currency), [money.accounts, currency]);
  const accMap = useMemo(() => new Map(money.accounts.map((a) => [a.id, a])), [money.accounts]);
  const catMap = useMemo(() => new Map(money.categories.map((c) => [c.id, c])), [money.categories]);

  const overBudgetCats = budgets.categories.filter((c) => c.overBudget);
  const alertCount = (budgets.overBudget ? 1 : 0) + overBudgetCats.length + (bridgePayouts.length > 0 ? 1 : 0);

  const isEmptyHome = curAccounts.length === 0 && money.transactions.filter((t) => t.currency === currency).length === 0;

  const commitMoney = (nextMoney, msg = '') => {
    const ok = onSaveData({ ...data, money: nextMoney });
    if (ok && msg) { setNotice(msg); setTimeout(() => setNotice(''), 3200); }
    return ok;
  };

  // Keyboard shortcuts: Cmd/Ctrl+K for Command Palette, N for Add Transaction
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setModal({ type: 'cmd' });
      } else if (!typing && !modal && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setModal({ type: 'tx', kind: 'expense' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  function handleSaveTx(tx, recurringItem) {
    const exists = money.transactions.some((x) => x.id === tx.id);
    const transactions = exists
      ? money.transactions.map((x) => (x.id === tx.id ? tx : x))
      : [tx, ...money.transactions];
    const recurring = recurringItem ? [...money.recurring, recurringItem] : money.recurring;
    if (commitMoney({ ...money, transactions, recurring }, exists ? 'Transaction updated' : 'Transaction added')) {
      setModal(null);
    }
  }

  function handleSaveAccount(acc) {
    const exists = money.accounts.some((x) => x.id === acc.id);
    const accounts = exists
      ? money.accounts.map((x) => (x.id === acc.id ? acc : x))
      : [...money.accounts, acc];
    if (commitMoney({ ...money, accounts }, exists ? 'Account updated' : 'Manual account created')) {
      setModal(null);
    }
  }

  function handleImportPayouts() {
    if (!bridgePayouts.length) return;
    let accounts = money.accounts;
    let targetAcc = curAccounts[0];
    if (!targetAcc) {
      targetAcc = { id: uid(), name: 'Shift Pay Wallet (Manual)', type: 'wallet', currency, balance: 0, archived: false };
      accounts = [...accounts, targetAcc];
    }
    const shiftCat = money.categories.find((c) => c.id === 'cat-shiftpay') || money.categories.find((c) => c.kind === 'income');
    const added = bridgePayouts.map((p) => ({
      id: uid(),
      kind: 'income',
      amount: p.amount,
      currency: p.currency,
      date: p.date,
      title: p.notes?.trim() ? `Shift Pay · ${p.notes.trim().slice(0, 60)}` : `Shift Pay Payout (${pretty(p.week)})`,
      categoryId: shiftCat?.id || 'cat-shiftpay',
      accountId: targetAcc.id,
      notes: `Synced from Shift Pay payout (week of ${p.week})`,
      source: 'shiftpay',
      sourceId: p.id,
      createdAt: new Date().toISOString(),
    }));
    commitMoney({ ...money, accounts, transactions: [...added, ...money.transactions] }, `${added.length} Shift Pay payout${added.length > 1 ? 's' : ''} added to Income`);
  }

  function handleLogRecurring(item) {
    const tx = {
      id: uid(),
      kind: item.kind,
      amount: item.amount,
      currency: item.currency,
      date: item.occDate || item.nextDate,
      title: item.title,
      categoryId: item.categoryId,
      accountId: item.accountId,
      notes: `Logged from scheduled (${item.frequency})`,
      source: 'recurring',
      sourceId: item.id,
      createdAt: new Date().toISOString(),
    };
    const nextDate = advanceRecurringDate(item.occDate || item.nextDate, item.frequency);
    const recurring = money.recurring.map((r) => (r.id === item.id ? { ...r, nextDate } : r));
    commitMoney({ ...money, transactions: [tx, ...money.transactions], recurring }, `Logged "${item.title}"`);
  }

  function handleCsvFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5_000_000) {
      setCsvState({ fileName: file.name, rows: [], error: 'CSV file exceeds 5 MB limit.' });
      return;
    }
    file.text().then((text) => {
      const parsed = parseMoneyCsv(text, money.transactions, currency);
      setCsvState({ fileName: file.name, rows: parsed.rows, error: parsed.error || '' });
    });
    e.target.value = '';
  }

  function handleImportCsvRows() {
    const chosen = csvState.rows.filter((r) => r.selected);
    if (!chosen.length) return;
    let accounts = money.accounts;
    let targetAcc = curAccounts[0];
    if (!targetAcc) {
      targetAcc = { id: uid(), name: 'Main Account (Manual)', type: 'checking', currency, balance: 0, archived: false };
      accounts = [...accounts, targetAcc];
    }
    const expCat = money.categories.find((c) => c.kind === 'expense')?.id || 'cat-other-exp';
    const incCat = money.categories.find((c) => c.kind === 'income')?.id || 'cat-other-inc';
    const added = chosen.map((r) => ({
      id: uid(),
      kind: r.kind,
      amount: r.amount,
      currency: r.currency,
      date: r.date,
      title: r.title,
      categoryId: r.kind === 'income' ? incCat : expCat,
      accountId: targetAcc.id,
      notes: `Imported from ${csvState.fileName}`,
      source: 'csv',
      createdAt: new Date().toISOString(),
    }));
    if (commitMoney({ ...money, accounts, transactions: [...added, ...money.transactions] }, `${added.length} transactions imported`)) {
      setCsvState({ fileName: '', rows: [], error: '' });
      setTab('MM:Transactions');
    }
  }

  const allCurrencyTxs = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return money.transactions
      .filter((t) => t.currency === currency)
      .filter((t) => txTypeFilter === 'all' || t.kind === txTypeFilter)
      .filter((t) => !txCatFilter || t.categoryId === txCatFilter)
      .filter((t) => !txAccFilter || t.accountId === txAccFilter || t.toAccountId === txAccFilter)
      .filter((t) => !q || t.title.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [money.transactions, currency, txTypeFilter, txCatFilter, txAccFilter, searchText]);

  const txRow = (t, allowActions = true) => {
    const cat = catMap.get(t.categoryId);
    const acc = accMap.get(t.accountId);
    const toAcc = t.toAccountId ? accMap.get(t.toAccountId) : null;
    const cls = t.kind === 'income' ? 'inflow' : t.kind === 'transfer' ? 'transfer' : 'outflow';
    return (
      <div className="mm-row" key={t.id}>
        <div className={`mm-row-icon ${cls}`}>
          <TxKindIcon kind={t.kind} categoryIcon={cat?.icon} size={16} />
        </div>
        <div className="mm-row-body">
          <strong>{t.title}</strong>
          <small>
            {t.kind === 'transfer'
              ? `${acc?.name || 'Account'} → ${toAcc?.name || 'Account'}`
              : `${acc?.name || 'Account'} · ${cat?.name || 'Category'}`}
            {' · '}{pretty(t.date)}
          </small>
        </div>
        <span className={`mm-row-amt ${cls}`}>
          {t.kind === 'transfer'
            ? formatMoney(t.amount, t.currency)
            : formatMoney(t.kind === 'expense' ? -t.amount : t.amount, t.currency, { plus: t.kind === 'income' })}
        </span>
        {allowActions && (
          <div className="mm-row-actions">
            <button type="button" className="icon" aria-label={`Edit ${t.title}`} onClick={() => setModal({ type: 'tx', tx: t })}>
              <Pencil size={14} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              className="icon"
              aria-label={`Delete ${t.title}`}
              onClick={() => setModal({
                type: 'delete',
                title: 'Delete this transaction?',
                message: `${t.title} (${formatMoney(t.kind === 'expense' ? -t.amount : t.amount, t.currency)}) will be removed permanently.`,
                onConfirm: () => {
                  commitMoney({ ...money, transactions: money.transactions.filter((x) => x.id !== t.id) }, 'Transaction deleted');
                  setModal(null);
                },
              })}
            >
              <Trash2 size={14} strokeWidth={1.9} />
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderCalendar = () => {
    const eventDays = new Set(sched.items.map((i) => Number(i.occDate.slice(8, 10))));
    const todayNum = Number(today().slice(8, 10));
    return (
      <>
        <div className="mm-cal-head">
          <strong>{summary.period.label}</strong>
          <span style={{ fontSize: 11.5, color: 'var(--mm-muted)' }}>{sched.items.length} scheduled</span>
        </div>
        <div className="mm-cal-grid">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
            <div className="mm-cal-dow" key={d}>{d}</div>
          ))}
          {Array.from({ length: sched.firstWeekday }, (_, i) => <div key={`b-${i}`} />)}
          {Array.from({ length: sched.daysInMonth }, (_, i) => {
            const d = i + 1;
            const cls = `mm-cal-day${d === todayNum ? ' today' : ''}${eventDays.has(d) ? ' has-event' : ''}`;
            return <div className={cls} key={d}>{d}</div>;
          })}
        </div>
      </>
    );
  };

  const viewTitle = MM_TITLES[tab] || 'Home';

  return (
    <div className="mm-shell">
      {/* Desktop Top Bar */}
      <header className="mm-topbar">
        <div className="mm-topbar-left">
          <h1 className="mm-topbar-title">{viewTitle}</h1>
        </div>
        <button type="button" className="mm-cmd-trigger" onClick={() => setModal({ type: 'cmd' })}>
          <Search size={15} strokeWidth={1.9} />
          <span>Search, type a command, or ask…</span>
          <kbd>⌘K</kbd>
        </button>
        <div className="mm-topbar-right">
          <button type="button" className="mm-icon-btn" aria-label="Toggle color theme" onClick={onChangeTheme}>
            {theme === 'light' ? <Moon size={16} strokeWidth={1.9} /> : <Sun size={16} strokeWidth={1.9} />}
          </button>
          <button type="button" className="mm-icon-btn" aria-label="Notifications" onClick={() => setShowAlerts((v) => !v)}>
            <Bell size={16} strokeWidth={1.9} />
            {alertCount > 0 && <span className="mm-badge-dot" />}
          </button>
          <FloatingSelect compact ariaLabel="Display currency" value={currency} onChange={onChangeCurrency} options={currencies} />
          <button type="button" className="mm-add-btn" onClick={() => setModal({ type: 'tx', kind: 'expense' })}>
            <Plus size={15} strokeWidth={2.2} />
            Add Transaction
            <kbd>N</kbd>
          </button>
        </div>
      </header>

      {/* Mobile Native Floating Top Controls (Section 08) */}
      <div className="mm-mobile-topbar">
        <button type="button" className="mm-mob-circle" aria-label="Notifications" onClick={() => setShowAlerts((v) => !v)}>
          <Bell size={18} strokeWidth={1.9} />
          {alertCount > 0 && <span className="mm-badge-dot" />}
        </button>
        {tab === 'MM:Budgets' ? (
          <button type="button" className="mm-mob-circle" aria-label="Add category budget" onClick={() => setModal({ type: 'catBudget' })}>
            <Plus size={19} strokeWidth={1.9} />
          </button>
        ) : tab === 'MM:Overview' ? (
          <div className="mm-mob-pill-pair">
            <button type="button" aria-label="Filter transactions" onClick={() => setTab('MM:Transactions')}>
              <SlidersHorizontal size={17} strokeWidth={1.9} />
            </button>
            <button type="button" aria-label="Quick search" onClick={() => setModal({ type: 'cmd' })}>
              <Search size={17} strokeWidth={1.9} />
            </button>
          </div>
        ) : (
          <>
            <button type="button" className="mm-mob-search" onClick={() => setModal({ type: 'cmd' })}>
              <Search size={15} strokeWidth={1.9} />
              <span>Search</span>
            </button>
            <button type="button" className="mm-mob-circle" aria-label="Transactions filter" onClick={() => setTab('MM:Transactions')}>
              <SlidersHorizontal size={17} strokeWidth={1.9} />
            </button>
          </>
        )}
      </div>

      <div className="mm-wrap">
        {['MM:Overview', 'MM:Budgets', 'MM:Scheduled', 'MM:More', 'MM:Transactions', 'MM:Import', 'MM:Settings'].includes(tab) && (
          <h1 className="mm-mobile-heading">{viewTitle}</h1>
        )}

        {notice && (
          <div className="notice" role="status">
            <span><Check size={14} strokeWidth={2.2} style={{ verticalAlign: -2, marginRight: 6 }} />{notice}</span>
            <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notification">×</button>
          </div>
        )}

        {showAlerts && (
          <div style={{ marginBottom: 16 }}>
            {budgets.overBudget && (
              <div className="mm-alert">
                <AlertTriangle size={16} strokeWidth={1.9} />
                <div>
                  <strong>Over total budget</strong>
                  <small>Spent {formatMoney(budgets.totalSpent, currency)} of {formatMoney(budgets.totalBudget, currency)} ({budgets.pct}%).</small>
                </div>
              </div>
            )}
            {overBudgetCats.map((c) => (
              <div className="mm-alert" key={c.id}>
                <AlertTriangle size={16} strokeWidth={1.9} />
                <div>
                  <strong>Over-budget alert · {c.name}</strong>
                  <small>Reached {c.pct}% ({formatMoney(c.spent, currency)} / {formatMoney(c.limit, currency)}).</small>
                </div>
              </div>
            ))}
            {bridgePayouts.length > 0 && (
              <div className="mm-alert warn">
                <TrendingUp size={16} strokeWidth={1.9} />
                <div style={{ flex: 1 }}>
                  <strong>{bridgePayouts.length} Shift Pay payout{bridgePayouts.length > 1 ? 's' : ''} ready to log</strong>
                  <small>Import payouts from Phase 1 into Money Manager income.</small>
                </div>
                <button type="button" className="mm-chip active" onClick={handleImportPayouts}>Import</button>
              </div>
            )}
            {alertCount === 0 && (
              <div className="notice">All caught up — no over-budget alerts or pending payout imports.</div>
            )}
          </div>
        )}

        {['MM:Home', 'MM:Overview', 'MM:Budgets'].includes(tab) && (
          <div className="mm-subbar">
            <span className="mm-cycle-pill">
              This month · from day {money.cycleDay}
            </span>
            <div className="mm-subbar-actions" style={{ display: 'flex' }}>
              {tab === 'MM:Home' && (
                <button type="button" className="mm-chip" onClick={() => setModal({ type: 'tx', kind: 'transfer' })}>
                  <ArrowLeftRight size={13} strokeWidth={1.9} /> Transfer
                </button>
              )}
              {tab === 'MM:Budgets' && (
                <>
                  <button type="button" className="mm-chip" onClick={() => setModal({ type: 'totalBudget' })}>
                    Edit cycle
                  </button>
                  <button type="button" className="mm-chip active" onClick={() => setModal({ type: 'catBudget' })}>
                    <Plus size={13} strokeWidth={2} /> Category budget
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {bridgePayouts.length > 0 && ['MM:Home', 'MM:Transactions'].includes(tab) && (
          <div className="mm-bridge-banner">
            <div>
              <strong>{bridgePayouts.length} Shift Pay payout{bridgePayouts.length > 1 ? 's' : ''} available to import as Income</strong>
              <small>Total: {formatMoney(bridgePayouts.reduce((s, p) => s + p.amount, 0), currency)} · One click adds them to your manual wallet.</small>
            </div>
            <button type="button" onClick={handleImportPayouts}>Import to Income</button>
          </div>
        )}

        {/* ===== MM: HOME (7-Card Desktop Grid + Mobile M01/M02) ===== */}
        {tab === 'MM:Home' && (
          <>
            {isEmptyHome ? (
              <>
                <div className="mm-card" style={{ marginBottom: 18 }}>
                  <div className="mm-card-head">
                    <div>
                      <p className="mm-card-title">Cash Flow <span>This month</span></p>
                      <div className="mm-big-val">{formatMoney(0, currency, { compact: true })}</div>
                    </div>
                    <div className="mm-flow-pills">
                      <span className="in">+ {formatMoney(0, currency, { compact: true })}</span>
                      <span className="out">− {formatMoney(0, currency, { compact: true })}</span>
                    </div>
                  </div>
                  <CashFlowBarsChart empty height={136} showLegend={false} />
                  <div className="mm-empty-hero">
                    <h3>Start with your first entry</h3>
                    <p>Track wallets & spending manually — no bank link needed.</p>
                    <button type="button" onClick={() => setModal({ type: 'account' })}>Add Manual Account</button>
                    <small style={{ color: 'var(--mm-muted)', fontSize: 12 }}>Or tap + to add a transaction.</small>
                  </div>
                </div>
                {/* Curved hand-drawn arrow pointing to floating + FAB on mobile (M02) */}
                <svg className="mm-empty-arrow" width="84" height="84" viewBox="0 0 84 84" fill="none" aria-hidden="true">
                  <path
                    d="M14 14 C 34 10, 42 36, 26 42 C 14 46, 20 26, 40 36 C 54 43, 62 58, 70 72"
                    stroke="var(--mm-muted)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M58 68 L70 72 L73 59"
                    stroke="var(--mm-muted)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </>
            ) : (
              <>
                <div className="mm-grid-2">
                  <section className="mm-card">
                    <div className="mm-card-head">
                      <div>
                        <p className="mm-card-title">Total Wealth <span>Month</span></p>
                        <div className="mm-big-val">{formatMoney(wealth, currency)}</div>
                      </div>
                      <button type="button" className="mm-card-more" onClick={() => setTab('MM:Accounts')}>
                        More <ChevronRight size={14} strokeWidth={1.9} />
                      </button>
                    </div>
                    <span className={`mm-delta ${wSeries.change >= 0 ? 'pos' : 'neg'}`}>
                      {formatMoney(wSeries.change, currency, { plus: true })} · {wSeries.changePct >= 0 ? '+' : ''}{wSeries.changePct}%
                    </span>
                    <WealthAreaChart id="home-w" points={wSeries.points} currency={currency} height={124} />
                  </section>

                  <section className="mm-card">
                    <div className="mm-card-head">
                      <div>
                        <p className="mm-card-title">Cash Flow <span>Month</span></p>
                        <div className="mm-big-val">{formatMoney(summary.net, currency, { plus: true })}</div>
                      </div>
                      <button type="button" className="mm-card-more" onClick={() => setTab('MM:Overview')}>
                        More <ChevronRight size={14} strokeWidth={1.9} />
                      </button>
                    </div>
                    <div className="mm-flow-pills">
                      <span className="in">+ {formatMoney(summary.inflow, currency, { compact: true })}</span>
                      <span className="out">− {formatMoney(summary.outflow, currency, { compact: true })}</span>
                    </div>
                    <CashFlowBarsChart buckets={summary.buckets} currency={currency} height={116} />
                  </section>

                  <section className="mm-card">
                    <div className="mm-card-head">
                      <div>
                        <p className="mm-card-title">Expenses <span>Month</span></p>
                        <div className="mm-big-val">{formatMoney(summary.outflow, currency)}</div>
                      </div>
                      <button type="button" className="mm-card-more" onClick={() => setTab('MM:Overview')}>
                        More <ChevronRight size={14} strokeWidth={1.9} />
                      </button>
                    </div>
                    <span className={`mm-delta ${summary.expenseDeltaPct !== null ? (summary.expenseDeltaPct <= 0 ? 'pos' : 'neg') : ''}`}>
                      {summary.expenseDeltaPct !== null ? `${summary.expenseDeltaPct > 0 ? '+' : ''}${summary.expenseDeltaPct}% vs ${summary.prevPeriod.shortLabel}` : 'No previous period'}
                    </span>
                    <ExpensesDonutChart categories={summary.expensesByCategory} currency={currency} size={156} />
                    {!summary.expensesByCategory.length && <p className="mm-empty-caption">No expenses in this period</p>}
                  </section>

                  <section className="mm-card">
                    <div className="mm-card-head">
                      <div>
                        <p className="mm-card-title">Income <span>Month</span></p>
                        <div className="mm-big-val">{formatMoney(summary.inflow, currency)}</div>
                      </div>
                      <button type="button" className="mm-card-more" onClick={() => setTab('MM:Overview')}>
                        More <ChevronRight size={14} strokeWidth={1.9} />
                      </button>
                    </div>
                    <span className={`mm-delta ${summary.incomeDeltaPct !== null ? (summary.incomeDeltaPct >= 0 ? 'pos' : 'neg') : ''}`}>
                      {summary.incomeDeltaPct !== null ? `${summary.incomeDeltaPct > 0 ? '+' : ''}${summary.incomeDeltaPct}% vs ${summary.prevPeriod.shortLabel}` : 'No previous period'}
                    </span>
                    <WealthAreaChart id="home-inc" points={summary.incomePoints} currency={currency} height={140} empty={summary.inflow === 0} />
                  </section>
                </div>

                <div className="mm-grid-home-bottom">
                  <section className="mm-card">
                    <div className="mm-card-head">
                      <p className="mm-card-title">Scheduled <span>{summary.period.label}</span></p>
                      <button type="button" className="mm-card-more" onClick={() => setTab('MM:Scheduled')}>
                        More <ChevronRight size={14} strokeWidth={1.9} />
                      </button>
                    </div>
                    {renderCalendar()}
                  </section>

                  <section className="mm-card">
                    <div className="mm-card-head">
                      <p className="mm-card-title">Recent transactions</p>
                      <button type="button" className="mm-card-more" onClick={() => setTab('MM:Transactions')}>
                        Show all <ChevronRight size={14} strokeWidth={1.9} />
                      </button>
                    </div>
                    <div className="mm-list">
                      {summary.transactions.slice(0, 5).map((t) => txRow(t, false))}
                      {!summary.transactions.length && (
                        <p className="mm-empty-caption">No transactions in this period yet.</p>
                      )}
                    </div>
                  </section>
                </div>

                <div className="mm-grid-2">
                  <section className="mm-card">
                    <div className="mm-card-head">
                      <p className="mm-card-title">Total budget</p>
                      <button type="button" className="mm-cycle-link" onClick={() => setModal({ type: 'totalBudget' })}>
                        Monthly · from {money.cycleDay}.
                      </button>
                    </div>
                    <LiquidWaveGauge
                      spent={budgets.totalSpent}
                      budget={budgets.totalBudget}
                      currency={currency}
                      size={212}
                      onSetBudget={() => setModal({ type: 'totalBudget' })}
                    />
                    <div className="mm-budget-foot">
                      <span>Spent</span>
                      <strong>{formatMoney(budgets.totalSpent, currency)}</strong>
                    </div>
                  </section>

                  <section className="mm-card">
                    <div className="mm-card-head">
                      <p className="mm-card-title">Accounts <span>{curAccounts.length} manual</span></p>
                      <button type="button" className="mm-card-more" onClick={() => setTab('MM:Accounts')}>
                        Manage <ChevronRight size={14} strokeWidth={1.9} />
                      </button>
                    </div>
                    <div className="mm-list">
                      {curAccounts.slice(0, 4).map((a) => {
                        const bal = accountBalance(money, a.id);
                        return (
                          <div className="mm-row" key={a.id} style={{ padding: '10px 12px' }}>
                            <div className="mm-row-icon inflow" style={{ width: 34, height: 34 }}><AccountIcon type={a.type} size={15} /></div>
                            <div className="mm-row-body">
                              <strong>{a.name}</strong>
                              <small>{a.type[0].toUpperCase() + a.type.slice(1)}</small>
                            </div>
                            <span className={`mm-row-amt ${bal >= 0 ? 'inflow' : 'outflow'}`}>{formatMoney(bal, a.currency)}</span>
                          </div>
                        );
                      })}
                      {!curAccounts.length && (
                        <button type="button" className="mm-row-cta" onClick={() => setModal({ type: 'account' })}>
                          <div className="mm-row-icon inflow"><ShieldCheck size={16} strokeWidth={1.9} /></div>
                          <div className="mm-row-body"><strong>Add manual account</strong><small>No bank link needed</small></div>
                        </button>
                      )}
                    </div>
                  </section>
                </div>
              </>
            )}
          </>
        )}

        {/* ===== MM: ACCOUNTS (M03) — 100% Manual Wallets ===== */}
        {tab === 'MM:Accounts' && (
          <>
            <section className="mm-card" style={{ marginBottom: 18 }}>
              <span style={{ fontSize: 12, color: 'var(--mm-muted)' }}>Total Wealth</span>
              <div className="mm-big-val">{formatMoney(wealth, currency)}</div>
              <span className={`mm-delta ${wSeries.change >= 0 ? 'pos' : 'neg'}`}>
                {formatMoney(wSeries.change, currency, { plus: true })} · {wSeries.changePct >= 0 ? '+' : ''}{wSeries.changePct}% ({range})
              </span>
              <WealthAreaChart id="acc-w" points={wSeries.points} currency={currency} height={152} empty={curAccounts.length === 0} />
              <div className="mm-range-bar">
                <div className="mm-seg" role="tablist" aria-label="Time range">
                  {['7D', '1M', '1Y', 'MAX'].map((r) => (
                    <button key={r} type="button" className={range === r ? 'active' : ''} onClick={() => setRange(r)}>{r}</button>
                  ))}
                </div>
                <button type="button" className="mm-icon-btn" aria-label="Add manual account" onClick={() => setModal({ type: 'account' })}>
                  <Plus size={16} strokeWidth={1.9} />
                </button>
              </div>
            </section>

            <section className="mm-card">
              <div className="mm-card-head">
                <p className="mm-card-title">Accounts</p>
                <strong style={{ fontSize: 15, color: 'var(--mm-text)' }}>{formatMoney(wealth, currency)}</strong>
              </div>
              <div className="mm-list">
                {curAccounts.map((a) => {
                  const bal = accountBalance(money, a.id);
                  return (
                    <div className="mm-row" key={a.id}>
                      <div className="mm-row-icon inflow"><AccountIcon type={a.type} size={17} /></div>
                      <div className="mm-row-body">
                        <strong>{a.name}</strong>
                        <small>{a.type[0].toUpperCase() + a.type.slice(1)}<span className="mm-hide-mob"> · Opening {formatMoney(a.balance, a.currency)}</span></small>
                      </div>
                      <span className={`mm-row-amt ${bal >= 0 ? 'inflow' : 'outflow'}`}>{formatMoney(bal, a.currency)}</span>
                      <div className="mm-row-actions">
                        <button type="button" className="icon" aria-label={`Edit ${a.name}`} onClick={() => setModal({ type: 'account', account: a })}>
                          <Pencil size={14} strokeWidth={1.9} />
                        </button>
                        <button
                          type="button"
                          className="icon"
                          aria-label={`Delete ${a.name}`}
                          onClick={() => setModal({
                            type: 'delete',
                            title: 'Delete this manual account?',
                            message: `${a.name} will be removed. Linked transactions stay in your history until deleted.`,
                            onConfirm: () => {
                              commitMoney({ ...money, accounts: money.accounts.filter((x) => x.id !== a.id) }, 'Account deleted');
                              setModal(null);
                            },
                          })}
                        >
                          <Trash2 size={14} strokeWidth={1.9} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                <button type="button" className="mm-row-cta" onClick={() => setModal({ type: 'account' })}>
                  <div className="mm-row-icon inflow"><ShieldCheck size={17} strokeWidth={1.9} /></div>
                  <div className="mm-row-body">
                    <strong>Add manual account</strong>
                    <small>No bank connection — track wallets privately.</small>
                  </div>
                  <ChevronRight size={16} strokeWidth={1.9} style={{ color: 'var(--mm-muted)' }} />
                </button>
              </div>
            </section>
          </>
        )}

        {/* ===== MM: OVERVIEW (M04 / M13) ===== */}
        {tab === 'MM:Overview' && (
          <div className="mm-grid-2">
            <section className="mm-card">
              <div className="mm-card-head">
                <div>
                  <p className="mm-card-title">Expenses <ChevronRight size={13} strokeWidth={1.9} /></p>
                  <div className="mm-big-val">{formatMoney(summary.outflow, currency)}</div>
                </div>
              </div>
              <span className={`mm-delta ${summary.expenseDeltaPct !== null ? (summary.expenseDeltaPct <= 0 ? 'pos' : 'neg') : ''}`}>
                {summary.expenseDeltaPct !== null ? `${summary.expenseDeltaPct > 0 ? '+' : ''}${summary.expenseDeltaPct}% vs ${summary.prevPeriod.shortLabel}` : 'No previous period'}
              </span>
              <ExpensesDonutChart categories={summary.expensesByCategory} currency={currency} size={184} />
              <div className="mm-list">
                {summary.expensesByCategory.map((c) => (
                  <div className="mm-row" key={c.categoryId} style={{ padding: '10px 12px' }}>
                    <div className="mm-row-icon" style={{ color: c.color }}><CategoryIcon name={c.icon} size={15} /></div>
                    <div className="mm-row-body"><strong>{c.name}</strong><small>{c.pct}% of spending</small></div>
                    <span className="mm-row-amt outflow">{formatMoney(-c.amount, currency)}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mm-card">
              <div className="mm-card-head">
                <div>
                  <p className="mm-card-title">Cash Flow <ChevronRight size={13} strokeWidth={1.9} /></p>
                  <div className="mm-big-val">{formatMoney(summary.net, currency, { plus: true })}</div>
                </div>
              </div>
              <div className="mm-flow-pills">
                <span className="in">+ {formatMoney(summary.inflow, currency, { compact: true })}</span>
                <span className="out">− {formatMoney(summary.outflow, currency, { compact: true })}</span>
              </div>
              <CashFlowBarsChart buckets={summary.buckets} currency={currency} height={160} empty={summary.inflow === 0 && summary.outflow === 0} />
            </section>

            <section className="mm-card">
              <div className="mm-card-head">
                <div>
                  <p className="mm-card-title">Income <ChevronRight size={13} strokeWidth={1.9} /></p>
                  <div className="mm-big-val">{formatMoney(summary.inflow, currency)}</div>
                </div>
              </div>
              <span className={`mm-delta ${summary.incomeDeltaPct !== null ? (summary.incomeDeltaPct >= 0 ? 'pos' : 'neg') : ''}`}>
                {summary.incomeDeltaPct !== null ? `${summary.incomeDeltaPct > 0 ? '+' : ''}${summary.incomeDeltaPct}% vs ${summary.prevPeriod.shortLabel}` : 'No previous period'}
              </span>
              <WealthAreaChart id="ov-inc" points={summary.incomePoints} currency={currency} height={146} empty={summary.inflow === 0} />
            </section>

            <section className="mm-card">
              <div className="mm-card-head">
                <div>
                  <p className="mm-card-title">Scheduled</p>
                  <div className="mm-big-val">{formatMoney(sched.net, currency, { plus: true })}</div>
                </div>
                <button type="button" className="mm-card-more" onClick={() => setTab('MM:Scheduled')}>
                  More <ChevronRight size={14} strokeWidth={1.9} />
                </button>
              </div>
              <span style={{ fontSize: 12, color: 'var(--mm-muted)' }}>{sched.items.length} scheduled items · {summary.period.label}</span>
              <div className="mm-list">
                {sched.items.slice(0, 4).map((i) => {
                  const cat = catMap.get(i.categoryId);
                  return (
                    <div className="mm-row" key={`${i.id}-${i.occDate}`}>
                      <div className={`mm-row-icon ${i.kind === 'income' ? 'inflow' : 'outflow'}`}>
                        <CategoryIcon name={cat?.icon} size={15} />
                      </div>
                      <div className="mm-row-body"><strong>{i.title}</strong><small>{pretty(i.occDate)} · {i.frequency}</small></div>
                      <span className={`mm-row-amt ${i.kind === 'income' ? 'inflow' : 'outflow'}`}>
                        {formatMoney(i.kind === 'expense' ? -i.amount : i.amount, i.currency, { plus: i.kind === 'income' })}
                      </span>
                    </div>
                  );
                })}
                {!sched.items.length && <p className="mm-empty-caption">No recurring items scheduled this month.</p>}
              </div>
            </section>
          </div>
        )}

        {/* ===== MM: BUDGETS (M05 / M06 / M14) ===== */}
        {tab === 'MM:Budgets' && (
          <div className="mm-grid-2">
            <section className="mm-card">
              <div className="mm-card-head">
                <button type="button" className="mm-card-more" style={{ fontSize: 14, color: 'var(--mm-text)' }} onClick={() => setModal({ type: 'totalBudget' })}>
                  Total budget <ChevronRight size={15} strokeWidth={1.9} />
                </button>
                <button type="button" className="mm-cycle-link" onClick={() => setModal({ type: 'totalBudget' })}>
                  Monthly · from {money.cycleDay}.
                </button>
              </div>
              <LiquidWaveGauge
                spent={budgets.totalSpent}
                budget={budgets.totalBudget}
                currency={currency}
                size={218}
                onSetBudget={() => setModal({ type: 'totalBudget' })}
              />
              <div className="mm-budget-foot">
                <span>Spent</span>
                <strong>{formatMoney(budgets.totalSpent, currency)}</strong>
              </div>
            </section>

            <section className="mm-card">
              <div className="mm-card-head">
                <p className="mm-card-title">Category budgets</p>
                <button type="button" className="mm-card-more" onClick={() => setModal({ type: 'catBudget' })}>
                  <Plus size={14} strokeWidth={2} /> Add
                </button>
              </div>
              <div className="mm-list">
                {budgets.categories.map((c) => (
                  <div className="mm-bcat" key={c.id}>
                    <div className="mm-bcat-top">
                      <strong><CategoryIcon name={c.icon} size={15} /> {c.name}</strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={c.overBudget ? 'over' : ''}>
                          {formatMoney(c.spent, currency, { compact: true })} / {formatMoney(c.limit, currency, { compact: true })}
                        </span>
                        <button type="button" className="icon" aria-label={`Edit ${c.name} budget`} onClick={() => setModal({ type: 'catBudget', budget: c })}>
                          <Pencil size={13} strokeWidth={1.9} />
                        </button>
                        <button
                          type="button"
                          className="icon"
                          aria-label={`Delete ${c.name} budget`}
                          onClick={() => setModal({
                            type: 'delete',
                            title: 'Delete category budget?',
                            message: `Remove the monthly limit for ${c.name}? Your transactions will not be affected.`,
                            onConfirm: () => {
                              commitMoney({ ...money, budgets: money.budgets.filter((x) => x.id !== c.id) }, 'Budget removed');
                              setModal(null);
                            },
                          })}
                        >
                          <Trash2 size={13} strokeWidth={1.9} />
                        </button>
                      </div>
                    </div>
                    <div className="mm-progress-track">
                      <div
                        className="mm-progress-fill"
                        style={{
                          width: `${Math.min(100, c.pct)}%`,
                          background: c.overBudget ? 'var(--mm-outflow)' : c.pct >= 90 ? 'var(--mm-warn)' : c.color,
                        }}
                      />
                    </div>
                    {c.overBudget && (
                      <small style={{ color: 'var(--mm-outflow)', fontSize: 11 }}>
                        Over budget by {formatMoney(c.spent - c.limit, currency)} ({c.pct}%)
                      </small>
                    )}
                  </div>
                ))}
                {!budgets.categories.length && (
                  <p className="mm-empty-caption">No category budgets yet. Tap + to create one.</p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ===== MM: SCHEDULED (M10) ===== */}
        {tab === 'MM:Scheduled' && (
          <div className="mm-grid-2">
            <section className="mm-card">
              <div className="mm-card-head">
                <p className="mm-card-title">Monthly Calendar</p>
                <span className={`mm-delta ${sched.net >= 0 ? 'pos' : 'neg'}`}>Net {formatMoney(sched.net, currency, { plus: true })}</span>
              </div>
              {renderCalendar()}
            </section>

            <section className="mm-card">
              <div className="mm-card-head">
                <p className="mm-card-title">Recurring items</p>
                <button type="button" className="mm-chip active" onClick={() => setModal({ type: 'recurring' })}>
                  <Plus size={13} strokeWidth={2} /> Recurring
                </button>
              </div>
              <div className="mm-list">
                {sched.items.map((i) => {
                  const cat = catMap.get(i.categoryId);
                  return (
                    <div className="mm-row" key={`${i.id}-${i.occDate}`}>
                      <div className={`mm-row-icon ${i.kind === 'income' ? 'inflow' : 'outflow'}`}>
                        <CategoryIcon name={cat?.icon} size={15} />
                      </div>
                      <div className="mm-row-body">
                        <strong>{i.title}</strong>
                        <small>{pretty(i.occDate)} · {i.frequency}</small>
                      </div>
                      <span className={`mm-row-amt ${i.kind === 'income' ? 'inflow' : 'outflow'}`}>
                        {formatMoney(i.kind === 'expense' ? -i.amount : i.amount, i.currency, { plus: i.kind === 'income' })}
                      </span>
                      <div className="mm-row-actions">
                        <button type="button" className="mm-chip" style={{ height: 28, padding: '0 8px', fontSize: 11 }} onClick={() => handleLogRecurring(i)}>Log</button>
                        <button type="button" className="icon" aria-label={`Edit ${i.title}`} onClick={() => setModal({ type: 'recurring', item: money.recurring.find((r) => r.id === i.id) })}>
                          <Pencil size={13} strokeWidth={1.9} />
                        </button>
                        <button
                          type="button"
                          className="icon"
                          aria-label={`Delete ${i.title}`}
                          onClick={() => setModal({
                            type: 'delete',
                            title: 'Delete recurring payment?',
                            message: `Stop repeating "${i.title}"? Previously logged transactions stay untouched.`,
                            onConfirm: () => {
                              commitMoney({ ...money, recurring: money.recurring.filter((r) => r.id !== i.id) }, 'Recurring item deleted');
                              setModal(null);
                            },
                          })}
                        >
                          <Trash2 size={13} strokeWidth={1.9} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {!sched.items.length && (
                  <p className="mm-empty-caption">No recurring payments yet. Add rent, bills, or weekly Shift Pay.</p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ===== MM: TRANSACTIONS ===== */}
        {tab === 'MM:Transactions' && (
          <section className="mm-card">
            <div className="mm-card-head">
              <p className="mm-card-title">All Transactions <span>({allCurrencyTxs.length})</span></p>
              <button type="button" className="mm-chip" onClick={() => download(`money-manager-${today()}.csv`, moneyCsv(money), 'text/csv')}>
                <Download size={13} strokeWidth={1.9} /> Export CSV
              </button>
            </div>
            <div className="mm-chips">
              {[['all', 'All'], ['income', 'Income'], ['expense', 'Expenses'], ['transfer', 'Transfers']].map(([k, lbl]) => (
                <button key={k} type="button" className={`mm-chip${txTypeFilter === k ? ' active' : ''}`} onClick={() => setTxTypeFilter(k)}>{lbl}</button>
              ))}
            </div>
            <div className="mm-filters">
              <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Search description or note…" aria-label="Search transactions" />
              <FloatingSelect
                ariaLabel="Filter by category"
                value={txCatFilter}
                onChange={setTxCatFilter}
                options={[{ value: '', label: 'All categories' }, ...money.categories.map((c) => ({ value: c.id, label: c.name }))]}
              />
              <FloatingSelect
                ariaLabel="Filter by account"
                value={txAccFilter}
                onChange={setTxAccFilter}
                options={[{ value: '', label: 'All accounts' }, ...curAccounts.map((a) => ({ value: a.id, label: a.name }))]}
              />
              <button type="button" className="mm-add-btn" onClick={() => setModal({ type: 'tx', kind: 'expense' })}>
                <Plus size={15} strokeWidth={2.2} /> Add Entry
              </button>
            </div>
            <div className="mm-list">
              {allCurrencyTxs.map((t) => txRow(t, true))}
              {!allCurrencyTxs.length && (
                <p className="mm-empty-caption">No transactions match these filters.</p>
              )}
            </div>
          </section>
        )}

        {/* ===== MM: CSV IMPORT (M11) ===== */}
        {tab === 'MM:Import' && (
          <section className="mm-card">
            <div className="mm-card-head">
              <div>
                <p className="mm-card-title">CSV Statement Import</p>
                <small style={{ color: 'var(--mm-muted)' }}>Parsed locally in your browser — files never leave this device.</small>
              </div>
            </div>
            <div className="mm-csv-drop">
              <Upload size={22} strokeWidth={1.9} style={{ color: 'var(--mm-accent)' }} />
              <strong style={{ color: 'var(--mm-text)' }}>Upload a CSV file</strong>
              <small style={{ color: 'var(--mm-muted)' }}>Requires Date and Amount columns (negative = expense, positive = income). Optional Description column.</small>
              <label className="file-cta" style={{ background: 'var(--mm-inflow)', borderColor: 'var(--mm-inflow)' }}>
                Choose CSV file
                <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} />
              </label>
            </div>
            {csvState.error && (
              <div className="mm-alert" role="alert">
                <AlertTriangle size={16} strokeWidth={1.9} />
                <div><strong>Import failed</strong><small>{csvState.error}</small></div>
              </div>
            )}
            {csvState.rows.length > 0 && (
              <>
                <div className="mm-card-head">
                  <span style={{ fontSize: 12.5, color: 'var(--mm-muted)' }}>
                    {csvState.fileName} · {csvState.rows.filter((r) => r.selected).length} selected · {csvState.rows.filter((r) => r.duplicate).length} possible duplicate(s)
                  </span>
                </div>
                <div className="mm-list">
                  {csvState.rows.map((r) => (
                    <label className={`mm-row${r.duplicate ? ' mm-csv-dup' : ''}`} key={r.id} style={{ cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={r.selected}
                        onChange={() => setCsvState((s) => ({
                          ...s,
                          rows: s.rows.map((x) => (x.id === r.id ? { ...x, selected: !x.selected } : x)),
                        }))}
                        style={{ width: 16, height: 16 }}
                      />
                      <div className="mm-row-body">
                        <strong>{r.title}</strong>
                        <small>{pretty(r.date)} · <span className={`mm-pill-status ${r.duplicate ? 'dup' : 'ready'}`}>{r.duplicate ? 'Duplicate?' : 'Ready'}</span></small>
                      </div>
                      <span className={`mm-row-amt ${r.kind === 'income' ? 'inflow' : 'outflow'}`}>
                        {formatMoney(r.kind === 'expense' ? -r.amount : r.amount, r.currency, { plus: r.kind === 'income' })}
                      </span>
                    </label>
                  ))}
                </div>
                <button type="button" className="mm-cta-green" onClick={handleImportCsvRows}>
                  Import {csvState.rows.filter((r) => r.selected).length} selected
                </button>
              </>
            )}
          </section>
        )}

        {/* ===== MM: SETTINGS ===== */}
        {tab === 'MM:Settings' && (
          <div className="mm-grid-2">
            <section className="mm-card">
              <p className="mm-card-title">Budget Cycle & Data</p>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--mm-muted)' }}>
                Current cycle: <strong>Monthly · from day {money.cycleDay}</strong> · Total budget: <strong>{money.totalBudget > 0 ? formatMoney(money.totalBudget, currency) : 'Not set'}</strong>
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="mm-chip active" onClick={() => setModal({ type: 'totalBudget' })}>Edit budget cycle</button>
                <button type="button" className="mm-chip" onClick={() => download(`money-manager-${today()}.csv`, moneyCsv(money), 'text/csv')}>
                  <Download size={13} strokeWidth={1.9} /> Export CSV
                </button>
                {bridgePayouts.length > 0 && (
                  <button type="button" className="mm-chip" onClick={handleImportPayouts}>Import {bridgePayouts.length} Shift Pay payout(s)</button>
                )}
              </div>
              <hr style={{ border: 0, borderTop: '1px solid var(--mm-border)', width: '100%' }} />
              <button
                type="button"
                className="mm-chip"
                style={{ color: 'var(--mm-outflow)', borderColor: 'rgba(240,106,106,0.45)', alignSelf: 'flex-start' }}
                onClick={() => setModal({
                  type: 'delete',
                  title: 'Reset Money Manager data?',
                  message: 'Clears all manual accounts, transactions, budgets, and recurring items. Your Phase 1 Shift Pay shifts and payouts will NOT be affected.',
                  onConfirm: () => { commitMoney(defaultMoney(), 'Money Manager reset'); setModal(null); },
                })}
              >
                Reset Money Manager data
              </button>
            </section>

            <section className="mm-card">
              <p className="mm-card-title">Categories ({money.categories.length})</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newCatName.trim()) return;
                  const cat = { id: uid(), name: newCatName.trim().slice(0, 80), kind: newCatKind, color: newCatColor, icon: 'tag' };
                  commitMoney({ ...money, categories: [...money.categories, cat] }, `Category "${cat.name}" added`);
                  setNewCatName('');
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div className="form-row">
                  <input value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="New category name" maxLength={80} style={{ height: 41, padding: '0 12px', borderRadius: 10, border: '1px solid var(--mm-border)', background: 'var(--mm-elevated)', color: 'var(--mm-text)' }} />
                  <FloatingSelect ariaLabel="Category kind" value={newCatKind} onChange={setNewCatKind} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
                </div>
                <div className="mm-swatches">
                  {CATEGORY_COLORS.map((c) => (
                    <button key={c} type="button" className={`mm-swatch${newCatColor === c ? ' active' : ''}`} style={{ background: c }} aria-label={`Color ${c}`} onClick={() => setNewCatColor(c)} />
                  ))}
                </div>
                <button type="submit" className="mm-chip active" style={{ alignSelf: 'flex-start' }}><Plus size={13} /> Add Category</button>
              </form>
              <div className="mm-list" style={{ maxHeight: 260, overflowY: 'auto' }}>
                {money.categories.map((c) => (
                  <div className="mm-row" key={c.id} style={{ padding: '8px 12px' }}>
                    <div className="mm-row-icon" style={{ color: c.color, width: 32, height: 32 }}><CategoryIcon name={c.icon} size={14} /></div>
                    <div className="mm-row-body"><strong>{c.name}</strong><small>{c.kind}</small></div>
                    {!c.id.startsWith('cat-') && (
                      <button type="button" className="icon" aria-label={`Delete ${c.name}`} onClick={() => commitMoney({ ...money, categories: money.categories.filter((x) => x.id !== c.id) }, 'Category removed')}>
                        <Trash2 size={14} strokeWidth={1.9} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ===== MM: MORE MENU HUB (M07 Mobile) ===== */}
        {tab === 'MM:More' && (
          <div className="mm-list">
            <small style={{ fontWeight: 600, letterSpacing: '1.4px', fontSize: 10.5, color: 'var(--mm-muted)', padding: '4px 6px' }}>MONEY MANAGER</small>
            {[
              ['MM:Scheduled', Calendar, 'Scheduled Payments', `${sched.items.length} recurring items`],
              ['MM:Transactions', ListFilter, 'All Transactions', 'Full manual ledger & filters'],
              ['MM:Import', Upload, 'CSV Import', 'Parse locally in browser'],
              ['MM:Settings', Settings, 'Categories & Settings', `Budget cycle from day ${money.cycleDay}`],
            ].map(([id, Icon, label, sub]) => (
              <button key={id} type="button" className="mm-row" style={{ width: '100%', textAlign: 'left', height: 'auto' }} onClick={() => setTab(id)}>
                <div className="mm-row-icon inflow"><Icon size={17} strokeWidth={1.9} /></div>
                <div className="mm-row-body"><strong>{label}</strong><small>{sub}</small></div>
                <ChevronRight size={16} strokeWidth={1.9} style={{ color: 'var(--mm-muted)' }} />
              </button>
            ))}

            <small style={{ fontWeight: 600, letterSpacing: '1.4px', fontSize: 10.5, color: 'var(--mm-muted)', padding: '12px 6px 4px' }}>SHIFT PAY · PHASE 1 INCOME</small>
            {[
              ['Overview', TrendingUp, 'Shift Pay Overview', 'Earnings & monthly projection'],
              ['Shifts', Clock, 'Shifts', 'Log & manage shifts'],
              ['Weekly view', Calendar, 'Weekly view', 'Monday–Sunday totals'],
              ['Payouts', Wallet, 'Payouts & PDF Import', 'Reconcile pay & payslips'],
              ['Settings', Settings, 'Rates & Rules', 'Hourly rates & holidays'],
              ['Account', ShieldCheck, 'Account', 'Profile, sync & preferences'],
              ...(isAdmin ? [['Admin', ShieldCheck, 'Admin', 'Workspace access list']] : []),
            ].map(([id, Icon, label, sub]) => (
              <button key={id} type="button" className="mm-row" style={{ width: '100%', textAlign: 'left', height: 'auto' }} onClick={() => setTab(id)}>
                <div className="mm-row-icon"><Icon size={17} strokeWidth={1.9} /></div>
                <div className="mm-row-body"><strong>{label}</strong><small>{sub}</small></div>
                <ChevronRight size={16} strokeWidth={1.9} style={{ color: 'var(--mm-muted)' }} />
              </button>
            ))}

            <button type="button" className="mm-row" style={{ width: '100%', textAlign: 'left', height: 'auto', marginTop: 8 }} onClick={onChangeTheme}>
              <div className="mm-row-icon">{theme === 'light' ? <Moon size={17} strokeWidth={1.9} /> : <Sun size={17} strokeWidth={1.9} />}</div>
              <div className="mm-row-body"><strong>Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode</strong><small>Applies across Shift Pay & Money Manager</small></div>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Floating Green + FAB (hidden on Budgets & More) */}
      {!['MM:Budgets', 'MM:More'].includes(tab) && (
        <button type="button" className="mm-fab" aria-label="Add Transaction" onClick={() => setModal({ type: 'tx', kind: 'expense' })}>
          <Plus size={25} strokeWidth={2.2} />
        </button>
      )}

      {/* Mobile Native Floating Glass Pill 5-Tab Navigation Bar */}
      <nav className="mm-mobile-nav" aria-label="Money Manager navigation">
        {[
          ['MM:Home', Home, 'Home'],
          ['MM:Accounts', Wallet, 'Accounts'],
          ['MM:Overview', PieChart, 'Overview'],
          ['MM:Budgets', BarChart3, 'Budgets'],
          ['MM:More', MoreHorizontal, 'More'],
        ].map(([id, Icon, label]) => {
          const active = tab === id || (id === 'MM:More' && ['MM:Scheduled', 'MM:Transactions', 'MM:Import', 'MM:Settings'].includes(tab));
          return (
            <button key={id} type="button" className={active ? 'active' : ''} onClick={() => setTab(id)}>
              <Icon size={19} strokeWidth={1.9} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Bottom Sheets */}
      {modal?.type === 'tx' && (
        <TransactionModal
          money={money}
          currency={currency}
          initial={modal.tx}
          initialKind={modal.kind || 'expense'}
          onSave={handleSaveTx}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'account' && (
        <AccountModal currency={currency} initial={modal.account} onSave={handleSaveAccount} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'totalBudget' && (
        <TotalBudgetModal
          money={money}
          currency={currency}
          onSave={(totalBudget, cycleDay) => {
            if (commitMoney({ ...money, totalBudget, cycleDay }, 'Budget cycle updated')) setModal(null);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'catBudget' && (
        <CategoryBudgetModal
          money={money}
          currency={currency}
          initial={modal.budget}
          onSave={(b) => {
            const exists = money.budgets.some((x) => x.id === b.id || (x.categoryId === b.categoryId && x.currency === b.currency));
            const budgetsList = exists
              ? money.budgets.map((x) => (x.id === b.id || (x.categoryId === b.categoryId && x.currency === b.currency) ? b : x))
              : [...money.budgets, b];
            if (commitMoney({ ...money, budgets: budgetsList }, 'Category budget saved')) setModal(null);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'recurring' && (
        <RecurringModal
          money={money}
          currency={currency}
          initial={modal.item}
          onSave={(item) => {
            const exists = money.recurring.some((x) => x.id === item.id);
            const recurring = exists
              ? money.recurring.map((x) => (x.id === item.id ? item : x))
              : [...money.recurring, item];
            if (commitMoney({ ...money, recurring }, exists ? 'Recurring updated' : 'Recurring added')) setModal(null);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'delete' && (
        <DeleteConfirmModal title={modal.title} message={modal.message} onConfirm={modal.onConfirm} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'cmd' && (
        <CommandPaletteModal
          money={money}
          currency={currency}
          theme={theme}
          onNavigate={setTab}
          onAction={(a) => {
            if (a === 'addTx') setModal({ type: 'tx', kind: 'expense' });
            else if (a === 'addTransfer') setModal({ type: 'tx', kind: 'transfer' });
            else if (a === 'addAccount') setModal({ type: 'account' });
          }}
          onToggleTheme={onChangeTheme}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
