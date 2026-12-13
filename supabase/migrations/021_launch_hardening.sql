-- Launch hardening: validate client-written values and add hot-path indexes.

create index if not exists tasks_user_updated_idx
  on public.tasks (user_id, updated_at desc);
create index if not exists sessions_user_updated_idx
  on public.focus_sessions (user_id, updated_at desc);
create index if not exists sessions_leaderboard_idx
  on public.focus_sessions (deleted, type, completed, date, user_id);
create index if not exists leaderboard_profile_opted_alias_idx
  on public.leaderboard_profiles (opted_in, alias);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tasks_estimate_bounds'
      and conrelid = 'public.tasks'::regclass
  ) then
    alter table public.tasks
      add constraint tasks_estimate_bounds
      check (
        estimated_pomodoros between 0 and 20
        and completed_pomodoros between 0 and estimated_pomodoros
      ) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'sessions_duration_bounds'
      and conrelid = 'public.focus_sessions'::regclass
  ) then
    alter table public.focus_sessions
      add constraint sessions_duration_bounds
      check (
        duration_minutes between 0 and 10080
        and (duration_seconds is null or duration_seconds between 0 and 604800)
      ) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'preferences_duration_bounds'
      and conrelid = 'public.preferences'::regclass
  ) then
    alter table public.preferences
      add constraint preferences_duration_bounds
      check (
        default_duration between 1 and 180
        and break_length between 1 and 60
        and daily_goal_minutes between 5 and 720
      ) not valid;
  end if;
end $$;

-- Keep a profile email tied to the authenticated account instead of allowing
-- direct API writes to claim another person's address.
create or replace function public.protect_profile_email()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_claim_email text := '';
  v_role text := '';
begin
  if coalesce(current_setting('request.jwt.claims', true), '') <> '' then
    v_claim_email := coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb)->>'email', '');
    v_role := coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb)->>'role', '');
  end if;
  if v_role = 'authenticated'
     and v_claim_email <> ''
     and lower(coalesce(new.email, '')) <> lower(v_claim_email) then
    new.email := v_claim_email;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_email on public.profile;
create trigger protect_profile_email
  before insert or update on public.profile
  for each row execute function public.protect_profile_email();

-- Periodic cleanup for stale shared-room presence is handled by the join
-- function. An index keeps that lookup bounded as the room population grows.
create index if not exists shared_participants_presence_idx
  on public.shared_focus_participants (session_id, last_seen_at);
