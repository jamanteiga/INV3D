-- INV3D · usuarios propios (independientes de Supabase Auth y de otras apps del mismo proyecto)
-- Ejecutar una vez en Supabase: SQL Editor › New query › pegar todo › Run
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.inv3d_users (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  pw text not null,
  role text not null default 'usuario' check (role in ('admin', 'usuario')),
  active boolean not null default true,
  fails int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  last_login timestamptz
);
create table if not exists public.inv3d_sessions (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.inv3d_users(id) on delete cascade,
  expires timestamptz not null
);
-- nadie lee ni escribe las tablas directamente: solo a través de las funciones
alter table public.inv3d_users enable row level security;
alter table public.inv3d_sessions enable row level security;
revoke all on public.inv3d_users, public.inv3d_sessions from anon, authenticated;

create or replace function public.inv3d__session(p_token uuid) returns public.inv3d_users
language plpgsql security definer set search_path = public, extensions as $$
declare u public.inv3d_users;
begin
  select us.* into u from public.inv3d_sessions s join public.inv3d_users us on us.id = s.user_id
   where s.token = p_token and s.expires > now() and us.active;
  if u.id is null then raise exception 'Sesión caducada: vuelve a entrar' using errcode = '28000'; end if;
  update public.inv3d_sessions set expires = now() + interval '30 days' where token = p_token;
  return u;
end $$;

create or replace function public.inv3d__admin(p_token uuid) returns public.inv3d_users
language plpgsql security definer set search_path = public, extensions as $$
declare u public.inv3d_users := public.inv3d__session(p_token);
begin
  if u.role <> 'admin' then raise exception 'Solo el administrador' using errcode = '42501'; end if;
  return u;
end $$;

create or replace function public.inv3d__new_session(p_user uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare t uuid; u public.inv3d_users;
begin
  delete from public.inv3d_sessions where expires < now();
  insert into public.inv3d_sessions(user_id, expires) values (p_user, now() + interval '30 days') returning token into t;
  update public.inv3d_users set last_login = now(), fails = 0, locked_until = null where id = p_user returning * into u;
  return json_build_object('token', t, 'username', u.username, 'role', u.role);
end $$;

create or replace function public.inv3d_status() returns json
language sql security definer set search_path = public as $$
  select json_build_object('hasAdmin', exists (select 1 from public.inv3d_users where role = 'admin' and active));
$$;

create or replace function public.inv3d_setup_admin(p_user text, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid;
begin
  if exists (select 1 from public.inv3d_users where role = 'admin') then raise exception 'Ya existe un administrador'; end if;
  if length(trim(p_user)) < 3 or length(p_pw) < 8 then raise exception 'Usuario de 3 caracteres o más y contraseña de 8 o más'; end if;
  insert into public.inv3d_users(username, pw, role) values (lower(trim(p_user)), crypt(p_pw, gen_salt('bf')), 'admin') returning id into uid;
  return public.inv3d__new_session(uid);
end $$;

create or replace function public.inv3d_login(p_user text, p_pw text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.inv3d_users;
begin
  select * into u from public.inv3d_users where username = lower(trim(p_user));
  -- los fallos se devuelven (no se lanzan) para que el contador de intentos quede guardado
  if u.id is null then perform pg_sleep(0.5); return json_build_object('error', 'Usuario o contraseña incorrectos'); end if;
  if u.locked_until is not null and u.locked_until > now() then return json_build_object('error', 'Demasiados intentos: espera unos minutos'); end if;
  if not u.active then return json_build_object('error', 'Usuario desactivado'); end if;
  if u.pw <> crypt(p_pw, u.pw) then
    update public.inv3d_users set fails = fails + 1, locked_until = case when fails + 1 >= 5 then now() + interval '5 minutes' else null end where id = u.id;
    perform pg_sleep(0.5); return json_build_object('error', 'Usuario o contraseña incorrectos');
  end if;
  return public.inv3d__new_session(u.id);
end $$;

create or replace function public.inv3d_me(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u public.inv3d_users := public.inv3d__session(p_token);
begin return json_build_object('username', u.username, 'role', u.role); end $$;

create or replace function public.inv3d_logout(p_token uuid) returns void
language sql security definer set search_path = public as $$ delete from public.inv3d_sessions where token = p_token; $$;

create or replace function public.inv3d_change_pw(p_token uuid, p_old text, p_new text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare u public.inv3d_users := public.inv3d__session(p_token);
begin
  if u.pw <> crypt(p_old, u.pw) then raise exception 'La contraseña actual no es correcta'; end if;
  if length(p_new) < 8 then raise exception 'La contraseña nueva necesita 8 caracteres o más'; end if;
  update public.inv3d_users set pw = crypt(p_new, gen_salt('bf')) where id = u.id;
end $$;

create or replace function public.inv3d_users_list(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.inv3d__admin(p_token);
  return coalesce((select json_agg(json_build_object('id', id, 'username', username, 'role', role, 'active', active, 'created_at', created_at, 'last_login', last_login) order by username) from public.inv3d_users), '[]'::json);
end $$;

create or replace function public.inv3d_user_add(p_token uuid, p_user text, p_pw text, p_role text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform public.inv3d__admin(p_token);
  if length(trim(p_user)) < 3 or length(p_pw) < 8 then raise exception 'Usuario de 3 caracteres o más y contraseña de 8 o más'; end if;
  if exists (select 1 from public.inv3d_users where username = lower(trim(p_user))) then raise exception 'Ese usuario ya existe'; end if;
  insert into public.inv3d_users(username, pw, role) values (lower(trim(p_user)), crypt(p_pw, gen_salt('bf')), case when p_role = 'admin' then 'admin' else 'usuario' end);
end $$;

create or replace function public.inv3d_user_update(p_token uuid, p_id uuid, p_role text, p_active boolean, p_pw text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare me public.inv3d_users := public.inv3d__admin(p_token);
begin
  if p_id = me.id and (p_role = 'usuario' or p_active = false) then raise exception 'No puedes quitarte el administrador ni desactivarte a ti mismo'; end if;
  if p_pw is not null and length(p_pw) < 8 then raise exception 'La contraseña necesita 8 caracteres o más'; end if;
  update public.inv3d_users set
    role = coalesce(case when p_role in ('admin', 'usuario') then p_role end, role),
    active = coalesce(p_active, active),
    pw = case when p_pw is not null then crypt(p_pw, gen_salt('bf')) else pw end,
    fails = 0, locked_until = null
  where id = p_id;
  if p_active = false or p_pw is not null then delete from public.inv3d_sessions where user_id = p_id; end if;
end $$;

create or replace function public.inv3d_user_delete(p_token uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare me public.inv3d_users := public.inv3d__admin(p_token);
begin
  if p_id = me.id then raise exception 'No puedes borrarte a ti mismo'; end if;
  delete from public.inv3d_users where id = p_id;
end $$;

-- solo las funciones públicas se pueden llamar desde la web
revoke all on function public.inv3d__session(uuid), public.inv3d__admin(uuid), public.inv3d__new_session(uuid) from public, anon, authenticated;
grant execute on function public.inv3d_status(), public.inv3d_setup_admin(text, text), public.inv3d_login(text, text), public.inv3d_me(uuid),
  public.inv3d_logout(uuid), public.inv3d_change_pw(uuid, text, text), public.inv3d_users_list(uuid), public.inv3d_user_add(uuid, text, text, text),
  public.inv3d_user_update(uuid, uuid, text, boolean, text), public.inv3d_user_delete(uuid, uuid) to anon, authenticated;
