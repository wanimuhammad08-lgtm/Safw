begin;
create table public.quran_study (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null,
  activity jsonb not null check (
    jsonb_typeof(activity) = 'object'
    and activity @> '{"v":1}'::jsonb
    and activity ?& array['words','notes','desks']
    and octet_length(activity::text) <= 2097152
  )
);
alter table public.quran_study enable row level security;
revoke all on public.quran_study from public, anon, authenticated;
grant select, insert on public.quran_study to authenticated;
grant update (revision, activity) on public.quran_study to authenticated;
create policy own_study on public.quran_study
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
commit;
