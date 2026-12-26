begin;
create or replace function private.safw_summary() returns jsonb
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
    -- A single authorized snapshot covers the current and prior 30-day ranges.
    -- Keep the original keys until all older clients have refreshed.
    'series',(
      with daily as (
        select (hour_utc at time zone 'UTC')::date as d,
          sum(hits) filter (where action='quran_surah_opened') as quran,
          sum(hits) filter (where action='hadith_opened') as hadith,
          sum(hits) filter (where action='dua_opened') as duas,
          sum(hits) filter (where action='audio_played') as audio,
          sum(hits) filter (where action in ('hadith_search_hit','hadith_search_empty')) as searches,
          sum(hits) filter (where action='hadith_search_empty') as empty,
          sum(hits) filter (where signed_in) as signed
        from private.safw_activity
        where hour_utc >= (today-59)::timestamp at time zone 'UTC' and hour_utc<=now()
        group by 1
      ), confirmed as (
        select (email_confirmed_at at time zone 'UTC')::date as d, count(*) as accounts
        from auth.users
        where email_confirmed_at >= (today-59)::timestamp at time zone 'UTC'
          and email_confirmed_at<=now() and deleted_at is null
        group by 1
      )
      select jsonb_agg(jsonb_build_object(
        'date',today-i, 'quran',coalesce(a.quran,0), 'hadith',coalesce(a.hadith,0),
        'duas',coalesce(a.duas,0), 'audio',coalesce(a.audio,0), 'searches',coalesce(a.searches,0),
        'empty',coalesce(a.empty,0), 'signed',coalesce(a.signed,0), 'accounts',coalesce(c.accounts,0)
      ) order by i desc) from generate_series(0,59) i
      left join daily a on a.d=today-i left join confirmed c on c.d=today-i
    ),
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
revoke execute on function private.safw_summary(), public.safw_admin_summary() from public,anon;
grant execute on function private.safw_summary(), public.safw_admin_summary() to authenticated;
commit;
