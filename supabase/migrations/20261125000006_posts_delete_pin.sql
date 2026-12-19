-- Apagar post: o UPDATE direto de deleted_at falhava porque a linha deixava de ser
-- visível pela policy de leitura. Agora é uma função que confere o dono.
create or replace function public.delete_post(p_post uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); img text;
begin
  if me is null then raise exception 'login necessário'; end if;
  update posts set deleted_at = now(), pinned = false
   where id = p_post and author_id = me and deleted_at is null
   returning media->>'image' into img;
  if not found then raise exception 'post não encontrado'; end if;
  return img; -- o cliente apaga o arquivo do Storage
end $$;

-- fixar post no topo (no máximo 1 fixado por perfil)
alter table public.posts add column if not exists pinned boolean not null default false;
grant update (pinned) on public.posts to authenticated;

create or replace function public.posts_one_pinned()
returns trigger language plpgsql as $$
begin
  if new.pinned then
    update posts set pinned = false where author_id = new.author_id and id <> new.id and pinned;
  end if;
  return new;
end $$;
drop trigger if exists posts_one_pinned on public.posts;
create trigger posts_one_pinned after update of pinned on public.posts for each row execute function public.posts_one_pinned();

revoke execute on function public.delete_post from public, anon;
grant execute on function public.delete_post to authenticated;
