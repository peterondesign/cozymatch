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
begin
  if p_code_hash is null or char_length(p_code_hash) <> 64 then
    raise exception 'Invalid recovery code hash';
  end if;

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
    current_level = excluded.current_level,
    current_scene = excluded.current_scene,
    gold_balance = excluded.gold_balance,
    game_state = excluded.game_state,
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
    coalesce(sum(g.amount), 0)::bigint as gold_earned
  from public.players p
  join public.gold_earnings g
    on g.player_id = p.id
   and g.earned_at >= now() - make_interval(hours => greatest(1, least(720, coalesce(p_window_hours, 24))))
  group by p.id, p.display_name, p.avatar_id, p.current_level
  order by gold_earned desc, p.current_level desc, p.updated_at desc
  limit 50;
$$;

-- Grant execute permissions to anon & authenticated clients
grant execute on function public.upsert_player_save(text, text, text, integer, text, integer, jsonb) to anon, authenticated;
grant execute on function public.restore_player_save(text) to anon, authenticated;
grant execute on function public.record_gold_earning(text, integer, text) to anon, authenticated;
grant execute on function public.get_leaderboard(integer) to anon, authenticated;
