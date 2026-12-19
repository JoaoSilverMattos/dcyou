-- Salva só as partes do tema que mudaram (merge no 1º nível), para uma aba antiga
-- não apagar o que outra aba (ou o assistente) acabou de salvar.
create or replace function public.patch_layout(p_patch jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); v int;
begin
  if me is null then raise exception 'login necessário'; end if;
  if jsonb_typeof(p_patch) <> 'object' then raise exception 'formato inválido'; end if;
  if pg_column_size(p_patch) > 200000 then raise exception 'layout grande demais'; end if;
  insert into profile_layout_history (profile_id, version, theme, blocks)
    select profile_id, version, theme, blocks from profile_layouts where profile_id = me;
  update profile_layouts set theme = coalesce(theme, '{}'::jsonb) || p_patch, version = version + 1, updated_at = now()
    where profile_id = me and pg_column_size(coalesce(theme, '{}'::jsonb) || p_patch) <= 200000
    returning version into v;
  if v is null then raise exception 'layout grande demais'; end if;
  delete from profile_layout_history where profile_id = me and id not in (
    select id from profile_layout_history where profile_id = me order by saved_at desc limit 30);
  return v;
end $$;
grant execute on function public.patch_layout(jsonb) to authenticated;
select 'ok patch' as r;
