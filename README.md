# Phase 3 update

Cloud workspace sync is implemented. The Tax section has been removed; earnings are gross estimates. **Apply the new SQL migration before deploying this release.** See [PHASE3.md](PHASE3.md) for the storage audit, setup, assumptions, sources and two-device acceptance test. Older local-only descriptions below describe Phase 1/2 behavior.

# Shift Pay Tracker

**Phase 2 adds accounts, admin whitelisting, profiles and persistent preferences.** See [PHASE2.md](PHASE2.md) for the schema, APIs and setup details. Account-enabled deployments require the public Supabase project configuration in GitHub Actions variables. Financial records remain local to each browser and signed-in user.

Live app: https://muffin4lol.github.io/shift-pay-tracker/

Source repository: https://github.com/muffin4lol/shift-pay-tracker

A responsive React + Vite + Tailwind app for tracking shifts, estimated gross earnings and actual payouts. Browser-local earnings, optional Supabase accounts/profile/preferences, no analytics. Features: multiple named hourly rates and currencies, frozen pay snapshots, overnight shifts, breaks, special-day rules, Monday–Sunday summaries, reconciliation, eight-week chart, light/dark mode, CSV and versioned JSON backups.

## Start locally

Install Node.js 22.12 or later from https://nodejs.org/ (choose the current LTS). Open a terminal in this folder:

```sh
npm ci
npm run dev
```

Open the Local URL printed by Vite. For a production build:

```sh
npm test
npm run build
npm run preview
```

Build command: `npm run build`. Output directory: `dist`. Install command: `npm ci`. No environment secrets required. `npm test` uses Node's built-in test runner. The lockfile pins the installed dependencies.

## First use

1. Open Settings and edit the example rate to your actual agreed hourly pay. The starter €14.15 rate is only an editable placeholder.
2. Review Sunday and public holiday rules. Defaults are 1.5× and 2×, which are examples, not legal guarantees.
3. Add shifts with their name, date, start/end and unpaid break. The form previews the estimate.
4. Review Weekly view with previous/next arrows.
5. Record money received under Payouts, selecting any date in the week covered. Multiple payouts per week are summed. Explicitly record zero if you need to mark a week as unpaid.
6. Settings → Download JSON backup regularly. Restoring a backup validates then replaces this browser's records after confirmation. CSV includes both shifts and payments; use JSON for restores.
7. Use the top-right currency selector to view one currency at a time.

## Calculation assumptions

- Estimates are gross pay; tax, statutory holiday benefit eligibility, overtime and pension deductions are not calculated.
- A shift belongs to its start date for holiday/Sunday rules, month and Monday–Sunday week grouping. Overnight shifts do not split at midnight. Times are local wall-clock times; daylight-saving changes do not change the number of scheduled hours.
- Equal start/end times are rejected (not interpreted as 24 hours). Breaks must be whole minutes, nonnegative and shorter than the shift. End before start means the next day.
- Highest matching multiplier wins; flat bonuses stack on top. Flat bonuses are expressed in each shift's currency. A bonus applies once per shift, not per hour.
- Pay uses integer minor units rounded per shift. Base and total are independently rounded, and extra = total − base. Rates have two decimal places in the form. Supported currencies all use two decimal places.
- Saving a shift copies its rate and resulting calculation. Editing settings never changes saved pay. Editing a shift's name alone preserves its snapshot. Changing the date, times, break or rate recalculates with current bonus rules; choose the saved rate option to retain the historic hourly rate.
- Monthly earnings mean estimated pay for shifts starting in the current month, not cash received in that month.
- Reconciliation groups payments by the week they cover, regardless of received date. Pending weeks are excluded from the running difference. Positive or zero is green, negative is red. Part payments count as recorded payments, so a week may look short until the remainder arrives.
- Currencies are never added together or converted. Choose a display currency to see that currency's totals.
- Holidays initialize for the current year on first use, and remain editable. Add next year's dates manually. Fixed-date holidays are not moved to substitute Mondays.

Irish holiday dates and the St Brigid's Day exception were verified against the Workplace Relations Commission: https://www.workplacerelations.ie/en/what_you_should_know/public-holidays/ . Premium multipliers are configurable examples; actual statutory benefits depend on circumstances and employer arrangements.

## Privacy and storage

Data lives in localStorage for this site's origin and browser profile. The app sends no shift or payout records to a server. People visiting the same public URL in their own browsers have separate records. People with access to your browser profile can read yours. Browser extensions with appropriate access may also read it. This is not encrypted storage or an account login.

Clearing browser data, private browsing expiry, changing origins, or losing a device may remove access to records. Export a JSON backup before moving from the local preview to your live URL, then import there. JSON and CSV contain your personal records: store them privately and do not commit them to the source repository. The app needs connectivity to load its assets; offline installation is not implemented.

Storage failures show an error and do not update the in-memory data. Invalid existing storage is not automatically overwritten on startup. Restore a valid backup before editing if an initial corruption warning appears.

## Folder guide

```text
.github/workflows/deploy.yml  Test, build and deploy on main; test/build PRs
src/main.jsx                 React UI, forms, chart and navigation
src/style.css                Tailwind import, theme and responsive styling
src/pay.js                   Pure date, holiday, hours and pay utilities
src/storage.js               Repository adapter, validation, CSV and downloads
tests/pay.test.js            Pay, reconciliation and backup tests
index.html                   HTML entry and metadata
vite.config.js               React/Tailwind plugins and portable base path
package.json                 Commands and dependencies
package-lock.json            Reproducible dependencies
.gitignore                   Excludes build, packages and local secrets
```

## Deploy from a blank GitHub account

**Recommended host: GitHub Pages.** It provides a free `github.io` URL for a public repository and builds after every push to `main`. The included GitHub Actions workflow tests before publishing. No second host account, paid domain, backend or deployment secret is required.

### 1. Create your account and repository

1. Visit https://github.com/signup and create an account. Complete email verification and any account checks yourself.
2. Sign in, select the **+** menu → **New repository** (or https://github.com/new).
3. Set the repository name to **shift-pay-tracker** and visibility to **Public**. Leave the README, .gitignore and license initialization options unchecked because this folder already contains files and Git history.
4. Click **Create repository**. Copy the HTTPS repository URL shown, such as `https://github.com/YOUR-USERNAME/shift-pay-tracker.git`.

### 2. Push this source

Install Git from https://git-scm.com/downloads if needed. This delivered folder already has a local Git repository and commits. In a terminal opened inside this folder:

```sh
git status
git remote add origin https://github.com/YOUR-USERNAME/shift-pay-tracker.git
git push -u origin main
```

Replace YOUR-USERNAME with your real GitHub username. If `origin` is already set, inspect `git remote -v` and use `git remote set-url origin YOUR-REPOSITORY-URL` if necessary. GitHub no longer accepts your account password for Git-over-HTTPS. Use GitHub CLI's `gh auth login` (choose GitHub.com, HTTPS and browser login), Git Credential Manager, or GitHub Desktop to authenticate. Never paste tokens into app source files or public chats.

If using GitHub Desktop: **File → Add local repository**, choose this folder, then **Publish repository**, use the name `shift-pay-tracker`, uncheck “Keep this code private,” and publish. Avoid publishing the parent outputs folder.

If you downloaded source without the `.git` folder (some archive tools omit hidden files), initialize first:

```sh
git init -b main
git add .
git commit -m "Build Shift Pay Tracker with tested pay calculations"
```

Then add the remote and push as above.

### 3. Enable hosting and deploy

1. On the GitHub repository page, choose **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**. Do not select a branch source or add another generated workflow.
3. Open **Actions → Test and deploy to GitHub Pages**. Select **Run workflow → main → Run workflow**. A first automatic run may have failed if Pages was not yet enabled; manually rerun after enabling it.
4. Wait for `build` and `deploy` to turn green. The `github-pages` deployment includes the live URL.
5. Visit `https://YOUR-USERNAME.github.io/shift-pay-tracker/`. The exact address is also under **Settings → Pages**.

Configuration is already provided: Node 22, `npm ci`, `npm test`, `npm run build`, output `dist`. The workflow sets `BASE_PATH` to `/<repository-name>/` so project assets resolve correctly. The local default `./` is portable. If using an account-root repository named `YOUR-USERNAME.github.io`, change the workflow's `BASE_PATH` to `/`.

### 4. Verify the live app

- Open the live URL and check there are no blank pages or missing assets.
- Set a rate and add a weekday shift. Verify hours/pay against a manual calculation.
- Add an overnight shift and a Sunday shift, and verify their previews and bonus labels.
- Record a payout, inspect its covered week's difference, then refresh to confirm persistence.
- Open on your phone and check navigation, shift entry and horizontally scrollable tables.
- Download a JSON backup, then restore it and verify the counts.
- Remember local preview data does not automatically move to the live URL: use JSON backup/restore.

### 5. Deploy updates

```sh
npm test
npm run build
git add .
git commit -m "Describe the change"
git push
```

Every push to `main` tests, builds and publishes. Pull requests test/build without deploying. To roll back, revert the problematic commit and push the revert. Check Actions logs if deployment fails. A 404 often means Pages is not enabled or the URL is wrong. Missing assets usually mean a mismatched `BASE_PATH`.

Official references: https://vite.dev/guide/static-deploy#github-pages and https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site .

## Backend migration

Phase 2 now implements Supabase Auth, profiles and settings; see PHASE2.md. Financial record sync remains a future migration.

The `repository` interface in `src/storage.js` owns persistence. Keep `pay.js` pure. To add Supabase/Firebase, replace load/save with an async repository, introduce loading/error handling, authenticate users and enforce per-user row security. Preserve versioned snapshots, validate remote data, resolve concurrent edits and provide migration from JSON. Never use a service-role key in frontend code.

## Future improvements

- Encrypted backups and cloud sync for financial shift records with per-user access controls.
- PDF payslip exports and attachment support.
- Overtime rules and split-at-midnight premiums.
- Offline installable PWA and shift reminders.
- Multiple currency conversion with explicit exchange rates.

## Verification and release status

The accompanying DELIVERY.md records the checks completed in this environment and any publishing limitations. A production build and automated utility tests do not replace a device/browser acceptance test for your own work pattern.


## Add a weekly roster in one go

Select **Add week** beside Add shift. Choose any date in the roster week (normalized to Monday–Sunday), enter the job name and hourly rate, then tick working days. Monday–Friday are selected initially; use All days or Clear as needed. Set common start/end/break values and choose **Apply to selected days**, then adjust individual days. Review the per-day pay and weekly total and choose **Save shifts**.

The entire batch is validated and saved in one browser-storage write. Any invalid selected day prevents partial saving. An entry with the same job name (ignoring case), date, start and end is treated as an existing shift: deselect that day or edit the original. Existing shifts are preserved. Overnight hours, unpaid breaks, bonuses and frozen rate snapshots follow the single-shift rules. You can edit or delete each saved day afterwards. Use a separate batch for another job/rate. The weekly view opens on the saved week and its currency.

## Phase 4: earnings summary and date range reports

Overview now starts with **Total Money Earned**, all time by default. It sums the stored gross shift estimates (including premiums) in the selected currency; actual payouts remain in the Payouts view. Different currencies are never added together or converted.

Use **From** and **To** to filter inclusively; either endpoint can be left open. **Clear dates** returns to all time. Presets: **This Month** (month start through today), **Last Month** (the complete previous calendar month), **Last 3 Months** (the current month through today plus the two preceding calendar months), **This Year** (1 January through today). The default all-time view includes all recorded shifts, including future-dated roster entries, consistent with the existing shift-estimate model.

Select **Show monthly breakdown** to see months grouped by year. Months with no earnings are included between the report's endpoints; all-time endpoints are the earliest and latest shift dates for the selected currency. Fully specified empty ranges still list their zero months. Long reports show 24 months per page with navigation; no months are omitted. An invalid reversed date range shows a message instead of a misleading zero total.

`src/reports.js` is the aggregation/data-query layer: one pass over shifts plus one pass over the calendar months (`O(shifts + months)`). It sums integer cents with safe-integer overflow checks and never recalculates historic pay snapshots. Shift dates remain date-only calendar values, including overnight shifts; UTC is used for calendar arithmetic/display to avoid timezone shifts. The existing Supabase workspace already supplies these records, so no new SQL, schema changes, stored reports or permissions are required. Report filters are temporary view state, not account settings.

`tests/reports.test.js` covers totals, currencies, monthly gaps/year boundaries, inclusive/single-ended/empty ranges, presets, invalid dates, money precision, 50,000 records and equivalent results in Dublin/Los Angeles/Auckland timezones. Run `npm test` and `npm run build` before deploying with the existing GitHub Pages workflow.

## Archived Revenue browser prototype

The browser-sync prototype is paused. It is not part of the current Payouts flow. Its source and [technical guide](server/README.md) remain for reference pending Revenue's guidance on a supported integration. Do not start or provision a browser backend for PDF import.

## Payouts: manual entry and payslip PDF import

Revenue browser syncing is paused and removed from the Payouts screen pending a supported integration decision. Existing workspace data, including previously imported payroll records, remains in JSON backups; those payroll records are not automatically converted to bank payouts. The browser backend is no longer needed for the app.

Use **Payouts → Record payout** to enter or edit an amount, payment date, covered week, currency and notes manually. Or choose **Import a payslip PDF → Choose payslip PDF**. Text extraction runs entirely in the browser using a bundled PDF.js worker, with no external extraction service. The original PDF, filename and extracted text are not uploaded or saved. Only confirmed payout fields and a SHA-256 file fingerprint are persisted through the existing account/offline sync. No SQL migration is required.

The importer recognises labelled current net pay (for example `Net Pay: EUR 432.10`) and pay/payment dates in DD/MM/YYYY or ISO format. It also recognises a date beside `Paid by Credit transfer` and net-pay rows sharing space with a labelled deduction column. It never substitutes gross or year-to-date pay for an unrecognised net amount. Ambiguous/missing fields require manual completion. Currency defaults to the current display setting if no unique supported currency is recognised, with a review warning.

Review the fields and save. The covered week fills automatically from an explicit Sunday week-ending date or a complete Monday–Sunday seven-day period range. Fragmented PDF labels and English month names are supported. Payment dates and generic period-end dates alone are not used to guess the week. Monthly, fortnightly, conflicting or non-calendar-week periods require manual selection. Reimport preserves an existing saved week and shows any difference from the detected week. Choose **Add or update** to replace an existing manual payout. Reimporting the identical PDF automatically selects its existing payout and cannot create a duplicate. Different PDFs with matching date/amount produce a possible-duplicate warning; select the existing payout if appropriate. Manually editing a payout preserves its PDF fingerprint. A fingerprint prevents byte-identical duplicates, not differently generated copies of the same payslip.

Limits: 10 MB, 10 pages, 200,000 extracted characters and a 20-second parsing deadline. Scanned/image-only documents need manual entry; OCR is not implemented. Password-protected PDFs require an unlocked local copy. General payroll history tables and arbitrary payslip layouts are not guaranteed. A payslip is not proof of a bank deposit. Payout reconciliation still compares recorded net receipts with gross shift estimates, so differences can include deductions.

Validation: `npm test` covers labelled extraction, cents arithmetic, ambiguous/YTD rejection, invalid dates, create/update, fingerprint duplicates and backup round trips. Production-browser smoke test: upload a synthetic text payslip, confirm the work week, save, reimport and update; confirm one history entry remains. Test manual payout editing and JSON backup/restore. Repeat on another signed-in device to verify cloud persistence. A synthetic test document is included at `tests/fixtures/payslip-synthetic.pdf` (EUR 432.10, payment date 31/12/2026). PDF.js requires Node >=22.13 for the build environment.

## Overview: one month filter and monthly projection

Overview now uses one **Filter by month** control for earnings, the projection card and **Your shifts**. **All time** is the default/reset; select it again to remove the restriction. Buttons include the year and use a visible underline plus pressed state. Scroll the month choices horizontally for older months, or open **Choose any month**, select a month and year (for example October 2026), then press **Go**. Any earlier year is supported; months without recorded shifts show zero. Add historical shifts with their original dates or restore a backup to populate them. All time stays available at the left. Choices cover the current and recorded calendar years, including empty months. Filters are temporary view state, retained while navigating tabs but reset on a fresh page/account.

A selected month includes its first day and excludes the next month's first day, using recorded shift start dates. Overnight shifts stay in the month they started. Currency isolation, stored snapshots, sort order, the weekly chart/cards and full-workspace CSV export keep their existing contracts. Overview no longer exposes day-range controls or presets; Shifts, Weekly view and entry dialogs retain day-level fields. The optional monthly breakdown remains below the shift list and follows the selected period.

The approved **Monthly Pay Projection** is the sum of all recorded shifts for that month, including future scheduled shifts. Tracked shift pay equals that estimate; no additional shifts or daily-average growth are invented. Figures are gross estimates in integer cents. Days left excludes today, is zero for past months, and is the full month length for a future month. All time shows a prompt to select a month; an empty month shows no numeric projection. Cached/unconfirmed data is labelled rather than presented as a confirmed empty cloud month. No storage/API/schema migration is needed.

`src/overview.js` owns this data-layer calculation. `tests/overview.test.js` covers linked results, populated/empty/all-time transitions, scheduled shifts, December/January and leap years, currency changes, zero-pay shifts, precision and identical boundary results across Dublin/Los Angeles/Auckland. The Overview design references are Figma frames `3:2`, `3:335`, `3:676` and `3:971`; Settings/rate changes in the handoff remain separately scoped. Inter is bundled locally with its OFL license.

Manual acceptance: in an isolated workspace with six December shifts totalling EUR 780, switch All time → December → empty November → All time. Check summary count, projection and list together; verify sorting and full CSV export remain independent. Check 1440px desktop and 390px/320px mobile in both themes, keyboard Enter/Space activation, focus visibility and no page-level horizontal overflow. Open Shifts and Add shift to confirm their day controls remain.
