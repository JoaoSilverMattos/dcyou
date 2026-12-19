-- =====================================================================
-- 1) Números do pop-up "veja quem viu seu perfil" (sem revelar quem).
-- 2) Servidores do Discord: lidos no login (escopo "guilds"), gravados pelo
--    servidor do site com segredo. Cada pessoa ESCOLHE quais mostrar.
-- =====================================================================

create or replace function public.my_visitor_teaser()
returns table (week bigint, total bigint) language sql stable security definer set search_path = public as $$
  select
    (select count(distinct v.visitor_id) from profile_visits v
       where v.profile_id = auth.uid() and v.visitor_id is not null and v.created_at > now() - interval '7 days'),
    (select visit_count from profiles where id = auth.uid());
$$;
grant execute on function public.my_visitor_teaser() to authenticated;

create table if not exists public.discord_guilds (
  id text primary key check (id ~ '^[0-9]{5,25}$'),
  name text not null check (char_length(name) between 1 and 100),
  icon text check (icon is null or icon ~ '^[a-z0-9_]{1,64}$'),
  updated_at timestamptz not null default now()
);
alter table public.discord_guilds enable row level security;
drop policy if exists "servidores públicos" on public.discord_guilds;
create policy "servidores públicos" on public.discord_guilds for select using (true);
grant select on public.discord_guilds to anon, authenticated;

create table if not exists public.profile_guilds (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  guild_id text not null references public.discord_guilds (id) on delete cascade,
  visible boolean not null default false,
  primary key (profile_id, guild_id)
);
create index if not exists profile_guilds_guild_idx on public.profile_guilds (guild_id) where visible;
alter table public.profile_guilds enable row level security;
drop policy if exists "servidores escolhidos visíveis" on public.profile_guilds;
create policy "servidores escolhidos visíveis" on public.profile_guilds for select
  using (profile_id = auth.uid() or (visible and public.profile_visible(profile_id)));
drop policy if exists "escolho meus servidores" on public.profile_guilds;
create policy "escolho meus servidores" on public.profile_guilds for update
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select on public.profile_guilds to anon, authenticated;
grant update (visible) on public.profile_guilds to authenticated;

-- gravado pelo servidor do site logo após o login com o Discord (lista vinda da API do Discord)
create or replace function public.sync_my_guilds(p_guilds jsonb, p_secret text)
returns int language plpgsql security definer set search_path = public, private, extensions as $$
declare me uuid := auth.uid(); g jsonb; n int := 0; ids text[] := '{}';
begin
  if me is null then raise exception 'faça login'; end if;
  if p_secret is null or encode(extensions.digest(p_secret, 'sha256'), 'hex') <> (select value from private.app_config where key = 'pix_confirm_sha256') then
    raise exception 'não autorizado';
  end if;
  for g in select * from jsonb_array_elements(coalesce(p_guilds, '[]'::jsonb)) limit 200 loop
    continue when (g->>'id') !~ '^[0-9]{5,25}$' or coalesce(g->>'name', '') = '';
    insert into discord_guilds (id, name, icon, updated_at)
      values (g->>'id', left(g->>'name', 100), nullif(g->>'icon', ''), now())
      on conflict (id) do update set name = excluded.name, icon = excluded.icon, updated_at = now();
    insert into profile_guilds (profile_id, guild_id) values (me, g->>'id') on conflict do nothing;
    ids := ids || (g->>'id');
    n := n + 1;
  end loop;
  -- saiu do servidor no Discord: sai daqui também
  delete from profile_guilds where profile_id = me and not (guild_id = any (ids));
  return n;
end $$;
revoke all on function public.sync_my_guilds(jsonb, text) from public;
grant execute on function public.sync_my_guilds(jsonb, text) to authenticated;

-- servidores com gente do dcyou (só quem escolheu mostrar), para o filtro do Explorar/feed
create or replace function public.public_guilds(p_limit int default 40)
returns table (id text, name text, icon text, members bigint) language sql stable security definer set search_path = public as $$
  select g.id, g.name, g.icon, count(*)::bigint
  from profile_guilds pg join discord_guilds g on g.id = pg.guild_id join profiles p on p.id = pg.profile_id
  where pg.visible and p.is_public and p.suspended_at is null
  group by g.id
  order by count(*) desc, g.name
  limit least(greatest(p_limit, 1), 100);
$$;
grant execute on function public.public_guilds(int) to anon, authenticated;
