-- Histórico do assistente: cada pedido que muda algo vira um ponto para "voltar para antes disto".
create table if not exists public.assistant_history (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  request text not null default '' check (char_length(request) <= 500),
  summary text not null default '' check (char_length(summary) <= 1000),
  before jsonb not null default '{}'::jsonb,      -- tema + campos do perfil antes do pedido
  undo jsonb not null default '[]'::jsonb,        -- operações para desfazer a estante
  reverted boolean not null default false,
  check (pg_column_size(before) + pg_column_size(undo) < 300000)
);
create index if not exists assistant_history_profile on public.assistant_history (profile_id, id desc);
alter table public.assistant_history enable row level security;
drop policy if exists "historico: vejo o meu" on public.assistant_history;
drop policy if exists "historico: crio o meu" on public.assistant_history;
drop policy if exists "historico: marco o meu" on public.assistant_history;
create policy "historico: vejo o meu" on public.assistant_history for select using (profile_id = auth.uid());
create policy "historico: crio o meu" on public.assistant_history for insert with check (profile_id = auth.uid());
create policy "historico: marco o meu" on public.assistant_history for update using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select, insert, update on public.assistant_history to authenticated;

-- guarda só os 60 mais recentes de cada pessoa
create or replace function public.trim_assistant_history() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from assistant_history where profile_id = new.profile_id and id not in (
    select id from assistant_history where profile_id = new.profile_id order by id desc limit 60);
  return null;
end $$;
drop trigger if exists assistant_history_trim on public.assistant_history;
create trigger assistant_history_trim after insert on public.assistant_history
  for each row execute function public.trim_assistant_history();
select 'ok historico' as r;
