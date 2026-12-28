begin;
-- Older clients rebuild the day without its offsets. Preserve prior per-device
-- exclusions on the same day, without changing the goal, place or raw counters.
create function public.keep_reading_adjustments() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  prior jsonb;
  incoming jsonb;
  idx integer;
  merged jsonb;
  seconds numeric;
begin
  if new.activity->'clearedAt' is distinct from old.activity->'clearedAt' then
    return new;
  end if;
  for prior in select value from jsonb_array_elements(old.activity->'days')
    where value ? 'excluded' loop
    select value, ordinality-1 into incoming,idx
      from jsonb_array_elements(new.activity->'days') with ordinality
      where value->>'key'=prior->>'key' limit 1;
    if not found then continue; end if;
    select jsonb_object_agg(k,n) into merged from (
      select key k,max(value::numeric) n
      from (select * from jsonb_each_text(prior->'excluded')
        union all select * from jsonb_each_text(incoming->'excluded')) offsets
      group by key
    ) amounts;
    select sum(greatest(0, value::numeric-coalesce((merged->>key)::numeric,0)))
      into seconds from jsonb_each_text(incoming->'parts');
    new.activity := jsonb_set(new.activity,array['days',idx::text],
      incoming || jsonb_build_object('excluded',merged,'seconds',seconds));
  end loop;
  return new;
end;
$$;
revoke execute on function public.keep_reading_adjustments() from public, anon, authenticated;
create trigger preserve_reading_adjustments before update of activity on public.reading_activity
  for each row execute function public.keep_reading_adjustments();
commit;
