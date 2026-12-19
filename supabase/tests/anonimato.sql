-- Teste de anonimato: rode no SQL editor. Cria 3 usuários de teste, simula cada um
-- e apaga tudo no final. Todas as linhas de resultado devem ter ok = true.
create temp table t (n serial, teste text, ok boolean, detalhe text);
grant insert, select on t to authenticated, anon;
grant usage on sequence t_n_seq to authenticated, anon;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'dono@teste.local',  '{"name":"Dono Teste"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'fa@teste.local',    '{"name":"Fa Teste"}', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a3', 'outro@teste.local', '{"name":"Outro Teste"}', 'authenticated', 'authenticated');

do $$
declare
  dono uuid := '00000000-0000-0000-0000-0000000000a1';
  fa uuid := '00000000-0000-0000-0000-0000000000a2';
  outro uuid := '00000000-0000-0000-0000-0000000000a3';
  pid uuid; cid uuid; n int; b boolean; r record;
begin
  insert into t (teste, ok, detalhe) select 'perfis criados no 1º login', count(*) = 3, string_agg(username::text, ', ')
    from profiles where id in (dono, fa, outro);

  -- dono publica
  perform set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into posts (author_id, body) values (dono, 'post de teste') returning id into pid;
  begin
    insert into posts (author_id, body) values (fa, 'post falso');
    insert into t (teste, ok) values ('não publica em nome de outro', false);
  exception when others then insert into t (teste, ok, detalhe) values ('não publica em nome de outro', true, sqlerrm); end;
  begin
    update posts set like_count = 999 where id = pid;
    insert into t (teste, ok) values ('não altera contador de curtidas', false);
  exception when insufficient_privilege then insert into t (teste, ok, detalhe) values ('não altera contador de curtidas', true, sqlerrm); end;
  reset role;

  -- fã curte e comenta
  perform set_config('request.jwt.claims', json_build_object('sub', fa, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.toggle_like(pid);
  perform public.add_comment(pid, 'comentário do fã');
  select count(*) into n from post_likes where post_id = pid;
  insert into t (teste, ok, detalhe) values ('fã vê a própria curtida', n = 1, n::text);
  begin
    insert into post_likes (post_id, user_id) values (pid, outro);
    insert into t (teste, ok) values ('não curte em nome de outro', false);
  exception when others then insert into t (teste, ok, detalhe) values ('não curte em nome de outro', true, sqlerrm); end;
  reset role;

  -- dono olha o post
  perform set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from post_likes where post_id = pid;
  insert into t (teste, ok, detalhe) values ('dono NÃO vê quem curtiu', n = 0, n || ' linhas visíveis');
  select like_count, comment_count into r from posts where id = pid;
  insert into t (teste, ok, detalhe) values ('dono vê só as contagens', r.like_count = 1 and r.comment_count = 1, r.like_count || ' curtida, ' || r.comment_count || ' comentário');
  begin
    select count(*) into n from comments;
    insert into t (teste, ok, detalhe) values ('dono NÃO lê a tabela de comentários', false, n::text);
  exception when insufficient_privilege then insert into t (teste, ok, detalhe) values ('dono NÃO lê a tabela de comentários', true, sqlerrm); end;
  select count(*), bool_or(c.is_mine) into n, b from public.get_post_comments(pid) c;
  insert into t (teste, ok, detalhe) values ('dono lê o comentário, sem autor', n = 1 and not b, n || ' comentário, is_mine=' || b);
  select bool_and(payload - 'post_id' = '{}'::jsonb), count(*) into b, n from notifications where user_id = dono;
  insert into t (teste, ok, detalhe) values ('notificações sem quem foi', b and n = 2, n || ' notificações');
  select c.id into cid from public.get_post_comments(pid) c limit 1;
  perform public.add_comment(pid, 'resposta do dono', cid);
  perform public.report_comment(cid, 'teste de denúncia');
  insert into t (teste, ok) values ('dono responde e denuncia sem saber o autor', true);
  begin
    perform public.mod_comment_author(cid, 'tentativa do dono de descobrir');
    insert into t (teste, ok) values ('dono NÃO revela o autor', false);
  exception when others then insert into t (teste, ok, detalhe) values ('dono NÃO revela o autor', true, sqlerrm); end;
  reset role;

  -- fã vê a resposta
  perform set_config('request.jwt.claims', json_build_object('sub', fa, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.get_post_comments(pid);
  insert into t (teste, ok, detalhe) values ('fã vê o próprio comentário e a resposta', n = 2, n::text);
  reset role;

  -- terceiro não vê comentários de ninguém
  perform set_config('request.jwt.claims', json_build_object('sub', outro, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.get_post_comments(pid);
  insert into t (teste, ok, detalhe) values ('outra pessoa não vê comentários alheios', n = 0, n::text);
  reset role;

  -- visitante sem login
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into n from posts where id = pid;
  insert into t (teste, ok, detalhe) values ('visitante vê o post público', n = 1, n::text);
  begin
    perform public.add_comment(pid, 'anon');
    insert into t (teste, ok) values ('visitante não comenta', false);
  exception when others then insert into t (teste, ok, detalhe) values ('visitante não comenta', true, sqlerrm); end;
  reset role;
end $$;

delete from auth.users where email like '%@teste.local';
select teste, ok, detalhe from t order by n;
