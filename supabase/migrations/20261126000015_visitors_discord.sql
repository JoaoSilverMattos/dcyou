-- Lista de visitantes também devolve o ID do Discord (para buscar por ele).
-- O discord_id já é público no perfil (usado no "jogando agora").
drop function if exists public.get_my_visitors(int);
create function public.get_my_visitors(p_limit int default 100)
returns table (username citext, display_name text, avatar_url text, discord_id text, visited_at timestamptz, visits bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'faça login'; end if;
  if not exists (select 1 from subscriptions s where s.user_id = auth.uid() and s.plan = 'visitors' and s.paid_until > now()) then
    raise exception 'assinatura necessária';
  end if;
  return query
    select p.username, p.display_name, p.avatar_url, p.discord_id, max(v.created_at), count(*)::bigint
    from profile_visits v join profiles p on p.id = v.visitor_id
    where v.profile_id = auth.uid() and p.suspended_at is null
    group by p.id
    order by max(v.created_at) desc
    limit least(greatest(p_limit, 1), 500);
end $$;
grant execute on function public.get_my_visitors(int) to authenticated;
