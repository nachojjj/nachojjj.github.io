-- MuniTrack: tablas propias (prefijo mt_). No toca las de MuniFlow (docs) ni las de MuniList (ml_).
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- las dos personas que comparten la app
create table public.mt_miembros(user_id uuid primary key references auth.users on delete cascade);
-- todo lo del perro. col: config, ev (lo que pasó o va a pasar), cuidado, marca (un cuidado tildado), preg (preguntas para el veterinario)
create table public.mt_docs(col text not null check(col in('config','ev','cuidado','marca','preg')), id text not null check(length(id) between 1 and 80),
 data jsonb not null default '{}' check(jsonb_typeof(data)='object' and length(data::text)<20000), quien uuid default auth.uid() references auth.users on delete set null,
 v bigint not null default 1, primary key(col,id));
create index on public.mt_docs(quien);
-- avisos al teléfono. "marca" única: un mismo turno no avisa dos veces
create table public.mt_equipos(endpoint text primary key check(endpoint like 'https://%'), user_id uuid not null default auth.uid() references auth.users on delete cascade,
 p256dh text not null, auth text not null, creado timestamptz not null default now());
create index on public.mt_equipos(user_id);
create table public.mt_avisos(id uuid primary key default gen_random_uuid(), para uuid references auth.users on delete cascade, titulo text not null, texto text not null default '',
 marca text unique, accion jsonb, creado timestamptz not null default now(), enviado timestamptz, resultado text);
create index on public.mt_avisos(para);
create table public.mt_claves(id int primary key check(id=1), publica text not null, privada jsonb not null);
-- Google Calendar: un permiso por persona. "refresh" es secreto y la app no lo puede leer
create table public.mt_google(user_id uuid primary key references auth.users on delete cascade, refresh text not null, cal text, error text, creado timestamptz not null default now());
create table public.mt_google_pase(pase uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, vence timestamptz not null default now()+interval '15 minutes');
create index on public.mt_google_pase(user_id);
-- qué se mandó a cada calendario, para mandar solo lo que cambió
create table public.mt_google_ev(user_id uuid not null references public.mt_google on delete cascade, ev text not null, huella text not null, primary key(user_id,ev));
create table public.mt_google_cola(id int primary key check(id=1), pide timestamptz not null default now(), hecho timestamptz, corre timestamptz,
 falta boolean generated always as (hecho is null or pide>hecho) stored);
insert into public.mt_google_cola(id) values(1);

do $$ declare t text; begin
 foreach t in array array['mt_miembros','mt_docs','mt_equipos','mt_avisos','mt_claves','mt_google','mt_google_pase','mt_google_ev','mt_google_cola'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant all on public.%I to service_role',t);
 end loop; end $$;
grant select on public.mt_miembros to authenticated;
grant select,delete on public.mt_docs to authenticated;
grant insert(col,id,data),update(col,id,data) on public.mt_docs to authenticated;
grant select,insert,update,delete on public.mt_equipos to authenticated;
grant insert(para,titulo,texto) on public.mt_avisos to authenticated;
grant select(user_id,error) on public.mt_google to authenticated;

create policy "ver si soy miembro" on public.mt_miembros for select to authenticated using((select auth.uid())=user_id);
create policy "compartido entre los dos" on public.mt_docs for all to authenticated
 using((select auth.uid()) in(select user_id from public.mt_miembros)) with check((select auth.uid()) in(select user_id from public.mt_miembros));
create policy "mis equipos" on public.mt_equipos for all to authenticated using((select auth.uid())=user_id)
 with check((select auth.uid())=user_id and (select auth.uid()) in(select user_id from public.mt_miembros));
create policy "aviso de prueba a mi mismo" on public.mt_avisos for insert to authenticated
 with check(para=(select auth.uid()) and (select auth.uid()) in(select user_id from public.mt_miembros));
create policy "ver quien conecto" on public.mt_google for select to authenticated using((select auth.uid()) in(select user_id from public.mt_miembros));

-- número de versión: evita que un aviso viejo pise un cambio nuevo en pantalla
create function private.mt_version() returns trigger language plpgsql set search_path='' as $$ begin new.v:=old.v+1; return new; end $$;
create trigger mt_version before update on public.mt_docs for each row execute function private.mt_version();
create function public.mt_merge(p_col text,p_id text,p_patch jsonb) returns setof public.mt_docs language sql set search_path='' as $$
 update public.mt_docs set data=data||p_patch where col=p_col and id=p_id returning * $$;
revoke all on function public.mt_merge(text,text,jsonb) from public,anon;
grant execute on function public.mt_merge(text,text,jsonb) to authenticated;

create function private.mt_llamar(p_fn text,p_body jsonb) returns void language plpgsql security definer set search_path='' as $$ begin
 perform net.http_post(url:='https://sfqotbipgljuohloamtz.supabase.co/functions/v1/'||p_fn,body:=p_body,headers:='{"Content-Type":"application/json"}'::jsonb,timeout_milliseconds:=60000);
exception when others then raise warning 'llamada no enviada: %',sqlerrm; end $$;

-- avisos
create function private.mt_enviar_aviso() returns trigger language plpgsql security definer set search_path='' as $$ begin
 perform private.mt_llamar('munitrack-avisos',jsonb_build_object('id',new.id)); return null; end $$;
create trigger mt_enviar_aviso after insert on public.mt_avisos for each row execute function private.mt_enviar_aviso();
-- cada minuto: cuidados cuyo turno llegó en los últimos 10 minutos y nadie tildó
create function private.mt_turnos(p_ahora timestamptz default now()) returns void language sql security definer set search_path='' as $$
 insert into public.mt_avisos(titulo,texto,marca,accion)
 select left(x.n,80),'Turno de las '||x.h||'.','cuidado-'||x.id||'|'||x.d||'|'||x.h,jsonb_build_object('c',x.id,'d',x.d,'h',x.h) from(
  select c.id,coalesce(nullif(c.data->>'n',''),'Cuidado diario') n,h,dia::text d,c.data dt,
   case when h~'^([01][0-9]|2[0-3]):[0-5][0-9]$' then (dia::text||' '||h)::timestamp at time zone 'America/Argentina/Buenos_Aires' end turno,
   case when c.data->>'o'~'^[0-9]{10,14}$' then to_timestamp((c.data->>'o')::numeric/1000) else '-infinity' end creado
  from public.mt_docs c
  cross join lateral jsonb_array_elements_text(case when jsonb_typeof(c.data->'hs')='array' then c.data->'hs' else '[]' end) h
  cross join lateral (select (p_ahora at time zone 'America/Argentina/Buenos_Aires')::date-k dia from generate_series(0,1) k) dd
  where c.col='cuidado' and c.data->>'av'='1' and coalesce(c.data->>'fin','')='') x
 where x.turno>p_ahora-interval '10 minutes' and x.turno<=p_ahora and x.turno>x.creado
  and x.d>=coalesce(x.dt->>'f','') and (x.d>x.dt->>'f' or x.h>=coalesce(x.dt->>'h1','')) and (coalesce(x.dt->>'hasta','')='' or x.d<=x.dt->>'hasta')
  and not exists(select 1 from public.mt_docs m where m.col='marca' and m.id=x.id||'|'||x.d||'|'||x.h)
 on conflict(marca) do nothing $$;

-- Google Calendar: cada cambio en una fecha pide actualizar los calendarios; si falló, se reintenta
create function private.mt_google_pide() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if coalesce(new.col,old.col) in('ev','config') and exists(select 1 from public.mt_google) then
  update public.mt_google_cola set pide=clock_timestamp() where id=1;
  perform private.mt_llamar('munitrack-calendar','{"actualizar":1}');
 end if; return null; end $$;
create trigger mt_google_pide after insert or update or delete on public.mt_docs for each row execute function private.mt_google_pide();
create function private.mt_google_reintento() returns void language plpgsql security definer set search_path='' as $$ begin
 if exists(select 1 from public.mt_google) and exists(select 1 from public.mt_google_cola where falta) then perform private.mt_llamar('munitrack-calendar','{"actualizar":1}'); end if; end $$;
create function private.mt_limpieza() returns void language sql security definer set search_path='' as $$
 delete from public.mt_avisos where creado<now()-interval '7 days';
 delete from public.mt_google_pase where vence<now();
 delete from cron.job_run_details where end_time<now()-interval '2 days' and jobid in(select jobid from cron.job where jobname like 'munitrack-%') $$;
revoke all on function private.mt_version(),private.mt_llamar(text,jsonb),private.mt_enviar_aviso(),private.mt_turnos(timestamptz),private.mt_google_pide(),private.mt_google_reintento(),private.mt_limpieza() from public,anon,authenticated;
select cron.schedule('munitrack-turnos','* * * * *','select private.mt_turnos()');
select cron.schedule('munitrack-calendar','*/10 * * * *','select private.mt_google_reintento()');
select cron.schedule('munitrack-limpieza','17 7 * * *','select private.mt_limpieza()');

-- las mismas dos cuentas que ya existen
insert into public.mt_miembros select id from auth.users on conflict do nothing;
alter publication supabase_realtime add table public.mt_docs;
