# Shiftpay Revenue Sync — Chrome prototype

Status: implementation and automated fixture/message tests complete. Live authenticated Revenue navigation has NOT been verified. This is not a Revenue API integration, official Revenue product, or unattended recurring sync. Revenue's permission for third-party automation remains unconfirmed.

## Install (desktop Chrome)

1. In Shiftpay → Payouts, download the extension ZIP and extract it to a permanent folder. Developers can use this extension/revenue-sync folder directly.
2. Open chrome://extensions in Chrome.
3. Turn on Developer mode, choose Load unpacked, and select the extracted folder containing manifest.json.
4. Review the requested site access. The extension runs on www.ros.ie and the Shiftpay project URL. localhost ports 5173/5174 are included for development only. No cookie, password-manager, downloads or broad internet permission is requested.
5. Reload Shiftpay after installing. Open Payouts. It should show Extension connected.

## Use

1. Sign in to the intended Shiftpay account. Add a separate EUR rate for each employer in Settings if needed.
2. Open Payouts. Confirm the displayed destination account, allow the payroll transfer, choose a tax year and click Sync payslips with Revenue.
3. Revenue opens in a new tab. Enter your login and verification yourself, directly on Revenue. Never enter Revenue credentials in Shiftpay. Complete any challenge manually.
4. Click Continue / retry in the Shiftpay helper at the bottom of the Revenue page. The helper looks for Manage your tax. It selects View automatically only if a single employment is listed. If several employers exist, select the desired View yourself. Earlier years or unrecognised pages may require manual navigation.
5. When the individual payroll table appears, rows are collected automatically. Recognised Next pagination controls are followed. If pagination or page structure is unfamiliar, navigate manually and choose Collect this page. Select other employers manually to include them. Check all intended pages have been collected.
6. Click Finish & review in Shiftpay in the Revenue helper. The original Shiftpay tab is activated.
7. Review the rows. New/corrected rows are selected; unchanged rows are unselected. Choose the matching EUR rate and verify covered From/To dates. Previous Monday–Sunday is only a suggestion; pay date is not evidence of the work period. Fortnightly/monthly periods must be entered accurately. Existing mappings are reused on repeat imports.
8. Save selected payroll records. Watch the existing header for cloud acknowledgement. Imported records sync through your existing account workspace, RLS and offline outbox. No SQL migration is required.
9. Reported payroll reconciliation compares gross against gross for the selected rate and period. Multiple submissions with identical employer/job/period are summed once. Overlapping different periods for a job are rejected to prevent double-counting shifts. Use separate rates for separate employers.

These records do not become confirmed bank receipts or change the existing payout balance/chart. Reported net is gross less PAYE, USC, employee PRSI and LPT only; non-statutory deductions may be missing. Manual bank payments remain available separately. No tax estimator is reintroduced.

## Privacy and lifecycle

- No passwords, PPSNs, cookies, hidden fields, authentication tokens, entire HTML pages or page URLs are collected or uploaded. Only employer name/registration/employment ID, tax year, pay date, gross and statutory deduction values (and a visible submission ID where available) are transferred.
- Revenue data is held in the extension's in-memory session storage until delivery, cancellation or expiry. Expired state is discarded when next accessed. Chrome clears session storage on restart/reload/disable. Delivery removes the extension buffer; the app holds an unsaved preview until you save or leave Payouts.
- A sync belongs to one app tab and a random request ID. Reloading/navigating the app or closing either tab cancels an unfinished collection. Leaving Payouts/signing out requests cancellation. A new app/account cannot retrieve the old request's records.
- The 30-minute collection window is our own limit, not a Revenue access-token validity claim. Revenue may log you out sooner. After a timeout, log in again or cancel and restart. The helper does not keep Revenue sessions alive or bypass challenges.
- Only normal read-only navigation is automated. The helper never uses Add, Submit, tax-edit or payment controls. Cancel stops further collection; records already confirmed in Shiftpay remain there.
- Same-origin app code can access the preview, as with all data rendered by the app. Extension messaging is not a replacement for the app's authentication, whitelist or RLS.

## Prototype limitations / recovery

- The parser was built from supplied screenshots and synthetic fixtures, not a live DOM capture. If headings, columns or metadata differ, it stops with an error. Navigate to the payroll table and retry. Do not treat a partially collected batch as a complete account history.
- English labels, EUR amounts with comma thousands/decimal points and DD/MM/YYYY dates are supported. Irish-language UI and alternative layouts are not yet supported.
- Multiple same-day submissions require a visible stable submission ID. If unavailable, the import refuses the ambiguous batch; individual submission detail extraction needs a follow-up adapter validated against that layout.
- Changed amounts update the imported record with the same employer/employment/year/date/reference identity after review. Changed dates/IDs or withdrawn submissions require manual review/removal; absence from an import never deletes existing records.
- A manual payout may describe the same money. It remains separate; do not treat gross payroll imports as additional cash receipts.
- Extensions must be installed locally; this is not published to Chrome Web Store. Mobile Chrome is outside this prototype's scope.

## Reproducible acceptance test

Use a test Shiftpay account and an authorised Revenue account. Do not record credentials, PPSN or tax documents in screenshots/logs.

1. Confirm login remains on Revenue and the helper never acts before Continue. Choose one employer and collect two table pages. Compare every imported field/date/row count with the visible table. Test multi-employer selection separately.
2. Finish, select the correct rate and covered period, save, wait for Saved to cloud. On another device sign in to the same Shiftpay account and verify the imported records and gross comparison.
3. Repeat the same sync: unchanged records should be unselected and no duplicate should appear. Use synthetic fixtures/tests for corrections rather than changing Revenue data.
4. Reject a preview and verify workspace records are unchanged. Cancel on either page; reload the app and switch accounts; none should receive the prior account's preview.
5. Let login expire, test an unfamiliar table/incorrect year, and test missing columns. Collection/import must stop with an actionable message, not save guessed data.
6. Test weekly, fortnightly/monthly mappings, two submissions for one covered period, duplicate references and manual bank payments. Verify no gross/net mix or duplicate shift estimates.

Live acceptance steps remain pending until run with a signed-in user.

## Development

From the repository root: npm test; npm run build. The prebuild step packages this folder into public/revenue-sync-extension.zip and generates the setup page using the zip command. After extension source changes, Reload it in chrome://extensions and reload both browser tabs.

Official references:
https://www.revenue.ie/en/jobs-and-pensions/calculating-your-income-tax/view-pay-tax-details.aspx
https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
https://developer.chrome.com/docs/extensions/develop/concepts/messaging
https://developer.chrome.com/docs/extensions/reference/api/storage
