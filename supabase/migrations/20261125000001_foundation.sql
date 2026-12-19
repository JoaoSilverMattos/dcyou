-- =====================================================================
-- dcyou — fundação: perfis, layout, posts, curtidas e comentários anônimos,
-- notificações, denúncias e auditoria.
--
-- REGRA DE ANONIMATO
--   * post_likes e comments guardam author/user_id só para: "minha
--     interação", remover, antiabuso e moderação interna auditada.
--   * Nenhuma policy permite que o dono do post leia essas colunas.
--   * O dono lê comentários apenas via get_post_comments(), que não
--     devolve identificadores do autor.
--   * Notificações de curtida/comentário não têm ator.
-- =====================================================================

create extension if not exists citext;

-- ---------- tipos ----------
create type public.user_role as enum ('user', 'moderator', 'admin');
create type public.post_kind as enum ('pensamento', 'foto', 'diario', 'musica', 'texto');
create type public.visibility as enum ('public', 'friends', 'private');

-- ---------- perfis ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username citext not null unique
    check (username ~ '^[a-z0-9_.]{3,24}$'),
  display_name text not null default '' check (char_length(display_name) <= 40),
  bio text not null default '' check (char_length(bio) <= 300),
  avatar_url text,
  banner_url text,
  is_public boolean not null default true,
  -- privacidade de visitas: se false, nunca aparece identificado
  visits_identifiable boolean not null default true,
  matches_opt_in boolean not null default false,
  is_adult boolean not null default false,
  role public.user_role not null default 'user',
  suspended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- layout/tema do perfil (o editor salva aqui)
create table public.profile_layouts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  theme jsonb not null default '{}'::jsonb,
  blocks jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- histórico para desfazer/restaurar (últimas versões)
create table public.profile_layout_history (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  version integer not null,
  theme jsonb not null,
  blocks jsonb not null,
  saved_at timestamptz not null default now()
);
create index on public.profile_layout_history (profile_id, saved_at desc);

-- ---------- posts ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  kind public.post_kind not null default 'texto',
  body text not null default '' check (char_length(body) <= 4000),
  media jsonb not null default '{}'::jsonb,
  visibility public.visibility not null default 'public',
  comments_enabled boolean not null default true,
  like_count integer not null default 0,
  comment_count integer not null default 0,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index on public.posts (author_id, created_at desc) where deleted_at is null;

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  is_owner_reply boolean not null default false,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on public.comments (post_id, created_at) where deleted_at is null;
create index on public.comments (author_id, created_at desc);

-- ---------- notificações / denúncias / auditoria ----------
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  -- payload NUNCA leva ator em 'post_like' e 'post_comment'
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('comment', 'post', 'profile')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id),
  action text not null,
  target text,
  reason text,
  created_at timestamptz not null default now()
);

-- ---------- utilidades ----------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('moderator', 'admin'));
$$;

create or replace function public.can_view_post(p public.posts)
returns boolean language sql stable security definer set search_path = public as $$
  select p.deleted_at is null and (
    p.author_id = auth.uid()
    or (p.visibility = 'public' and exists (select 1 from profiles pr where pr.id = p.author_id and pr.is_public and pr.suspended_at is null))
  );
  -- 'friends' entra na Fase 5 junto com a tabela de amizades
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- ---------- criação automática do perfil no 1º login ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  base text;
  candidate text;
  n int := 0;
begin
  base := lower(regexp_replace(coalesce(meta->>'preferred_username', meta->>'user_name', meta->>'name', split_part(new.email, '@', 1), 'user'), '[^a-zA-Z0-9_.]', '', 'g'));
  base := left(base, 20);
  if char_length(base) < 3 then base := base || 'user'; end if;
  candidate := base;
  while exists (select 1 from profiles where username = candidate) loop
    n := n + 1;
    candidate := left(base, 20) || n::text;
  end loop;

  insert into profiles (id, username, display_name, avatar_url)
  values (new.id, candidate,
          left(coalesce(meta->'custom_claims'->>'global_name', meta->>'full_name', meta->>'name', candidate), 40),
          meta->>'avatar_url');
  insert into profile_layouts (profile_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- contadores + notificações anônimas ----------
create or replace function public.on_like_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  if tg_op = 'INSERT' then
    update posts set like_count = like_count + 1 where id = new.post_id returning author_id into owner;
    if owner is distinct from new.user_id then
      insert into notifications (user_id, type, payload) values (owner, 'post_like', jsonb_build_object('post_id', new.post_id));
    end if;
    return new;
  else
    update posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
    return old;
  end if;
end $$;
create trigger post_likes_count after insert or delete on public.post_likes
  for each row execute function public.on_like_change();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.profile_layouts enable row level security;
alter table public.profile_layout_history enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.audit_log enable row level security;

-- permissões de tabela (o projeto NÃO expõe tabelas novas automaticamente).
-- comments, reports e audit_log ficam sem acesso direto: só via funções.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.profile_layouts, public.posts to anon, authenticated;
grant select on public.profile_layout_history, public.post_likes, public.notifications to authenticated;
grant insert, delete on public.post_likes to authenticated;
grant delete on public.notifications to authenticated;
grant insert on public.reports to authenticated;
grant select on public.reports, public.audit_log to authenticated; -- RLS limita a staff/admin
grant update on public.profile_layouts to authenticated;

-- perfis: públicos visíveis; cada um edita só o seu (e não as colunas sensíveis)
create policy "perfis visíveis" on public.profiles for select
  using ((is_public and suspended_at is null) or id = auth.uid() or public.is_staff());
create policy "edita o próprio perfil" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (username, display_name, bio, avatar_url, banner_url, is_public,
              visits_identifiable, matches_opt_in, is_adult) on public.profiles to authenticated;

create policy "layout visível com o perfil" on public.profile_layouts for select
  using (exists (select 1 from profiles p where p.id = profile_id and ((p.is_public and p.suspended_at is null) or p.id = auth.uid())));
create policy "edita o próprio layout" on public.profile_layouts for update
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy "histórico só do dono" on public.profile_layout_history for select
  using (profile_id = auth.uid());

-- posts
create policy "posts visíveis" on public.posts for select using (public.can_view_post(posts));
create policy "cria os próprios posts" on public.posts for insert with check (author_id = auth.uid());
create policy "edita os próprios posts" on public.posts for update
  using (author_id = auth.uid()) with check (author_id = auth.uid());
revoke update on public.posts from authenticated, anon;
grant update (kind, body, media, visibility, comments_enabled, edited_at, deleted_at) on public.posts to authenticated;
revoke insert on public.posts from authenticated, anon;
grant insert (author_id, kind, body, media, visibility, comments_enabled) on public.posts to authenticated;

-- curtidas: cada um enxerga SÓ a própria curtida. Contagem vem de posts.like_count.
create policy "vejo só minha curtida" on public.post_likes for select using (user_id = auth.uid());
create policy "curto como eu mesmo" on public.post_likes for insert
  with check (user_id = auth.uid() and exists (select 1 from posts p where p.id = post_id and public.can_view_post(p)));
create policy "removo minha curtida" on public.post_likes for delete using (user_id = auth.uid());

-- comentários: SEM policy de select/insert direto. Tudo passa pelas funções abaixo.
-- (RLS ligado + nenhuma policy = nenhuma leitura via API para ninguém)

-- notificações: só as minhas
create policy "minhas notificações" on public.notifications for select using (user_id = auth.uid());
create policy "marco como lida" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "apago as minhas" on public.notifications for delete using (user_id = auth.uid());
revoke update on public.notifications from authenticated, anon;
grant update (read_at) on public.notifications to authenticated;

-- denúncias: crio as minhas; staff lê
create policy "denuncio" on public.reports for insert with check (reporter_id = auth.uid());
create policy "staff lê denúncias" on public.reports for select using (public.is_staff());

-- auditoria: só admin lê; ninguém escreve direto
create policy "admin lê auditoria" on public.audit_log for select
  using (exists (select 1 from profiles where id = auth.uid() and role = 'admin'));

-- ---------- API de comentários (anônima por construção) ----------

-- comentar (com limite de frequência: 5 por minuto)
create or replace function public.add_comment(p_post uuid, p_body text, p_parent uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  post posts;
  is_owner boolean;
  new_id uuid;
begin
  if me is null then raise exception 'login necessário'; end if;
  select * into post from posts where id = p_post;
  if post is null or not public.can_view_post(post) then raise exception 'post indisponível'; end if;
  if not post.comments_enabled then raise exception 'comentários desativados'; end if;
  if (select count(*) from comments where author_id = me and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'calma: muitos comentários em pouco tempo';
  end if;
  is_owner := post.author_id = me;
  -- dono só responde a comentários existentes; visitante não responde a respostas
  if is_owner and p_parent is null then raise exception 'o dono responde a um comentário'; end if;
  if not is_owner and p_parent is not null then raise exception 'resposta não permitida'; end if;
  if p_parent is not null and not exists (select 1 from comments where id = p_parent and post_id = p_post and deleted_at is null) then
    raise exception 'comentário não encontrado';
  end if;

  insert into comments (post_id, author_id, parent_id, is_owner_reply, body)
  values (p_post, me, p_parent, is_owner, btrim(p_body))
  returning id into new_id;

  update posts set comment_count = comment_count + 1 where id = p_post and not is_owner;

  if not is_owner then
    insert into notifications (user_id, type, payload)
    values (post.author_id, 'post_comment', jsonb_build_object('post_id', p_post));
  end if;
  return new_id;
end $$;

-- ler comentários:
--   dono do post  -> todos, SEM qualquer identificador do autor
--   outra pessoa  -> só os próprios comentários + respostas do dono a eles
create or replace function public.get_post_comments(p_post uuid)
returns table (id uuid, parent_id uuid, body text, created_at timestamptz, is_mine boolean, is_owner_reply boolean)
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); owner uuid;
begin
  if me is null then return; end if;
  select author_id into owner from posts where posts.id = p_post and deleted_at is null;
  if owner is null then return; end if;

  if owner = me then
    return query
      select c.id, c.parent_id, c.body, c.created_at, c.author_id = me, c.is_owner_reply
      from comments c where c.post_id = p_post and c.deleted_at is null
      order by c.created_at;
  else
    return query
      select c.id, c.parent_id, c.body, c.created_at, c.author_id = me, c.is_owner_reply
      from comments c
      where c.post_id = p_post and c.deleted_at is null
        and (c.author_id = me
             or (c.is_owner_reply and c.parent_id in (select x.id from comments x where x.post_id = p_post and x.author_id = me)))
      order by c.created_at;
  end if;
end $$;

-- apagar: o autor apaga o seu; o dono do post modera qualquer um do seu post
create or replace function public.delete_comment(p_comment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); c comments; owner uuid;
begin
  select * into c from comments where id = p_comment and deleted_at is null;
  if c is null then return; end if;
  select author_id into owner from posts where id = c.post_id;
  if me is distinct from c.author_id and me is distinct from owner then raise exception 'sem permissão'; end if;
  update comments set deleted_at = now() where id = p_comment or parent_id = p_comment;
  if not c.is_owner_reply then
    update posts set comment_count = greatest(comment_count - 1, 0) where id = c.post_id;
  end if;
end $$;

-- denunciar comentário (o dono denuncia sem saber quem escreveu)
create or replace function public.report_comment(p_comment uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'login necessário'; end if;
  if not exists (
    select 1 from comments c join posts p on p.id = c.post_id
    where c.id = p_comment and (p.author_id = me or c.author_id = me)
  ) then raise exception 'sem permissão'; end if;
  insert into reports (reporter_id, target_type, target_id, reason) values (me, 'comment', p_comment, p_reason);
end $$;

-- moderação interna: revelar autor SÓ para staff, com motivo e auditoria
create or replace function public.mod_comment_author(p_comment uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  if not public.is_staff() then raise exception 'sem permissão'; end if;
  if coalesce(char_length(btrim(p_reason)), 0) < 10 then raise exception 'justifique o acesso'; end if;
  select author_id into a from comments where id = p_comment;
  insert into audit_log (actor_id, action, target, reason) values (auth.uid(), 'reveal_comment_author', p_comment::text, p_reason);
  return a;
end $$;

-- curtir/descurtir (atalho; também dá pela tabela com RLS)
create or replace function public.toggle_like(p_post uuid)
returns table (liked boolean, like_count integer)
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); post posts;
begin
  if me is null then raise exception 'login necessário'; end if;
  select * into post from posts where id = p_post;
  if post is null or not public.can_view_post(post) then raise exception 'post indisponível'; end if;
  if exists (select 1 from post_likes where post_id = p_post and user_id = me) then
    delete from post_likes where post_id = p_post and user_id = me;
  else
    insert into post_likes (post_id, user_id) values (p_post, me);
  end if;
  return query select exists (select 1 from post_likes where post_id = p_post and user_id = me), p.like_count from posts p where p.id = p_post;
end $$;

-- salvar layout com histórico (mantém as 30 últimas versões)
create or replace function public.save_layout(p_theme jsonb, p_blocks jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); v int;
begin
  if me is null then raise exception 'login necessário'; end if;
  if pg_column_size(p_theme) + pg_column_size(p_blocks) > 200000 then raise exception 'layout grande demais'; end if;
  insert into profile_layout_history (profile_id, version, theme, blocks)
    select profile_id, version, theme, blocks from profile_layouts where profile_id = me;
  update profile_layouts set theme = p_theme, blocks = p_blocks, version = version + 1, updated_at = now()
    where profile_id = me returning version into v;
  delete from profile_layout_history where profile_id = me and id not in (
    select id from profile_layout_history where profile_id = me order by saved_at desc limit 30);
  return v;
end $$;

-- permissões das funções
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
grant execute on function public.add_comment, public.get_post_comments, public.delete_comment,
  public.report_comment, public.toggle_like, public.save_layout, public.mod_comment_author to authenticated;
grant execute on function public.can_view_post, public.is_staff to anon, authenticated;
