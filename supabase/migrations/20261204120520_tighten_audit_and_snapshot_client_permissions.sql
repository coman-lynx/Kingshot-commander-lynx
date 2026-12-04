REVOKE INSERT, UPDATE, DELETE ON TABLE public.account_change_log FROM anon, authenticated;

DROP POLICY IF EXISTS "Owners create manual snapshots" ON public.account_snapshots;

CREATE POLICY "Owners create manual snapshots"
ON public.account_snapshots
FOR INSERT
TO authenticated
WITH CHECK (
  source = 'manual'
  AND EXISTS (
    SELECT 1
    FROM public.player_accounts a
    WHERE a.id = account_snapshots.account_id
      AND a.owner_id = (SELECT auth.uid())
  )
);
