## Shift Pay — Phase 2 (Money Manager) Release

Released: 1 January 2027

- Launched the **100% manual Money Manager** directly inside Shift Pay with zero bank integrations, zero bank logos, and zero SQL migrations required (`data.money` travels inside existing local storage, JSON backups, and Supabase cloud sync).
- Added **Desktop (`1440px`)** screens: 7-card **Home** dashboard + manual **Accounts** summary, **Accounts** wealth area chart (`7D | 1M | 1Y | MAX`), **Overview** analytics, **Budgets** with custom cycle days (`1–28`) & category limits, **Scheduled** recurring calendar, **Transactions** ledger with filters & CSV export, in-browser **CSV Import** with duplicate detection, **Categories & Settings**, and **`⌘K` Command Palette** + **`N`** quick-add shortcut.
- Added **Mobile (`390px`)** native floating-pill UI: circular floating top controls, frosted glass **5-tab floating pill bar** (`Home`, `Accounts`, `Overview`, `Budgets`, `More`), floating green **`+` FAB**, bottom-sheet Transaction / Transfer entry, empty-state curved arrow aimed at `+`, and **More** hub linking Phase 2 and Phase 1 screens.
- Added SVG visualizations: `WealthAreaChart` with hover tooltips and unclipped endpoint dot, `CashFlowBarsChart`, radial `ExpensesDonutChart` with floating `%` callouts, and `LiquidWaveGauge` with high-contrast Dark & Light emerald waves and amber/red over-budget states.
- Added one-click **Shift Pay Payout → Income bridge** preventing duplicate imports, unified **Lucide `1.9`** icons across both phases, and `11` new regression tests (`91/91` passing).

## Shift Pay — Phase 1 Official Release

Released: 1 January 2027

- Formally published the **Phase 1** README covering all live features, usage guide, calculation/privacy notes, local development, deployment, and project structure.
- Documented the upcoming roadmap: **income-based Money Manager** *(coming soon)*.
- Consolidates all Phase 1 capabilities: shared Overview **Filter by month** & **Monthly Pay Projection**, fixed **Sunday rate (optional)** override in weekly roster entry, **Sunday Pay** rate preset, unified floating `Select` / `DatePicker` / `TimePicker` controls across all screens and modals, 3-column **Hourly rates** table, in-browser **Payslip PDF import**, payout reconciliation, JSON/CSV backups, light/dark themes, and optional Supabase accounts/cloud sync/admin controls.

## Overview month filter and recorded-shift projection

- Implemented the scoped Figma Overview update for desktop/mobile and light/dark themes.
- Replaced independent Overview date ranges with one year/month selection shared by earnings, monthly projection and the shift list. All time restores the full set; empty months show zero earnings and a month-specific empty state.
- Projection uses every recorded shift in the selected month, including future scheduled shifts, as approved. No extrapolation or historic snapshot changes.
- Preserved sorting, whole-workspace CSV export, charts/weekly cards, account storage and day controls on other screens. Retained the optional monthly breakdown below the list.
- Added a self-hosted Inter font, selected/focus states, responsive shift cards and a dark weekly card.
- Added a direct month/year picker for October 2026 and any earlier or future month, with zero results when no shifts are recorded.
- Added ten Overview regression tests; all 103 tests and the production build pass. Browser checks cover period transitions, keyboard controls, currency isolation and desktop/mobile themes.

## Automatic payslip week detection

- Fill the covered week from explicit Sunday week-ending dates or complete Monday–Sunday period ranges, including fragmented PDF labels and English month names.
- Show the detected period in the review form and keep the week editable. Reimport retains a previously saved week.
- Never infer a work week from payment date alone; longer or ambiguous periods require manual selection.
- Added four period-detection regression tests; all 91 tests pass. Verified automatic detection against a supplied PDF in an isolated production preview without saving a payout.

## Payslip column-layout compatibility

- Recognise labelled net pay when a separate deduction column shares the same PDF row. Unlabelled current/YTD ambiguity still requires manual entry.
- Recognise payment dates beside Paid by Credit transfer, Bank transfer, Cheque or Cash.
- Added an anonymised regression test and verified manual payout update, repeat import and duplicate rejection with a supplied payslip in an isolated local preview.

## Manual payouts and payslip PDF import

- Restored manual payout entry as the primary Payouts action and paused Revenue browser sync in the UI.
- Added local PDF text extraction with editable review, payment date/currency/net pay autofill and explicit covered-week selection.
- Supports adding a payout or updating an existing entry; identical files select their previous payout, with fingerprint-based duplicate prevention.
- PDF contents stay on the device; confirmed fields use the existing private workspace sync. Scans require manual entry.
- Preserves existing manual entries, PDF metadata when editing and historical Revenue data in backups.
- Added seven parsing/persistence regression tests and verified add/reimport/update in the production preview.
- Updated compatible development dependencies to resolve reported advisories.

# Release notes

## Backend Revenue sync implementation

- Replaced the Chrome extension and download/helper UI with an inline, account-bound backend browser session.
- Added automatic PAYE navigation, payroll pagination and cloud imports after user login/verification.
- Added first-time employment selection, confirmed pay-period rules, cancellation/expiry cleanup, bounded inputs, origin restrictions and optimistic cloud merging.
- Added Docker configuration and hosting guide. Existing imported payroll and manual payouts are preserved; no SQL migration is required.
- 76 tests and an isolated Chromium test against synthetic Revenue pages pass. Real authenticated Revenue and the production Docker host are not yet verified; public use requires a configured HTTPS backend.

## Revenue payroll sync — Chrome prototype

- Added a downloadable Manifest V3 extension and setup guide to Payouts. Login remains directly on Revenue.
- Added user-initiated read-only payroll collection, a review screen, EUR job/period mapping, duplicate prevention and correction handling.
- Added gross payroll reconciliation, statutory deductions and reported net, kept separate from confirmed bank receipts.
- Imported records use existing account cloud storage and are included in JSON backups and CSV exports. No SQL migration required.
- Automated parser, import, worker-message isolation, expiry and cross-device persistence tests added. Live authenticated Revenue navigation is pending user-supervised verification.

## Tax section removed

- Removed the Tax tab, tax setup, source verification and net-pay calculator from desktop and mobile.
- Removed the retired tax UI, engine and tax tables from the application source.
- Earnings reports continue to show gross shift estimates; payouts and cloud syncing are unchanged.
- Existing saved tax settings remain compatible with cloud workspaces and JSON backups; no user data is deleted.

## Phase 4 — Earnings Summary and Date Range Reports

Released: 4 November 2026

### Added

- **Total Money Earned** at the top of Overview, showing all recorded shift earnings by default in the selected currency.
- **Monthly breakdown** grouped by year, including zero-earnings months between the report endpoints.
- Inclusive **From / To** filtering and **Clear dates** to return to all time.
- Quick presets: **This Month**, **Last Month**, **Last 3 Months**, and **This Year**.
- Helpful reversed-date validation and the empty state **No earnings found for this period**.
- Responsive layouts and pagination for long monthly reports.

### Calculation and date rules

- Earnings are the stored estimated **gross shift pay**, including premiums. Actual payouts and estimated net pay remain in their existing views.
- Each currency is reported separately; no currency conversion is assumed.
- Integer-cent totals are calculated in the data layer with overflow checks in one pass over shifts plus the months displayed.
- Shifts belong to their recorded start date, including overnight shifts. Calendar arithmetic and month formatting avoid timezone drift.
- This Month and This Year end today. Last Month covers the complete previous calendar month. Last 3 Months covers the current month through today plus the two previous months.
- All time includes every recorded shift, including future roster entries. No database migration or additional user setup is required.

### Validation

- All **68 tests** passed, including nine reporting tests covering totals, currencies, monthly gaps, year boundaries, date ranges, invalid inputs, presets, timezones and 50,000 records.
- Production build and GitHub Pages deployment passed.
- Desktop and phone layouts were checked. The live account report was verified against its existing 12 recorded shifts.

### Use

Open Overview. Choose a preset or enter From / To dates, then select Show monthly breakdown. Use Clear dates to return to all time.
