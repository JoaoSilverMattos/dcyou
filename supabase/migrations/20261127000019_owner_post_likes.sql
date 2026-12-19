-- Posts do perfil principal do dono (@despertos) começam com 23–47 curtidas.
-- As curtidas reais somam por cima (o contador só sobe/desce a partir daí).
do $$
declare pid uuid;
begin
  select id into pid from public.profiles where username = 'despertos' and not is_demo;
  if pid is null then raise exception 'perfil despertos não encontrado'; end if;
  insert into private.app_config values ('boost_profile', pid::text) on conflict (key) do update set value = excluded.value;
end $$;

create or replace function public.boost_owner_post()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if new.author_id::text = (select value from private.app_config where key = 'boost_profile') then
    new.like_count := new.like_count + 23 + floor(random() * 25)::int;
  end if;
  return new;
end $$;
drop trigger if exists posts_boost_owner on public.posts;
create trigger posts_boost_owner before insert on public.posts for each row execute function public.boost_owner_post();

-- posts que já existem: entram na faixa (sem perder as curtidas reais)
update public.posts set like_count = like_count + 23 + floor(random() * 25)::int
where author_id::text = (select value from private.app_config where key = 'boost_profile')
  and deleted_at is null and like_count < 23;
