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
