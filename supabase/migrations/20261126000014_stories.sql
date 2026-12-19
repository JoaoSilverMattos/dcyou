-- Stories: opcionais, em formato retrato (9:16), somem depois de 24 h.
-- Separados dos posts do mural.
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  image text not null check (char_length(image) <= 500),
  caption text not null default '' check (char_length(caption) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists stories_author_idx on public.stories (author_id, created_at desc);
alter table public.stories enable row level security;

-- vê quem pode ver o perfil, só nas primeiras 24 h (o dono vê os próprios sempre)
drop policy if exists "stories visíveis por 24h" on public.stories;
create policy "stories visíveis por 24h" on public.stories for select
  using (author_id = auth.uid() or (created_at > now() - interval '24 hours' and public.profile_visible(author_id)));
drop policy if exists "posto meus stories" on public.stories;
create policy "posto meus stories" on public.stories for insert with check (author_id = auth.uid());
drop policy if exists "apago meus stories" on public.stories;
create policy "apago meus stories" on public.stories for delete using (author_id = auth.uid());

grant select on public.stories to anon, authenticated;
grant insert (author_id, image, caption), delete on public.stories to authenticated;

-- no máximo 20 stories por dia por pessoa
create or replace function public.stories_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from stories where author_id = new.author_id and created_at > now() - interval '24 hours') >= 20 then
    raise exception 'limite de 20 stories por dia';
  end if;
  return new;
end $$;
drop trigger if exists stories_limit on public.stories;
create trigger stories_limit before insert on public.stories for each row execute function public.stories_limit();
