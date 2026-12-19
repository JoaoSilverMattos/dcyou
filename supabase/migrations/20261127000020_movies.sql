-- Estante de filmes (mesmas regras dos livros: visitante lê, só o dono escreve).
-- Fontes: Letterboxd (RSS público do perfil), iTunes (busca) e manual.
create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  source text not null default 'manual' check (source in ('letterboxd', 'itunes', 'manual')),
  external_id text not null default '' check (char_length(external_id) <= 120),
  title text not null check (char_length(title) between 1 and 200),
  year smallint check (year is null or year between 1870 and 2100),
  cover text check (cover is null or char_length(cover) <= 500),
  status text not null default 'assistido' check (status in ('assistido', 'assistindo', 'quero', 'abandonado')),
  favorite boolean not null default false,
  rating smallint check (rating between 1 and 10),
  note text not null default '' check (char_length(note) <= 500),
  watched_at date,
  created_at timestamptz not null default now()
);
create index if not exists movies_profile_idx on public.movies (profile_id, favorite desc, watched_at desc nulls last, created_at desc);
-- external_id sempre preenchido (manual ganha um id aleatório), para o upsert do Letterboxd
alter table public.movies drop constraint if exists movies_unique_ext;
alter table public.movies add constraint movies_unique_ext unique (profile_id, source, external_id);

alter table public.movies enable row level security;
drop policy if exists "filmes visíveis" on public.movies;
drop policy if exists "meus filmes" on public.movies;
create policy "filmes visíveis" on public.movies for select using (public.profile_visible(profile_id));
create policy "meus filmes" on public.movies for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select on public.movies to anon, authenticated;
grant insert, update, delete on public.movies to authenticated;

create or replace function public.movies_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from movies where profile_id = new.profile_id) >= 1000 then raise exception 'limite de 1000 filmes'; end if;
  return new;
end $$;
drop trigger if exists movies_limit on public.movies;
create trigger movies_limit before insert on public.movies for each row execute function public.movies_limit();

create or replace function public.movies_one_favorite()
returns trigger language plpgsql as $$
begin
  if new.favorite then
    update movies set favorite = false where profile_id = new.profile_id and id <> new.id and favorite;
  end if;
  return new;
end $$;
drop trigger if exists movies_one_favorite on public.movies;
create trigger movies_one_favorite after insert or update of favorite on public.movies for each row execute function public.movies_one_favorite();

-- @ do Letterboxd da pessoa (para mostrar o link e reimportar)
alter table public.profiles add column if not exists letterboxd_user text check (letterboxd_user is null or letterboxd_user ~ '^[A-Za-z0-9_]{2,30}$');
grant update (letterboxd_user) on public.profiles to authenticated;
