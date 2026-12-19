-- Curtidas no PERFIL (anônimas, como as dos posts). O dono escolhe se aceita.
alter table public.profiles add column if not exists likes_enabled boolean not null default true;
alter table public.profiles add column if not exists like_count bigint not null default 0;
grant update (likes_enabled) on public.profiles to authenticated;

create table if not exists public.profile_likes (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, user_id)
);
alter table public.profile_likes enable row level security;
drop policy if exists "vejo só minha curtida de perfil" on public.profile_likes;
create policy "vejo só minha curtida de perfil" on public.profile_likes for select using (user_id = auth.uid());
grant select on public.profile_likes to authenticated;
-- sem insert/delete direto: só pela função abaixo

-- curtir/descurtir. Devolve o novo estado e o total. Nunca expõe quem curtiu.
create or replace function public.toggle_profile_like(p_profile uuid)
returns table (liked boolean, total bigint) language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t bigint;
begin
  if me is null then raise exception 'faça login'; end if;
  if me = p_profile then raise exception 'não dá para curtir o próprio perfil'; end if;
  if not exists (select 1 from profiles where id = p_profile and is_public and suspended_at is null and likes_enabled) then
    raise exception 'este perfil não aceita curtidas';
  end if;
  if exists (select 1 from profile_likes where profile_id = p_profile and user_id = me) then
    delete from profile_likes where profile_id = p_profile and user_id = me;
    update profiles set like_count = greatest(like_count - 1, 0) where id = p_profile returning like_count into t;
    return query select false, t;
  else
    insert into profile_likes (profile_id, user_id) values (p_profile, me);
    update profiles set like_count = like_count + 1 where id = p_profile returning like_count into t;
    -- notificação SEM ator (anonimato)
    insert into notifications (user_id, type, payload) values (p_profile, 'profile_like', '{}'::jsonb);
    return query select true, t;
  end if;
end $$;
revoke all on function public.toggle_profile_like(uuid) from public;
grant execute on function public.toggle_profile_like(uuid) to authenticated;

-- perfis de demonstração ganham algumas curtidas (só o número)
update public.profiles set like_count = floor(visit_count * (0.04 + random() * 0.12))::bigint where is_demo and like_count = 0;
