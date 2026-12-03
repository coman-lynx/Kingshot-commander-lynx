alter table public.account_records
  drop constraint if exists account_records_category_check;

alter table public.account_records
  add constraint account_records_category_check
  check (category = any (array[
    'heroes','hero_gear','hero_shards','pets','governor_gear','charms','buildings',
    'research','troops','resources','mystery_trials','formations','upgrades','sources',
    'masters','buffs','game_sync','provider_heroes'
  ]::text[]));
