-- TEST-Migration 0013: TEST-lokaler LIVE-Spiegel (#494), aus scripts/staging/lab/lab-mirror.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-Labor: LIVE-Spiegel (#494). NUR für das Test-Supabase-Projekt pstthfgrkoklqstyftnx.
-- Lädt eine vom Clanbesitzer selbst erzeugte Lese-Momentaufnahme (scripts/staging/mirror/live-export.sql) in einen eigenen
-- privaten TEST-Clan. Kein Rückweg zu LIVE, keine Konten/E-Mails, keine neuen Ziehungen, keine Datensammlung.
do $$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null or to_regclass('cwl_staging_pstthfgrkoklqstyftnx.lab_admins') is null then
  raise exception 'Missing staging marker oder lab.sql nicht installiert'; end if;
end $$;

alter table cwl_staging_pstthfgrkoklqstyftnx.lab_clans drop constraint if exists lab_clans_kind_check;
alter table cwl_staging_pstthfgrkoklqstyftnx.lab_clans add constraint lab_clans_kind_check check(kind in('practice','sim','mirror'));

create table if not exists cwl_staging_pstthfgrkoklqstyftnx.mirror_registry(
 seq int primary key, schema_name text not null, table_name text not null, clan_where text not null,
 actor_cols text[] not null, dropped_cols text[] not null);
create table if not exists cwl_staging_pstthfgrkoklqstyftnx.mirrors(
 clan_id uuid primary key references public.cwl_clans(id) on delete cascade,
 source_tag text not null, source_created_at timestamptz not null,
 imported_at timestamptz not null default now(), imported_by uuid not null references auth.users(id), digest text not null);
alter table cwl_staging_pstthfgrkoklqstyftnx.mirror_registry enable row level security;
alter table cwl_staging_pstthfgrkoklqstyftnx.mirrors enable row level security;
revoke all on cwl_staging_pstthfgrkoklqstyftnx.mirror_registry,cwl_staging_pstthfgrkoklqstyftnx.mirrors from public,anon,authenticated;

-- <mirror-register> (erzeugt von scripts/staging/mirror/build.cjs)
truncate cwl_staging_pstthfgrkoklqstyftnx.mirror_registry;
insert into cwl_staging_pstthfgrkoklqstyftnx.mirror_registry(seq,schema_name,table_name,clan_where,actor_cols,dropped_cols) values
 (10,'public','cwl_cloud_profiles',$f$t.clan_id=$1$f$,array['updated_by']::text[],array['clan_id']::text[]),
 (20,'public','cwl_clan_member_tenure',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (30,'public','cwl_clan_absence_observations',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (40,'public','cwl_clan_donation_observations',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (50,'public','cwl_clan_review_decisions',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (60,'public','cwl_stat_wars',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (70,'public','cwl_stat_attacks',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (80,'public','cwl_stat_missed',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (90,'public','cwl_stat_collector_status',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (100,'private','cwl_clashperk_evidence',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (110,'private','cwl_ranked_tournament_facts',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (120,'private','cwl_ranked_player_status',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (130,'public','cwl_group_archives',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (140,'public','cwl_own_lineup_archives',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (150,'public','cwl_profile_snapshots',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id','id']::text[]),
 (160,'public','cwl_plan_review_state',$f$t.clan_id=$1$f$,array['locked_by']::text[],array['clan_id']::text[]),
 (170,'public','cwl_plan_suggestions',$f$t.clan_id=$1$f$,array['author_id','decided_by']::text[],array['clan_id']::text[]),
 (180,'public','cwl_strategic_assignments',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (190,'public','cwl_strategic_manual_requests',$f$t.clan_id=$1$f$,array['actor_id']::text[],array['clan_id']::text[]),
 (200,'public','cwl_change_events',$f$t.clan_id=$1$f$,array['actor_id']::text[],array['clan_id','id']::text[]),
 (210,'public','cwl_clan_management_rules',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (220,'public','cwl_clan_cw_missed_decisions',$f$t.clan_id=$1$f$,array['actor_id']::text[],array['clan_id','id']::text[]),
 (230,'public','cwl_missed_owner_decisions',$f$t.clan_id=$1$f$,array['actor_id']::text[],array['clan_id','id']::text[]),
 (240,'public','cwl_activity_campaigns',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (250,'public','cwl_activity_account_links',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (260,'public','cwl_activity_member_marks',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (270,'public','cwl_goldpass_raffles',$f$t.clan_id=$1$f$,array['updated_by']::text[],array['clan_id']::text[]),
 (280,'private','cwl_grind_player_exceptions',$f$t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=$1)$f$,'{}'::text[],'{}'::text[]),
 (290,'private','cwl_grind_exception_facts',$f$t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=$1)$f$,'{}'::text[],'{}'::text[]),
 (300,'private','cwl_grind_rule_changes',$f$t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=$1)$f$,array['actor']::text[],'{}'::text[]),
 (310,'private','cwl_grind_publications',$f$t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=$1)$f$,'{}'::text[],array['public_id']::text[]),
 (320,'private','cwl_grind_confirmed_reviews',$f$t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=$1)$f$,array['reviewed_by']::text[],'{}'::text[]),
 (330,'private','cwl_grind_raid_observations',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (340,'private','cwl_grind_battle_poll_observations',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (350,'private','cwl_grind_battle_response_coverage',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (360,'private','cwl_grind_battle_observations',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (370,'private','cwl_grind_battle_poll_status',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (380,'private','cwl_grind_battle_roster_points',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (390,'private','cwl_grind_games_baseline',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (400,'private','cwl_grind_games_deltas',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]),
 (410,'private','cwl_grind_donation_samples',$f$t.clan_id=$1$f$,'{}'::text[],array['clan_id']::text[]);
-- </mirror-register>

-- Praxisclan-Grenze zählt nur Praxisclans (Spiegel und Simulation haben eigene Grenzen).
create or replace function public.cwl_lab_create_practice_clan(p_name text,p_tag text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); id uuid; tag text:=upper(trim(p_tag)); nm text:=trim(p_name);
begin
 if tag !~ '^#[0289PYLQGRJCUV]{3,12}$' then raise exception 'Ungültiger Clan-Tag'; end if;
 if nm is null or length(nm) not between 2 and 40 then raise exception 'Name 2–40 Zeichen'; end if;
 if tag in('#000002','#000008') then raise exception 'Synthetische Clans sind reserviert'; end if;
 if (select count(*) from cwl_staging_pstthfgrkoklqstyftnx.lab_clans where created_by=u and kind='practice')>=3 then raise exception 'Höchstens 3 Praxisclans'; end if;
 if exists(select from public.cwl_clans where upper(clash_tag)=tag) then raise exception 'Clan-Tag bereits vorhanden'; end if;
 insert into public.cwl_clans(name,clash_tag,owner_user_id) values(nm,tag,u) returning cwl_clans.id into id;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_clans(clan_id,kind,label,created_by) values(id,'practice',nm,u);
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,id,'create_practice_clan',jsonb_build_object('tag',tag));
 return id;
end $$;

-- Ziehungen: in TEST weiterhin nie neu. Gespiegelte, bereits erfolgte Ziehungen dürfen beim Import mitkommen.
create or replace function cwl_staging_pstthfgrkoklqstyftnx.mirror_import_for(p_clan uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(current_setting('cwl.mirror_import',true),'')='on'
  and exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l where l.clan_id=p_clan and l.kind='mirror')
$$;
create or replace function cwl_staging_pstthfgrkoklqstyftnx.goldpass_draw_sim_only() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.official is null then return new; end if;
 if tg_op='UPDATE' then
  if new.official is not distinct from old.official then return new; end if;
 end if;
 if exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l where l.clan_id=new.clan_id and l.kind='sim')
   or cwl_staging_pstthfgrkoklqstyftnx.mirror_import_for(new.clan_id) then return new; end if;
 raise exception 'TEST: Ziehungen sind nur in Simulationsclans erlaubt' using errcode='23514';
end $$;
create or replace function cwl_staging_pstthfgrkoklqstyftnx.campaign_no_draw() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.official is null and new.replacement_draws='[]'::jsonb then return new; end if;
 if tg_op='UPDATE' then
  if new.official is not distinct from old.official and new.replacement_draws is not distinct from old.replacement_draws then return new; end if;
 end if;
 if cwl_staging_pstthfgrkoklqstyftnx.mirror_import_for(new.clan_id) then return new; end if;
 raise exception 'TEST: Ziehungen sind hier gesperrt' using errcode='23514';
end $$;
alter table public.cwl_activity_campaigns drop constraint if exists staging_no_draw;
drop trigger if exists staging_no_draw on public.cwl_activity_campaigns;
create trigger staging_no_draw before insert or update on public.cwl_activity_campaigns
 for each row execute function cwl_staging_pstthfgrkoklqstyftnx.campaign_no_draw();

create or replace function cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(p_clan uuid) returns text
language plpgsql security definer set search_path='' as $$
declare r record; d text; alld text:='';
begin
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.mirror_registry order by seq loop
  execute format('select coalesce(md5(string_agg(x,%L order by x)),%L) from (select to_jsonb(t)::text x from %I.%I t where %s) s',
    '',md5(''),r.schema_name,r.table_name,r.clan_where) into d using p_clan;
  alld:=alld||d;
 end loop;
 return md5(alld);
end $$;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.mirror_check(p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare c jsonb; raw text:=p::text;
begin
 if p->>'format' is distinct from 'cwl-live-mirror' or p->>'version' is distinct from '1' or jsonb_typeof(p->'clans') is distinct from 'array'
    or jsonb_array_length(p->'clans') not between 1 and 4 or p->>'createdAt' is null then
  raise exception 'Keine gültige Spiegel-Datei'; end if;
 if raw ~ '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' or raw ~ 'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.' then
  raise exception 'Datei enthält eine E-Mail-Adresse oder Zugangsdaten und wird nicht geladen'; end if;
 for c in select value from jsonb_array_elements(p->'clans') loop
  if coalesce(c->>'tag','') !~ '^#[0-9A-Z]{3,15}$' or length(coalesce(c->>'name','')) not between 1 and 90
     or jsonb_typeof(c->'tables') is distinct from 'object' or coalesce(c->>'sourceClanId','') !~ '^[0-9a-f-]{36}$' then
   raise exception 'Spiegel-Datei: Clanangaben unvollständig'; end if;
 end loop;
 if (select count(distinct upper(value->>'tag')) from jsonb_array_elements(p->'clans'))<>jsonb_array_length(p->'clans') then
  raise exception 'Spiegel-Datei: Clan-Tag doppelt'; end if;
end $$;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.mirror_unknown(p_tables jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r record; reg record; col text; out jsonb:='[]';
begin
 for r in select key,value from jsonb_each(p_tables) loop
  if jsonb_typeof(r.value)<>'array' then raise exception 'Spiegel-Datei: % ist keine Liste',r.key; end if;
  if jsonb_array_length(r.value)=0 then continue; end if;
  select * into reg from cwl_staging_pstthfgrkoklqstyftnx.mirror_registry m where m.schema_name||'.'||m.table_name=r.key;
  if not found then out:=out||to_jsonb(r.key); continue; end if;
  for col in select distinct k from jsonb_array_elements(r.value) e, jsonb_object_keys(e.value) k
    where e.value->k<>'null'::jsonb and not exists(select from information_schema.columns i
      where i.table_schema=reg.schema_name and i.table_name=reg.table_name and i.column_name=k) loop
   out:=out||to_jsonb(r.key||'.'||col);
  end loop;
 end loop;
 return out;
end $$;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.mirror_remove(p_clan uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r record;
begin
 if not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans where clan_id=p_clan and kind='mirror') then
  raise exception 'Nur Spiegelclans dürfen so entfernt werden'; end if;
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.mirror_registry order by seq desc loop
  execute format('delete from %I.%I t where %s',r.schema_name,r.table_name,r.clan_where) using p_clan;
 end loop;
 delete from public.cwl_clans where id=p_clan;
end $$;

create or replace function public.cwl_lab_mirror_status() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard();
begin
 return coalesce((select jsonb_agg(jsonb_build_object('clanId',c.id,'name',c.name,'tag',m.source_tag,'sourceCreatedAt',m.source_created_at,
   'importedAt',m.imported_at,'changed',cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(c.id)<>m.digest) order by c.name)
  from cwl_staging_pstthfgrkoklqstyftnx.mirrors m join public.cwl_clans c on c.id=m.clan_id where c.owner_user_id=u),'[]'::jsonb);
end $$;

create or replace function public.cwl_lab_mirror_preview(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='60s' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); c jsonb; old record; out jsonb:='[]';
begin
 perform cwl_staging_pstthfgrkoklqstyftnx.mirror_check(p_payload);
 for c in select value from jsonb_array_elements(p_payload->'clans') loop
  select m.* into old from cwl_staging_pstthfgrkoklqstyftnx.mirrors m join public.cwl_clans cl on cl.id=m.clan_id
   where m.source_tag=upper(c->>'tag') and cl.owner_user_id=u;
  out:=out||jsonb_build_object('tag',upper(c->>'tag'),'name',c->>'name',
   'tables',(select coalesce(jsonb_object_agg(key,jsonb_array_length(value)),'{}') from jsonb_each(c->'tables') where jsonb_array_length(value)>0),
   'unknown',cwl_staging_pstthfgrkoklqstyftnx.mirror_unknown(c->'tables'),
   'existing',case when old.clan_id is null then null else jsonb_build_object('importedAt',old.imported_at,'sourceCreatedAt',old.source_created_at,
     'changed',cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(old.clan_id)<>old.digest) end);
 end loop;
 return jsonb_build_object('sourceCreatedAt',p_payload->>'createdAt','clans',out);
end $$;

create or replace function public.cwl_lab_mirror_apply(p_payload jsonb,p_confirm text,p_discard_changes boolean default false) returns jsonb
language plpgsql security definer set search_path='' set statement_timeout='180s' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); c jsonb; old record; r record; id uuid; data jsonb; rows jsonb; cols text; actor text;
 n bigint; total bigint; tag text; out jsonb:='[]'; txt text; old_id text;
begin
 if p_confirm is distinct from 'SPIEGELN' then raise exception 'Bestätigung fehlt'; end if;
 perform pg_advisory_xact_lock(494002,hashtext(u::text));
 perform cwl_staging_pstthfgrkoklqstyftnx.mirror_check(p_payload);
 if (select count(*) from (
      select m.source_tag from cwl_staging_pstthfgrkoklqstyftnx.mirrors m join public.cwl_clans cl on cl.id=m.clan_id where cl.owner_user_id=u
      union select upper(value->>'tag') from jsonb_array_elements(p_payload->'clans')) t)>4 then
  raise exception 'Höchstens 4 Spiegelclans; bitte zuerst einen entfernen'; end if;
 for c in select value from jsonb_array_elements(p_payload->'clans') loop
  tag:=upper(c->>'tag');
  if jsonb_array_length(cwl_staging_pstthfgrkoklqstyftnx.mirror_unknown(c->'tables'))>0 then
   raise exception 'Die Datei enthält Daten, die TEST noch nicht kennt: %',cwl_staging_pstthfgrkoklqstyftnx.mirror_unknown(c->'tables'); end if;
  select m.* into old from cwl_staging_pstthfgrkoklqstyftnx.mirrors m join public.cwl_clans cl on cl.id=m.clan_id where m.source_tag=tag and cl.owner_user_id=u;
  if old.clan_id is not null then
   if not p_discard_changes and cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(old.clan_id)<>old.digest then
    raise exception 'Im Spiegel % wurden in TEST Daten geändert. Zum Ersetzen ausdrücklich „Änderungen verwerfen“ wählen.',tag; end if;
   perform cwl_staging_pstthfgrkoklqstyftnx.mirror_remove(old.clan_id);
  end if;
  insert into public.cwl_clans(name,clash_tag,owner_user_id) values(left(c->>'name',90)||' (Spiegel)',tag,u) returning cwl_clans.id into id;
  insert into cwl_staging_pstthfgrkoklqstyftnx.lab_clans(clan_id,kind,label,created_by) values(id,'mirror','SPIEGEL '||tag,u);
  -- Neue Kennungen für Clan, Kampagnen und Vorschläge (überall im Bestand ersetzt), damit nichts mit Vorhandenem kollidiert.
  txt:=replace((c->'tables')::text,c->>'sourceClanId',id::text);
  for old_id in select e->>'id' from jsonb_array_elements(coalesce(c->'tables'->'public.cwl_activity_campaigns','[]')||coalesce(c->'tables'->'public.cwl_plan_suggestions','[]')) e
    where e->>'id' ~ '^[0-9a-f-]{36}$' loop
   txt:=replace(txt,old_id,gen_random_uuid()::text);
  end loop;
  data:=txt::jsonb;
  perform set_config('cwl.mirror_import','on',true);
  total:=0;
  for r in select * from cwl_staging_pstthfgrkoklqstyftnx.mirror_registry order by seq loop
   -- Von Triggern beim Laden erzeugte Zeilen weichen den gespiegelten.
   execute format('delete from %I.%I t where %s',r.schema_name,r.table_name,r.clan_where) using id;
   rows:=data->(r.schema_name||'.'||r.table_name);
   if rows is null or jsonb_array_length(rows)=0 then continue; end if;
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
  perform set_config('cwl.mirror_import','off',true);
  insert into cwl_staging_pstthfgrkoklqstyftnx.mirrors(clan_id,source_tag,source_created_at,imported_by,digest)
   values(id,tag,(p_payload->>'createdAt')::timestamptz,u,cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(id));
  insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,id,'mirror_apply',jsonb_build_object('tag',tag,'rows',total,'replaced',old.clan_id is not null));
  out:=out||jsonb_build_object('clanId',id,'tag',tag,'rows',total,'replaced',old.clan_id is not null);
 end loop;
 return jsonb_build_object('ok',true,'clans',out);
end $$;

create or replace function public.cwl_lab_mirror_delete(p_clan uuid,p_confirm_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(); nm text;
begin
 select name into nm from public.cwl_clans where id=p_clan and owner_user_id=u
  and exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l where l.clan_id=p_clan and l.kind='mirror');
 if nm is null then raise exception 'Kein eigener Spiegelclan'; end if;
 if p_confirm_name is distinct from nm then raise exception 'Bestätigung: Clanname stimmt nicht'; end if;
 perform cwl_staging_pstthfgrkoklqstyftnx.mirror_remove(p_clan);
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action) values(u,null,'mirror_delete');
 return jsonb_build_object('ok',true);
end $$;

revoke all on function cwl_staging_pstthfgrkoklqstyftnx.mirror_import_for(uuid),cwl_staging_pstthfgrkoklqstyftnx.goldpass_draw_sim_only(),
 cwl_staging_pstthfgrkoklqstyftnx.campaign_no_draw(),cwl_staging_pstthfgrkoklqstyftnx.mirror_digest(uuid),cwl_staging_pstthfgrkoklqstyftnx.mirror_check(jsonb),
 cwl_staging_pstthfgrkoklqstyftnx.mirror_unknown(jsonb),cwl_staging_pstthfgrkoklqstyftnx.mirror_remove(uuid) from public,anon,authenticated,service_role;
revoke all on function public.cwl_lab_mirror_status(),public.cwl_lab_mirror_preview(jsonb),public.cwl_lab_mirror_apply(jsonb,text,boolean),
 public.cwl_lab_mirror_delete(uuid,text) from public,anon,service_role;
grant execute on function public.cwl_lab_mirror_status(),public.cwl_lab_mirror_preview(jsonb),public.cwl_lab_mirror_apply(jsonb,text,boolean),
 public.cwl_lab_mirror_delete(uuid,text) to authenticated;
