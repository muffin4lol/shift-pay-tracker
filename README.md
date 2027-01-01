# Shift Pay — Phase 1

[![Live App](https://img.shields.io/badge/Live%20App-shift--pay--tracker-254e41?style=flat-square)](https://muffin4lol.github.io/shift-pay-tracker/)
[![License / Source](https://img.shields.io/badge/Phase-1%20Release-79caa4?style=flat-square)](https://github.com/muffin4lol/shift-pay-tracker)

**Shift Pay** is a responsive React + Vite + Tailwind web app for tracking shifts, hourly rates, estimated gross earnings, payslips, and actual payouts—with optional Supabase cloud sync, offline caching, and zero third-party analytics.

This marks the official **Phase 1 release** of Shift Pay.

- **Live website:** https://muffin4lol.github.io/shift-pay-tracker/
- **Source repository:** https://github.com/muffin4lol/shift-pay-tracker
- **Changelog:** [CHANGELOG.md](CHANGELOG.md)

---

## Roadmap — Coming Soon

> **Upcoming Releases: Income-Based Money Manager**
>
> Phase 1 focuses on accurate shift tracking, pay estimation, and payout reconciliation. Upcoming releases will expand Shift Pay into a **money manager built around your tracked income**, helping you plan, track, and manage where your pay goes—coming soon.

---

## Features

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
- **Light & Dark themes** — Persistent theme toggle across desktop (`1440px`) and mobile (`390px`) with bottom mobile navigation and zero layout shift.
- **Custom floating controls** — Consistent top-layer-safe `FloatingSelect`, `FloatingDatePicker`, and `FloatingTimePicker` (24-hour scrollable hour/minute columns) across forms and modals, with keyboard navigation, `Escape` focus restore, and single-open popover coordination.

---

## How to Use Shift Pay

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
6. **Back up regularly** — Go to **Settings → Your data, in your hands** to download a **JSON backup** (for restoring) or **Export CSV** (for spreadsheets).
7. **Sync across devices (optional)** — On account-enabled deployments, sign in under **Account** to sync your profile, preferences, shifts, rates, and payouts across devices.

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
- **Account-enabled deployments:** Configure public Supabase project variables in GitHub Actions and apply SQL migrations first. Never put service-role keys in frontend code.
- **Additional technical docs:**
  - Account auth, schema & admin setup: [PHASE2.md](PHASE2.md)
  - Cloud workspace sync & two-device verification: [PHASE3.md](PHASE3.md)
  - Deployment troubleshooting: [DEPLOYMENT-RECOVERY.md](DEPLOYMENT-RECOVERY.md)
  - Archived Revenue browser-sync prototype (paused, not used in Payouts): [server/README.md](server/README.md)

---

## Project Structure

```text
.github/workflows/deploy.yml   Test, build, and deploy workflow (GitHub Pages)
src/main.jsx                   App shell, navigation, views, and modals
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

## Phase History & Next Steps

- **Phase 1 (Current Release):** Complete shift tracking, weekly roster entry with fixed Sunday rate override, Overview month-only filter and Monthly Pay Projection, local payslip PDF import, payout reconciliation, multi-currency rates, unified floating UI controls, light/dark mode, backups, optional Supabase accounts/cloud sync, and admin access controls.
- **Upcoming Releases:** **Money Manager** built on top of your tracked Shift Pay income *(coming soon)*.
