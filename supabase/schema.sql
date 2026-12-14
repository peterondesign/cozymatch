-- ============================================================================
-- Cozy Matcha Café: Account Sync, Cloud Saves & Leaderboard Schema (Supabase)
-- Paste into Supabase Dashboard → SQL Editor and run once.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Players & Cloud Save Snapshots
-- Recovery codes are stored ONLY as SHA-256 hex hashes so raw codes are never
-- exposed even if database rows are inspected.
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  recovery_code_hash text not null unique,
  display_name text not null check (char_length(trim(display_name)) between 1 and 32),
  avatar_id text not null default 'avatar-1',
  is_pro boolean not null default false,
  current_level integer not null default 1 check (current_level between 1 and 99),
  current_scene text not null default 'park' check (current_scene in ('park', 'grocer', 'cafe', 'garden')),
  gold_balance integer not null default 500 check (gold_balance >= 0),
  game_state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_players_recovery_code_hash
  on public.players (recovery_code_hash);

create index if not exists idx_players_updated_at
  on public.players (updated_at desc);

-- 2. Gold Earnings Ledger (drives 24h & 7d leaderboards)
-- Tracks earned gold independently of gold spent on upgrades or groceries.
create table if not exists public.gold_earnings (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  amount integer not null check (amount > 0 and amount <= 100000),
  source text not null default 'cafe_order',
  earned_at timestamptz not null default now()
);

create index if not exists idx_gold_earnings_earned_at
  on public.gold_earnings (earned_at desc);

create index if not exists idx_gold_earnings_player_earned_at
  on public.gold_earnings (player_id, earned_at desc);

-- Keep updated_at current automatically
create or replace function public.set_players_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_players_updated_at on public.players;
create trigger trg_players_updated_at
before update on public.players
for each row execute function public.set_players_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- Lock down direct table access from anon/authenticated roles; all client
-- operations go through vetted SECURITY DEFINER RPC functions below.
-- ============================================================================
alter table public.players enable row level security;
alter table public.gold_earnings enable row level security;

revoke all on public.players from anon, authenticated;
create or replace function public.player_has_pro(p_code_hash text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.players where recovery_code_hash = p_code_hash and is_pro);
$$;
revoke all on function public.player_has_pro(text) from public;
grant execute on function public.player_has_pro(text) to anon, authenticated;
revoke all on public.gold_earnings from anon, authenticated;

-- ============================================================================
-- RPC 1: Upsert player profile & full cloud save snapshot
-- ============================================================================
create or replace function public.upsert_player_save(
  p_code_hash text,
  p_display_name text,
  p_avatar_id text,
  p_current_level integer,
  p_current_scene text,
  p_gold_balance integer,
  p_game_state jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_player_id uuid;
  v_existing_state jsonb;
  v_existing_level integer;
  v_incoming_state jsonb;
  v_merged_state jsonb;
  v_completed jsonb;
  v_owned jsonb;
  v_objectives jsonb;
begin
  if p_code_hash is null or char_length(p_code_hash) <> 64 then
    raise exception 'Invalid recovery code hash';
  end if;

  v_incoming_state := coalesce(p_game_state, '{}'::jsonb);

  select game_state, current_level
    into v_existing_state, v_existing_level
  from public.players
  where recovery_code_hash = lower(p_code_hash);

  v_existing_state := coalesce(v_existing_state, '{}'::jsonb);
  v_existing_level := coalesce(v_existing_level, 1);

  -- Keep the snapshot from the highest journey progress.  The other device's
  -- progress-only fields are still unioned below so neither device rolls back.
  if coalesce((v_incoming_state->>'currentLevel')::integer, p_current_level, 1)
     >= v_existing_level then
    v_merged_state := v_incoming_state;
  else
    v_merged_state := v_existing_state;
  end if;

  v_completed := coalesce(
    (
      select jsonb_agg(value order by value)
      from (
        select distinct value::integer as value
        from jsonb_array_elements_text(
          coalesce(v_existing_state->'completedLevels', '[]'::jsonb)
        ) as existing(value)
        union
        select distinct value::integer as value
        from jsonb_array_elements_text(
          coalesce(v_incoming_state->'completedLevels', '[]'::jsonb)
        ) as incoming(value)
        where value ~ '^[0-9]+$'
      ) completed_values
      where value ~ '^[0-9]+$'
    ),
    '[]'::jsonb
  );

  v_owned := coalesce(
    (
      select jsonb_agg(to_jsonb(value))
      from (
        select distinct value
        from jsonb_array_elements_text(
          coalesce(v_existing_state->'ownedUpgrades', '[]'::jsonb)
        ) as existing(value)
        union
        select distinct value
        from jsonb_array_elements_text(
          coalesce(v_incoming_state->'ownedUpgrades', '[]'::jsonb)
        ) as incoming(value)
      ) owned_values
    ),
    '[]'::jsonb
  );

  v_objectives := coalesce(
    (
      select jsonb_object_agg(
        key,
        greatest(
          coalesce((coalesce(v_existing_state->'objectiveProgress', '{}'::jsonb)->>key)::numeric, 0),
          coalesce((coalesce(v_incoming_state->'objectiveProgress', '{}'::jsonb)->>key)::numeric, 0)
        )
      )
      from (
        select key
        from jsonb_object_keys(
          coalesce(v_existing_state->'objectiveProgress', '{}'::jsonb)
        ) existing_keys(key)
        union
        select key
        from jsonb_object_keys(
          coalesce(v_incoming_state->'objectiveProgress', '{}'::jsonb)
        ) incoming_keys(key)
      ) keys
    ),
    '{}'::jsonb
  );

  v_merged_state := jsonb_set(
    v_merged_state,
    '{currentLevel}',
    to_jsonb(greatest(
      coalesce((v_existing_state->>'currentLevel')::integer, v_existing_level, 1),
      coalesce((v_incoming_state->>'currentLevel')::integer, p_current_level, 1)
    )),
    true
  );
  v_merged_state := jsonb_set(v_merged_state, '{completedLevels}', v_completed, true);
  v_merged_state := jsonb_set(v_merged_state, '{ownedUpgrades}', v_owned, true);
  v_merged_state := jsonb_set(v_merged_state, '{objectiveProgress}', v_objectives, true);

  insert into public.players (
    recovery_code_hash,
    display_name,
    avatar_id,
    current_level,
    current_scene,
    gold_balance,
    game_state
  )
  values (
    lower(p_code_hash),
    left(trim(coalesce(nullif(p_display_name, ''), 'Little Whisk')), 32),
    coalesce(nullif(p_avatar_id, ''), 'avatar-1'),
    greatest(1, least(99, coalesce(p_current_level, 1))),
    case when p_current_scene in ('park', 'grocer', 'cafe', 'garden') then p_current_scene else 'park' end,
    greatest(0, coalesce(p_gold_balance, 0)),
    coalesce(p_game_state, '{}'::jsonb)
  )
  on conflict (recovery_code_hash)
  do update set
    display_name = excluded.display_name,
    avatar_id = excluded.avatar_id,
    current_level = greatest(public.players.current_level, excluded.current_level),
    current_scene =
      case
        when excluded.current_level >= public.players.current_level
        then excluded.current_scene
        else public.players.current_scene
      end,
    gold_balance = greatest(public.players.gold_balance, excluded.gold_balance),
    game_state = v_merged_state,
    updated_at = now()
  returning id into v_player_id;

  return v_player_id;
end;
$$;

-- ============================================================================
-- RPC 2: Restore player snapshot by recovery code hash
-- ============================================================================
create or replace function public.restore_player_save(
  p_code_hash text
)
returns table (
  player_id uuid,
  display_name text,
  avatar_id text,
  current_level integer,
  current_scene text,
  gold_balance integer,
  game_state jsonb,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_code_hash is null or char_length(p_code_hash) <> 64 then
    return;
  end if;

  return query
  select
    p.id,
    p.display_name,
    p.avatar_id,
    p.current_level,
    p.current_scene,
    p.gold_balance,
    p.game_state,
    p.updated_at
  from public.players p
  where p.recovery_code_hash = lower(p_code_hash)
  limit 1;
end;
$$;

-- ============================================================================
-- RPC 3: Record earned gold for leaderboard ranking
-- ============================================================================
create or replace function public.record_gold_earning(
  p_code_hash text,
  p_amount integer,
  p_source text default 'cafe_order'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_player_id uuid;
begin
  if p_code_hash is null or char_length(p_code_hash) <> 64 or p_amount is null or p_amount <= 0 then
    return;
  end if;

  select id into v_player_id
  from public.players
  where recovery_code_hash = lower(p_code_hash)
  limit 1;

  if v_player_id is not null then
    insert into public.gold_earnings (player_id, amount, source)
    values (v_player_id, least(p_amount, 100000), coalesce(nullif(p_source, ''), 'cafe_order'));
  end if;
end;
$$;

-- ============================================================================
-- RPC 4: Leaderboard ranked by total gold earned in last N hours (24 or 168)
-- Excludes players who earned less than 50 gold within the window.
-- ============================================================================
create or replace function public.get_leaderboard(
  p_window_hours integer default 24
)
returns table (
  player_id uuid,
  display_name text,
  avatar_id text,
  current_level integer,
  gold_earned bigint
)
language sql
security definer
set search_path = public
as $$
  select
    p.id as player_id,
    p.display_name,
    p.avatar_id,
    p.current_level,
    sum(g.amount)::bigint as gold_earned
  from public.players p
  inner join public.gold_earnings g
    on g.player_id = p.id
   and g.earned_at >= now() - make_interval(hours => greatest(1, least(720, coalesce(p_window_hours, 24))))
  group by p.id, p.display_name, p.avatar_id, p.current_level, p.updated_at
  having sum(g.amount) >= 50
  order by gold_earned desc, p.current_level desc, p.updated_at desc
$$;

-- Grant execute permissions to anon & authenticated clients
grant execute on function public.upsert_player_save(text, text, text, integer, text, integer, jsonb) to anon, authenticated;
grant execute on function public.restore_player_save(text) to anon, authenticated;
grant execute on function public.record_gold_earning(text, integer, text) to anon, authenticated;
grant execute on function public.get_leaderboard(integer) to anon, authenticated;

-- RPC 5: Real players active within the last 10 minutes
create or replace function public.get_online_count()
returns integer
language sql
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.players
  where updated_at >= now() - interval '10 minutes';
$$;

grant execute on function public.get_online_count() to anon, authenticated;

create or replace function public.get_online_player_ids()
returns table (player_id uuid)
language sql
security definer
set search_path = public
as $$
  select p.id
  from public.players p
  where p.updated_at >= now() - interval '10 minutes';
$$;

grant execute on function public.get_online_player_ids() to anon, authenticated;

create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  recovery_code_hash text,
  display_name text not null check (char_length(trim(display_name)) between 1 and 32),
  email text check (email is null or char_length(email) <= 254),
  category text not null check (category in ('support', 'bug', 'feedback', 'account', 'other')),
  message text not null check (char_length(trim(message)) between 10 and 4000),
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;

create or replace function public.submit_contact_message(
  p_recovery_code_hash text,
  p_display_name text,
  p_email text,
  p_category text,
  p_message text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_recovery_code_hash is not null
     and char_length(p_recovery_code_hash) <> 64 then
    raise exception 'Invalid recovery code hash';
  end if;

  insert into public.contact_messages (
    recovery_code_hash,
    display_name,
    email,
    category,
    message
  )
  values (
    lower(p_recovery_code_hash),
    trim(p_display_name),
    nullif(trim(coalesce(p_email, '')), ''),
    p_category,
    trim(p_message)
  );
end;
$$;

grant execute on function public.submit_contact_message(text, text, text, text, text) to anon, authenticated;
