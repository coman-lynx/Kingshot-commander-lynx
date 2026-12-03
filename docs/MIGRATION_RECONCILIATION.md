# Supabase migration reconciliation

Last checked: 2026-12-03  
Project: `eqsfjshkljvmlcvnwgco`

## Live migration history

The remote Supabase project reports these 15 applied migration versions:

| Version | Name | SQL file in repository |
|---|---|---|
| 20261122100507 | initial_kingshot_command_center_schema | Missing |
| 20261122103409 | account_sync_foundation | Missing |
| 20261124114333 | lynx_hardening | Missing |
| 20261126094422 | lynx_function_search_path | Missing |
| 20261126155411 | complete_upgrade_plan | Missing |
| 20261126215124 | execute_upgrade_plan | Missing |
| 20261126215724 | masters_category_and_fields | Missing |
| 20261127072447 | buffs_category_and_owned_field | Missing |
| 20261129114557 | daily_snapshots_function_and_cron | Missing |
| 20261202124011 | create_kingshot_game_reference_catalog | Missing |
| 20261202150035 | optimize_account_snapshots_insert_rls | Tracked |
| 20261202150118 | allow_hero_shards_account_records | Tracked |
| 20261203003224 | account_records_unique_name_per_account_category | Tracked |
| 20261203094854 | enable_workspace_realtime | Tracked |
| 20261203112953 | allow_provider_sync_record_categories | Tracked |

The two newest tracked filenames were corrected to match the exact remote migration versions. This is a filename-only repository correction; the SQL bodies were preserved byte-for-byte. No production migration was run.

## Recovery status

Ten historical SQL files are not present in the current repository tree or the inspected Git history for `supabase/migrations`. Their names in the remote migration ledger are known, but their original SQL bodies have not yet been recovered. Do not recreate them from names, and do not run `db reset`, `db push`, or `migration repair` against production while this gap remains.

## Safe recovery procedure

1. Preserve a database export outside the repository before any schema reconciliation.
2. Recover the original SQL from an older local checkout, a developer machine, exported SQL editor history, or another verified archive.
3. Compare every recovered file against the live schema and the migration ledger. Keep exact original version prefixes.
4. For any unrecoverable history, create a reviewed baseline of the current schema using the documented Supabase workflow. Review the generated SQL carefully; a baseline is not a substitute for pretending the historical changes are known.
5. Test a fresh local database rebuild from the recovered/baselined migration chain before enabling schema deployment in CI.

Reference: [Supabase local development workflow](https://supabase.com/docs/guides/local-development/cli-workflows).
