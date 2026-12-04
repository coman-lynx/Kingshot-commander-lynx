create table if not exists public.external_oauth_connections (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 account_id uuid not null references public.player_accounts(id) on delete cascade,
 provider text not null check(provider='kingshotcommand'), provider_subject text, scopes text[] not null default '{}',
 token_secret_id uuid references vault.secrets(id) on delete set null, connected_at timestamptz not null default now(),
 last_synced_at timestamptz, updated_at timestamptz not null default now(), unique(account_id,provider)
);
alter table public.external_oauth_connections enable row level security;
drop policy if exists "Owners can read own external connections" on public.external_oauth_connections;
create policy "Owners can read own external connections" on public.external_oauth_connections for select to authenticated using(owner_id=(select auth.uid()));
revoke insert,update,delete on public.external_oauth_connections from anon,authenticated;
grant select on public.external_oauth_connections to authenticated; grant all on public.external_oauth_connections to service_role;
create table if not exists public.oauth_pending_authorizations (
 state_hash text primary key, owner_id uuid not null references auth.users(id) on delete cascade,
 account_id uuid not null references public.player_accounts(id) on delete cascade,
 provider text not null check(provider='kingshotcommand'), client_id text not null, redirect_uri text not null,
 expires_at timestamptz not null, created_at timestamptz not null default now()
);
alter table public.oauth_pending_authorizations enable row level security;
revoke all on public.oauth_pending_authorizations from anon,authenticated; grant all on public.oauth_pending_authorizations to service_role;
create or replace function public.store_kingshotcommand_tokens(p_owner_id uuid,p_account_id uuid,p_tokens jsonb,p_provider_subject text,p_scopes text[]) returns uuid
language plpgsql security definer set search_path=public,vault,pg_temp as $$
declare v_secret_id uuid; v_connection_id uuid;
begin
 if not exists(select 1 from public.player_accounts where id=p_account_id and owner_id=p_owner_id) then raise exception 'account_not_owned'; end if;
 select token_secret_id into v_secret_id from public.external_oauth_connections where account_id=p_account_id and provider='kingshotcommand' for update;
 if v_secret_id is null then v_secret_id:=vault.create_secret(p_tokens::text,'KingshotCommand OAuth '||p_account_id::text,'Per-user read-only OAuth tokens');
 else perform vault.update_secret(v_secret_id,p_tokens::text,'KingshotCommand OAuth '||p_account_id::text,'Per-user read-only OAuth tokens'); end if;
 insert into public.external_oauth_connections(owner_id,account_id,provider,provider_subject,scopes,token_secret_id)
 values(p_owner_id,p_account_id,'kingshotcommand',p_provider_subject,coalesce(p_scopes,'{}'),v_secret_id)
 on conflict(account_id,provider) do update set owner_id=excluded.owner_id,provider_subject=excluded.provider_subject,scopes=excluded.scopes,token_secret_id=excluded.token_secret_id,updated_at=now()
 returning id into v_connection_id; return v_connection_id;
end $$;
create or replace function public.get_kingshotcommand_tokens(p_owner_id uuid,p_account_id uuid) returns jsonb
language plpgsql security definer set search_path=public,vault,pg_temp as $$
declare v_secret_id uuid; v_secret text;
begin
 select token_secret_id into v_secret_id from public.external_oauth_connections where owner_id=p_owner_id and account_id=p_account_id and provider='kingshotcommand';
 if v_secret_id is null then return null; end if;
 select decrypted_secret into v_secret from vault.decrypted_secrets where id=v_secret_id;
 if v_secret is null then return null; end if; return v_secret::jsonb;
end $$;
create or replace function public.delete_kingshotcommand_connection(p_owner_id uuid,p_account_id uuid) returns boolean
language plpgsql security definer set search_path=public,vault,pg_temp as $$
declare v_secret_id uuid;
begin
 select token_secret_id into v_secret_id from public.external_oauth_connections where owner_id=p_owner_id and account_id=p_account_id and provider='kingshotcommand';
 delete from public.external_oauth_connections where owner_id=p_owner_id and account_id=p_account_id and provider='kingshotcommand';
 if v_secret_id is not null then delete from vault.secrets where id=v_secret_id; end if; return true;
end $$;
revoke all on function public.store_kingshotcommand_tokens(uuid,uuid,jsonb,text,text[]) from public,anon,authenticated;
revoke all on function public.get_kingshotcommand_tokens(uuid,uuid) from public,anon,authenticated;
revoke all on function public.delete_kingshotcommand_connection(uuid,uuid) from public,anon,authenticated;
grant execute on function public.store_kingshotcommand_tokens(uuid,uuid,jsonb,text,text[]) to service_role;
grant execute on function public.get_kingshotcommand_tokens(uuid,uuid) to service_role;
insert into public.game_reference_sources(source_key,source_name,base_url,source_type,authority_rank,notes,is_active)
values('kingshotpro','KingshotPro','https://kingshotpro.com/data/','community_database',2,'Open CC-BY-4.0 JSON datasets. Attribute KingshotPro (kingshotpro.com); retain provenance, dates and unverified flags. Independent community source, not affiliated with Century Games.',true)
on conflict(source_key) do update set source_name=excluded.source_name,base_url=excluded.base_url,source_type=excluded.source_type,authority_rank=excluded.authority_rank,notes=excluded.notes,is_active=true;