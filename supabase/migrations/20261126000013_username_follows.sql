-- =====================================================================
-- 1) Troca de @: o @ antigo continua levando ao perfil (redirecionamento).
-- 2) Seguidores: seguir/deixar de seguir, contadores públicos, feed.
-- =====================================================================

-- ---------- histórico de @ ----------
create table if not exists public.username_history (
  old_username citext primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  changed_at timestamptz not null default now()
);
alter table public.username_history enable row level security;
drop policy if exists "histórico de @ é público" on public.username_history;
create policy "histórico de @ é público" on public.username_history for select using (true);
grant select on public.username_history to anon, authenticated;

alter table public.profiles add column if not exists username_changed_at timestamptz;

create or replace function public.on_username_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.username is distinct from old.username then
    -- no máximo 1 troca a cada 24 h (evita pegar e soltar nomes)
    if old.username_changed_at is not null and old.username_changed_at > now() - interval '24 hours' then
      raise exception 'você só pode trocar o @ uma vez por dia';
    end if;
    insert into username_history (old_username, profile_id) values (old.username, old.id)
      on conflict (old_username) do update set profile_id = excluded.profile_id, changed_at = now();
    -- se o novo @ era um @ antigo (seu ou de outra pessoa), ele deixa de redirecionar
    delete from username_history where old_username = new.username;
    new.username_changed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists profiles_username_change on public.profiles;
create trigger profiles_username_change before update of username on public.profiles
  for each row execute function public.on_username_change();

-- ---------- seguidores ----------
alter table public.profiles add column if not exists follower_count bigint not null default 0;
alter table public.profiles add column if not exists following_count bigint not null default 0;

create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id, created_at desc);
alter table public.follows enable row level security;
-- cada um vê quem segue e quem o segue
drop policy if exists "vejo meus follows" on public.follows;
create policy "vejo meus follows" on public.follows for select
  using (follower_id = auth.uid() or following_id = auth.uid());
grant select on public.follows to authenticated;

create or replace function public.toggle_follow(p_profile uuid)
returns table (following boolean, followers bigint) language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t bigint;
begin
  if me is null then raise exception 'faça login'; end if;
  if me = p_profile then raise exception 'não dá para seguir a si mesmo'; end if;
  if not exists (select 1 from profiles where id = p_profile and is_public and suspended_at is null) then
    raise exception 'perfil indisponível';
  end if;
  if exists (select 1 from follows f where f.follower_id = me and f.following_id = p_profile) then
    delete from follows f where f.follower_id = me and f.following_id = p_profile;
    update profiles set following_count = greatest(following_count - 1, 0) where id = me;
    update profiles set follower_count = greatest(follower_count - 1, 0) where id = p_profile returning follower_count into t;
    return query select false, t;
  else
    insert into follows (follower_id, following_id) values (me, p_profile);
    update profiles set following_count = following_count + 1 where id = me;
    update profiles set follower_count = follower_count + 1 where id = p_profile returning follower_count into t;
    insert into notifications (user_id, type, payload)
      values (p_profile, 'new_follower', jsonb_build_object('username', (select username from profiles where id = me)));
    return query select true, t;
  end if;
end $$;
revoke all on function public.toggle_follow(uuid) from public;
grant execute on function public.toggle_follow(uuid) to authenticated;

-- perfis de demonstração ganham seguidores plausíveis (só o número)
update public.profiles set follower_count = floor(visit_count * (0.05 + random() * 0.2))::bigint,
  following_count = floor(5 + random() * 120)::bigint
  where is_demo and follower_count = 0;
