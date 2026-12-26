-- Exercise the deployed roles without leaving test users, privileges, or events behind.
begin;
do $$
begin
 if has_function_privilege('anon','public.safw_admin_summary()','execute')
    or has_function_privilege('anon','private.safw_summary()','execute')
    or has_table_privilege('authenticated','public.analytics_events','select')
    or has_column_privilege('authenticated','public.profiles','role','update')
    or has_table_privilege('authenticated','private.safw_activity','select') then
    raise exception 'Unexpected access to sensitive data';
 end if;
end
$$;
select set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
insert into auth.users(id) values(auth.uid());
set local role authenticated;
do $$
begin
  begin
    perform public.safw_admin_summary();
    raise exception 'Regular users must not read analytics';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.safw_record_activity('invalid');
    raise exception 'Unknown events must be rejected';
  exception when invalid_parameter_value then null;
  end;
end
$$;
reset role;
update public.profiles set role='admin' where id=auth.uid();
set local role authenticated;
do $$
begin
  begin
    perform public.safw_admin_summary();
    raise exception 'Unverified admins must not read analytics';
  exception when insufficient_privilege then null;
  end;
end
$$;
reset role;
update auth.users set email_confirmed_at=now() where id=auth.uid();
set local role authenticated;
do $$
declare
  snapshot jsonb := public.safw_admin_summary();
  updated jsonb;
begin
  perform public.safw_record_activity('quran_surah_opened');
  updated := public.safw_admin_summary();
  if jsonb_array_length(updated->'series') is distinct from 60
     or updated #>> '{series,59,date}' is distinct from ((now() at time zone 'UTC')::date)::text
     or updated #>> '{series,0,date}' is distinct from ((now() at time zone 'UTC')::date-59)::text
     or (updated #>> '{series,59,signed}')::bigint is distinct from (snapshot #>> '{series,59,signed}')::bigint+1
     or (updated #>> '{series,59,quran}')::bigint is distinct from (snapshot #>> '{series,59,quran}')::bigint+1
     or (updated #>> '{series,59,accounts}')::bigint is distinct from (updated #>> '{days,13,signups}')::bigint
     or exists (select from jsonb_array_elements(updated->'series') item
        where item - array['date','quran','hadith','duas','audio','searches','empty','signed','accounts'] <> '{}'::jsonb)
     or jsonb_array_length(updated->'days') is distinct from 14
     or jsonb_array_length(updated->'hours') is distinct from 24
     or (updated->>'signed_in')::bigint is distinct from (snapshot->>'signed_in')::bigint+1
     or updated ?| array['email','user_id','metadata','payload','question'] then
    raise exception 'Analytics summary contract failed';
  end if;
end
$$;
reset role;
update public.profiles set role='user' where id=auth.uid();
set local role authenticated;
do $$
begin
  begin
    perform public.safw_admin_summary();
    raise exception 'Revoked role must take effect immediately';
  exception when insufficient_privilege then null;
  end;
end
$$;
rollback;
select 'All Safw analytics role tests passed' as result;
