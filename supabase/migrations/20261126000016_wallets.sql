-- Carteira do perfil: a pessoa cadastra a PRÓPRIA chave Pix e quem visita
-- paga direto para ela por QR Code. O dcyou não recebe nem repassa dinheiro.
create table if not exists public.wallets (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  enabled boolean not null default false,
  pix_key text not null default '' check (char_length(pix_key) <= 77),
  -- ou um link de doação (LivePix, Apoia.se…), para quem não quer mostrar o próprio nome
  link text not null default '' check (char_length(link) <= 300 and (link = '' or link like 'https://%')),
  holder_name text not null default '' check (char_length(holder_name) <= 25),
  message text not null default '' check (char_length(message) <= 140),
  amounts integer[] not null default '{500,1000,2000}'
    check (array_length(amounts, 1) between 1 and 4 and 0 < all (amounts) and 100000 >= all (amounts)),
  updated_at timestamptz not null default now(),
  check (pix_key <> '' or link <> '')
);
alter table public.wallets enable row level security;

-- a chave vai dentro do QR, então quem pode ver o perfil vê a carteira ativa
drop policy if exists "carteira visível" on public.wallets;
create policy "carteira visível" on public.wallets for select
  using (profile_id = auth.uid() or (enabled and public.profile_visible(profile_id)));
drop policy if exists "minha carteira" on public.wallets;
create policy "minha carteira" on public.wallets for all
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

grant select on public.wallets to anon, authenticated;
grant insert, update, delete on public.wallets to authenticated;
