-- Assinatura "Quem visitou" também pelo LivePix (aprovação manual pelo dono do site).
-- A pessoa escreve o código do pedido na mensagem do LivePix.
alter table public.pix_orders drop constraint if exists pix_orders_provider_check;
alter table public.pix_orders add constraint pix_orders_provider_check check (provider in ('manual', 'mercadopago', 'livepix'));

create or replace function public.create_livepix_order()
returns public.pix_orders language plpgsql security definer set search_path = public as $$
declare o pix_orders;
begin
  if auth.uid() is null then raise exception 'faça login'; end if;
  -- reaproveita um pedido LivePix pendente recente
  select * into o from pix_orders
    where user_id = auth.uid() and kind = 'visitors' and status = 'pending' and provider = 'livepix' and created_at > now() - interval '3 days'
    order by created_at desc limit 1;
  if found then return o; end if;
  insert into pix_orders (user_id, kind, amount_cents, txid, provider)
  values (auth.uid(), 'visitors', 499, 'DCY' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), 'livepix')
  returning * into o;
  return o;
end $$;
grant execute on function public.create_livepix_order() to authenticated;
