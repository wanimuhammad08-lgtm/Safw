begin;
create schema if not exists private;
create function private.safw_owner() returns text language sql stable security invoker set search_path = '' as $$
  select case
    when auth.uid() is not null then 'account:' || auth.uid()::text
    when k ~ '^[0-9a-f]{64}$' then 'guest:' || encode(sha256(convert_to(k, 'UTF8')), 'hex')
  end from (select current_setting('request.headers',true)::json ->> 'x-history-key' as k) h
$$;
grant usage on schema private to anon, authenticated;
grant execute on function private.safw_owner() to anon, authenticated;
create table public.safw_items (
  owner text not null,
  kind text not null check (kind in ('answer','note','place')),
  ref text not null check (length(ref) between 1 and 32),
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=524288),
  revision text,
  primary key(owner,kind,ref),
  check (case kind
    when 'note' then ref ~ '^[1-9][0-9]{0,2}:[1-9][0-9]{0,2}$' and revision ~ '^[0-9a-f]{32}$' and payload ?& array['key','revision','updated','text'] and payload->>'key'=ref and payload->>'revision'=revision
    when 'place' then ref in ('1','2','3') and payload ? 'key'
    when 'answer' then ref ~ '^[0-9a-f]{24}$' and payload ?& array['id','question','answer','explanation','created_at']
    else false end)
);
alter table public.safw_items enable row level security;
create policy own_items on public.safw_items for all to anon, authenticated using (owner=(select private.safw_owner())) with check (owner=(select private.safw_owner()));
grant select,insert,update,delete on public.safw_items to anon, authenticated;
create table public.bookmarks (
  user_id uuid references auth.users(id) on delete cascade,
  kind text check (kind in ('ayahs','hadiths','duas','answers')),
  item_id text check (length(item_id) between 1 and 512),
  item_data jsonb not null check (octet_length(item_data::text)<=524288),
  last_synced_at timestamptz not null default now(),
  primary key(user_id,kind,item_id)
);
alter table public.bookmarks enable row level security;
create policy own_bookmarks on public.bookmarks for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
grant select,insert,update,delete on public.bookmarks to authenticated;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('admin','user'))
);
alter table public.profiles enable row level security;
create policy own_profile on public.profiles for select to authenticated using (id=(select auth.uid()));
grant select on public.profiles to authenticated;
create function private.safw_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id) values(new.id);
  return new;
end
$$;
revoke execute on function private.safw_profile() from public, anon, authenticated;
create trigger safw_new_account after insert on auth.users for each row execute function private.safw_profile();
create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,
  session_id uuid not null,
  event_type text not null check (length(event_type)<=80),
  feature text check (length(feature)<=80),
  metadata jsonb check (octet_length(metadata::text)<=4096)
);
create index safw_events_user on public.analytics_events(user_id);
alter table public.analytics_events enable row level security;
create policy record_event on public.analytics_events for insert to anon, authenticated with check (user_id is not distinct from (select auth.uid()));
create policy admin_events on public.analytics_events for select to authenticated using (exists(select 1 from public.profiles where id=(select auth.uid()) and role='admin'));
grant insert(user_id,session_id,event_type,feature,metadata) on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;
commit;
