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
    v_merged_state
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
  left join public.gold_earnings g
    on g.player_id = p.id
   and g.earned_at >= now() - make_interval(hours => greatest(1, least(720, coalesce(p_window_hours, 24))))
  group by p.id, p.display_name, p.avatar_id, p.current_level, p.updated_at
  order by gold_earned desc, p.current_level desc, p.updated_at desc
$$;

grant execute on function public.get_leaderboard(integer) to anon, authenticated;
