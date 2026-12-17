begin;
create table public.saved_lists (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  lists jsonb not null check (jsonb_typeof(lists) = 'array' and jsonb_array_length(lists) between 1 and 1000),
  revision bigint not null default 1 check (revision > 0)
);
alter table public.saved_lists enable row level security;
revoke all on table public.saved_lists from public, anon, authenticated;
grant select, insert on public.saved_lists to authenticated;
grant update (lists, revision) on public.saved_lists to authenticated;
create policy read_own on public.saved_lists for select to authenticated using (owner_id = (select auth.uid()));
create policy insert_own on public.saved_lists for insert to authenticated with check (owner_id = (select auth.uid()));
create policy update_own on public.saved_lists for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
commit;
