-- Ownership is managed by verified purchase fulfillment, never by the save JSON.
alter table public.players add column if not exists is_pro boolean not null default false;
revoke insert, update on public.players from public, anon, authenticated;

create or replace function public.player_has_pro(p_code_hash text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.players where recovery_code_hash = p_code_hash and is_pro);
$$;
revoke all on function public.player_has_pro(text) from public;
grant execute on function public.player_has_pro(text) to anon, authenticated;
