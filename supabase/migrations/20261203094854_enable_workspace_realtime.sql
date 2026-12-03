alter publication supabase_realtime
  add table
    public.player_accounts,
    public.account_records,
    public.account_change_log,
    public.account_snapshots,
    public.account_sync_runs;
