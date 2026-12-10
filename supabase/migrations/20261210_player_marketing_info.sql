-- ============================================================================
-- Cozy Matcha Café: Player Marketing Attribution, Device Context & Email Opt-in
-- ============================================================================

alter table public.players
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists referrer text,
  add column if not exists device_type text,
  add column if not exists platform text,
  add column if not exists viewport text,
  add column if not exists locale text,
  add column if not exists timezone text,
  add column if not exists email text,
  add column if not exists marketing_opt_in boolean not null default false;

create index if not exists idx_players_utm_source
  on public.players (utm_source)
  where utm_source is not null;

create index if not exists idx_players_marketing_opt_in
  on public.players (marketing_opt_in)
  where marketing_opt_in = true;

-- Extend upsert_player_save with optional p_marketing jsonb (backward compatible)
create or replace function public.upsert_player_save(
  p_code_hash text,
  p_display_name text,
  p_avatar_id text,
  p_current_level integer,
  p_current_scene text,
  p_gold_balance integer,
  p_game_state jsonb,
  p_marketing jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_player_id uuid;
  v_existing_level integer := 1;
  v_existing_state jsonb := '{}'::jsonb;
  v_incoming_state jsonb := coalesce(p_game_state, '{}'::jsonb);
  v_merged_state jsonb;
  v_completed jsonb;
  v_owned jsonb;
  v_objectives jsonb;
  v_utm_source text := nullif(left(trim(coalesce(p_marketing->>'utmSource', '')), 120), '');
  v_utm_medium text := nullif(left(trim(coalesce(p_marketing->>'utmMedium', '')), 120), '');
  v_utm_campaign text := nullif(left(trim(coalesce(p_marketing->>'utmCampaign', '')), 160), '');
  v_referrer text := nullif(left(trim(coalesce(p_marketing->>'referrer', '')), 300), '');
  v_device_type text := nullif(left(trim(coalesce(p_marketing->>'deviceType', '')), 32), '');
  v_platform text := nullif(left(trim(coalesce(p_marketing->>'platform', '')), 32), '');
  v_viewport text := nullif(left(trim(coalesce(p_marketing->>'viewport', '')), 32), '');
  v_locale text := nullif(left(trim(coalesce(p_marketing->>'locale', '')), 32), '');
  v_timezone text := nullif(left(trim(coalesce(p_marketing->>'timezone', '')), 64), '');
begin
  if p_code_hash is null or char_length(p_code_hash) <> 64 then
    raise exception 'Invalid recovery code hash';
  end if;

  select current_level, coalesce(game_state, '{}'::jsonb)
    into v_existing_level, v_existing_state
  from public.players
  where recovery_code_hash = lower(p_code_hash);

  v_merged_state :=
    case
      when coalesce(p_current_level, 1) >= coalesce(v_existing_level, 1)
      then v_existing_state || v_incoming_state
      else v_incoming_state || v_existing_state
    end;

  select coalesce(jsonb_agg(val order by val), '[]'::jsonb)
    into v_completed
  from (
    select distinct value::integer as val
    from (
      select jsonb_array_elements_text(coalesce(v_existing_state->'completedLevels', '[]'::jsonb)) as value
      union all
      select jsonb_array_elements_text(coalesce(v_incoming_state->'completedLevels', '[]'::jsonb)) as value
    ) raw
    where value ~ '^[0-9]+$'
  ) levels;

  select coalesce(jsonb_agg(val), '[]'::jsonb)
    into v_owned
  from (
    select distinct value as val
    from (
      select jsonb_array_elements_text(coalesce(v_existing_state->'ownedUpgrades', '[]'::jsonb)) as value
      union all
      select jsonb_array_elements_text(coalesce(v_incoming_state->'ownedUpgrades', '[]'::jsonb)) as value
    ) raw
    where value <> ''
  ) upgrades;

  v_objectives := coalesce(
    (
      select jsonb_object_agg(
        k,
        to_jsonb(greatest(
          coalesce((v_existing_state->'objectiveProgress'->>k)::numeric, 0),
          coalesce((v_incoming_state->'objectiveProgress'->>k)::numeric, 0)
        ))
      )
      from (
        select jsonb_object_keys(coalesce(v_existing_state->'objectiveProgress', '{}'::jsonb)) as k
        union
        select jsonb_object_keys(coalesce(v_incoming_state->'objectiveProgress', '{}'::jsonb)) as k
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
    game_state,
    utm_source,
    utm_medium,
    utm_campaign,
    referrer,
    device_type,
    platform,
    viewport,
    locale,
    timezone
  )
  values (
    lower(p_code_hash),
    left(trim(coalesce(nullif(p_display_name, ''), 'Little Whisk')), 32),
    coalesce(nullif(p_avatar_id, ''), 'avatar-1'),
    greatest(1, least(99, coalesce(p_current_level, 1))),
    case when p_current_scene in ('park', 'grocer', 'cafe', 'garden') then p_current_scene else 'park' end,
    greatest(0, coalesce(p_gold_balance, 0)),
    coalesce(p_game_state, '{}'::jsonb),
    v_utm_source,
    v_utm_medium,
    v_utm_campaign,
    v_referrer,
    v_device_type,
    v_platform,
    v_viewport,
    v_locale,
    v_timezone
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
    utm_source = coalesce(public.players.utm_source, excluded.utm_source),
    utm_medium = coalesce(public.players.utm_medium, excluded.utm_medium),
    utm_campaign = coalesce(public.players.utm_campaign, excluded.utm_campaign),
    referrer = coalesce(public.players.referrer, excluded.referrer),
    device_type = coalesce(public.players.device_type, excluded.device_type),
    platform = coalesce(public.players.platform, excluded.platform),
    viewport = coalesce(public.players.viewport, excluded.viewport),
    locale = coalesce(public.players.locale, excluded.locale),
    timezone = coalesce(public.players.timezone, excluded.timezone),
    updated_at = now()
  returning id into v_player_id;

  return v_player_id;
end;
$$;

-- Save optional player email & marketing opt-in (e.g. from post-Level 1 recovery modal)
create or replace function public.save_player_email(
  p_code_hash text,
  p_email text,
  p_marketing_opt_in boolean default true
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_email text := lower(left(trim(coalesce(p_email, '')), 160));
begin
  if p_code_hash is null or char_length(p_code_hash) <> 64 then
    raise exception 'Invalid recovery code hash';
  end if;

  if v_clean_email = '' or v_clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Invalid email address';
  end if;

  update public.players
  set
    email = v_clean_email,
    marketing_opt_in = coalesce(p_marketing_opt_in, true),
    updated_at = now()
  where recovery_code_hash = lower(p_code_hash);

  return found;
end;
$$;

grant execute on function public.upsert_player_save(text, text, text, integer, text, integer, jsonb, jsonb) to anon, authenticated;
grant execute on function public.save_player_email(text, text, boolean) to anon, authenticated;
