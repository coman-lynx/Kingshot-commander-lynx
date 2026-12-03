# Operations and recovery runbook

## Project safety rules

- Production project: `eqsfjshkljvmlcvnwgco` (EU West).
- Never run `supabase db reset --linked` against production.
- Never commit database exports, user records, access tokens, service-role keys, or provider API keys.
- The MightPulse API key remains in the Supabase Edge Function secret named `Command-Lynx`. It is not the GitHub Actions deployment token.
- The frontend may contain only the publishable Supabase key. RLS remains the data boundary.

## Manual database exports (Free plan)

The Free plan does not include scheduled downloadable database backups. Create regular exports from a trusted computer with the Supabase CLI installed and the project linked:

```bash
supabase login
supabase link --project-ref eqsfjshkljvmlcvnwgco
mkdir -p backups
supabase db dump --linked > backups/schema-$(date +%F).sql
supabase db dump --linked --data-only > backups/data-$(date +%F).sql
```

Keep the exports encrypted and copy them to storage outside this GitHub repository. Do not commit the `backups/` directory. Test restore procedures on a separate disposable database before relying on a backup.

Important scope limitation: `supabase db dump` excludes Supabase-managed schemas such as Auth and Storage. It does not export Storage object bytes. These exports protect the application schema/data in scope; they are not a complete export of Auth users or Storage files. Keep a separate recovery plan for Auth configuration and Storage objects. The daily in-app account snapshots are in the same database and are not disaster-recovery backups.

## GitHub Actions deployment

The frontend CI workflow deploys Supabase Edge Functions only when a repository Actions secret is available under `SUPABASE_ACCESS_TOKEN` (the workflow currently also supports the legacy `LYNX_OPTIMIZER` secret name). To enable the documented name:

1. Create a Supabase Personal Access Token in the Supabase Dashboard.
2. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Name it `SUPABASE_ACCESS_TOKEN` and paste the token directly into GitHub. Never paste it into chat or commit it.
4. Re-run the workflow and confirm the Supabase function deployment steps completed.

Do not replace or rename the MightPulse secret `Command-Lynx`.

## Security controls with plan limitations

- The client-side breached-password check is supplemental and can be bypassed by direct Auth API calls. Supabase's native leaked-password protection is unavailable on the current Free plan.
- Do not claim server-enforced breached-password blocking until the project plan supports it and the setting is enabled.
- Review Auth redirect URLs, email confirmation, CAPTCHA/rate limits, and recovery flows in the Supabase Dashboard.
- Confirm the site and account sync manually on a real mobile device and on a second signed-in device after deployment.

## Dependency maintenance

The repository currently has no committed `package-lock.json`. CI installs the exact direct versions declared in `package.json`, but transitive dependencies are not yet locked across builds. The CI audit step checks the installed dependency tree for high/critical advisories; Dependabot is configured to propose dependency and GitHub Actions updates. A committed lockfile still needs to be generated and reviewed from a network-enabled development environment, then CI should switch to `npm ci`.
