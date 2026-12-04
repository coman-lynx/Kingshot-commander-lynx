CREATE OR REPLACE FUNCTION public.log_record_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    insert into public.account_change_log(account_id, category, description, action, old_data, new_data)
    values (new.account_id, new.category, 'Created: ' || new.record_name, 'create', null, to_jsonb(new));
  elsif tg_op = 'UPDATE' then
    if to_jsonb(new) - 'updated_at' is distinct from to_jsonb(old) - 'updated_at' then
      insert into public.account_change_log(account_id, category, description, action, old_data, new_data)
      values (new.account_id, new.category, 'Updated: ' || new.record_name, 'update', to_jsonb(old), to_jsonb(new));
    end if;
  elsif tg_op = 'DELETE' then
    if exists (select 1 from public.player_accounts where id = old.account_id) then
      insert into public.account_change_log(account_id, category, description, action, old_data, new_data)
      values (old.account_id, old.category, 'Deleted: ' || old.record_name, 'delete', to_jsonb(old), null);
    end if;
  end if;
  return null;
end
$function$;

REVOKE ALL ON FUNCTION public.log_record_change() FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS "Owners manage account history" ON public.account_change_log;

CREATE POLICY "Owners read account history"
ON public.account_change_log
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.player_accounts a
    WHERE a.id = account_change_log.account_id
      AND a.owner_id = (SELECT auth.uid())
  )
);
