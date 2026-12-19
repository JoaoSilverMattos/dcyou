-- Armazenamento de mídia do perfil (avatar, banner, fundo, fotos de posts, áudio do perfil).
-- Cada usuário só escreve na própria pasta: media/<user_id>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 8388608,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media: leitura pública" on storage.objects;
drop policy if exists "media: envio na própria pasta" on storage.objects;
drop policy if exists "media: atualiza a própria pasta" on storage.objects;
drop policy if exists "media: apaga da própria pasta" on storage.objects;

create policy "media: leitura pública" on storage.objects for select
  using (bucket_id = 'media');
create policy "media: envio na própria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: atualiza a própria pasta" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: apaga da própria pasta" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- desfazer: volta o layout para a versão anterior salva no histórico
create or replace function public.undo_layout()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); h profile_layout_history;
begin
  if me is null then raise exception 'login necessário'; end if;
  select * into h from profile_layout_history where profile_id = me order by saved_at desc limit 1;
  if h is null then return null; end if;
  update profile_layouts set theme = h.theme, blocks = h.blocks, version = version + 1, updated_at = now()
    where profile_id = me;
  delete from profile_layout_history where id = h.id;
  return h.theme;
end $$;
revoke execute on function public.undo_layout from public, anon;
grant execute on function public.undo_layout to authenticated;

-- curtidas que EU dei (para pintar o coração); nunca expõe as de outras pessoas
create or replace function public.my_likes(p_posts uuid[])
returns setof uuid language sql stable security definer set search_path = public as $$
  select post_id from post_likes where user_id = auth.uid() and post_id = any(p_posts);
$$;
revoke execute on function public.my_likes from public, anon;
grant execute on function public.my_likes to authenticated;
