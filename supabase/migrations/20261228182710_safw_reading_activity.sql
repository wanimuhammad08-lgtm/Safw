begin;
create table public.reading_activity (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  activity jsonb not null check (
    jsonb_typeof(activity) = 'object' and
    activity ?& array['goal','days','v'] and activity->>'v' = '1' and
    jsonb_typeof(activity->'days') = 'array' and jsonb_array_length(activity->'days') <= 366 and
    jsonb_typeof(activity->'goal') = 'number' and (activity->>'goal')::numeric between 0 and 120 and
    octet_length(activity::text) <= 524288
  )
);
alter table public.reading_activity enable row level security;
revoke all on public.reading_activity from public, anon, authenticated;
grant select, insert on public.reading_activity to authenticated;
grant update (revision,activity) on public.reading_activity to authenticated;
create policy own_reading_activity on public.reading_activity
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
commit;
