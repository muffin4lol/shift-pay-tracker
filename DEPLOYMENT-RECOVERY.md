# Deployment recovery

The Revenue Sync release passed 66 tests and a production build with the repository's existing public Supabase configuration and mandatory login. The hosted workflows did not execute any steps: GitHub reported queued jobs with no runner assigned. Some later workflows additionally reported waiting for an earlier serialized workflow.

Steps investigated: repository Actions enabled, no pending environment approvals, no in-progress runs on the account's other repositories, official GitHub status reported operational. Restarting, a fresh serialization group, independent build jobs, Ubuntu 24.04 and macOS 15 pools did not allocate a runner. These observations do not establish the underlying GitHub scheduling cause.

A static recovery build was prepared on the `pages-recovery` branch. Branch-based Pages publishing also queued without a runner, so it did not solve the blocker. Pages should return to workflow publishing after that attempt is cancelled.

## Prepared alternative requiring owner approval

`.github/workflows/recovery-deploy.yml` is a manual-only, one-job workflow for a temporary self-hosted runner. It is not triggered by pushes or pull requests. It restricts execution to this repository's main branch and a uniquely labelled runner. Its checkout disables persisted Git credentials. It runs tests, builds using the existing public configuration, uploads the artifact and publishes to the same Pages URL.

Before use, the owner must approve running the reviewed workflow on their Mac. A self-hosted runner executes repository actions and dependencies with the local user's privileges; ephemeral registration is not an operating-system sandbox. Use the official GitHub runner release, a new temporary working directory and a random `shiftpay-once-` label. Register with `--ephemeral` and do not install a background service. GitHub automatically unregisters it after one job. Remove any remaining registration on failure, stop the process and clean its generated working directory after diagnostics are collected. Do not execute unrelated or unreviewed workflows on it.

The fallback workflow is prepared locally; no local runner has been installed or registered, and no recovery workflow has been dispatched. After approval, publish the reviewed workflow, restore Pages to workflow mode, register the one-use runner, dispatch on main, verify deployment plus the live button/download/guide, and verify runner removal. A one-use runner does not permanently solve GitHub-hosted scheduling; normal automatic deployments still depend on hosted-runner recovery.

Official references:

- https://docs.github.com/en/actions/reference/runners/self-hosted-runners
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
