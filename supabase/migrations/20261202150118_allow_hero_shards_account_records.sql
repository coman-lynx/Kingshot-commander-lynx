alter table public.account_records
  drop constraint if exists account_records_category_check;

alter table public.account_records
  add constraint account_records_category_check
  check (
    category = any (array[
      'heroes'::text,
      'hero_gear'::text,
      'hero_shards'::text,
      'pets'::text,
      'governor_gear'::text,
      'charms'::text,
      'buildings'::text,
      'research'::text,
      'troops'::text,
      'resources'::text,
      'mystery_trials'::text,
      'formations'::text,
      'upgrades'::text,
      'sources'::text,
      'masters'::text,
      'buffs'::text
    ])
  );
