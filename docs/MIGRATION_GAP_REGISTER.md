# Supabase migration gap register

The live Supabase project has 15 migration versions recorded. At the time this register was prepared, only five corresponding SQL migration files were present in supabase/migrations/ on the repository's Main branch. The ten filenames below are recorded as missing from the repository.

**Do not recreate these files from their names, guess their SQL, or replay them against production.** Recover the exact original SQL from a trusted source (such as the original developer workspace or a verified backup) before restoring migration history to source control.

## Missing historical files

- 20261122100507_initial_kingshot_command_center_schema.sql
- 20261122103409_account_sync_foundation.sql
- 20261124114333_lynx_hardening.sql
- 20261126094422_lynx_function_search_path.sql
- 20261126155411_complete_upgrade_plan.sql
- 20261126215124_execute_upgrade_plan.sql
- 20261126215724_masters_category_and_fields.sql
- 20261127072447_buffs_category_and_owned_field.sql
- 20261129114557_daily_snapshots_function_and_cron.sql
- 20261202124011_create_kingshot_game_reference_catalog.sql

## Verified files already tracked

These five files were present in supabase/migrations/ and are not repeated here:

- 20261202150035_optimize_account_snapshots_insert_rls.sql
- 20261202150118_allow_hero_shards_account_records.sql
- 20261203003224_account_records_unique_name_per_account_category.sql
- 20261203094854_enable_workspace_realtime.sql
- 20261203112953_allow_provider_sync_record_categories.sql

## Safe reconciliation process

1. Recover each original SQL file and verify its contents against the live schema/history and a trusted source.
2. Review the exact diff; do not assume a filename proves what SQL ran.
3. Commit recovered historical files without executing them again.
4. Compare repository migration history with the project's recorded migration versions before any future migration/deployment operation.
5. Keep a verified database backup and a tested recovery procedure before making production schema changes.
