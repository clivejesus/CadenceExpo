create table if not exists public.native_push_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  token      text not null unique,
  platform   text not null check (platform in ('android', 'ios')),
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create index if not exists native_push_tokens_user_id_idx
  on public.native_push_tokens (user_id);

alter table public.native_push_tokens enable row level security;

drop policy if exists "own native push tokens select" on public.native_push_tokens;
create policy "own native push tokens select"
  on public.native_push_tokens for select
  using (auth.uid() = user_id);

drop policy if exists "own native push tokens delete" on public.native_push_tokens;
create policy "own native push tokens delete"
  on public.native_push_tokens for delete
  using (auth.uid() = user_id);

revoke all on public.native_push_tokens from anon, authenticated;
grant select, delete on public.native_push_tokens to authenticated;
grant all on public.native_push_tokens to service_role;

create or replace function public.register_native_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_token is null or length(p_token) < 1 or length(p_token) > 4096
     or p_token ~ '[[:cntrl:]]'
     or p_platform is null or p_platform not in ('android', 'ios') then
    raise exception 'Invalid native push token';
  end if;

  insert into public.native_push_tokens (user_id, token, platform)
  values (v_user_id, p_token, p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        updated_at = (extract(epoch from now()) * 1000)::bigint
    where native_push_tokens.user_id = excluded.user_id;
  if not found then
    raise exception 'This device token is already assigned to another account';
  end if;
end
$$;

revoke all on function public.register_native_push_token(text, text) from public, anon;
grant execute on function public.register_native_push_token(text, text) to authenticated;
