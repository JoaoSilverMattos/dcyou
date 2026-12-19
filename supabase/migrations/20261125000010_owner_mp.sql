-- =====================================================================
-- 1) Painel de admin SÓ para o dono do site (@usernevervail, por id fixo).
-- 2) Pix automático pelo Mercado Pago: o servidor confere o pedido na API
--    do MP e confirma aqui com um segredo que só o servidor conhece.
-- =====================================================================

-- ---------- dono do site ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.app_config (key text primary key, value text not null);

do $$
declare owner uuid;
begin
  select id into owner from public.profiles where username = 'usernevervail' and not is_demo;
  if owner is null then raise exception 'conta usernevervail não encontrada'; end if;
  insert into private.app_config values ('site_owner', owner::text) on conflict (key) do update set value = excluded.value;
  -- só o SHA-256 do segredo PIX_CONFIRM_SECRET (que fica apenas na Vercel)
  insert into private.app_config values ('pix_confirm_sha256', 'b85f8088d88efb1b7a4535857d786eb1c468c5876e7bc32f4bfd53c114418ba7')
    on conflict (key) do update set value = excluded.value;
end $$;

create or replace function public.is_site_owner()
returns boolean language sql stable security definer set search_path = public, private as $$
  select auth.uid() is not null and auth.uid()::text = (select value from private.app_config where key = 'site_owner');
$$;
grant execute on function public.is_site_owner() to anon, authenticated;

-- só o dono pode ter role admin; qualquer outro admin vira user
update public.profiles set role = 'user'
  where role = 'admin' and id::text <> (select value from private.app_config where key = 'site_owner');
update public.profiles set role = 'admin'
  where id::text = (select value from private.app_config where key = 'site_owner');

create or replace function public.only_owner_admin()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if new.role = 'admin' and new.id::text <> (select value from private.app_config where key = 'site_owner') then
    raise exception 'apenas o dono do site pode ser admin';
  end if;
  return new;
end $$;
drop trigger if exists profiles_only_owner_admin on public.profiles;
create trigger profiles_only_owner_admin before insert or update of role on public.profiles
  for each row execute function public.only_owner_admin();

-- ---------- pedidos: dados do Mercado Pago ----------
alter table public.pix_orders add column if not exists provider text not null default 'manual' check (provider in ('manual', 'mercadopago'));
alter table public.pix_orders add column if not exists mp_order_id text check (mp_order_id is null or mp_order_id ~ '^[A-Za-z0-9]{4,40}$');
alter table public.pix_orders add column if not exists mp_qr text check (mp_qr is null or char_length(mp_qr) <= 1000);
alter table public.pix_orders add column if not exists mp_expires_at timestamptz;

-- liberação (comum ao automático e ao manual)
create or replace function private.grant_visitors(o public.pix_orders)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare until_ts timestamptz;
begin
  insert into subscriptions (user_id, plan, paid_until) values (o.user_id, 'visitors', now() + interval '30 days')
  on conflict (user_id, plan) do update
    set paid_until = greatest(subscriptions.paid_until, now()) + interval '30 days', updated_at = now()
  returning paid_until into until_ts;
  insert into notifications (user_id, type, payload) values (o.user_id, 'subscription_paid', jsonb_build_object('plan', 'visitors', 'paid_until', until_ts));
  return until_ts;
end $$;
revoke all on function private.grant_visitors(public.pix_orders) from public, anon, authenticated;

-- pedido novo (ou o pendente ainda válido) para o Mercado Pago
create or replace function public.create_visitors_order()
returns public.pix_orders language plpgsql security definer set search_path = public as $$
declare o pix_orders;
begin
  if auth.uid() is null then raise exception 'faça login'; end if;
  select * into o from pix_orders
    where user_id = auth.uid() and kind = 'visitors' and status = 'pending' and provider = 'mercadopago'
      and (mp_expires_at is null or mp_expires_at > now() + interval '2 minutes')
    order by created_at desc limit 1;
  if found then return o; end if;
  -- pedidos antigos sem pagamento ficam cancelados
  update pix_orders set status = 'cancelled'
    where user_id = auth.uid() and kind = 'visitors' and status = 'pending' and provider = 'mercadopago' and mp_expires_at <= now();
  insert into pix_orders (user_id, kind, amount_cents, txid, provider)
  values (auth.uid(), 'visitors', 499, 'DCY' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 17)), 'mercadopago')
  returning * into o;
  return o;
end $$;

-- o servidor guarda o Pix gerado no MP (só no pedido pendente da própria pessoa)
create or replace function public.attach_mp_order(p_order uuid, p_mp_id text, p_qr text, p_expires timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  update pix_orders set mp_order_id = p_mp_id, mp_qr = p_qr, mp_expires_at = p_expires
    where id = p_order and user_id = auth.uid() and status = 'pending' and provider = 'mercadopago' and mp_order_id is null;
end $$;
grant execute on function public.attach_mp_order(uuid, text, text, timestamptz) to authenticated;

-- confirmação automática: chamada pelo servidor depois de conferir o pedido na API do MP
create or replace function public.confirm_mp_order(p_order uuid, p_mp_id text, p_amount_cents int, p_secret text)
returns text language plpgsql security definer set search_path = public, private, extensions as $$
declare o pix_orders;
begin
  if p_secret is null or encode(extensions.digest(p_secret, 'sha256'), 'hex') <> (select value from private.app_config where key = 'pix_confirm_sha256') then
    raise exception 'não autorizado';
  end if;
  select * into o from pix_orders where id = p_order for update;
  if not found then return 'not_found'; end if;
  if o.status = 'paid' then return 'already_paid'; end if;
  if p_amount_cents < o.amount_cents then return 'wrong_amount'; end if;
  update pix_orders set status = 'paid', paid_at = now(), mp_order_id = coalesce(mp_order_id, p_mp_id), provider = 'mercadopago'
    where id = p_order returning * into o;
  perform private.grant_visitors(o);
  insert into audit_log (actor_id, action, target) values (null, 'mp_auto_confirm', p_order::text || ' / ' || p_mp_id);
  return 'paid';
end $$;
revoke all on function public.confirm_mp_order(uuid, text, int, text) from public;
grant execute on function public.confirm_mp_order(uuid, text, int, text) to anon, authenticated;

-- ---------- funções de admin: só o dono ----------
create or replace function public.approve_pix_order(p_order uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare o pix_orders; until_ts timestamptz;
begin
  if not public.is_site_owner() then raise exception 'só o dono do site'; end if;
  update pix_orders set status = 'paid', paid_at = now(), approved_by = auth.uid()
    where id = p_order and status = 'pending' returning * into o;
  if not found then raise exception 'pedido não está pendente'; end if;
  until_ts := private.grant_visitors(o);
  insert into audit_log (actor_id, action, target) values (auth.uid(), 'approve_pix_order', p_order::text);
  return until_ts;
end $$;

create or replace function public.cancel_pix_order(p_order uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_site_owner() then raise exception 'só o dono do site'; end if;
  update pix_orders set status = 'cancelled' where id = p_order and status = 'pending';
  insert into audit_log (actor_id, action, target) values (auth.uid(), 'cancel_pix_order', p_order::text);
end $$;

drop function if exists public.admin_pix_orders(text);
create function public.admin_pix_orders(p_status text default 'pending')
returns table (id uuid, username citext, amount_cents int, txid text, status text, provider text, created_at timestamptz, paid_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_site_owner() then raise exception 'só o dono do site'; end if;
  return query
    select o.id, p.username, o.amount_cents, o.txid, o.status, o.provider, o.created_at, o.paid_at
    from pix_orders o join profiles p on p.id = o.user_id
    where p_status = 'all' or o.status = p_status
    order by o.created_at desc limit 200;
end $$;
grant execute on function public.admin_pix_orders(text) to authenticated;

-- pedidos e assinaturas: além da própria pessoa, só o dono vê
drop policy if exists "vejo minha assinatura" on public.subscriptions;
create policy "vejo minha assinatura" on public.subscriptions for select using (user_id = auth.uid() or public.is_site_owner());
drop policy if exists "vejo meus pedidos" on public.pix_orders;
create policy "vejo meus pedidos" on public.pix_orders for select using (user_id = auth.uid() or public.is_site_owner());
