# Kingshot Lynx Command Center

A public, multi-user planning workspace for Kingshot players. Each player signs in, creates their own account profiles, and keeps their saved progression private to their authenticated user. The canonical React frontend is hosted on GitHub Pages; the Supabase `command-center-web` and legacy `command-center-next` endpoints redirect to that frontend, while Supabase provides authentication and private data storage. The temporary public `html-test` endpoint now returns HTTP 410 and no longer serves a test page.

## What the app includes

- Multi-account profiles with account switching and owner-scoped records.
- Generic game roster data for heroes and pets; players enter their own progress. Pet names and signature skill descriptions are localized in Arabic, and pet ownership can be marked.
- Hero Gear planner with DB-backed 201-level XP, mastery/imbuement and widget costs, plus Hero Shard planner with 30 star tiers, recruit costs, rarity-matched universal shards and event scoring, six-piece Governor Gear planner, eighteen-slot Governor Charm planner, troop training/promotion calculator, building upgrade planner, and a War Academy research planner (basic + manually confirmed Advanced Truegold Research only).
- Generation 1–7 Pet Advancement planner with current-to-target level calculations for all 14 pets, exact per-level Pet Food, breakthrough materials, inventory shortages and event points. The saved pet level from the Pets page is used as the planner starting level; breakthrough materials are charged at each 10-level milestone.
- Kingdom age can be entered as an opening date (day / month / year) or as elapsed days; the same account-level date drives the kingdom timeline.
- Arabic and English interface with responsive mobile layout.
- Event-point estimates for supported upgrade paths.
- Known feature gaps: a standalone Star Gold calculator and a standalone Dust calculator are not implemented yet. The Hero Shard planner is not a substitute for Star Gold, and the War Academy planner only tracks Truegold Dust inventory as a research input. No missing cost or scoring formulas are fabricated while verified specifications are unavailable.

## Public game data vs. player data

- The app does **not** ship with a prefilled player account, player name, kingdom number, hero progression, inventory, troop count, or personal upgrade levels.
- Bundled reference tables contain game-wide data only: upgrade costs, published stats, power values where available, and event scoring.
- All player-specific values are entered by the player. Saving a plan writes it under that player's selected account; the UI queries records using the selected account ID and existing Supabase row-level security.
- A new user starts with empty account records. Unknown or unsupported game values remain blank or are clearly marked unavailable; they are not guessed.
- Never add a real player's account data as a public default or sample fixture.

## External account connection and reference data\n\n- KingshotCommand is integrated through user-consented OAuth 2.1 Authorization Code + PKCE. It reads only Profile, active Goals and saved Inventory. Refresh tokens are encrypted in Supabase Vault; connections are scoped to each owner and game account.\n- KingshotPro public JSON datasets are imported into `game_reference_datasets` with source metadata, version/verification date, record count, provenance and CC-BY-4.0 attribution. Imports never write personal player progression.\n- Attribute KingshotPro (kingshotpro.com), link https://kingshotpro.com/data/, licence CC-BY-4.0. Unknown and unverified values remain flagged.\n\n## Research planner coverage

- The research planner currently loads its War Academy basic and Advanced Truegold trees from bundled JSON assets (`src/data/war-academy-basic.json` and `src/data/war-academy-advanced.json`) and saves each player’s current/target levels, research speed and inventory under that player’s selected account. These research payloads are not yet served from the shared Supabase reference catalog.
- Ordinary Academy and Alliance research are out of scope. The active planner covers basic War Academy (Infantry, Cavalry, Archers) and Advanced War Academy only. The basic dataset contains 30 technologies / 264 levels and the advanced dataset contains 92 technologies / 1,010 levels. Both include per-level cost and duration entries. The basic per-level timing audit is still partial, so durations should be checked against the live game before committing major speedups.

- Hero Gear reference data includes 201 enhancement XP target-level entries, six rarity caps, merge XP values, Purple/Gold/Red percentage formulas, 20 mastery levels, ascension/imbuement gates and 10 exclusive-weapon widget costs. Flat per-slot Conquest stats and power remain unavailable.
- Hero shard reference data includes 30 star tiers, recruit exceptions (Amadeus/Chenko), universal-shard exceptions (Amadeus/Helga), and Grow Your Heroes scoring rates (community-sourced).
- Research scope is limited to War Academy basic research and Advanced War Academy. Ordinary Academy and Alliance research are out of scope. Advanced research rollout follows War Academy TG8 → feature unlock → TG10; the UI requires in-game confirmation and does not assume a fixed kingdom day. The advanced dataset includes 92 technologies / 1,010 levels; basic duration data is still under a partial timing audit.
- Pet advancement data covers 14 pets across Generations 1–7 (117 cumulative breakthrough milestone rows). Pet Food is stored as per-level costs and cumulative totals for all 14 pets. The planner subtracts cumulative food at the selected current and target levels, then adds Growth Manuals, Nutrient Potions, Promotion Medallions and event points for each 10-level breakthrough crossed. Curves are cross-checked against KingShot Toolkit, Kingshot Toolbox, Kingshot Optimizer and MinZap references. Random refinement is excluded; spot-check the in-game upgrade panel before large spends.

## Game-data references and limitations

- Governor Gear and Charm reference values: KingshotPro (CC BY 4.0), with event scoring cross-checked against KingShot Toolkit and Kingshot.net.
- Core building costs and construction times cover Town Center, Academy, Barracks, Infirmary, Storehouse, Embassy, Command Center, Stable and Range.
- Building and Truegold planners show all supported buildings together and calculate each selected building to its maximum; Save stores only the player-entered current levels. Truegold current progress accepts micro-stages such as TG7.2. Exact remaining micro-stage costs are calculated only where stage-level source rows exist (Stable, Range and War Academy); for buildings with aggregate tier totals, the partial current tier is flagged unavailable rather than split into invented values. Truegold planning covers Town Center, Embassy, Command Center, Barracks, Infirmary, Stable and Range; War Academy uses its own TG1–TG8 micro-stage table. Town Center TG1–TG8 includes resource, time and power totals. Embassy, Command Center and Barracks include TG1–TG10 resource/time data where published, with source gaps shown as unavailable. Infirmary and Storehouse stop at level 30 and have no Truegold stages. Stable and Range include full TG1–TG8 stage tables with resources, time and power. Other buildings and unsupported tiers are intentionally not fabricated.
- Building power is included for Town Center, Barracks, Infirmary, Storehouse, Embassy, Command Center, Stable and Range from published per-level tables; regular Academy power remains unavailable. Truegold power is included for Town Center, Stable, Range and War Academy; Embassy, Command Center, Infirmary and Barracks TG power remains unavailable.
- Governor Gear displays the six named pieces (Hood, Charmstone, Cloak, Breeches, Ring and Staff) with verified game-art icons, and uses named rarity tiers from Green through Red T6 ★★★ rather than generic step numbers. The current cost table contains 58 base rarity steps; the later five-part intermediate stages still need a complete verified cost table. Event-score values are from MinZap's community table; two source gaps remain explicitly flagged for in-game verification.
- Governor Charms show all 18 charm sockets across the six named gear pieces, with troop-specific in-game charm artwork. Each charm supports exact level and 1/5–4/5 sub-level selection from level 6 through 22. Independent bulk controls apply to one piece (3 charms), one troop type (6 charms), or all 18 charms; they do not change current levels.
- Hero roster now tracks all four skill levels per hero; hero gear slot order follows troop type. Hero Gear planner calculates Enhancement XP (0–200), Forgehammers, Mythic Gear, Mithril, stat estimates and supported event points. Total Hero Gear power gain is not yet integrated. HoG XP event points assume Enhancement XP Parts are used; merging spare gear may score differently.
- Pet Food level curves and breakthrough totals: [KingShot Toolkit pet tables](https://ks-toolkit.com/data/pets/), [Kingshot Toolbox pet references](https://kingshottoolbox.com/database/pets/), [Kingshot Optimizer Pets Database](https://kingshotoptimizer.com/database/pets/), and [MinZap Pets Advancement](https://minzap.com/kingshot/tools/pets). The dataset records source links and validation notes alongside the pet data.
- Game data can change after game updates. Important upgrades should be checked against the live in-game preview.

## Supabase and security

- Uses the existing Supabase project configured for this repository.
- Existing tables: `player_accounts`, `account_records`, `account_change_log`, `account_snapshots`, and `account_sync_runs`.
- Existing row-level security policies must remain enabled and owner-scoped. Do not weaken RLS or expose service-role credentials.
- The browser uses only the Supabase publishable key. Never put a service-role or secret key in frontend code or Git.
- No database reset, user-data seed, public sample account, or destructive migration is part of calculator work.

## Known module boundaries

- Formations Builder now saves account-scoped troop ratios, march size, purpose and notes; it validates that the three troop ratios total exactly 100%. It is a formation workspace, not yet a battle simulator.
- Mystic Trials Planner tracks completed and best stages for all six towers and includes an empirical split-testing log. It enumerates all 231 troop splits in 5% increments, validates stage IDs and nonnegative integer counts, and ranks only splits for which the player recorded actual in-game wins/losses at the selected stage. The displayed win rate is an observed sample, not a simulated or guaranteed probability. Hero-lineup battle simulation and stage look-ahead are not implemented.
- Resources and Upgrade Planner remain manual record trackers, not automated calculators.
- Workspace sync now uses Supabase Realtime for the signed-in user's account list and the active account's records, change log, snapshots, and sync history. Row-level security remains in force; clients invalidate and reload their own cached queries when permitted changes arrive. The Sync screen also provides a manual cloud refresh and connection status. This synchronizes saved workspace data across signed-in devices; it does not fetch or import live Kingshot game data. A verified game provider is still required for in-game synchronization.
- Hero Gear total power gain, exact per-slot Conquest stats, Governor Gear intermediate substep costs and set bonuses, random pet refinement outcomes, and some building Truegold power values remain unavailable or partial by source.
- Basic War Academy timing audit remains partial; advanced War Academy totals match the current community reference dataset but should be rechecked after game updates.
- Signup, password reset and password changes in the app enforce a 12-character minimum plus uppercase, lowercase, digit and allowed special character. Before accepting a new password, the browser computes its SHA-1 hash locally and queries the free Have I Been Pwned Pwned Passwords range API using only the first five hash characters (k-anonymity); the full password and full hash are never sent. The app fails closed if the exposure check is unavailable. This is a UI-level safeguard, not server-side enforcement: direct calls to Supabase Auth can bypass it. Supabase's native Leaked Password Protection remains disabled because the current organization is on the Free plan; Supabase documents the native feature as Pro and above. Upgrade to Pro and enable it under Authentication → Security and Protection for server-side enforcement. The sign-in flow remains compatible with existing passwords. Password reset email flow returns to the dedicated `/reset-password` route, which also works before a game account has been created. Add the deployed `/reset-password` URL to Supabase Auth's redirect allow-list. Two currently unused indexes are informational and have not been dropped.
- Google sign-in is intentionally hidden until the provider is enabled and configured; email/password sign-in remains available. The authenticated `delete-account` Edge Function is tracked in the repository, verifies the caller's JWT, and deletes only the caller after explicit confirmation.
- Mystic Trials starter ratios and schedules are community reference data, not an in-game guarantee. See Kingshot Optimizer and KingShot Toolkit before treating them as authoritative.

## Development

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Install dependencies with `npm install`.
4. Run `npm run dev`.
5. Run `npm test`, `npm run typecheck` and `npm run build` before deployment.

## Deployment

- GitHub Actions type-checks and builds the React app on pushes and pull requests to `Main`.
- GitHub Pages deployment is independent. Supabase Edge Function deployment runs only when the repository secret `SUPABASE_ACCESS_TOKEN` (or the legacy `LYNX_OPTIMIZER` secret) is configured.
- Keep the GitHub Pages source set to GitHub Actions and do not add a custom domain unless explicitly requested.
- Browser end-to-end testing is still required after production deployments.
