-- =====================================================================
-- Visitas do perfil + assinatura "Quem visitou" (R$ 4,99/mês via Pix).
--  * O TOTAL de visitas é público (profiles.visit_count) e conta todo mundo,
--    inclusive quem não está logado e quem está em modo fantasma.
--  * QUEM visitou só aparece para o dono com assinatura ativa, e nunca para
--    visitas em modo fantasma (visits_identifiable = false): essas são gravadas
--    sem visitor_id, então nem o banco sabe quem foi.
--  * Pix por QR Code estático na chave do dono do site: o pagamento é aprovado
--    por um admin (approve_pix_order), que libera 30 dias.
-- =====================================================================

alter table public.profiles add column if not exists visit_count bigint not null default 0;

create table if not exists public.profile_visits (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  visitor_id uuid references public.profiles (id) on delete set null, -- null = anônimo ou fantasma
  created_at timestamptz not null default now()
);
create index if not exists profile_visits_profile_idx on public.profile_visits (profile_id, created_at desc);
create index if not exists profile_visits_visitor_idx on public.profile_visits (visitor_id, profile_id, created_at desc);
alter table public.profile_visits enable row level security;
-- sem policies e sem grants: só as funções abaixo leem/escrevem.

create table if not exists public.subscriptions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan text not null check (plan in ('visitors')),
  paid_until timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, plan)
);
alter table public.subscriptions enable row level security;
drop policy if exists "vejo minha assinatura" on public.subscriptions;
create policy "vejo minha assinatura" on public.subscriptions for select using (user_id = auth.uid() or public.is_staff());
grant select on public.subscriptions to authenticated;

create table if not exists public.pix_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('visitors')),
  amount_cents integer not null check (amount_cents > 0),
  txid text not null unique check (txid ~ '^[A-Z0-9]{8,25}$'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  approved_by uuid references public.profiles (id)
);
create index if not exists pix_orders_status_idx on public.pix_orders (status, created_at desc);
alter table public.pix_orders enable row level security;
drop policy if exists "vejo meus pedidos" on public.pix_orders;
create policy "vejo meus pedidos" on public.pix_orders for select using (user_id = auth.uid() or public.is_staff());
grant select on public.pix_orders to authenticated;

-- ---------- registrar visita ----------
create or replace function public.record_visit(p_profile uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  ident boolean;
  total bigint;
begin
  if not exists (select 1 from profiles where id = p_profile and is_public and suspended_at is null) then
    return null;
  end if;
  if me = p_profile then
    select visit_count into total from profiles where id = p_profile;
    return total; -- o dono não conta visita no próprio perfil
  end if;
  if me is not null then
    select visits_identifiable into ident from profiles where id = me;
    -- mesma pessoa identificada: no máximo 1 visita por hora no mesmo perfil
    if ident and exists (select 1 from profile_visits where profile_id = p_profile and visitor_id = me and created_at > now() - interval '1 hour') then
      select visit_count into total from profiles where id = p_profile;
      return total;
    end if;
  end if;
  insert into profile_visits (profile_id, visitor_id) values (p_profile, case when ident then me end);
  update profiles set visit_count = visit_count + 1 where id = p_profile returning visit_count into total;
  return total;
end $$;
revoke all on function public.record_visit(uuid) from public;
grant execute on function public.record_visit(uuid) to anon, authenticated;

-- ---------- assinatura ----------
create or replace function public.visitors_paid_until()
returns timestamptz language sql stable security definer set search_path = public as $$
  select paid_until from subscriptions where user_id = auth.uid() and plan = 'visitors';
$$;
grant execute on function public.visitors_paid_until() to authenticated;

-- quem visitou o MEU perfil (só com assinatura ativa; fantasmas/anônimos vêm agregados)
create or replace function public.get_my_visitors(p_limit int default 100)
returns table (username citext, display_name text, avatar_url text, visited_at timestamptz, visits bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'faça login'; end if;
  if not exists (select 1 from subscriptions where user_id = auth.uid() and plan = 'visitors' and paid_until > now()) then
    raise exception 'assinatura necessária';
  end if;
  return query
    select p.username, p.display_name, p.avatar_url, max(v.created_at), count(*)::bigint
    from profile_visits v join profiles p on p.id = v.visitor_id
    where v.profile_id = auth.uid() and p.suspended_at is null
    group by p.id
    order by max(v.created_at) desc
    limit least(greatest(p_limit, 1), 500);
end $$;
grant execute on function public.get_my_visitors(int) to authenticated;

-- visitas sem identificação (deslogados + modo fantasma) do meu perfil — só o número
create or replace function public.my_hidden_visits()
returns bigint language sql stable security definer set search_path = public as $$
  select count(*) from profile_visits where profile_id = auth.uid() and visitor_id is null;
$$;
grant execute on function public.my_hidden_visits() to authenticated;

-- ---------- pedidos Pix ----------
create or replace function public.create_visitors_order()
returns public.pix_orders language plpgsql security definer set search_path = public as $$
declare o pix_orders;
begin
  if auth.uid() is null then raise exception 'faça login'; end if;
  -- reaproveita um pedido pendente recente (evita lixo de pedidos)
  select * into o from pix_orders
    where user_id = auth.uid() and kind = 'visitors' and status = 'pending' and created_at > now() - interval '2 days'
    order by created_at desc limit 1;
  if found then return o; end if;
  insert into pix_orders (user_id, kind, amount_cents, txid)
  values (auth.uid(), 'visitors', 499, 'DCY' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 17)))
  returning * into o;
  return o;
end $$;
grant execute on function public.create_visitors_order() to authenticated;

create or replace function public.approve_pix_order(p_order uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare o pix_orders; until_ts timestamptz;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'só admin'; end if;
  update pix_orders set status = 'paid', paid_at = now(), approved_by = auth.uid()
    where id = p_order and status = 'pending' returning * into o;
  if not found then raise exception 'pedido não está pendente'; end if;
  insert into subscriptions (user_id, plan, paid_until) values (o.user_id, 'visitors', now() + interval '30 days')
  on conflict (user_id, plan) do update
    set paid_until = greatest(subscriptions.paid_until, now()) + interval '30 days', updated_at = now()
  returning paid_until into until_ts;
  insert into notifications (user_id, type, payload) values (o.user_id, 'subscription_paid', jsonb_build_object('plan', 'visitors', 'paid_until', until_ts));
  insert into audit_log (actor_id, action, target) values (auth.uid(), 'approve_pix_order', p_order::text);
  return until_ts;
end $$;
grant execute on function public.approve_pix_order(uuid) to authenticated;

create or replace function public.cancel_pix_order(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'admin') then raise exception 'só admin'; end if;
  update pix_orders set status = 'cancelled' where id = p_order and status = 'pending';
  insert into audit_log (actor_id, action, target) values (auth.uid(), 'cancel_pix_order', p_order::text);
end $$;
grant execute on function public.cancel_pix_order(uuid) to authenticated;

-- lista de pedidos para o painel (admin), com o @ de quem pediu
create or replace function public.admin_pix_orders(p_status text default 'pending')
returns table (id uuid, username citext, amount_cents int, txid text, status text, created_at timestamptz, paid_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles pr where pr.id = auth.uid() and pr.role = 'admin') then raise exception 'só admin'; end if;
  return query
    select o.id, p.username, o.amount_cents, o.txid, o.status, o.created_at, o.paid_at
    from pix_orders o join profiles p on p.id = o.user_id
    where p_status = 'all' or o.status = p_status
    order by o.created_at desc limit 200;
end $$;
grant execute on function public.admin_pix_orders(text) to authenticated;

-- perfis de demonstração ganham um número de visitas plausível
update public.profiles set visit_count = (20 + floor(random() * 900))::bigint where is_demo and visit_count = 0;
