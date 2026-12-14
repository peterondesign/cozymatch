-- Exclude players with less than 50 gold earned in the selected leaderboard window (24h / 7d).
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

grant execute on function public.get_leaderboard(integer) to anon, authenticated;
