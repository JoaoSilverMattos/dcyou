-- Estante de livros (mesmas regras dos jogos: visitante lê, só o dono escreve).
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  source text not null default 'manual' check (source in ('openlibrary', 'google', 'manual')),
  external_id text not null default '' check (char_length(external_id) <= 60),
  title text not null check (char_length(title) between 1 and 200),
  author text not null default '' check (char_length(author) <= 120),
  cover text check (cover is null or char_length(cover) <= 500),
  status text not null default 'lido' check (status in ('lido', 'lendo', 'quero', 'abandonado')),
  favorite boolean not null default false,
  rating smallint check (rating between 1 and 10),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists books_profile_idx on public.books (profile_id, favorite desc, created_at desc);
create unique index if not exists books_unique_ext on public.books (profile_id, source, external_id) where external_id <> '';

alter table public.books enable row level security;
drop policy if exists "livros visíveis" on public.books;
drop policy if exists "meus livros" on public.books;
create policy "livros visíveis" on public.books for select using (public.profile_visible(profile_id));
create policy "meus livros" on public.books for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select on public.books to anon, authenticated;
grant insert, update, delete on public.books to authenticated;

create or replace function public.books_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from books where profile_id = new.profile_id) >= 500 then raise exception 'limite de 500 livros'; end if;
  return new;
end $$;
drop trigger if exists books_limit on public.books;
create trigger books_limit before insert on public.books for each row execute function public.books_limit();

create or replace function public.books_one_favorite()
returns trigger language plpgsql as $$
begin
  if new.favorite then update books set favorite = false where profile_id = new.profile_id and id <> new.id and favorite; end if;
  return new;
end $$;
drop trigger if exists books_one_favorite on public.books;
create trigger books_one_favorite after insert or update of favorite on public.books for each row execute function public.books_one_favorite();

-- os 4 livros do @shelbyyys
insert into public.books (profile_id, source, external_id, title, author, cover, status)
select p.id, 'openlibrary', v.ext, v.title, v.author, v.cover, 'lido'
from public.profiles p,
  (values
    ('OL20182311W', 'Cinzas na Neve', 'Ruta Sepetys', 'https://covers.openlibrary.org/b/id/8830170-L.jpg'),
    ('OL18820980W', 'Rainha de Copas', 'Colleen Oakes', 'https://covers.openlibrary.org/b/id/8367825-L.jpg'),
    ('OL20058043W', 'Rainha de Copas: O Sangue no País das Maravilhas', 'Colleen Oakes', 'https://covers.openlibrary.org/b/id/8846225-L.jpg'),
    ('OL17857318W', 'Bird Box', 'Josh Malerman', 'https://covers.openlibrary.org/b/id/8159409-L.jpg')
  ) as v(ext, title, author, cover)
where p.username = 'shelbyyys'
on conflict do nothing;

select title, author, status from public.books order by created_at;
