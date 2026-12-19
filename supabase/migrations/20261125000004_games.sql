-- Estante de jogos + contas conectadas (vindas do Discord).

-- id do Discord (para "jogando agora" via Lanyard). Só o dono escreve, via callback do login.
alter table public.profiles add column if not exists discord_id text;

-- Contas conectadas ao Discord que a pessoa deixou VISÍVEIS no perfil do Discord.
create table if not exists public.profile_connections (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (char_length(type) <= 30),
  external_id text not null check (char_length(external_id) <= 100),
  name text not null default '' check (char_length(name) <= 100),
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (profile_id, type)
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  source text not null default 'steam' check (source in ('steam', 'manual')),
  external_id text not null default '' check (char_length(external_id) <= 40),
  title text not null check (char_length(title) between 1 and 120),
  cover text check (cover is null or char_length(cover) <= 500),
  status text not null default 'biblioteca' check (status in ('jogando', 'zerado', 'quero', 'abandonado', 'biblioteca')),
  favorite boolean not null default false,
  rating smallint check (rating between 1 and 10),
  note text not null default '' check (char_length(note) <= 500),
  playtime_min integer not null default 0 check (playtime_min >= 0),
  last_played timestamptz,
  created_at timestamptz not null default now(),
  unique (profile_id, source, external_id)
);
create index if not exists games_profile_idx on public.games (profile_id, favorite desc, playtime_min desc);

alter table public.profile_connections enable row level security;
alter table public.games enable row level security;

create or replace function public.profile_visible(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = p and ((is_public and suspended_at is null) or id = auth.uid()));
$$;
revoke execute on function public.profile_visible from public;
grant execute on function public.profile_visible to anon, authenticated;

drop policy if exists "conexões visíveis" on public.profile_connections;
drop policy if exists "minhas conexões" on public.profile_connections;
create policy "conexões visíveis" on public.profile_connections for select using (public.profile_visible(profile_id));
create policy "minhas conexões" on public.profile_connections for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

drop policy if exists "jogos visíveis" on public.games;
drop policy if exists "meus jogos" on public.games;
create policy "jogos visíveis" on public.games for select using (public.profile_visible(profile_id));
create policy "meus jogos" on public.games for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

grant select on public.profile_connections, public.games to anon, authenticated;
grant insert, update, delete on public.profile_connections, public.games to authenticated;

-- discord_id só é gravado pelo servidor (service role); o usuário não edita
revoke update (discord_id) on public.profiles from authenticated;

-- limite: no máximo 500 jogos por perfil
create or replace function public.games_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from games where profile_id = new.profile_id) >= 500 then
    raise exception 'limite de 500 jogos';
  end if;
  return new;
end $$;
drop trigger if exists games_limit on public.games;
create trigger games_limit before insert on public.games for each row execute function public.games_limit();

-- só um favorito por perfil
create or replace function public.games_one_favorite()
returns trigger language plpgsql as $$
begin
  if new.favorite then
    update games set favorite = false where profile_id = new.profile_id and id <> new.id and favorite;
  end if;
  return new;
end $$;
drop trigger if exists games_one_favorite on public.games;
create trigger games_one_favorite after insert or update of favorite on public.games for each row execute function public.games_one_favorite();

-- grava o id do Discord do próprio usuário a partir da identidade verificada pelo login
create or replace function public.sync_discord_id()
returns text language plpgsql security definer set search_path = public, auth as $$
declare d text;
begin
  select i.provider_id into d from auth.identities i where i.user_id = auth.uid() and i.provider = 'discord' limit 1;
  update public.profiles set discord_id = d where id = auth.uid();
  return d;
end $$;
revoke execute on function public.sync_discord_id from public, anon;
grant execute on function public.sync_discord_id to authenticated;
