# Kingshot Commander Lynx

A private, multi-account Kingshot workspace built around the user's existing Supabase project.

## Phase 1 scope

- Email/password authentication and Google OAuth entry point.
- First-account onboarding, account CRUD, primary-account selection and account switcher.
- Real-data dashboard with saved-record coverage and recent database-generated changes.
- Fully implemented Heroes record manager with Zod validation, search, create, edit and delete.
- Honest roadmap placeholders for Hero Gear, Governor Gear, Charms, Pets, Buildings, Research, Troops, Resources, Formations, Mystery Trials and Upgrade Planner.
- Manual snapshots, read-only change log, read-only sync history, language preference and JSON export.
- English and Arabic UI foundation with RTL document direction and mobile-first navigation.

## Existing Supabase project

- Project ref: `eqsfjshkljvmlcvnwgco`
- Project URL: `https://eqsfjshkljvmlcvnwgco.supabase.co`
- Existing tables used: `player_accounts`, `account_records`, `account_change_log`, `account_snapshots`, `account_sync_runs`.
- Existing RLS policies remain in place. The frontend relies on authenticated Supabase access and RLS ownership checks.
- No new tables, migrations, database resets, policy changes, or new Supabase projects are part of Phase 1.

## Important data and security rules

- The app starts without sample Kingshot data. Existing account rows are preserved and loaded only for the authenticated owner.
- Unknown values stay blank/null; the UI must not infer or invent game values.
- The app uses only a Supabase publishable key in the browser. Never place a service-role or secret key in frontend code, `.env`, or Git.
- `account_change_log` and `account_sync_runs` are displayed read-only in the app.
- Snapshots are manual copies of the currently saved app data and are marked `partial`; they are not game captures.
- No verified Kingshot game-data provider is connected. The UI explicitly says **Game Data Provider Not Connected** and does not create fake sync runs.
- Google sign-in works only after enabling/configuring Google under Supabase Auth providers.
- The database's existing `account_records` category constraint includes the current categories; Phase 1 writes only `heroes`.

## Frontend structure

```
src/
  App.tsx
  main.tsx
  components/
    AppShell.tsx
    ui.tsx
  lib/
    app-context.tsx
    i18n.ts
    supabase.ts
    types.ts
    validation.ts
  pages/
    AccountsPage.tsx
    AuthPage.tsx
    DashboardPage.tsx
    HeroesPage.tsx
    OnboardingPage.tsx
    SystemPages.tsx
  styles.css
supabase/
  functions/
    command-center-web/
      index.ts
```

The Vite/React frontend is now scaffolded in the repository with TypeScript, Tailwind CSS, Radix/shadcn-style primitives, TanStack Query, TanStack Router, Supabase JS, Zod and Recharts. The Heroes module uses a reusable Zod-validated account-record data layer. The existing Supabase Edge Function deployment remains the previously deployed single-file HTML version until the React app can be installed, built, type-checked and deployed. It has **not** been replaced by this source yet.

## Local development

1. Copy `.env.example` to `.env.local`.
2. Set:
   - `VITE_SUPABASE_URL=https://eqsfjshkljvmlcvnwgco.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY=<your project's publishable key>`
3. Install pinned dependencies with `npm install`.
4. Run `npm run dev`.
5. Run `npm run typecheck` and `npm run build` before deployment. GitHub Actions also runs these checks for pushes and pull requests to `Main`.

The dependency versions are pinned in `package.json`. Generate and commit `package-lock.json` after a successful `npm install` in an environment with registry access.

## Deployment status

- Existing Edge Function `command-center-web`: deployed and active (the current live version is still the legacy HTML UI).
- React/Vite source: committed to the `Main` branch; not yet built or deployed.
- Browser end-to-end tests: pending.\n- CI workflow: added; first hosted run will validate the current source.
- Database schema and RLS: inspected; unchanged by this work.
