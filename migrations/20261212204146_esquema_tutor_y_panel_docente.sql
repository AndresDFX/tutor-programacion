-- esquema tutor y panel docente
--
-- perfiles     : nombre y rol (estudiante | docente) de cada usuario.
-- grupos       : los crea un docente; tienen un código para que los estudiantes se unan.
-- membresias   : estudiante ↔ grupo. Solo el servidor las crea (unirse por código).
-- intentos     : cada revisión del tutor. Solo el servidor los crea: así nadie se pone una nota a mano.
--
-- Quién ve qué:
--   estudiante → su perfil, sus membresías, sus intentos y el nombre de sus grupos.
--   docente    → sus grupos, las membresías de sus grupos y los perfiles e intentos de esos estudiantes.
-- Las políticas cruzadas leen a través de funciones SECURITY DEFINER en el esquema `private` (que el Data API no
-- sirve), para evitar la recursión grupos → membresias → grupos (42P17).

create schema private;
grant usage on schema private to authenticated;

-- Perfiles ----------------------------------------------------------------------------------------------------
create table public.perfiles (
  id         text primary key default auth.uid() references auth."user"(id) on delete cascade,
  nombre     text not null check (char_length(nombre) between 1 and 80),
  rol        text not null default 'estudiante' check (rol in ('estudiante', 'docente')),
  created_at timestamptz not null default now()
);
alter table public.perfiles enable row level security;

-- Grupos ------------------------------------------------------------------------------------------------------
create table public.grupos (
  id         bigint generated always as identity primary key,
  docente_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  nombre     text not null check (char_length(nombre) between 1 and 80),
  codigo     text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  created_at timestamptz not null default now()
);
create index grupos_docente_idx on public.grupos (docente_id);
alter table public.grupos enable row level security;

-- Membresías --------------------------------------------------------------------------------------------------
create table public.membresias (
  grupo_id      bigint not null references public.grupos(id) on delete cascade,
  estudiante_id text not null references public.perfiles(id) on delete cascade,  -- perfiles(nombre) embebible
  created_at    timestamptz not null default now(),
  primary key (grupo_id, estudiante_id)
);
create index membresias_estudiante_idx on public.membresias (estudiante_id);
alter table public.membresias enable row level security;

-- Intentos ----------------------------------------------------------------------------------------------------
create table public.intentos (
  id          bigint generated always as identity primary key,
  owner_id    text not null references auth."user"(id) on delete cascade,
  ejercicio_id text not null,
  tema        text not null,
  codigo      text not null,
  correcto    boolean not null,
  puntaje     smallint not null check (puntaje between 0 and 100),
  retro       jsonb not null,
  created_at  timestamptz not null default now()
);
create index intentos_owner_idx on public.intentos (owner_id, created_at desc);
alter table public.intentos enable row level security;

-- Funciones de apoyo (definer, fuera del Data API) ---------------------------------------------------------
create function private.grupos_que_dicto() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$ select id from public.grupos where docente_id = (select auth.uid()) $$;

create function private.mis_grupos() returns setof bigint
  language sql stable security definer set search_path = ''
  as $$ select grupo_id from public.membresias where estudiante_id = (select auth.uid()) $$;

create function private.mis_estudiantes() returns setof text
  language sql stable security definer set search_path = ''
  as $$ select m.estudiante_id from public.membresias m
        join public.grupos g on g.id = m.grupo_id
        where g.docente_id = (select auth.uid()) $$;

revoke execute on function private.grupos_que_dicto(), private.mis_grupos(), private.mis_estudiantes() from public;
grant execute on function private.grupos_que_dicto(), private.mis_grupos(), private.mis_estudiantes() to authenticated;

-- Políticas ---------------------------------------------------------------------------------------------------
-- perfiles: cada quien el suyo; el docente, los de sus estudiantes (solo lectura).
create policy "perfil_select" on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or id in (select private.mis_estudiantes()));
create policy "perfil_insert" on public.perfiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "perfil_update" on public.perfiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, insert, update on public.perfiles to authenticated;

-- grupos: el docente gestiona los suyos; el estudiante lee los grupos a los que pertenece.
create policy "grupo_select" on public.grupos for select to authenticated
  using (docente_id = (select auth.uid()) or id in (select private.mis_grupos()));
create policy "grupo_insert" on public.grupos for insert to authenticated
  with check (docente_id = (select auth.uid())
              and exists (select 1 from public.perfiles p where p.id = (select auth.uid()) and p.rol = 'docente'));
create policy "grupo_update" on public.grupos for update to authenticated
  using (docente_id = (select auth.uid())) with check (docente_id = (select auth.uid()));
create policy "grupo_delete" on public.grupos for delete to authenticated
  using (docente_id = (select auth.uid()));
grant select, insert (nombre), update (nombre), delete on public.grupos to authenticated;

-- membresias: el estudiante ve y puede dejar las suyas; el docente ve y puede quitar las de sus grupos.
create policy "membresia_select" on public.membresias for select to authenticated
  using (estudiante_id = (select auth.uid()) or grupo_id in (select private.grupos_que_dicto()));
create policy "membresia_delete" on public.membresias for delete to authenticated
  using (estudiante_id = (select auth.uid()) or grupo_id in (select private.grupos_que_dicto()));
grant select, delete on public.membresias to authenticated;

-- intentos: solo lectura para usuarios (el servidor los escribe como service_role).
create policy "intento_select" on public.intentos for select to authenticated
  using (owner_id = (select auth.uid()) or owner_id in (select private.mis_estudiantes()));
grant select on public.intentos to authenticated;
