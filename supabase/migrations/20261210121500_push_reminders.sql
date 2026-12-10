-- Daily reminder preferences and the soft-prompt log.
-- NOT APPLIED. Do not run this against production until Alen approves it.
-- The app keeps working without these tables: settings stay on the device,
-- and a failed sync is ignored. After this file is applied, signed-in
-- changes mirror to reminder_prefs and prompt events insert into
-- push_prompt_events.
--
-- Account deletion already calls delete_auth_user. Rows follow auth.users
-- via ON DELETE CASCADE, so delete_user_data does not need a new statement.

create table public.reminder_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  slots jsonb not null,
  updated_at timestamptz not null default now(),
  constraint reminder_prefs_slots_array check (
    jsonb_typeof(slots) = 'array'
    and jsonb_array_length(slots) <= 5
  )
);

comment on table public.reminder_prefs is
  'Up to five local reminder slots per account. The phone schedules them; this row is the backup.';

comment on column public.reminder_prefs.slots is
  'Array of {id, enabled, hour, minute, days, title, subtitle, titleEdited, subtitleEdited}. id is morning, midday, afternoon, early, or evening. days is Monday=1 through Sunday=7, and an empty list is treated as every day. Null title means the localized default.';

alter table public.reminder_prefs enable row level security;

create policy reminder_prefs_select
  on public.reminder_prefs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy reminder_prefs_insert
  on public.reminder_prefs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy reminder_prefs_update
  on public.reminder_prefs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.reminder_prefs to authenticated;

create table public.push_prompt_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id text,
  kind text not null,
  created_at timestamptz not null default now(),
  constraint push_prompt_events_kind_check check (
    kind in ('impression', 'accept', 'dismiss', 'system_granted', 'system_denied')
  ),
  constraint push_prompt_events_device_id_len check (
    device_id is null or char_length(device_id) <= 64
  )
);

comment on table public.push_prompt_events is
  'One row each time the in-app notification pre-prompt is shown, and one row for the decision. impression, accept, dismiss, system_granted, system_denied.';

create index push_prompt_events_created_at_idx
  on public.push_prompt_events (created_at desc);

create index push_prompt_events_user_id_idx
  on public.push_prompt_events (user_id);

alter table public.push_prompt_events enable row level security;

create policy push_prompt_events_insert
  on public.push_prompt_events
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

grant insert on public.push_prompt_events to authenticated;
grant usage, select on sequence public.push_prompt_events_id_seq to authenticated;
