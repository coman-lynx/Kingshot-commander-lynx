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
5. Secondary cross-checks:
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

## App gaps observed at review

- `/research` now uses a unified data-driven research planner for Academy, War Academy, Advanced Truegold and Alliance. It calculates per-level costs, time, power, speed-adjusted time, inventory shortages and saves per-account plans. Academy data currently contains only two seed technologies / six levels; the remaining complete datasets still need import.
- `/resources` is a SimpleTrackerPage.
- `/mystery-trials` is a SimpleTrackerPage, not a team optimizer.
- `/upgrade-planner` is a SimpleTrackerPage.
- `/pet-planner` now calculates Generation 1–7 breakthrough materials and event points using cumulative milestone differences, compares inventory, and saves per-account plans. Per-level food XP and random refinement remain pending. `/pets` continues to track owned pet level/skill.
- `/hero-shards` now calculates 30 star tiers, recruitment, hero-specific/universal shard shortages and Grow Your Heroes points. Skill-book calculator remains incomplete.
- Troop training exists; multi-mode train/promote/speedup and event score coverage need validation.
- Hero Gear planner now reads enhancement XP, mastery, imbuement and widget costs from the shared Supabase reference tables. It shows sourced percentage previews only for Purple, Gold and Red; flat per-slot Conquest stats/power and unsupported lower-rarity percentages remain unavailable.
- Governor gear and charms calculators exist; validate every source value, fractional step, event rate and set-bonus boundary.

## Release blockers

1. Test signup, sign-in, OAuth redirect, session restore and sign-out on web and mobile.
2. Verify strict cross-user isolation and active-account switching for every saved category.
3. Verify every calculator with known in-game examples and source fixtures.
4. Test save/reload, browser refresh, second device, export/import, snapshots and restore.
5. Test mobile layouts, RTL/LTR, accessibility and error states.
6. Resolve leaked-password protection warning after reviewing signup/password-change impact.
7. Review the account_snapshots RLS initplan performance warning without changing ownership semantics.
8. Verify the GitHub Pages deployment and the separate Supabase Edge Function deployment are both current.

## Data safety

- Keep global game reference data separate from player-specific `account_records`.
- Do not seed any player's name, kingdom, power, heroes, gear or resources into public defaults.
- Never drop/reset production tables or weaken existing ownership RLS.
- Record source URL, retrieval date, source version, confidence and change notes for every dataset.
