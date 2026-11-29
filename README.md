# Kingshot Commander Lynx

Private multi-account workspace for manually managing Kingshot player data.

## Current deployment

- Supabase project: `eqsfjshkljvmlcvnwgco`
- Edge Function: `command-center-web`
- Deployed app: https://eqsfjshkljvmlcvnwgco.supabase.co/functions/v1/command-center-web
- Function status at the time this repository was initialized: **ACTIVE**, version **2**.

## Repository layout

```
supabase/
  functions/
    command-center-web/
      index.ts
.env.example
.gitignore
README.md
```

## Important implementation notes

- The current web UI is served as a single HTML document by a Supabase Edge Function.
- The browser client uses Supabase Auth and the publishable key. Never put a Supabase secret/service-role key in browser code or commit one to this repository.
- Account data is stored in the existing Supabase project. This repository contains application source only; it does not contain player account records, snapshots, or change-log data.
- The game data provider is **not connected**. Game values are entered and maintained manually; the app must not claim to sync directly with Kingshot.
- Google sign-in requires the Google provider to be configured in Supabase Auth.
- Daily database snapshots are database-side scheduled copies; they are not a live game sync.
- Arabic support is partial in this initial version.
- Authentication, account CRUD, and module workflows still require end-to-end browser testing.

## Development and deployment

1. Make changes in `supabase/functions/command-center-web/index.ts`.
2. Review the diff and verify the changes locally.
3. Deploy only to the existing Supabase project `eqsfjshkljvmlcvnwgco`.
4. Do not create a new Supabase project, enable Lovable Cloud, reset the database, or weaken/remove existing RLS policies.
5. Keep credentials in a local environment or secret manager. Do not commit service-role keys, access tokens, or user data.

The checked-in Edge Function source was retrieved from the currently deployed Supabase function when this repository was initialized. Treat the Supabase deployment as the current operational reference until a later deployment is verified.
