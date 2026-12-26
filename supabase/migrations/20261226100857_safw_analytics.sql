begin;
-- Only collect hourly totals. No query strings, private content or user identifiers.
create table private.safw_activity (
  hour_utc timestamptz not null,
  action text not null check(action in ('hadith_opened','quran_surah_opened','audio_played','dua_opened','hadith_search_hit','hadith_search_empty')),
  signed_in boolean not null,
  hits bigint not null default 1 check(hits > 0),
  primary key(hour_utc,action,signed_in)
);
alter table private.safw_activity enable row level security;
revoke all on private.safw_activity from public, anon, authenticated;
insert into private.safw_activity(hour_utc,action,signed_in,hits)
select date_trunc('hour',created_at,'UTC'),event_type,user_id is not null,count(*)
from public.analytics_events where event_type in ('hadith_opened','quran_surah_opened','audio_played','dua_opened')
group by 1,2,3;
-- Retire row-level analytics access and client writes, preserving existing records.
drop policy if exists admin_events on public.analytics_events;
drop policy if exists record_event on public.analytics_events;
revoke insert(user_id,session_id,event_type,feature,metadata) on public.analytics_events from public,anon,authenticated;
revoke all on public.analytics_events from public,anon,authenticated;

create function private.safw_count(action_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if action_name is null or action_name not in
    ('hadith_opened','quran_surah_opened','audio_played','dua_opened','hadith_search_hit','hadith_search_empty')
  then raise exception 'Unknown event' using errcode = '22023'; end if;
  insert into private.safw_activity as counters(hour_utc,action,signed_in)
  values(date_trunc('hour',now(),'UTC'),action_name,auth.uid() is not null)
  on conflict(hour_utc,action,signed_in) do update set hits=counters.hits+1;
end
$$;
create function public.safw_record_activity(action_name text) returns void
language sql security invoker set search_path = '' as $$
  select private.safw_count(action_name)
$$;
revoke execute on function private.safw_count(text), public.safw_record_activity(text) from public,anon,authenticated;
grant execute on function private.safw_count(text), public.safw_record_activity(text) to anon,authenticated;

create function private.safw_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  start_day timestamptz := (today-13)::timestamp at time zone 'UTC';
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and p.role='admin' and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
  ) then raise exception 'Access denied' using errcode='42501'; end if;

  return jsonb_build_object(
    'accounts',(select count(*) from auth.users where email_confirmed_at is not null and deleted_at is null),
    'bookmarks',(select count(*) from public.bookmarks),
    'saved',coalesce((select jsonb_object_agg(kind,n) from
        (select kind,count(*) n from public.bookmarks group by kind) b),'{}'::jsonb),
    'events',coalesce((select jsonb_object_agg(action,n) from
        (select action,sum(hits) n from private.safw_activity where hour_utc>=start_day group by action) a),'{}'::jsonb),
    'signed_in',(select coalesce(sum(hits),0) from private.safw_activity where signed_in and hour_utc>=start_day),
    'days',(select jsonb_agg(jsonb_build_object('day',today-i,'events',coalesce(e.hits,0),'signups',coalesce(s.n,0)) order by i desc)
      from generate_series(0,13) i
      left join (select (hour_utc at time zone 'UTC')::date d,sum(hits) hits
        from private.safw_activity where hour_utc>=start_day group by 1) e on e.d=today-i
      left join (select (email_confirmed_at at time zone 'UTC')::date d,count(*) n
        from auth.users where email_confirmed_at>=start_day and deleted_at is null group by 1) s on s.d=today-i),
    'hours',(select jsonb_agg(jsonb_build_object('hour',i,'events',coalesce(e.hits,0)) order by i)
      from generate_series(0,23) i
      left join (select extract(hour from hour_utc at time zone 'UTC') h,sum(hits) hits
        from private.safw_activity where hour_utc>=start_day group by 1) e on e.h=i)
  );
end
$$;
create function public.safw_admin_summary() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select private.safw_summary()
$$;
revoke execute on function private.safw_summary(), public.safw_admin_summary() from public,anon,authenticated;
grant execute on function private.safw_summary(), public.safw_admin_summary() to authenticated;
commit;
