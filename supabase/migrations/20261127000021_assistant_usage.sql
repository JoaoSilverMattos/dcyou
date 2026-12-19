-- Assistente de estante (IA): limite diário de pedidos por pessoa.
create table if not exists public.assistant_usage (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default (now() at time zone 'America/Sao_Paulo')::date,
  count int not null default 0,
  primary key (profile_id, day)
);
alter table public.assistant_usage enable row level security;
drop policy if exists "vejo meu uso do assistente" on public.assistant_usage;
create policy "vejo meu uso do assistente" on public.assistant_usage for select using (profile_id = auth.uid());
grant select on public.assistant_usage to authenticated;

-- conta +1 e devolve o total do dia; recusa acima do limite
create or replace function public.bump_assistant_usage(p_limit int)
returns int language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'America/Sao_Paulo')::date; n int;
begin
  if auth.uid() is null then raise exception 'faça login'; end if;
  insert into assistant_usage (profile_id, day, count) values (auth.uid(), d, 1)
    on conflict (profile_id, day) do update set count = assistant_usage.count + 1
    returning count into n;
  if n > greatest(p_limit, 1) then
    update assistant_usage set count = count - 1 where profile_id = auth.uid() and day = d;
    raise exception 'limite diário do assistente';
  end if;
  return n;
end $$;
grant execute on function public.bump_assistant_usage(int) to authenticated;
