# Shift Pay — Phase 1 & Phase 2 (Money Manager)

[![Live App](https://img.shields.io/badge/Live%20App-shift--pay--tracker-254e41?style=flat-square)](https://muffin4lol.github.io/shift-pay-tracker/)
[![Release](https://img.shields.io/badge/Phase-2%20Money%20Manager-38c172?style=flat-square)](https://github.com/muffin4lol/shift-pay-tracker)

**Shift Pay** is a responsive React + Vite + Tailwind web app that brings **Shift Pay Tracking (Phase 1)** and a **Manual Money Manager (Phase 2)** together in one private workspace — with optional Supabase cloud sync, offline caching, unified Lucide `1.9` icons, and zero third-party analytics or bank linking.

- **Live website:** https://muffin4lol.github.io/shift-pay-tracker/
- **Source repository:** https://github.com/muffin4lol/shift-pay-tracker
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)

---

## Privacy First — 100% Manual Tracking

> **No bank integrations. No open-banking logins. No third-party trackers.**
>
> All Money Manager wallets, accounts, expenses, income, transfers, budgets, and CSV imports are recorded manually and stored strictly in your browser (`localStorage`) — or synced securely to your own private workspace if Supabase accounts are enabled.

---

## Phase 2 — Money Manager Features

Access **Money Manager** directly from the **MONEY MANAGER** section in the desktop sidebar, or tap **Money** on mobile to open the native floating-pill interface.

### Money Manager Home & Overview
- **7-card desktop dashboard** — **Total Wealth**, **Cash Flow**, **Expenses**, **Income**, **Scheduled** calendar, **Recent transactions**, and **Total budget** liquid-wave gauge, plus a manual **Accounts** summary card.
- **Overview analytics** — Radial **Expenses** donut chart with floating `%` callout badges, grouped **Cash Flow** (`Inflow` / `Outflow`) bar chart with hover tooltips, cumulative **Income** area chart, and upcoming **Scheduled** summary.
- **Smart empty states** — Guided setup prompts with **Add Manual Account** and a mobile curved arrow pointing straight to the floating `+` button.

### Manual Accounts & Wealth
- **Multi-wallet tracking** — Add, edit, and delete **Checking**, **Wallet / Cash**, **Savings**, and **Credit Card** accounts with opening balances.
- **Trend ranges** — Interactive **Total Wealth** area chart with `7D`, `1M`, `1Y`, and `MAX` range switchers and hover tooltips.
- **Currency isolation** — Balances and totals isolate the active display currency (`EUR`, `GBP`, `USD`, `CAD`, `AUD`) without silent conversion.

### Transactions, Transfers & Shift Pay Bridge
- **Add / Edit entries** — Unified `Income | Expenses | Transfer` modal / mobile bottom sheet with large emerald-framed amount input, consistent `FloatingSelect` and `FloatingDatePicker` controls, optional notes, and one-step recurrence setup.
- **Net-zero transfers** — Move money between manual accounts without inflating monthly income or expense totals.
- **Shift Pay Payout → Income bridge** — Detects recorded Phase 1 payouts not yet logged in Money Manager and imports them into your manual wallet as **Shift Pay** income with one click (preventing duplicate imports).
- **Search & filters** — Full ledger with live search, type pills (`All`, `Income`, `Expenses`, `Transfers`), category & account filters, and formula-safe **Export CSV**.

### Budgets & Liquid-Wave Gauge
- **Total budget circle** — Interactive circular **liquid-wave progress gauge** (emerald waves with high-contrast text in both Dark and Light modes, shifting to amber near `90%` and red when over budget).
- **Custom budget cycle** — Pick any monthly start day from **Day 1** to **Day 28**.
- **Category budgets** — Set, edit, and delete monthly category limits with progress bars and live over-budget alerts inside the notification bell.

### Scheduled Payments & Local CSV Import
- **Recurring calendar** — Track `weekly`, `monthly`, and `yearly` bills or income on a monthly calendar grid with net totals, edit/delete actions, and one-click **Log** to post an occurrence into transactions.
- **In-browser CSV import** — Parse `.csv` statements locally (requires `Date` and `Amount` columns; negative = expense, positive = income) with automatic duplicate detection and checkbox selection before importing.

### Categories, Quick Command Palette & Mobile UI
- **Custom categories** — Add and remove expense or income categories with custom color swatches.
- **Keyboard shortcuts** — Press **`⌘K` / `Ctrl+K`** for the quick-search **Command Palette** and **`N`** to add a transaction on desktop.
- **Native floating-pill mobile UI (`390px`)** — Floating circular top controls (`Bell`, `Search`, `Filter`, joined `[Filter | Search]` pill on Overview, `+` on Budgets), frosted glass **5-tab floating pill bar** (`Home`, `Accounts`, `Overview`, `Budgets`, `More`), floating green **`+` FAB**, and a **More** hub linking Phase 2 and Phase 1 screens.

---

## Phase 1 — Shift Pay Features

### Overview Dashboard
- **Shared month-only filter (`Filter by month`)** — Pick **`All time`**, the current/previous month, or any month with recorded shifts. One selection updates earnings, the projection card, and the shift list together.
- **Earnings summary** — Displays `All-time earnings` or `<Month Year> earnings` with integer-cent gross totals and shift counts.
- **Monthly Pay Projection** — Shows a prompt on `All time`, **Month-end estimate**, **Tracked shift pay**, and **Days left in month** for populated months (paced mid-month without dropping below already-tracked shifts), and a clear empty state for months with no shifts.
- **KPI cards** — **This week’s estimate**, **This month’s earnings**, and **Payout balance** (compact 2 + 1 layout on mobile).
- **8-week chart & weekly card** — Compares **Estimated** vs **Actual received** across the last 8 weeks alongside a **This week** breakdown (`Base pay`, `Extra pay`, `Estimated total`).
- **Scoped shift table** — Shows the active period, independent **Sort** (`Newest first` / `Oldest first`), edit/delete actions, and **Export CSV**.

### Shifts & Weekly Roster Entry
- **Shifts tab** — Full searchable/filterable shift log with **From** / **To** day-level filters, sorting, overnight `(+1 day)` markers, bonus tags (`✦ Sunday`, `✦ Public holiday`), and CSV export.
- **Weekly view** — Monday–Sunday browser (`←` / `Today` / `→`) with per-week shift count, total hours, base pay, extra pay, and total.
- **Add / Edit a shift** — Preview pay live as you enter job name, date, start/end times, unpaid break minutes, and hourly rate. Saved shifts preserve **frozen pay snapshots** so future rate edits never rewrite history.
- **Add a week of shifts (`Add week`)** — Enter a whole Monday–Sunday roster in one atomic save with quick day presets (`Mon–Fri`, `All days`, `Clear`), bulk start/end/break apply, duplicate-shift protection, and per-day pay readouts.
- **Fixed Sunday rate override** — When **Sunday** is ticked in `Add week`, an optional **`Sunday rate (optional)`** selector lets you assign a separate fixed hourly rate (same currency) without triggering the hidden `1.5×` Sunday multiplier. Rates named **`Sunday Pay`** automatically skip that multiplier in single-shift and weekly entry.

### Payouts & Local Payslip PDF Import
- **Weekly reconciliation** — Compares **Estimated** gross shift pay against **Actual** net payouts received per covered week, supporting pending, partial, multiple, and zero payouts.
- **Payment history** — Record, edit, and delete payouts with notes, payment date, covered week, and currency.
- **In-browser Payslip PDF import** — Runs locally via a bundled PDF.js worker; the PDF file, filename, and extracted text are **never uploaded or stored**. Only confirmed payout fields and a SHA-256 fingerprint are saved.
  - Detects labelled net pay, payment dates (including beside `Paid by Credit transfer`), currency, and covered week from explicit Sunday week-ending dates or Monday–Sunday ranges.
  - Review and edit extracted fields before saving, match against existing payouts, and prevent byte-identical duplicate imports.
  - Handles scanned, password-protected, invalid, oversized (`> 10 MB`), multi-page (`> 10 pages`), excess-text (`> 200,000 chars`), and ambiguous payslips safely with clear prompts.

### Settings, Rates, Holidays & Backups
- **Hourly rates** — Clean 3-column table (`Employer Name`, `Rate Name`, `Rate`) with Add/Edit/Delete modal (`Job name`, `Rate name`: `Weekend Pay`, `Weekday Pay`, `Sunday Pay`, `Other Pay`, plus preserved legacy custom names, `Hourly amount`, and `Currency`: `EUR`, `GBP`, `USD`, `CAD`, `AUD`).
- **Multi-currency isolation** — Switch display currency in the header (`EUR`, `GBP`, `USD`, `CAD`, `AUD`). Currencies are never mixed or silently converted.
- **Public holidays** — Auto-initializes Irish public holidays for the current year; add or remove custom dates anytime.
- **Backup & export** — **Download JSON backup**, **Restore JSON backup** (validated, `≤ 10 MB`, confirmation before replacing), and **Export CSV** (shifts + payouts with formula-injection protection).

### Accounts, Cloud Sync, Security & Admin
- **Optional Supabase authentication** — Sign in, create account, forgot/reset password, and access-restricted screens.
- **Profile & preferences** — Display name, avatar URL, bio, Light/Dark theme, display density, default display currency, and notification preference.
- **Cloud sync with offline cache** — Changes save locally and sync across devices when signed in; offline edits queue automatically, and optimistic concurrency resolves conflicts without silent overwrites (`Retry sync`, `Download local changes`, `Use cloud version`, `Keep this device’s version`).
- **Admin panel** — Admin-only access whitelist management (add/revoke/roles) and audit history.

### Unified UI & Accessibility
- **Uniform Lucide `1.9` icon system** — Consistent `strokeWidth={1.9}` icons across both Phase 1 Shift Pay and Phase 2 Money Manager.
- **Light & Dark themes** — Persistent theme toggle across desktop (`1440px`) and mobile (`390px`) with zero layout shift.
- **Custom floating controls** — Consistent top-layer-safe `FloatingSelect`, `FloatingDatePicker`, and `FloatingTimePicker` (24-hour scrollable hour/minute columns) across forms and modals, with keyboard navigation, `Escape` focus restore, and single-open popover coordination.

---

## How to Use

### Shift Pay (Phase 1)
1. **Set up your hourly rates** — Open **Settings → Add rate**. Add an optional job/employer name, choose a rate name (`Weekday Pay`, `Weekend Pay`, `Sunday Pay`, or `Other Pay`), enter your hourly amount, and select your currency.
2. **Check public holidays** — Review **Settings → Public holidays** and add or remove dates as needed for your workplace.
3. **Log shifts** —
   - Use **Add shift** for a single shift (supports overnight wall-clock shifts and unpaid breaks).
   - Use **Add week** for a full Monday–Sunday roster. Tick **Sunday** if you want to apply a separate fixed **`Sunday rate (optional)`**.
4. **Track your earnings** —
   - On **Overview**, use **Filter by month** (`All time`, `Dec 2026`, `Nov 2026`, etc.) to view linked earnings, **Monthly Pay Projection**, and your shift list.
   - Use **Shifts** for custom day-level **From / To** filtering, or **Weekly view** to step week by week.
5. **Reconcile payouts** —
   - Open **Payouts → Record payout** to enter a payment manually, or click **Import a payslip PDF** to extract and review fields locally in your browser.
   - Check the reconciliation table for any difference between estimated gross pay and recorded net payouts.

### Money Manager (Phase 2)
1. **Open Money Manager** — Select **Home** under **MONEY MANAGER** in the sidebar (or tap **Money** on mobile).
2. **Create manual accounts** — Go to **Accounts → Add manual account** to add your checking, wallet/cash, savings, or credit card accounts with opening balances.
3. **Import Shift Pay payouts (optional)** — Click **Import to Income** on the Home or Transactions banner to bring existing Phase 1 payouts into your manual wallet with one click.
4. **Log spending, income & transfers** — Click **Add Transaction** (or press **`N`**, or tap the floating green **`+`** on mobile) to record entries manually, or upload a `.csv` file under **CSV Import**.
5. **Set your budget** — Open **Budgets** to configure your monthly **Total budget** target, cycle start day (`1–28`), and per-category limits.
6. **Manage bills & recurring pay** — Use **Scheduled** to track recurring bills or weekly pay on the calendar and click **Log** when paid.
7. **Back up & sync** — Both Shift Pay and Money Manager travel together in **Settings → Download JSON backup** and optional Supabase cloud sync (no SQL migration required).

---

## Calculation & Privacy Notes

- **Gross estimates:** Shift pay totals are estimated **gross** earnings; tax, pension, and statutory deductions are not calculated. Actual payouts are net receipts you record, so reconciliation differences can include deductions.
- **Start-date grouping:** A shift belongs to its recorded start date for Sunday/holiday rules, monthly grouping, and Monday–Sunday week calculations. Overnight shifts do not split at midnight.
- **Rounding & precision:** All pay and payout calculations use integer minor units (cents) to avoid floating-point drift.
- **Frozen snapshots:** Editing a rate or holiday rule never alters previously saved shifts.
- **Multi-currency separation:** Totals and reports always isolate one display currency at a time.
- **Privacy:** No third-party analytics. In local-only mode, data stays in your browser's `localStorage`. With Supabase accounts enabled, workspace data is isolated per authenticated account via Row-Level Security (RLS). Payslip PDFs are processed strictly in the browser and are never uploaded.
- Irish public holiday rules follow the [Workplace Relations Commission](https://www.workplacerelations.ie/en/what_you_should_know/public-holidays/).

---

## Local Development

Requires **Node.js 22.13+** (current LTS recommended).

```sh
npm ci
npm run dev
```

Run tests and build for production:

```sh
npm test
npm run build
npm run preview
```

---

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml` to test, build, and deploy to **GitHub Pages** (`dist/`). Pull requests run tests and builds without deploying.

- **Hosting:** GitHub Pages (**Settings → Pages → Build and deployment → Source: GitHub Actions**)
- **Account-enabled deployments:** Configure public Supabase project variables (see `.env.example`) in GitHub Actions and apply the SQL files under `supabase/migrations/` and `supabase/bootstrap-admin.sql`. Never put service-role keys in frontend code.
- **Additional docs:**
  - Archived Revenue browser-sync prototype (paused, not used in Payouts): [server/README.md](server/README.md)

---

## Project Structure

```text
.github/workflows/deploy.yml   Test, build, and deploy workflow (GitHub Pages)
src/main.jsx                   App shell, unified sidebar navigation, Phase 1 views, and modals
src/money/                     Phase 2 Money Manager
  model.js                     Data model, validation, integer-cent math, CSV parser, Payout bridge
  MoneyCharts.jsx              Wealth area, Cash Flow bars, radial Expenses donut, liquid-wave gauge
  MoneyManager.jsx             Desktop + native floating-pill mobile Money Manager screens
  MoneyModals.jsx              Transaction/Transfer sheet, accounts, budgets, recurring, ⌘K palette
  money.css                    Light/Dark design tokens, responsive cards, floating pill nav & FAB
src/EarningsReport.jsx         Month-filtered earnings summary card
src/WeeklyShiftForm.jsx        Weekly roster entry with fixed Sunday rate override
src/PayslipImport.jsx          In-browser payslip PDF review and import flow
src/components/                FloatingSelect, FloatingDatePicker, FloatingTimePicker
src/account/                   Account profile, preferences, auth gate, and admin panel
src/pay.js                     Pure date, holiday, hours, and pay calculation helpers
src/reports.js                 Monthly filtering, earnings totals, and projection logic
src/roster.js                  Atomic weekly roster builder and validation
src/storage.js                 Validation, local storage, CSV export, and backup helpers
src/payslip.js / payslipPdf.js Local PDF.js extraction and field parsing
src/sync.js / useWorkspace.js  Offline-first cloud sync and conflict handling
src/style.css / roster.css     Theme tokens, light/dark modes, and responsive styling
tests/                         Unit and integration tests (Node built-in runner)
supabase/                      Database schema migrations and RLS policies
```

---

## Phase History

- **Phase 2 (Current Release — Money Manager):** 100% manual personal money manager integrated with Shift Pay — 7-card dashboard, manual wallets, net-zero transfers, Shift Pay Payout → Income bridge, radial Expenses donut, liquid-wave Total Budget gauge, custom budget cycles, category budgets & over-budget alerts, recurring payment calendar, local CSV import with duplicate detection, `⌘K` Command Palette, native floating-pill mobile UI (`Home / Accounts / Overview / Budgets / More` + `+` FAB), and uniform Lucide `1.9` icons across both phases.
- **Phase 1:** Complete shift tracking, weekly roster entry with fixed Sunday rate override, Overview month-only filter and Monthly Pay Projection, local payslip PDF import, payout reconciliation, multi-currency rates, unified floating UI controls, light/dark mode, backups, optional Supabase accounts/cloud sync, and admin access controls.
