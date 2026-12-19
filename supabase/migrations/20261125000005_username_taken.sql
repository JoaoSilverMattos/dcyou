-- Responde só se o @ está em uso (inclui perfis privados), sem expor nada do perfil.
create or replace function public.username_taken(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where username = lower(p_username));
$$;
revoke execute on function public.username_taken from public;
grant execute on function public.username_taken to anon, authenticated;
