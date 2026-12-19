-- Separa as visitas sem identificação em "sem login" e "modo fantasma"
-- (continua sem guardar QUEM foi — só o tipo).
alter table public.profile_visits add column if not exists kind text not null default 'anon'
  check (kind in ('anon', 'ghost', 'user'));
update public.profile_visits set kind = 'user' where visitor_id is not null and kind <> 'user';

create or replace function public.record_visit(p_profile uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  ident boolean;
  total bigint;
begin
  if not exists (select 1 from profiles where id = p_profile and is_public and suspended_at is null) then
    return null;
  end if;
  if me = p_profile then
    select visit_count into total from profiles where id = p_profile;
    return total;
  end if;
  if me is not null then
    select visits_identifiable into ident from profiles where id = me;
    if ident and exists (select 1 from profile_visits where profile_id = p_profile and visitor_id = me and created_at > now() - interval '1 hour') then
      select visit_count into total from profiles where id = p_profile;
      return total;
    end if;
  end if;
  insert into profile_visits (profile_id, visitor_id, kind)
  values (p_profile, case when ident then me end, case when me is null then 'anon' when ident then 'user' else 'ghost' end);
  update profiles set visit_count = visit_count + 1 where id = p_profile returning visit_count into total;
  return total;
end $$;

create or replace function public.my_hidden_visits_split()
returns table (anon bigint, ghost bigint) language sql stable security definer set search_path = public as $$
  select count(*) filter (where kind = 'anon'), count(*) filter (where kind = 'ghost')
  from profile_visits where profile_id = auth.uid() and visitor_id is null;
$$;
grant execute on function public.my_hidden_visits_split() to authenticated;
