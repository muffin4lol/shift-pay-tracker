# Deployment recovery

The Revenue Sync release passed 66 tests and a production build with the repository's existing public Supabase configuration and mandatory login. The hosted workflows did not execute any steps: GitHub reported queued jobs with no runner assigned. Some later workflows additionally reported waiting for an earlier serialized workflow.

Steps investigated: repository Actions enabled, no pending environment approvals, no in-progress runs on the account's other repositories, official GitHub status reported operational. Restarting, a fresh serialization group, independent build jobs, Ubuntu 24.04 and macOS 15 pools did not allocate a runner. These observations do not establish the underlying GitHub scheduling cause.

A static recovery build was prepared on the `pages-recovery` branch. Branch-based Pages publishing also queued without a runner, so it did not solve the blocker. Pages should return to workflow publishing after that attempt is cancelled.

## Prepared alternative requiring owner approval

`.github/workflows/recovery-deploy.yml` is a manual-only, one-job workflow for a temporary self-hosted runner. It is not triggered by pushes or pull requests. It restricts execution to this repository's main branch and a uniquely labelled runner. Its checkout disables persisted Git credentials. It runs tests, builds using the existing public configuration, uploads the artifact and publishes to the same Pages URL.

Before use, the owner must approve running the reviewed workflow on their Mac. A self-hosted runner executes repository actions and dependencies with the local user's privileges; ephemeral registration is not an operating-system sandbox. Use the official GitHub runner release, a new temporary working directory and a random `shiftpay-once-` label. Register with `--ephemeral` and do not install a background service. GitHub automatically unregisters it after one job. Remove any remaining registration on failure, stop the process and clean its generated working directory after diagnostics are collected. Do not execute unrelated or unreviewed workflows on it.

The owner approved the fallback. Official runner v2.339.1 was downloaded with its published SHA-256 verified and registered temporarily. It connected, created a broker session and remained online/idle with exactly matching labels, but GitHub did not dispatch any job, including after retries. No workflow steps executed and no Worker log was created. The official connectivity-check invocation returned no individual PASS/FAIL results, so it was inconclusive. The recovery run was cancelled, the foreground process stopped, the registration deleted and the generated installation/credential directory removed. No background service was installed.

Recovery run: https://github.com/muffin4lol/shift-pay-tracker/actions/runs/52831034943 . A normal hosted retry remains queued at https://github.com/muffin4lol/shift-pay-tracker/actions/runs/52832650381 . The site still serves the earlier app; the public extension URL returned 404 at the last live check. Pages is restored to workflow mode on main.

A sanitized local summary is in the workspace outputs/shiftpay-deployment-diagnostics.json. Raw runner credentials and the installation were removed; no raw diagnostic logs or tokens were committed. The remaining investigation is account-level restrictions and GitHub scheduling. Check account Actions/billing warnings; if no warning explains the block, provide the run URL, matching labels, online/idle evidence and lack of pending approvals to GitHub Support. The exact upstream cause is not confirmed.

Official references:

- https://docs.github.com/en/actions/reference/runners/self-hosted-runners
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
