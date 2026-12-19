-- =====================================================================
-- Perfis de DEMONSTRAÇÃO (120) para a vitrine do Explorar.
--  * marcados com profiles.is_demo = true
--  * não fazem login (sem senha nem identidade de provedor)
--  * não interagem com perfis reais (não curtem, não comentam, não visitam)
-- Apagar todos:
--   delete from auth.users where id in (select id from public.profiles where is_demo);
-- =====================================================================

alter table public.profiles add column if not exists is_demo boolean not null default false;

do $$
declare
  first_n text[] := array['ana','bia','caio','duda','enzo','gabi','heitor','isa','joao','julia','kaio','lara','leo','lia','lucas','luna','maju','malu','mari','mateus','mel','miguel','nina','otavio','pedro','rafa','sofia','theo','vini','yasmin','alice','arthur','bruno','carol','davi','eloa','felipe','giovana','helena','igor','jade','luiza','manu','nicolas','olivia','paulo','rebeca','samuel','tati','valentina','vitor','wesley','lorena','diego','clara','fernanda','gustavo','laura','marcos','camila'];
  last_n text[] := array['Moreira','Andrade','Costa','Lima','Rocha','Alves','Teixeira','Duarte','Farias','Prado','Nunes','Barros','Campos','Ribeiro','Pires','Cardoso','Melo','Viana','Freitas','Siqueira'];
  handle text[] := array['','_','.','x','zin','_dev','.art','_gg','vibes','lol','.jpg','_oficial','rs','ttt','_99','07','_br'];
  nick text[] := array['lua','nyx','kairo','sol','zero','pixel','vento','nebula','kuro','mira','echo','noir','astra','sable','rune','ivy','orion','lumi','vesper','cinder'];
  decor text[] := array['','','',' ♱',' ☾',' ✦',' ⋆',' ♡',' ★'];
  bios text[] := array[
    'estudante de design, viciada em café e em trilha sonora de jogo','zerando a backlog um jogo por vez (mentira, comprando mais)',
    'Curitiba ☔ | souls-like e chá preto','escrevo coisas que ninguém pediu','dev de dia, healer de noite','leitora lenta, mas leitora',
    'aqui é só vibe. sem pressa.','fotografia analógica, gatos e jogos indie','speedrunner amador, perdedor profissional',
    'colecionando livros que não vou ler esse ano','nordestino, forrozeiro e jogador de RPG de mesa','músico nas horas vagas, ansioso em tempo integral',
    'se tiver mapa grande eu jogo','platinando tudo que dá','Porto Alegre | ciência da computação | sono atrasado','desenho, jogo e reclamo do calor',
    'minha estante tem mais jogo que livro e tá tudo bem','pensamentos soltos e playlists longas','aprendendo japonês pelos jogos',
    'BH ⛰️ café, pão de queijo e Hollow Knight','só passando pra deixar minha marca','streamer pequena, coração grande',
    'joguei Stardew por 400h e não me arrependo','terror, mistério e livros do Stephen King','fazendo pixel art e perdendo no ranked',
    'Recife 🌊 | engenharia | jogos de luta','procurando squad pra jogar à noite','escrevendo um livro desde 2019',
    'manauara, apaixonada por fantasia e dragões','', '', ''];
  statuses text[] := array['jogando agora','lendo','ouvindo música','de boa','estudando','sumida','online à noite','fazendo nada','trabalhando',''];
  quotes text[] := array['tudo passa.','o que é seu encontra você.','um dia de cada vez.','não existe save point na vida.','vai dar certo.','menos ruído, mais música.','','',''];
  tags text[] := array['ARTISTA','GAMER','LEITORA','DEV','MÚSICO','STREAMER','','',''];
  modes text[] := array['pergaminho','abismo','cinza','sangue','neon','minimal','editorial','blurple'];
  accents text[] := array['#b8863b','#c0392b','#8e44ad','#2e86de','#16a085','#e67e22','#e84393','#00b894','#6c5ce7','#d4af37','#ff6b81','#5865f2'];
  fonts text[] := array['gothic','roman','serif','modern','script','mono','pixel'];
  parts text[] := array['ash','snow','stars','rain','petals','none','none'];
  av_styles text[] := array['notionists','notionists','lorelei','adventurer-neutral','glass','thumbs'];
  av_bg text[] := array['b6e3f4','c0aede','d1d4f9','ffd5dc','ffdfbf','e8e2d8'];
  posts_t text[] := array[
    'finalmente zerei. que final, gente.','alguém mais acorda e já pensa em café?','hoje o dia rendeu, amanhã eu descanso (mentira)',
    'recomendo demais esse livro, terminei em dois dias','montei meu perfil, o que acharam?','chuva lá fora, jogo aqui dentro',
    'não sei se jogo ou se durmo. vou jogar.','playlist nova no ar, só música calma','200 horas e ainda descobrindo coisa nova',
    'a trilha sonora desse jogo vive na minha cabeça','voltando a desenhar depois de um tempão','meta do mês: ler 3 livros',
    'primeiro post por aqui ✦','alguém pra jogar coop hoje à noite?','terminei a faculdade!!!','o boss me humilhou por 3 horas mas venceu quem persistiu',
    'dica: joguem com fone','saudade de quando eu tinha tempo pra ler','hoje é dia de pizza e campanha nova','comecei a estudar violão, meus dedos choram',
    'mudei o tema do perfil de novo, não me julguem','esse jogo indie merece mais atenção','acabei de ver o pôr do sol mais bonito do ano',
    'resolução: parar de comprar jogo em promoção. falhei no mesmo dia.','lendo no ônibus e quase perdi o ponto','às vezes a gente só precisa de silêncio',
    'fiz um bolo e ele deu certo, milagre','segunda-feira deveria ser opcional','quem mais tá no modo hibernação?','pequenas vitórias também contam',
    'joguei a noite toda, sem arrependimentos','minha estante tá ficando bonita','achei uma música que mudou meu dia','tô relendo meu livro favorito pela quinta vez',
    'coloquei os jogos favoritos no perfil, vem ver','hoje eu só quero uma coberta e um RPG','a história desse jogo me pegou de jeito','boa noite pra quem é de boa noite'];
  pins text[] := array['bem-vindo ao meu cantinho ☾','fixado: sejam gentis aqui','esse é o meu espaço, fica à vontade'];
  g_ids text[] := array['730','570','1245620','1091500','292030','413150','367520','1145360','105600','271590','1174180','252490','1086940','620','264710','381210','892970','945360','588650','504230','646570','1794680','553850','1593500','814380','374320','4000','322330','1172470','230410','440','578080','1326470','2358720'];
  g_names text[] := array['Counter-Strike 2','Dota 2','ELDEN RING','Cyberpunk 2077','The Witcher 3: Wild Hunt','Stardew Valley','Hollow Knight','Hades','Terraria','Grand Theft Auto V','Red Dead Redemption 2','Rust','Baldur''s Gate 3','Portal 2','Subnautica','Dead by Daylight','Valheim','Among Us','Dead Cells','Celeste','Slay the Spire','Vampire Survivors','HELLDIVERS 2','God of War','Sekiro: Shadows Die Twice','DARK SOULS III','Garry''s Mod','Don''t Starve Together','Apex Legends','Warframe','Team Fortress 2','PUBG: BATTLEGROUNDS','Sons Of The Forest','Black Myth: Wukong'];
  g_status text[] := array['jogando','zerado','zerado','biblioteca','quero','abandonado','biblioteca'];
  b_titles text[] := array['Dom Casmurro','Memórias Póstumas de Brás Cubas','O Pequeno Príncipe','1984','A Revolução dos Bichos','Duna','A Hora da Estrela','Ensaio sobre a Cegueira','Cem Anos de Solidão','O Hobbit','Crime e Castigo','Noites Brancas','Torto Arado','Capitães da Areia','Jogos Vorazes','O Senhor dos Anéis','O Alquimista','Orgulho e Preconceito','O Nome do Vento','It: A Coisa'];
  b_authors text[] := array['Machado de Assis','Machado de Assis','Antoine de Saint-Exupéry','George Orwell','George Orwell','Frank Herbert','Clarice Lispector','José Saramago','Gabriel García Márquez','J.R.R. Tolkien','Fiódor Dostoiévski','Fiódor Dostoiévski','Itamar Vieira Junior','Jorge Amado','Suzanne Collins','J.R.R. Tolkien','Paulo Coelho','Jane Austen','Patrick Rothfuss','Stephen King'];
  b_status text[] := array['lido','lido','lendo','quero','abandonado'];

  made int := 0;
  uid uuid; uname text; dname text; f text; l text; styled boolean; days int; born timestamptz;
  i int; k int; n int; idx int[];
begin
  if exists (select 1 from profiles where is_demo) then
    raise notice 'perfis de demonstração já existem — nada a fazer';
    return;
  end if;
  perform setseed(0.2026);

  while made < 120 loop
    styled := random() < 0.3;
    f := first_n[1 + floor(random() * array_length(first_n, 1))::int];
    l := last_n[1 + floor(random() * array_length(last_n, 1))::int];
    if styled then
      uname := nick[1 + floor(random() * array_length(nick, 1))::int] || handle[1 + floor(random() * array_length(handle, 1))::int]
               || case when random() < 0.4 then (1 + floor(random() * 99))::int::text else '' end;
      dname := regexp_replace(uname, '[_.0-9]+$', '') || decor[1 + floor(random() * array_length(decor, 1))::int];
    else
      uname := f || handle[1 + floor(random() * array_length(handle, 1))::int]
               || case when random() < 0.35 then lower(l) else '' end
               || case when random() < 0.25 then (1 + floor(random() * 2009))::int::text else '' end;
      dname := case when random() < 0.45 then initcap(f) || ' ' || l
                    when random() < 0.5 then initcap(f) || decor[1 + floor(random() * array_length(decor, 1))::int]
                    else f end;
    end if;
    uname := left(uname, 24);
    continue when char_length(uname) < 3 or uname !~ '^[a-z0-9_.]{3,24}$' or exists (select 1 from profiles where username = uname);

    uid := gen_random_uuid();
    days := 1 + floor(random() * 120)::int;
    born := now() - make_interval(days => days, hours => floor(random() * 24)::int);

    -- o trigger handle_new_user cria o perfil e o layout
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'demo-' || uname || '@demo.dcyou.invalid', '',
            '{"provider":"email","providers":["email"],"demo":true}'::jsonb,
            jsonb_build_object('preferred_username', uname, 'name', left(dname, 40)),
            born, born, '', '', '', '');

    update profiles set
      is_demo = true,
      bio = bios[1 + floor(random() * array_length(bios, 1))::int],
      avatar_url = case when random() < 0.82 then
        'https://api.dicebear.com/9.x/' || av_styles[1 + floor(random() * array_length(av_styles, 1))::int]
        || '/svg?seed=' || uname || '&backgroundColor=' || av_bg[1 + floor(random() * array_length(av_bg, 1))::int] end,
      created_at = born
    where id = uid;

    update profile_layouts set theme = jsonb_build_object(
      'mode', modes[1 + floor(random() * array_length(modes, 1))::int],
      'accent', accents[1 + floor(random() * array_length(accents, 1))::int],
      'nameFont', fonts[1 + floor(random() * array_length(fonts, 1))::int],
      'particles', parts[1 + floor(random() * array_length(parts, 1))::int],
      'status', statuses[1 + floor(random() * array_length(statuses, 1))::int],
      'quote', quotes[1 + floor(random() * array_length(quotes, 1))::int],
      'tag', tags[1 + floor(random() * array_length(tags, 1))::int],
      'avatarShape', (array['circle','circle','rounded','square'])[1 + floor(random() * 4)::int],
      'layout', (array['split','split','split-right','center'])[1 + floor(random() * 4)::int]
    ) where profile_id = uid;

    -- posts (0–5), às vezes um fixado
    n := floor(random() * 6)::int;
    if n > 0 and random() < 0.2 then
      insert into posts (author_id, kind, body, like_count, created_at, pinned)
      values (uid, 'pensamento', pins[1 + floor(random() * 3)::int], floor(random() * 60)::int, born + interval '1 hour', true);
    end if;
    select array_agg(x) into idx from (select x from generate_series(1, array_length(posts_t, 1)) x order by random() limit n) s;
    if idx is not null then
      foreach k in array idx loop
        insert into posts (author_id, kind, body, like_count, created_at)
        values (uid, 'pensamento', posts_t[k], floor(random() * 49)::int, now() - make_interval(hours => 1 + floor(random() * days * 24)::int));
      end loop;
    end if;

    -- jogos (0–9) com capas da Steam
    n := floor(random() * 10)::int;
    select array_agg(x) into idx from (select x from generate_series(1, array_length(g_ids, 1)) x order by random() limit n) s;
    if idx is not null then
      i := 0;
      foreach k in array idx loop
        insert into games (profile_id, source, external_id, title, status, favorite, rating, playtime_min, created_at)
        values (uid, 'steam', g_ids[k], g_names[k], g_status[1 + floor(random() * array_length(g_status, 1))::int],
                i = 0 and random() < 0.7, case when random() < 0.5 then 6 + floor(random() * 5)::int end,
                floor(random() * 40)::int * (30 + floor(random() * 570)::int), born);
        i := i + 1;
      end loop;
    end if;

    -- livros (metade dos perfis, 1–6)
    if random() < 0.55 then
      n := 1 + floor(random() * 6)::int;
      select array_agg(x) into idx from (select x from generate_series(1, array_length(b_titles, 1)) x order by random() limit n) s;
      i := 0;
      foreach k in array idx loop
        insert into books (profile_id, source, title, author, status, favorite, rating, created_at)
        values (uid, 'manual', b_titles[k], b_authors[k], b_status[1 + floor(random() * array_length(b_status, 1))::int],
                i = 0 and random() < 0.5, case when random() < 0.5 then 6 + floor(random() * 5)::int end, born);
        i := i + 1;
      end loop;
    end if;

    made := made + 1;
  end loop;
  raise notice '% perfis de demonstração criados', made;
end $$;
