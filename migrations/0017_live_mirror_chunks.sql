-- TEST-Migration 0017: LIVE-Spiegel in kleinen Paketen laden, aus scripts/staging/lab/lab-mirror-chunks.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-Labor: LIVE-Spiegel in kleinen Paketen laden. NUR für das Test-Supabase-Projekt pstthfgrkoklqstyftnx.
-- Ein großer Upload am Stück ließ die kleine TEST-Datenbank abstürzen (ein Vielfaches der Dateigröße an Speicher).
-- Die Datei wird deshalb im Browser zerlegt, Paket für Paket abgelegt und je Paket eingefügt. Setzt 0013 und 0016 voraus.
create table if not exists cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads(
 upload_id uuid primary key default gen_random_uuid(), user_id uuid not null, created_at timestamptz not null default now(), header jsonb not null);
create table if not exists cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts(
 upload_id uuid not null references cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads(upload_id) on delete cascade,
 clan_no int not null, table_name text not null, part int not null, rows jsonb not null,
 primary key(upload_id,clan_no,table_name,part));
alter table cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads enable row level security;
alter table cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts enable row level security;
revoke all on cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads,cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts from public,anon,authenticated;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_header(p_upload uuid,p_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare h jsonb;
begin
 select header into h from cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads where upload_id=p_upload and user_id=p_user;
 if h is null then raise exception 'Die Datei ist nicht mehr hochgeladen. Bitte erneut laden.'; end if;
 return h;
end $$;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_unknown(p_upload uuid,p_clan int) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 return coalesce((select jsonb_agg(distinct v) from cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts p,
   jsonb_array_elements_text(cwl_staging_pstthfgrkoklqstyftnx.mirror_unknown(jsonb_build_object(p.table_name,p.rows))) v
  where p.upload_id=p_upload and p.clan_no=p_clan),'[]'::jsonb);
end $$;

-- Kopf der Datei (ohne Tabellen): dieselben Prüfungen wie bisher. Ältere, nicht abgeschlossene Uploads des Kontos fallen weg.
create or replace function public.cwl_lab_mirror_upload_begin(p_header jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); id uuid;
begin
 if pg_column_size(p_header)>65536 then raise exception 'Keine gültige Spiegel-Datei'; end if;
 perform cwl_staging_pstthfgrkoklqstyftnx.mirror_check(p_header);
 delete from cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads where user_id=u;
 insert into cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads(user_id,header) values(u,p_header) returning upload_id into id;
 return id;
end $$;

create or replace function public.cwl_lab_mirror_upload_part(p_upload uuid,p_clan int,p_table text,p_part int,p_rows jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); h jsonb; raw text;
begin
 h:=cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_header(p_upload,u);
 if p_clan is null or p_clan<0 or p_clan>=jsonb_array_length(h->'clans') or p_part is null or p_part<0 or p_part>=2000
    or coalesce(length(p_table),0) not between 3 and 80 or jsonb_typeof(p_rows) is distinct from 'array' then
  raise exception 'Spiegel-Datei: ungültiges Paket'; end if;
 raw:=p_rows::text;
 if length(raw)>3000000 then raise exception 'Spiegel-Datei: Paket zu groß'; end if;
 if raw ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' or raw ~ 'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.' then
  raise exception 'Datei enthält eine E-Mail-Adresse oder Zugangsdaten und wird nicht geladen'; end if;
 insert into cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts(upload_id,clan_no,table_name,part,rows) values(p_upload,p_clan,p_table,p_part,p_rows)
  on conflict(upload_id,clan_no,table_name,part) do update set rows=excluded.rows;
end $$;

create or replace function public.cwl_lab_mirror_upload_preview(p_upload uuid) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='60s' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); h jsonb; c record; old record; out jsonb:='[]';
begin
 h:=cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_header(p_upload,u);
 for c in select value v,(ordinality-1)::int n from jsonb_array_elements(h->'clans') with ordinality loop
  select m.* into old from cwl_staging_pstthfgrkoklqstyftnx.mirrors m join public.cwl_clans cl on cl.id=m.clan_id
   where m.source_tag=upper(c.v->>'tag') and cl.owner_user_id=u;
  out:=out||jsonb_build_object('tag',upper(c.v->>'tag'),'name',c.v->>'name',
   'tables',(select coalesce(jsonb_object_agg(table_name,n),'{}') from (select table_name,sum(jsonb_array_length(rows))::bigint n
      from cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts where upload_id=p_upload and clan_no=c.n group by table_name) t where n>0),
   'unknown',cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_unknown(p_upload,c.n),
   'existing',case when old.clan_id is null then null else jsonb_build_object('importedAt',old.imported_at,'sourceCreatedAt',old.source_created_at,
     'changed',cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(old.clan_id)<>old.digest) end);
 end loop;
 return jsonb_build_object('sourceCreatedAt',h->>'createdAt','clans',out);
end $$;

create or replace function public.cwl_lab_mirror_upload_apply(p_upload uuid,p_confirm text,p_discard_changes boolean default false) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='180s' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); h jsonb; c record; old record; r record; p record; id uuid;
 rows jsonb; cols text; ids jsonb; pair record; n bigint; total bigint; tag text; out jsonb:='[]'; txt text;
begin
 if p_confirm is distinct from 'SPIEGELN' then raise exception 'Bestätigung fehlt'; end if;
 perform pg_advisory_xact_lock(494002,hashtext(u::text));
 h:=cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_header(p_upload,u);
 if (select count(*) from (
      select m.source_tag from cwl_staging_pstthfgrkoklqstyftnx.mirrors m join public.cwl_clans cl on cl.id=m.clan_id where cl.owner_user_id=u
      union select upper(value->>'tag') from jsonb_array_elements(h->'clans')) t)>4 then
  raise exception 'Höchstens 4 Spiegelclans; bitte zuerst einen entfernen'; end if;
 for c in select value v,(ordinality-1)::int n from jsonb_array_elements(h->'clans') with ordinality loop
  tag:=upper(c.v->>'tag');
  if jsonb_array_length(cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_unknown(p_upload,c.n))>0 then
   raise exception 'Die Datei enthält Daten, die TEST noch nicht kennt: %',cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_unknown(p_upload,c.n); end if;
  select m.* into old from cwl_staging_pstthfgrkoklqstyftnx.mirrors m join public.cwl_clans cl on cl.id=m.clan_id where m.source_tag=tag and cl.owner_user_id=u;
  if old.clan_id is not null then
   if not p_discard_changes and cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(old.clan_id)<>old.digest then
    raise exception 'Im Spiegel % wurden in TEST Daten geändert. Zum Ersetzen ausdrücklich „Änderungen verwerfen“ wählen.',tag; end if;
   perform cwl_staging_pstthfgrkoklqstyftnx.mirror_remove(old.clan_id);
  end if;
  insert into public.cwl_clans(name,clash_tag,owner_user_id) values(left(c.v->>'name',90)||' (Spiegel)',tag,u) returning cwl_clans.id into id;
  insert into cwl_staging_pstthfgrkoklqstyftnx.lab_clans(clan_id,kind,label,created_by) values(id,'mirror','SPIEGEL '||tag,u);
  -- Neue Kennungen für Clan, Kampagnen und Vorschläge (in jedem Paket ersetzt), damit nichts mit Vorhandenem kollidiert.
  select coalesce(jsonb_object_agg(e->>'id',gen_random_uuid()),'{}') into ids
   from cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts x, jsonb_array_elements(x.rows) e
   where x.upload_id=p_upload and x.clan_no=c.n and x.table_name in('public.cwl_activity_campaigns','public.cwl_plan_suggestions') and e->>'id' ~ '^[0-9a-f-]{36}$';
  perform set_config('cwl.mirror_import','on',true);
  perform set_config('cwl.portable_restore_clan',id::text,true);
  total:=0;
  for r in select * from cwl_staging_pstthfgrkoklqstyftnx.mirror_registry order by seq loop
   -- Von Triggern beim Laden erzeugte Zeilen weichen den gespiegelten.
   execute format('delete from %I.%I t where %s',r.schema_name,r.table_name,r.clan_where) using id;
   for p in select part from cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts x
     where x.upload_id=p_upload and x.clan_no=c.n and x.table_name=r.schema_name||'.'||r.table_name order by part loop
    select x.rows::text into txt from cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_parts x
     where x.upload_id=p_upload and x.clan_no=c.n and x.table_name=r.schema_name||'.'||r.table_name and x.part=p.part;
    txt:=replace(txt,c.v->>'sourceClanId',id::text);
    for pair in select key,value from jsonb_each_text(ids) loop txt:=replace(txt,pair.key,pair.value); end loop;
    rows:=txt::jsonb;
    if jsonb_array_length(rows)=0 then continue; end if;
    select jsonb_agg(
      (e.value - r.dropped_cols)
      || (select coalesce(jsonb_object_agg(a,case when e.value->>a is null then null else u::text end),'{}') from unnest(r.actor_cols) a)
      || case when 'clan_id'=any(r.dropped_cols) then jsonb_build_object('clan_id',id) else '{}'::jsonb end
      || case when r.table_name='cwl_grind_publications' then jsonb_build_object('published',false) else '{}'::jsonb end
     order by e.ord) into rows from jsonb_array_elements(rows) with ordinality e(value,ord);
    -- Nur Spalten, die die Datei liefert; alles andere bekommt den TEST-Standardwert.
    select string_agg(quote_ident(i.column_name),',' order by i.ordinal_position) into cols from information_schema.columns i
     where i.table_schema=r.schema_name and i.table_name=r.table_name and i.is_generated='NEVER'
      and exists(select from jsonb_array_elements(rows) e where e.value ? i.column_name::text);
    execute format('insert into %I.%I(%s) overriding system value select %s from jsonb_populate_recordset(null::%I.%I,$1)',
      r.schema_name,r.table_name,cols,cols,r.schema_name,r.table_name) using rows;
    get diagnostics n=row_count; total:=total+n;
   end loop;
  end loop;
  perform set_config('cwl.mirror_import','off',true);
  insert into cwl_staging_pstthfgrkoklqstyftnx.mirrors(clan_id,source_tag,source_created_at,imported_by,digest)
   values(id,tag,(h->>'createdAt')::timestamptz,u,cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(id));
  insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,id,'mirror_apply',jsonb_build_object('tag',tag,'rows',total,'replaced',old.clan_id is not null));
  out:=out||jsonb_build_object('clanId',id,'tag',tag,'rows',total,'replaced',old.clan_id is not null);
 end loop;
 delete from cwl_staging_pstthfgrkoklqstyftnx.mirror_uploads where upload_id=p_upload;
 return jsonb_build_object('ok',true,'clans',out);
end $$;

-- Das Laden am Stück entfällt (Absturzgefahr).
drop function if exists public.cwl_lab_mirror_preview(jsonb);
drop function if exists public.cwl_lab_mirror_apply(jsonb,text,boolean);

revoke all on function cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_header(uuid,uuid),cwl_staging_pstthfgrkoklqstyftnx.mirror_upload_unknown(uuid,int) from public,anon,authenticated,service_role;
revoke all on function public.cwl_lab_mirror_upload_begin(jsonb),public.cwl_lab_mirror_upload_part(uuid,int,text,int,jsonb),
 public.cwl_lab_mirror_upload_preview(uuid),public.cwl_lab_mirror_upload_apply(uuid,text,boolean) from public,anon,service_role;
grant execute on function public.cwl_lab_mirror_upload_begin(jsonb),public.cwl_lab_mirror_upload_part(uuid,int,text,int,jsonb),
 public.cwl_lab_mirror_upload_preview(uuid),public.cwl_lab_mirror_upload_apply(uuid,text,boolean) to authenticated;
