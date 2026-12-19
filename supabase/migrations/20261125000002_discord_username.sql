-- O Discord manda o nome como "usuario#0" (discriminador antigo).
-- Antes o "#" era removido e sobrava um "0" no final do username.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  raw text;
  base text;
  candidate text;
  n int := 0;
begin
  raw := coalesce(meta->>'preferred_username', meta->>'user_name', meta->>'name', split_part(new.email, '@', 1), 'user');
  raw := split_part(raw, '#', 1);                       -- tira "#0" / "#1234"
  base := lower(regexp_replace(raw, '[^a-zA-Z0-9_.]', '', 'g'));
  base := left(base, 20);
  if char_length(base) < 3 then base := base || 'user'; end if;
  candidate := base;
  while exists (select 1 from profiles where username = candidate) loop
    n := n + 1;
    candidate := left(base, 20) || n::text;
  end loop;

  insert into profiles (id, username, display_name, avatar_url)
  values (new.id, candidate,
          left(coalesce(meta->'custom_claims'->>'global_name', meta->>'full_name', split_part(meta->>'name', '#', 1), candidate), 40),
          meta->>'avatar_url');
  insert into profile_layouts (profile_id) values (new.id);
  return new;
end $$;

-- corrige os perfis que já nasceram com o "0" vindo do "#0" do Discord
update public.profiles p
set username = left(p.username, char_length(p.username) - 1),
    display_name = case when p.display_name like '%#0' then left(p.display_name, char_length(p.display_name) - 2) else p.display_name end
from auth.identities i
where i.user_id = p.id
  and i.provider = 'discord'
  and (i.identity_data->>'name') like '%#0'
  and p.username::text = lower(regexp_replace(i.identity_data->>'name', '[^a-zA-Z0-9_.]', '', 'g'))
  and not exists (select 1 from public.profiles q where q.username = left(p.username, char_length(p.username) - 1));

select username, display_name from public.profiles order by created_at;
