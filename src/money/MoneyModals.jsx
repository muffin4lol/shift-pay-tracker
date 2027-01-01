import React, { useMemo, useState } from 'react';
import {
  X, AlertTriangle, Trash2, Search, Plus, ArrowLeftRight, Wallet,
  Home, PieChart, BarChart3, Calendar, ListFilter, Upload, Settings,
  Sun, Moon, TrendingUp,
} from 'lucide-react';
import { today, cents } from '../pay';
import FloatingSelect from '../components/FloatingSelect';
import FloatingDatePicker from '../components/FloatingDatePicker';
import {
  MONEY_CURRENCIES, ACCOUNT_TYPES, RECURRING_FREQS, CATEGORY_COLORS,
} from './model';
import { formatMoney } from './MoneyCharts';

const uid = () => crypto.randomUUID();
const ACCOUNT_TYPE_LABELS = {
  checking: 'Checking',
  wallet: 'Wallet / Cash',
  savings: 'Savings',
  credit: 'Credit Card',
};

function SheetFrame({ title, onClose, children, isMobileSheet = false }) {
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <dialog
        ref={(el) => { if (el && !el.open) el.showModal(); }}
        onCancel={(e) => { e.preventDefault(); onClose(); }}
        aria-label={title}
      >
        {isMobileSheet && (
          <div className="mm-sheet-handle" aria-hidden="true" />
        )}
        <div className="modal-heading">
          <h2>{title}</h2>
          <button type="button" className="icon" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={1.9} />
          </button>
        </div>
        {children}
      </dialog>
    </div>
  );
}

export function TransactionModal({ money, currency, initial, initialKind = 'expense', onSave, onClose }) {
  const editing = !!initial;
  const [kind, setKind] = useState(initial?.kind || initialKind);
  const [amount, setAmount] = useState(initial ? String(initial.amount / 100) : '');
  const [cur, setCur] = useState(initial?.currency || currency);
  const [title, setTitle] = useState(initial?.title || '');
  const [date, setDate] = useState(initial?.date || today());
  const [notes, setNotes] = useState(initial?.notes || '');
  const [repeat, setRepeat] = useState('none');
  const [err, setErr] = useState('');

  const curAccounts = useMemo(
    () => money.accounts.filter((a) => !a.archived && a.currency === cur),
    [money.accounts, cur]
  );
  const availCats = useMemo(
    () => money.categories.filter((c) => c.kind === (kind === 'income' ? 'income' : 'expense')),
    [money.categories, kind]
  );

  const [accountId, setAccountId] = useState(initial?.accountId || curAccounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(
    initial?.toAccountId || curAccounts.find((a) => a.id !== (initial?.accountId || curAccounts[0]?.id))?.id || ''
  );
  const [categoryId, setCategoryId] = useState(initial?.categoryId || availCats[0]?.id || '');

  const effectiveAccountId = curAccounts.some((a) => a.id === accountId) ? accountId : (curAccounts[0]?.id || '');
  const effectiveToAccountId = curAccounts.some((a) => a.id === toAccountId && a.id !== effectiveAccountId)
    ? toAccountId
    : (curAccounts.find((a) => a.id !== effectiveAccountId)?.id || '');
  const effectiveCategoryId = availCats.some((c) => c.id === categoryId) ? categoryId : (availCats[0]?.id || '');

  function handleSubmit(e) {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setErr('Amount must be greater than 0.');
      return;
    }
    if (!effectiveAccountId) {
      setErr('Create a manual account first before logging a transaction.');
      return;
    }
    if (kind === 'transfer' && (!effectiveToAccountId || effectiveToAccountId === effectiveAccountId)) {
      setErr('Choose a different destination account for transfers.');
      return;
    }
    if (kind !== 'transfer' && !effectiveCategoryId) {
      setErr('Choose a category to continue.');
      return;
    }
    const cleanTitle = title.trim() || (
      kind === 'transfer'
        ? 'Account transfer'
        : (availCats.find((c) => c.id === effectiveCategoryId)?.name || (kind === 'income' ? 'Income' : 'Expense'))
    );
    const tx = {
      id: initial?.id || uid(),
      kind,
      amount: cents(num),
      currency: cur,
      date,
      title: cleanTitle.slice(0, 160),
      accountId: effectiveAccountId,
      ...(kind === 'transfer' ? { toAccountId: effectiveToAccountId } : { categoryId: effectiveCategoryId }),
      notes: notes.trim(),
      source: initial?.source || 'manual',
      ...(initial?.sourceId ? { sourceId: initial.sourceId } : {}),
      createdAt: initial?.createdAt || new Date().toISOString(),
    };
    const recurringItem = !editing && kind !== 'transfer' && repeat !== 'none'
      ? {
          id: uid(),
          title: tx.title,
          kind,
          amount: tx.amount,
          currency: cur,
          frequency: repeat,
          nextDate: date,
          categoryId: effectiveCategoryId,
          accountId: effectiveAccountId,
          active: true,
        }
      : null;
    onSave(tx, recurringItem);
  }

  return (
    <SheetFrame title={editing ? 'Edit Transaction' : 'Add Transaction'} onClose={onClose} isMobileSheet>
      <form onSubmit={handleSubmit}>
        <div className="mm-sheet-seg" role="tablist" aria-label="Transaction type">
          {[['income', 'Income'], ['expense', 'Expenses'], ['transfer', 'Transfer']].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              className={kind === k ? 'active' : ''}
              onClick={() => { setKind(k); setErr(''); }}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="mm-amount-box">
          <input
            autoFocus
            type="number"
            step="0.01"
            min="0.01"
            inputMode="decimal"
            aria-label="Amount"
            placeholder="0.00"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setErr(''); }}
          />
          <FloatingSelect
            compact
            ariaLabel="Transaction currency"
            value={cur}
            onChange={setCur}
            options={MONEY_CURRENCIES}
          />
        </div>

        {err && (
          <div className="mm-alert" role="alert">
            <AlertTriangle size={16} strokeWidth={1.9} />
            <div><strong>Check your entry</strong><small>{err}</small></div>
          </div>
        )}

        <label>
          Description
          <input
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === 'transfer' ? 'e.g. Monthly savings transfer' : kind === 'income' ? 'e.g. Shift Pay payout' : 'e.g. Lidl Groceries'}
          />
        </label>

        {kind === 'transfer' ? (
          <div className="form-row">
            <label>
              From account
              <FloatingSelect
                ariaLabel="From account"
                value={effectiveAccountId}
                onChange={setAccountId}
                placeholder="No account"
                options={curAccounts.map((a) => ({ value: a.id, label: a.name }))}
              />
            </label>
            <label>
              To account
              <FloatingSelect
                ariaLabel="To account"
                value={effectiveToAccountId}
                onChange={setToAccountId}
                placeholder="Select account"
                options={curAccounts.filter((a) => a.id !== effectiveAccountId).map((a) => ({ value: a.id, label: a.name }))}
              />
            </label>
          </div>
        ) : (
          <div className="form-row">
            <label>
              Category
              <FloatingSelect
                ariaLabel="Category"
                value={effectiveCategoryId}
                onChange={setCategoryId}
                placeholder="Choose category"
                options={availCats.map((c) => ({ value: c.id, label: c.name }))}
              />
            </label>
            <label>
              Account
              <FloatingSelect
                ariaLabel="Account"
                value={effectiveAccountId}
                onChange={setAccountId}
                placeholder="No account"
                options={curAccounts.map((a) => ({ value: a.id, label: a.name }))}
              />
            </label>
          </div>
        )}

        <div className="form-row">
          <label>
            Date
            <FloatingDatePicker
              roleLabel="Date"
              ariaLabel="Transaction date"
              value={date}
              onChange={setDate}
            />
          </label>
          {!editing && kind !== 'transfer' ? (
            <label>
              Repeat
              <FloatingSelect
                ariaLabel="Repeat frequency"
                value={repeat}
                onChange={setRepeat}
                options={[
                  { value: 'none', label: 'No recurrence' },
                  { value: 'weekly', label: 'Weekly' },
                  { value: 'monthly', label: 'Monthly' },
                  { value: 'yearly', label: 'Yearly' },
                ]}
              />
            </label>
          ) : (
            <label>
              Notes
              <input maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note" />
            </label>
          )}
        </div>

        <button type="submit" className="mm-cta-green">
          {editing ? 'Save Changes' : kind === 'transfer' ? 'Add Transfer' : 'Add Transaction'}
        </button>
      </form>
    </SheetFrame>
  );
}

export function AccountModal({ currency, initial, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || '');
  const [type, setType] = useState(initial?.type || 'checking');
  const [cur, setCur] = useState(initial?.currency || currency);
  const [balance, setBalance] = useState(initial ? String(initial.balance / 100) : '0');
  const [err, setErr] = useState('');

  function submit(e) {
    e.preventDefault();
    if (!name.trim()) { setErr('Enter an account or wallet name.'); return; }
    const num = Number(balance || 0);
    if (!Number.isFinite(num)) { setErr('Enter a valid starting balance.'); return; }
    onSave({
      id: initial?.id || uid(),
      name: name.trim().slice(0, 100),
      type,
      currency: cur,
      balance: cents(num),
      archived: initial?.archived || false,
    });
  }

  return (
    <SheetFrame title={initial ? 'Edit Manual Account' : 'Add Manual Account'} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="form-help" style={{ marginTop: 0 }}>
          No bank connection — balances stay strictly local to your workspace and update as you log entries.
        </p>
        {err && <div className="mm-alert" role="alert"><AlertTriangle size={16} /><div><small>{err}</small></div></div>}
        <label>
          Account / wallet name
          <input autoFocus maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="e.g. Main Bank (Manual), Cash, Savings" />
        </label>
        <div className="form-row">
          <label>
            Type
            <FloatingSelect
              ariaLabel="Account type"
              value={type}
              onChange={setType}
              options={ACCOUNT_TYPES.map((t) => ({ value: t, label: ACCOUNT_TYPE_LABELS[t] }))}
            />
          </label>
          <label>
            Currency
            <FloatingSelect
              ariaLabel="Account currency"
              value={cur}
              onChange={setCur}
              options={MONEY_CURRENCIES}
            />
          </label>
        </div>
        <label>
          Opening balance
          <input type="number" step="0.01" value={balance} onChange={(e) => setBalance(e.target.value)} />
        </label>
        <button type="submit" className="mm-cta-green">{initial ? 'Save Account' : 'Create Account'}</button>
      </form>
    </SheetFrame>
  );
}

export function TotalBudgetModal({ money, currency, onSave, onClose }) {
  const [limit, setLimit] = useState(money.totalBudget > 0 ? String(money.totalBudget / 100) : '');
  const [cycleDay, setCycleDay] = useState(String(money.cycleDay || 1));
  const [err, setErr] = useState('');

  function submit(e) {
    e.preventDefault();
    const num = limit === '' ? 0 : Number(limit);
    const day = Number(cycleDay);
    if (!Number.isFinite(num) || num < 0) { setErr('Budget limit must be 0 or higher.'); return; }
    if (!Number.isInteger(day) || day < 1 || day > 28) { setErr('Cycle day must be between 1 and 28.'); return; }
    onSave(cents(num), day);
  }

  return (
    <SheetFrame title="Total Monthly Budget" onClose={onClose}>
      <form onSubmit={submit}>
        {err && <div className="mm-alert" role="alert"><AlertTriangle size={16} /><div><small>{err}</small></div></div>}
        <label>
          Monthly budget target ({currency})
          <input autoFocus type="number" step="0.01" min="0" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="e.g. 1600" />
        </label>
        <label>
          Budget cycle starts on day
          <FloatingSelect
            ariaLabel="Budget cycle start day"
            value={cycleDay}
            onChange={setCycleDay}
            options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `Day ${i + 1}` }))}
          />
        </label>
        <button type="submit" className="mm-cta-green">Save Budget Cycle</button>
      </form>
    </SheetFrame>
  );
}

export function CategoryBudgetModal({ money, currency, initial, onSave, onClose }) {
  const expenseCats = money.categories.filter((c) => c.kind === 'expense');
  const [categoryId, setCategoryId] = useState(initial?.categoryId || expenseCats[0]?.id || '');
  const [limit, setLimit] = useState(initial ? String(initial.limit / 100) : '');
  const [err, setErr] = useState('');

  function submit(e) {
    e.preventDefault();
    const num = Number(limit);
    if (!categoryId) { setErr('Pick a category.'); return; }
    if (!Number.isFinite(num) || num <= 0) { setErr('Enter a positive budget amount.'); return; }
    onSave({ id: initial?.id || uid(), categoryId, currency, limit: cents(num) });
  }

  return (
    <SheetFrame title={initial ? 'Edit Category Budget' : 'Add Category Budget'} onClose={onClose}>
      <form onSubmit={submit}>
        {err && <div className="mm-alert" role="alert"><AlertTriangle size={16} /><div><small>{err}</small></div></div>}
        <label>
          Category
          <FloatingSelect
            ariaLabel="Budget category"
            value={categoryId}
            onChange={setCategoryId}
            options={expenseCats.map((c) => ({ value: c.id, label: c.name }))}
          />
        </label>
        <label>
          Monthly limit ({currency})
          <input autoFocus type="number" step="0.01" min="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="e.g. 350" />
        </label>
        <button type="submit" className="mm-cta-green">Save Category Budget</button>
      </form>
    </SheetFrame>
  );
}

export function RecurringModal({ money, currency, initial, onSave, onClose }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [kind, setKind] = useState(initial?.kind || 'expense');
  const [amount, setAmount] = useState(initial ? String(initial.amount / 100) : '');
  const [frequency, setFrequency] = useState(initial?.frequency || 'monthly');
  const [nextDate, setNextDate] = useState(initial?.nextDate || today());
  const [err, setErr] = useState('');

  const curAccounts = money.accounts.filter((a) => !a.archived && a.currency === currency);
  const availCats = money.categories.filter((c) => c.kind === kind);
  const [categoryId, setCategoryId] = useState(initial?.categoryId || availCats[0]?.id || '');
  const [accountId, setAccountId] = useState(initial?.accountId || curAccounts[0]?.id || '');
  const effCat = availCats.some((c) => c.id === categoryId) ? categoryId : (availCats[0]?.id || '');
  const effAcc = curAccounts.some((a) => a.id === accountId) ? accountId : (curAccounts[0]?.id || '');

  function submit(e) {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim()) { setErr('Enter a title for this scheduled item.'); return; }
    if (!Number.isFinite(num) || num <= 0) { setErr('Amount must be greater than 0.'); return; }
    if (!effAcc) { setErr('Create a manual account first.'); return; }
    if (!effCat) { setErr('Choose a category.'); return; }
    onSave({
      id: initial?.id || uid(),
      title: title.trim().slice(0, 160),
      kind,
      amount: cents(num),
      currency,
      frequency,
      nextDate,
      categoryId: effCat,
      accountId: effAcc,
      active: initial?.active !== false,
    });
  }

  return (
    <SheetFrame title={initial ? 'Edit Scheduled Payment' : 'Add Recurring Payment'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="mm-sheet-seg" style={{ gridTemplateColumns: '1fr 1fr' }}>
          {[['expense', 'Expense'], ['income', 'Income']].map(([k, lbl]) => (
            <button key={k} type="button" className={kind === k ? 'active' : ''} onClick={() => setKind(k)}>{lbl}</button>
          ))}
        </div>
        {err && <div className="mm-alert" role="alert"><AlertTriangle size={16} /><div><small>{err}</small></div></div>}
        <label>
          Title
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Rent & Housing, Shift Pay" />
        </label>
        <div className="form-row">
          <label>
            Amount ({currency})
            <input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
          </label>
          <label>
            Frequency
            <FloatingSelect
              ariaLabel="Frequency"
              value={frequency}
              onChange={setFrequency}
              options={RECURRING_FREQS.map((f) => ({ value: f, label: f[0].toUpperCase() + f.slice(1) }))}
            />
          </label>
        </div>
        <div className="form-row">
          <label>
            Category
            <FloatingSelect ariaLabel="Category" value={effCat} onChange={setCategoryId} options={availCats.map((c) => ({ value: c.id, label: c.name }))} />
          </label>
          <label>
            Account
            <FloatingSelect ariaLabel="Account" value={effAcc} onChange={setAccountId} placeholder="No account" options={curAccounts.map((a) => ({ value: a.id, label: a.name }))} />
          </label>
        </div>
        <label>
          Next due date
          <FloatingDatePicker roleLabel="Next due date" ariaLabel="Next due date" value={nextDate} onChange={setNextDate} />
        </label>
        <button type="submit" className="mm-cta-green">{initial ? 'Save Recurring' : 'Add Recurring'}</button>
      </form>
    </SheetFrame>
  );
}

export function DeleteConfirmModal({ title, message, onConfirm, onClose }) {
  return (
    <SheetFrame title={title} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="mm-row-icon outflow" style={{ width: 44, height: 44 }}>
          <Trash2 size={20} strokeWidth={1.9} />
        </div>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--mm-muted)', lineHeight: 1.55 }}>{message}</p>
        <div className="mm-delete-actions">
          <button type="button" className="mm-cta-cancel" onClick={onClose}>Cancel</button>
          <button type="button" className="mm-cta-danger" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </SheetFrame>
  );
}

export function CommandPaletteModal({ money, currency, theme, onNavigate, onAction, onToggleTheme, onClose }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const commands = [
    { id: 'act-add', label: 'Add Transaction', hint: 'N', icon: Plus, run: () => onAction('addTx') },
    { id: 'act-trf', label: 'Transfer Between Accounts', hint: 'Action', icon: ArrowLeftRight, run: () => onAction('addTransfer') },
    { id: 'act-acc', label: 'Add Manual Account', hint: 'Action', icon: Wallet, run: () => onAction('addAccount') },
    { id: 'act-theme', label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`, hint: 'Theme', icon: theme === 'dark' ? Sun : Moon, run: onToggleTheme },
    { id: 'go-home', label: 'Go to Money Home', hint: 'View', icon: Home, run: () => onNavigate('MM:Home') },
    { id: 'go-acc', label: 'Go to Accounts', hint: 'View', icon: Wallet, run: () => onNavigate('MM:Accounts') },
    { id: 'go-ov', label: 'Go to Overview', hint: 'View', icon: PieChart, run: () => onNavigate('MM:Overview') },
    { id: 'go-bud', label: 'Go to Budgets', hint: 'View', icon: BarChart3, run: () => onNavigate('MM:Budgets') },
    { id: 'go-sch', label: 'Go to Scheduled Payments', hint: 'View', icon: Calendar, run: () => onNavigate('MM:Scheduled') },
    { id: 'go-tx', label: 'Go to Transactions', hint: 'View', icon: ListFilter, run: () => onNavigate('MM:Transactions') },
    { id: 'go-csv', label: 'Import CSV Statement', hint: 'Tool', icon: Upload, run: () => onNavigate('MM:Import') },
    { id: 'go-set', label: 'Money Manager Settings', hint: 'View', icon: Settings, run: () => onNavigate('MM:Settings') },
    { id: 'go-sp', label: 'Open Shift Pay · Phase 1', hint: 'Shift Pay', icon: TrendingUp, run: () => onNavigate('Overview') },
  ];

  const filteredCmds = commands.filter((c) => !q || c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
  const matchingTxs = q
    ? money.transactions.filter((t) => t.title.toLowerCase().includes(q) && t.currency === currency).slice(0, 5)
    : [];

  return (
    <SheetFrame title="Quick Search" onClose={onClose}>
      <div style={{ position: 'relative' }}>
        <Search size={16} strokeWidth={1.9} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--mm-muted)' }} />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search commands, views, or transactions…"
          style={{ width: '100%', height: 42, paddingLeft: 38, borderRadius: 12, border: '1px solid var(--mm-border)', background: 'var(--mm-elevated)', color: 'var(--mm-text)' }}
        />
      </div>
      <div className="mm-cmd-list">
        {filteredCmds.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.id} type="button" className="mm-cmd-item" onClick={() => { c.run(); onClose(); }}>
              <Icon size={16} strokeWidth={1.9} style={{ color: 'var(--mm-accent)' }} />
              {c.label}
              <small>{c.hint}</small>
            </button>
          );
        })}
        {matchingTxs.map((t) => (
          <button key={t.id} type="button" className="mm-cmd-item" onClick={() => { onNavigate('MM:Transactions'); onClose(); }}>
            <ListFilter size={15} strokeWidth={1.9} style={{ color: 'var(--mm-muted)' }} />
            {t.title}
            <small>{formatMoney(t.kind === 'expense' ? -t.amount : t.amount, t.currency)}</small>
          </button>
        ))}
        {!filteredCmds.length && !matchingTxs.length && (
          <p className="mm-empty-caption">No matches found.</p>
        )}
      </div>
    </SheetFrame>
  );
}
