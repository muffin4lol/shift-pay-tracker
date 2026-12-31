# Revenue sync backend

This replaces the retired Chrome extension. The flow is: sign in to Shiftpay → confirm a job and covered-period rule → Sync → log in to Revenue through an inline private browser → automatic navigation, payroll collection and cloud import. There is no extension, separate login popup or Revenue helper overlay.

This is browser automation, not an official employee Revenue API. The complete flow passes a real Chromium test using synthetic Revenue pages. Authenticated navigation on Revenue itself remains unverified. Changed markup, blocked automation or an unsupported identity provider may stop the sync. No incomplete batch is saved.

## Architecture and data

- The existing React app stays static on GitHub Pages.
- This separate Node service runs one isolated Chromium process/context per active sync. It streams short-lived JPEG frames to the authenticated owner and accepts a small allowlist of keyboard/pointer operations during login only. No raw CDP, arbitrary navigation or browser-control URL is exposed.
- The user logs in inside that backend browser, displayed within Payouts. Login on a separate Revenue tab cannot grant this backend a session. Keystrokes, credentials, cookies and login images are processed transiently by the backend/browser, so the operator and hosting environment must be trusted. The app does not intentionally record them, save browser state, trace requests or log input bodies. It is not end-to-end encryption between the user's device and Revenue.
- After login, the worker selects Manage your tax, opens the employment, reads individual payroll rows and follows recognised Next controls. Multiple employments require a one-time selection in the app; the choice is remembered after a successful import. No Add, tax-edit or payment controls are automated.
- Records are saved directly into the authenticated owner's existing `public.workspaces` JSON payload using `load_workspace` and `save_workspace`. Existing SQL/RLS is sufficient; no migration is needed. The service uses the public publishable key and the user's JWT, never a service-role key. Authentication verifies the user through Supabase and checks live whitelist membership through `account_bootstrap`. Access checks are cached for at most 10 seconds; the final save RPC rechecks membership.
- CAS conflicts re-read and merge the latest workspace up to three times. Imports preserve unrelated edits, existing manually confirmed record periods and stable record IDs. Repeat imports replace corrected records rather than adding duplicates. Withdrawn submissions are not silently deleted.
- `.payrollRecords` retains gross, statutory deductions and source identity. `.revenueSync` stores only the chosen rate/frequency/period offset/anchor and employer selection. Gross is compared with gross; imported payroll is not labelled as money confirmed in a bank account.

## Local setup

Node 22.12 or later is required. From the repository root:

```sh
npm ci
npm ci --prefix server
```

Create `server/.env` from `server/.env.example` with the **existing** Supabase project URL and public publishable key. Set `ALLOWED_ORIGINS=http://localhost:5174`. On this Mac, the optional development executable path is:

```text
REVENUE_CHROMIUM_PATH=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome
```

Alternatively, install the matching Playwright browser with `cd server && npx playwright install chromium` and leave that variable blank.

Create the frontend `.env.local` using the same public Supabase configuration:

```text
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_PUBLIC_KEY
VITE_REQUIRE_AUTH=true
VITE_REVENUE_BACKEND_URL=http://localhost:8787
```

Start the backend and frontend in separate terminals:

```sh
npm run backend
```

```sh
npm run dev -- --host localhost --port 5174 --strictPort
```

Open http://localhost:5174, sign in to the approved Shiftpay account, open Payouts, confirm the mapping/consent and click Sync. A backend at localhost is only reachable on that computer; it does not make the feature public. The old browser-only test records are retained in browser storage, separately from the account workspace.

## Configuration

| Variable | Meaning |
| --- | --- |
| `SUPABASE_URL` | Existing HTTPS project origin |
| `SUPABASE_PUBLISHABLE_KEY` | Existing public key; secret/service-role keys rejected |
| `ALLOWED_ORIGINS` | Comma-separated exact frontend origins, no paths or wildcards |
| `PORT` | Default 8787; host-provided PORT is supported |
| `MAX_BROWSER_SESSIONS` | Default 1; valid range 1–5, sized to host capacity |
| `NODE_ENV` | `production` binds the service externally and requires HTTPS frontend origins |
| `REVENUE_CHROMIUM_PATH` | Optional existing executable, development only |

Production uses HTTPS between the app and backend. Loopback HTTP is allowed for development. Do not put keys or tokens in URLs. Do not enable HTTP body logging, session replay, Playwright debug output or tracing on this service. The entry point disables Playwright DEBUG/PWDEBUG; hosting proxies/APM must also be configured not to capture credentials.

The feature remains disabled when the frontend backend URL is blank or the user is not signed in. Browser-only mode cannot invoke an unauthenticated backend.

## Pay-period assumptions

Configure the rule before the first sync. Weekly periods are Monday–Sunday, offset from the week containing pay date. Offset 1 means the previous week. Fortnightly periods use a user-confirmed Monday anchor and a weekly pay-date offset. Monthly periods use whole calendar months; offset 1 means the previous month. Non-calendar monthly/four-week schedules require explicit mapping changes and are not inferred. Existing manually confirmed periods are retained for the same source identity and rate.

One session imports one employment into one EUR rate. Use separate rates for different employers. Identical covered periods are aggregated for gross comparison. Different overlapping periods for the same job are rejected. Statutory net excludes deductions Revenue does not receive; manual bank receipts stay separate.

## API

All API routes require an allowed `Origin` and `Authorization: Bearer <Shiftpay access token>`. Tokens are never query parameters. Session IDs alone grant no access.

| Method / route | Operation |
| --- | --- |
| `GET /healthz` | Public liveness response without account information |
| `POST /api/revenue/sessions` | Start with `{year, consent:true, mapping:{rateId, frequency, lag, anchor?}}` |
| `GET /api/revenue/sessions/:id` | Owner-only state and employment choices |
| `GET /api/revenue/sessions/:id/frame` | Owner-only in-memory JPEG, `Cache-Control: no-store` |
| `POST /api/revenue/sessions/:id/input` | Bounded login input; disabled once payroll navigation begins |
| `POST /api/revenue/sessions/:id/employment` | Select one returned employment ID |
| `DELETE /api/revenue/sessions/:id` | Cancel and close the browser |

Sessions expire after 15 minutes or three minutes without status polling; the disconnect grace allows switching to email/SMS for verification. Leaving Payouts/signing out requests cancellation. Refresh/disconnect cleanup is enforced on the server even when that request cannot be delivered. A save already in progress is atomic and cannot be undone by Cancel. Browser contexts close after completion/failure/cancellation/expiry and on shutdown. Terminal metadata is retained for one minute for status delivery, without the browser or session token.

Requests are capped at 16 KB; browser text at 256 characters per event; collections at 2,000 rows/100 pages. The service limits starts per user, active sessions and requests per connection IP. Deploy a single replica initially: active browser state is intentionally in memory, and restarts cancel active sessions. Multiple replicas require sticky routing or a separate session coordinator.

## Docker deployment

Choose a trusted Docker host with adequate memory and support for Chromium's sandbox/user namespaces. Start with one active browser and about 1 GB of available memory, then measure. No paid host or account has been created by this implementation. A generic free web-service tier is not assumed to support the required sandbox or resources.

Build from the repository root:

```sh
docker build -f server/Dockerfile -t shiftpay-revenue .
```

Create a separate production env file with `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ALLOWED_ORIGINS=https://muffin4lol.github.io`, `PORT=8787` and `MAX_BROWSER_SESSIONS=1`. Keep it outside version control.

```sh
docker run --rm --init --shm-size=1g \
  --security-opt seccomp=server/seccomp_profile.json \
  --env-file /absolute/path/to/production.env \
  -p 127.0.0.1:8787:8787 shiftpay-revenue
```

The container uses a non-root account and Chromium sandboxing remains enabled. The seccomp profile is the official Playwright profile from the matching release (see PLAYWRIGHT-LICENSE.txt). Do not solve a host compatibility failure by exposing CDP or disabling TLS/browser sandbox protections. Use a compatible host instead. See the official Docker guidance below.

Put an HTTPS reverse proxy in front of this API; do not expose the container's browser-debugging ports or mount the Docker socket. Restrict network egress appropriately and request body size at the proxy. The health path is `/healthz`. Use a process/container init and graceful shutdown. This Docker configuration has not been built on the current Mac because its Docker daemon is not running.

For GitHub Pages, set repository variable `REVENUE_BACKEND_URL` to the backend HTTPS origin, then run the existing deployment workflow. The Vite build adds that exact origin to CSP. It accepts no non-loopback HTTP URL. Recheck the frontend URL in backend `ALLOWED_ORIGINS`. No Supabase URL/key or redirect setting changes are needed because the app's public URL remains the existing Pages URL.

## Tests and live acceptance

`npm test` at repository root runs 76 tests, including session ownership, CORS/authentication, expiry, cancellation, capacity races, automatic imports, period boundaries, no-cache frames and CAS conflicts. It requires a loopback listener for the HTTP test.

From `server`, run `npm run test:browser` with an installed Chromium (or `REVENUE_CHROMIUM_PATH` on this Mac). It runs an actual isolated browser against synthetic pages only: login, verification, automatic PAYE navigation, employment selection and two-page payroll collection. It does not contact Revenue or use a real account.

Before enabling public use, complete a user-supervised live test: sign in to Shiftpay, confirm a known rate/period rule, log in to Revenue inside the inline view and complete verification. Compare every imported row with the original payroll records; repeat to verify no duplicates. Confirm the same records on another device. Test cancellation, expired login, revoked whitelist access and simultaneous edits. Confirm that frames/session state disappear after completion. Inspect proxy/APM settings for unintended credential recording without storing real credentials in test evidence.

Limitations: English current-year navigation; Revenue credentials plus manual verification; MyGovID login is allowed on the verified `account.mygovid.ie` host only and remains manual; its complete authenticated journey is unverified. Unknown host destinations are blocked. Stable references are required for multiple same-day submissions; unknown detail layouts stop rather than guess. Domain restrictions and page adapters need validation against the live login journey before it can be described as a working Revenue integration.

References:

- https://www.revenue.ie/en/jobs-and-pensions/calculating-your-income-tax/view-pay-tax-details.aspx
- https://playwright.dev/docs/browser-contexts
- https://playwright.dev/docs/docker
