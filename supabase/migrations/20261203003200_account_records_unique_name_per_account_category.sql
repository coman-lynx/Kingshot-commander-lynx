create unique index if not exists account_records_account_category_record_name_uidx
  on public.account_records (account_id, category, record_name);
