drop policy if exists "Owners create manual snapshots" on public.account_snapshots;

create policy "Owners create manual snapshots"
on public.account_snapshots
for insert
with check (
  source = 'manual'
  and exists (
    select 1
    from public.player_accounts a
    where a.id = account_snapshots.account_id
      and a.owner_id = (select auth.uid())
  )
);
