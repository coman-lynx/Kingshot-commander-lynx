# Kingshot Game Data Master Index

Last reviewed: 2026-12-02  
Project: Kingshot Lynx Command Center  
Supabase project: `eqsfjshkljvmlcvnwgco`  
Reference notebook: [Kingshot Master Game Data & Calculator Reference](https://supabase.com/dashboard/project/eqsfjshkljvmlcvnwgco/explorer/notebook/4743160a-5ae0-4c86-aa3c-6748eda29386)

## Source priority

1. **Official game / Century Games Help Center** — game rules and system behavior. The game client is the final authority for live numeric values.
   - https://centurygames.helpshift.com/hc/en/140-kingshot/
2. **Kingshot Optimizer** — primary community dataset source. Its database hub says it publishes the data used by its tools, validates values against the mobile game, and updates when game data changes.
   - https://kingshotoptimizer.com/database/
   - https://kingshotoptimizer.com/calculators/how-it-works/
   - https://kingshotoptimizer.com/data/academy-research/
   - https://kingshotoptimizer.com/data/war-academy-research
   - https://kingshotoptimizer.com/data/advanced-truegold-research/
   - https://kingshotoptimizer.com/governor-gear/references/
   - https://kingshotoptimizer.com/charms/references/
   - https://kingshotoptimizer.com/database/pets/
   - https://kingshotoptimizer.com/calculators/buildings/
3. **Kingshot.net** — independent calculator and database cross-check.
   - https://kingshot.net/database
   - https://kingshot.net/calculators
   - https://kingshot.net/database/truegold-requirements
   - https://kingshot.net/database/advanced-truegold-research
4. **KingShot Toolkit** — broad data catalogue and cross-check.
   - https://ks-toolkit.com/data/
   - https://ks-toolkit.com/data/research/
   - https://ks-toolkit.com/data/buildings/
   - https://ks-toolkit.com/data/pets/
   - https://ks-toolkit.com/data/gear/
   - https://ks-toolkit.com/data/systems/
5. **Kingshot Toolbox** — per-level building tables, including five-step Truegold / Tempered Truegold rows; its page explicitly marks TG8-1 and later rows as theoretical where not released.
   - https://kingshottoolbox.com/truegold_calc
   - https://kingshottoolbox.com/database/buildings/town-center
   - https://kingshottoolbox.com/database/buildings/command-center
   - https://kingshottoolbox.com/database/buildings/stable
   - https://kingshottoolbox.com/database/buildings/war-academy
   - https://kingshottoolbox.com/database/buildings/infirmary
6. Secondary cross-checks:
   - https://kingshotlab.com/database
   - https://www.kingshotapp.com/calculator

## Data already persisted in Supabase

Two shared, read-only reference catalog tables were added without modifying player-data tables or weakening their RLS:

- `public.game_reference_sources`: source name, URL, source type, authority rank and notes.
- `public.game_reference_datasets`: domain, source, dataset URL, status, confidence, record count, JSON payload and verification timestamps.

Both tables have RLS enabled and SELECT-only policies for `anon` and `authenticated`; no client write policies are provided. Only trusted administrative/database workflows should write shared game data.

Imported from the current app's calculator constants and source-checked game reference tables:
- `hero_shards`: 30 star-up tiers, rarity-neutral star costs, recruit costs for Amadeus/Chenko, universal shard restrictions for Amadeus/Helga, and Grow Your Heroes points per rarity. Status **partial / cross-checked**; event rates are community-sourced and should be confirmed against the live event.
- `hero_gear_xp`: 201 per-level XP entries, six rarity caps, gear merge XP values and sourced stat percentage formulas for Purple, Gold and Red. Status **partial / cross-checked** because exact Grey/Green/Blue percentages and flat Conquest/power tables are not yet available.
- `hero_gear_mastery`: 20 mastery levels, incremental Forgehammer/Mythic Gear costs, initial ascension, five Red imbuement checkpoints and 10 exclusive-weapon widget costs. Status **verified / cross-checked**.
- `governor_gear`: 58 base tier rows expanded into 186 calculator steps, including Red T6 3-star and the app's five-part progression interpolation. Status remains **partial / cross-checked** because interpolated fractional stage costs and stats still need direct in-game validation.
- `governor_charms`: 22 base levels expanded into 90 calculator steps for the existing planner. Status remains **partial / cross-checked** because intermediate fractional steps are derived by equal division and need in-game validation.
- `pets`: 14 pets across Generations 1–7 with 117 cumulative breakthrough milestone rows with Pet Food, Growth Manuals, Nutrient Potions, Promotion Medallions and SG/KvK/Brawl event points. Status remains **partial / cross-checked**; per-level food XP and random refinement are not included; the milestone costs are cross-checked.

The source registry currently contains 6 sources and 24 dataset domains. The other 22 datasets are catalogued but not yet imported as complete per-level payloads.

## Dataset coverage required

- Heroes: generations, rarity, troop type, stats, skills, exclusive weapons/widgets and unlock windows.
- Hero gear: White/Green/Blue/Purple/Gold/Red rarity; all four slots; XP, enhancement, mastery, forgehammers, Mythic Gear, Mithril, imbuement, stat and power tables.
- Governor gear: six slots; all quality/tier/star stages through Red T6; five substeps where applicable; Satin, Gilded Threads, Artisan's Vision; per-piece stats, 3-piece defense and 6-piece attack bonuses.
- Governor charms: 18 slots, levels 1–22, Charm Guides/Designs, stat bonuses and event rates.
- Buildings: every normal level, prerequisite, cost, time, power, Truegold and Tempered Truegold stage.
- Ordinary Academy research: out of scope by user decision; no further import planned.
- War Academy basic research: 30 technologies / 264 levels across Infantry, Cavalry and Archer trees, Truegold Dust and resource costs, time, power and T11 gates.
- Advanced War Academy (Advanced Truegold): 92 technologies / 1,010 levels; aggregate totals are catalogued, but per-level costs are not yet imported. Feature rollout is TG8 → Advanced Truegold Research → TG10. Individual technology TG gates and prerequisites are separate; UI requires in-game confirmation and must not assume a fixed kingdom-age day.
- Alliance research: out of scope by user decision; no further import planned.
- Troops: training, promotion, speedup budgeting, resources, time, power, tier unlocks and event points.
- Pets: all generations, level caps, food, manuals, potions, medallions, refinement and event points.
- Hero shards, skills and widgets: star-up costs, generic/specific shards, skill books, generation widgets and event points.
- Events: localized names, stages, per-task rates, caps, multipliers, milestones, rewards and timing.
- Combat: march formations, troop splits, march capacity, rally/garrison, Bear Hunt, Vikings and Mystic Trials.
- Progression: VIP, transfer passes, kingdom unlock timelines, Truegold refining, shop exchange rates, buffs and speed modifiers.

## Calculator release requirements

Every calculator must provide:
- Current and target level/state.
- Prerequisite and unlock warnings.
- Itemized and aggregate costs.
- Base and modified time.
- Construction/research/training speed and cost modifiers.
- Stat/power gain where data exists.
- Per-event points from a central versioned event-rate source.
- Inventory owned, shortage and remaining stock.
- Save/restore per active player account and safe account switching.
- Clear data provenance and a visible provisional/unverified marker.

Unknown data must be labelled unavailable or provisional, never guessed. Do not copy third-party proprietary code; independently implement using verified game facts and formulas.

## Current app coverage and known gaps

- `/research` is a data-driven War Academy planner using bundled JSON assets, not the Supabase shared reference catalog. Basic War Academy contains 30 technologies / 264 levels; Advanced Truegold contains 92 technologies / 1,010 levels. It saves per-account current/target levels, research speed and inventory. The basic timing audit is still partial; advanced access requires TG8 and explicit in-game unlock confirmation.
- `/mystery-trials` tracks all six tower progress values and records observed troop-split outcomes. It enumerates 231 possible 5% splits and ranks only splits with actual saved outcomes for the selected tower/stage. It does not simulate battles, predict wins, or recommend hero lineups. The static tower notes and starter ratios are community references, not guarantees.
- `/formations` saves attack/defense/rally/custom troop ratios and optional march size. It validates ratios total 100%; it is not a battle simulator.
- `/resources` and `/upgrade-planner` are manual record trackers, not automated inventory or upgrade calculators.
- `/pet-planner` reads the shared Supabase pet dataset (14 pets, Generations 1–7, 117 cumulative breakthrough milestones). Arabic pet names and skill names/effects are now included, and current/target pet level is tracked separately from the Advanced milestone. It calculates milestone material differences and event points and saves per-account plans. Per-level Pet Food XP and random refinement remain excluded.
- `/hero-shards` calculates 30 star tiers, recruitment exceptions, universal-shard exceptions and community-sourced event scoring. Skill-book progression is not implemented.
- Hero Gear covers enhancement XP, mastery, imbuement and exclusive-weapon widget costs. Exact flat per-slot Conquest stats/power and lower-rarity stat formulas remain unavailable.
- Governor Gear and Charms calculators are present, but intermediate fractional progression costs/stats and some set-bonus boundaries remain provisional pending direct in-game verification.
- The building calculator now shows all 10 building cards together; each has its own saved current/target level plan. Normal levels are followed by individually selectable `30.1`–`30.4`, `TG1`, then `TG1.1`–`TG1.4`, `TG2`, continuing through TG8. It loads the shared Supabase `buildings` and `truegold_buildings` datasets, with bundled fallback data. TG1–TG5 stage Truegold is evenly split across the five equal-cost upgrades; TG6–TG8 uses the source-confirmed four-stage plus final-stage split for Truegold/Tempered Truegold. Per-stage resource/time costs use the five equal upgrade steps; Stable/Range and War Academy use their imported stage rows. Saul is selected by skill level (3% resource reduction per level); the player's in-game construction speed is entered manually; Ground Works (+10%), Chief Minister (+10%) and Double Time (−20% base time) are separate toggles. Saul does not reduce Truegold or build time. Missing level-30 resource rows and unavailable resource/time/power values remain explicitly unavailable and are never treated as zero. Sources include Kingshot.net building and Truegold stage tables and Kingshot Toolbox per-level building tables; datasets remain partial/provisional pending in-game verification.
- Live game sync is not connected. The Sync page is an honest status/history surface; player data is entered manually.
- The shared Supabase reference catalog currently has 24 domains: 1 verified, 3 catalogued, 8 partial and 12 pending import. Several catalogue entries are roadmap placeholders rather than calculator-ready datasets.

## Release blockers and operational follow-up

1. Test signup, sign-in, password reset, email confirmation, OAuth redirect, session restore and sign-out on web and mobile. Google OAuth provider configuration still requires verification.
2. Verify strict cross-user isolation and active-account switching for every saved category with two dedicated test users.
3. Verify every calculator against known in-game examples and source fixtures, especially partial building/Truegold, Governor Gear, Charms and War Academy timing data.
4. Test save/reload, browser refresh, second device, export/import, snapshots and restore.
5. Test mobile layouts, RTL/LTR, accessibility, keyboard navigation and error states.
6. Enable Supabase Leaked Password Protection after reviewing signup/password-change impact.
7. Test the account deletion flow with a dedicated test account before production use.
8. Verify both GitHub Pages and Supabase Edge Function deployments after each release. Review the active legacy `command-center-next` and public `html-test` functions for retirement; do not remove them until their use is confirmed.
9. Add browser end-to-end tests; CI currently type-checks/builds but does not replace authenticated browser testing.

## Supabase security review

- All 7 public tables currently have RLS enabled and at least one policy. The account ownership model must remain unchanged.
- Current Supabase issues report Leaked Password Protection disabled (warning) and 2 unused indexes (informational). Do not drop the indexes without workload evidence.
- The earlier `account_snapshots` RLS initplan warning is no longer present in the current project issue report.
- Public Edge Functions `command-center-web` (static assets) and `html-test` are configured without JWT verification; the authenticated API and account deletion functions require JWT. Review the test endpoint before production cleanup.

## Data safety

- Keep global game reference data separate from player-specific `account_records`.
- Do not seed any player's name, kingdom, power, heroes, gear or resources into public defaults.
- Never drop/reset production tables or weaken existing ownership RLS.
- Record source URL, retrieval date, source version, confidence and change notes for every dataset.
