-- Year Review & Plan documents, one row per signed-in user and review year.
-- NOT APPLIED. Do not run this against production until Alen approves it.
-- The /year page keeps a local draft if this table is missing, and syncs
-- after the migration is applied.
--
-- Does not alter existing Mark the Day tables.
-- Account deletion already calls delete_auth_user. Rows follow auth.users
-- via ON DELETE CASCADE, so delete_user_data does not need a new statement.

create table public.year_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  review_year integer not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint year_reviews_year_range check (
    review_year >= 2000 and review_year <= 2100
  ),
  constraint year_reviews_data_object check (
    jsonb_typeof(data) = 'object'
  ),
  constraint year_reviews_user_year_unique unique (user_id, review_year)
);

comment on table public.year_reviews is
  'One Year Review and Plan per account and review year. data holds highlights, life areas, takeaways, next-year plans, habits, and the secret wish.';

comment on column public.year_reviews.review_year is
  'The year being reviewed (Part 1). The plan in Part 2 is for review_year + 1.';

comment on column public.year_reviews.data is
  'JSON document: highlights by month, six life areas with optional 1-5 ratings, four takeaways, main goal, plans by area, 3-5 habits, secret wish.';

create index year_reviews_user_id_idx
  on public.year_reviews (user_id);

create index year_reviews_updated_at_idx
  on public.year_reviews (updated_at desc);

create or replace function public.set_year_reviews_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger year_reviews_set_updated_at
  before update on public.year_reviews
  for each row
  execute procedure public.set_year_reviews_updated_at();

alter table public.year_reviews enable row level security;

create policy year_reviews_select
  on public.year_reviews
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy year_reviews_insert
  on public.year_reviews
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy year_reviews_update
  on public.year_reviews
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy year_reviews_delete
  on public.year_reviews
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.year_reviews from anon, authenticated, public;
grant select, insert, update, delete on table public.year_reviews to authenticated;
grant select, insert, update, delete on table public.year_reviews to service_role;

revoke all on function public.set_year_reviews_updated_at() from public, anon, authenticated;
