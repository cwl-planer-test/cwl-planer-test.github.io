-- TEST-Migration 0007 (nur Test-Supabase), Befunde aus dem unabhängigen Review (18.12.):
-- P2-1: Das Zurücksetzen von „Planung“ leert das Clanprofil (public.cwl_cloud_profiles); es wird jetzt in den Snapshot aufgenommen und beim
--       Restore zurückgeschrieben. Ein Plan-Reset ohne Registerzeilen, aber mit Profil, erzeugt ebenfalls einen Snapshot.
-- P2-2: Die vom regulären Roster-Pfad abgeleiteten Spenden-Samples (private.cwl_grind_donation_samples) werden mit der Simulationszeit verschoben.
-- P3:   Restore meldet Soll/Ist je Tabelle (verified/mismatches), statt stillschweigend zu enden.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_shift_clan_times(p_clan uuid,p_delta interval)
returns bigint language plpgsql security definer set search_path='' as $$
declare r record; sets text; n bigint:=0; c bigint;
begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then raise exception 'Missing staging marker'; end if;
 if not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans where clan_id=p_clan and kind='sim') then raise exception 'Kein Simulationsclan'; end if;
 for r in select * from (values('public','cwl_clan_member_tenure'),('public','cwl_clan_absence_observations'),('public','cwl_clan_donation_observations'),('private','cwl_grind_battle_roster_points'),('private','cwl_grind_donation_samples')) v(s,t)
  where to_regclass(format('%I.%I',v.s,v.t)) is not null loop
  select string_agg(format('%I=%I+$1',column_name,column_name),',') into sets from information_schema.columns
   where table_schema=r.s and table_name=r.t and data_type='timestamp with time zone' and is_generated='NEVER';
  continue when sets is null;
  execute format('alter table %I.%I disable trigger user',r.s,r.t);
  execute format('update %I.%I set %s where clan_id=$2',r.s,r.t,sets) using p_delta,p_clan;
  get diagnostics c=row_count; n:=n+c;
  execute format('alter table %I.%I enable trigger user',r.s,r.t);
 end loop;
 return n;
end $$;

create or replace function public.cwl_lab_reset_apply(p_clan uuid,p_datasets text[],p_digest text,p_confirm_name text,p_snapshot boolean default true)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(p_clan); sets text[]:=cwl_staging_pstthfgrkoklqstyftnx.lab_valid_sets(p_datasets);
 nm text; before jsonb; after jsonb; r record; snap uuid; payload jsonb:='{}'; part jsonb; has_prof boolean; counts jsonb;
begin
 perform pg_advisory_xact_lock(494000,hashtext(p_clan::text));
 select name into nm from public.cwl_clans where id=p_clan;
 if p_confirm_name is distinct from nm then raise exception 'Bestätigung: Clanname stimmt nicht'; end if;
 before:=cwl_staging_pstthfgrkoklqstyftnx.lab_measure(p_clan,sets);
 if before->>'digest' is distinct from p_digest then raise exception 'Daten haben sich seit der Vorschau geändert – bitte Vorschau erneut öffnen'; end if;
 has_prof:='plan'=any(sets) and exists(select from public.cwl_cloud_profiles where clan_id=p_clan);   -- das Clanprofil wird beim Zurücksetzen von „Planung“ geleert und muss deshalb mitgesichert werden
 if p_snapshot and ((before->>'rows')::bigint>0 or has_prof) then
  for r in select * from cwl_staging_pstthfgrkoklqstyftnx.lab_registry where dataset=any(sets) order by seq loop
   execute format('select coalesce(jsonb_agg(to_jsonb(t)),%L::jsonb) from %I.%I t where t.clan_id=$1 and (%s)','[]',r.schema_name,r.table_name,r.filter) into part using p_clan;
   payload:=payload||jsonb_build_object(r.dataset||'|'||r.schema_name||'.'||r.table_name,part);
  end loop;
  counts:=before->'tables';
  if has_prof then
   payload:=payload||jsonb_build_object('plan|public.cwl_cloud_profiles',(select jsonb_agg(to_jsonb(p)) from public.cwl_cloud_profiles p where p.clan_id=p_clan));
   counts:=counts||jsonb_build_array(jsonb_build_object('dataset','plan','table','public.cwl_cloud_profiles','rows',1));
  end if;
  insert into cwl_staging_pstthfgrkoklqstyftnx.lab_snapshots(clan_id,created_by,label,datasets,row_counts,payload)
   values(p_clan,u,'vor Reset '||to_char(now(),'YYYY-MM-DD HH24:MI'),sets,counts,payload) returning id into snap;
  delete from cwl_staging_pstthfgrkoklqstyftnx.lab_snapshots where id in (select id from cwl_staging_pstthfgrkoklqstyftnx.lab_snapshots
   where clan_id=p_clan order by created_at desc offset 3);
 end if;
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.lab_registry where dataset=any(sets) order by seq loop
  execute format('delete from %I.%I t where t.clan_id=$1 and (%s)',r.schema_name,r.table_name,r.filter) using p_clan;
 end loop;
 if 'plan'=any(sets) then
  update public.cwl_cloud_profiles set updated_by=u,profile_json=jsonb_build_object('id',p_clan,'name',nm,'members','[]'::jsonb,
   'config','{"slots":15,"days":7}'::jsonb,'cwlLive',null,'locks',(select jsonb_agg('{"locked":false,"lineup":[],"snapshots":{}}'::jsonb) from generate_series(1,7)),
   'archives','[]'::jsonb,'dayGoals','[]'::jsonb,'archivedMembers','[]'::jsonb) where clan_id=p_clan;
 end if;
 after:=cwl_staging_pstthfgrkoklqstyftnx.lab_measure(p_clan,sets);
 if (after->>'rows')::bigint<>0 and not 'plan'=any(sets) then raise exception 'Nachprüfung fehlgeschlagen: Daten nicht leer'; end if;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_state(clan_id,last_reset_at,last_reset_datasets) values(p_clan,now(),sets)
  on conflict(clan_id) do update set last_reset_at=excluded.last_reset_at,last_reset_datasets=excluded.last_reset_datasets;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail)
  values(u,p_clan,'reset',jsonb_build_object('datasets',sets,'before',before->'tables','afterRows',after->'rows','snapshot',snap));
 return jsonb_build_object('ok',true,'snapshot',snap,'removedRows',before->'rows','afterRows',after->'rows','datasets',to_jsonb(sets));
end $$;

create or replace function public.cwl_lab_restore(p_clan uuid,p_snapshot uuid,p_confirm_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard(p_clan); s record; nm text; r record; k text; n bigint:=0; c bigint; pj jsonb; miss jsonb:='[]'::jsonb; want bigint; have bigint; prof_written boolean:=false;
begin
 perform pg_advisory_xact_lock(494000,hashtext(p_clan::text));
 select name into nm from public.cwl_clans where id=p_clan;
 if p_confirm_name is distinct from nm then raise exception 'Bestätigung: Clanname stimmt nicht'; end if;
 select * into s from cwl_staging_pstthfgrkoklqstyftnx.lab_snapshots where id=p_snapshot and clan_id=p_clan;
 if not found then raise exception 'Snapshot nicht gefunden'; end if;
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.lab_registry where dataset=any(s.datasets) order by seq loop
  execute format('delete from %I.%I t where t.clan_id=$1 and (%s)',r.schema_name,r.table_name,r.filter) using p_clan;
 end loop;
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.lab_registry where dataset=any(s.datasets) order by seq desc loop
  k:=r.dataset||'|'||r.schema_name||'.'||r.table_name;
  if jsonb_array_length(coalesce(s.payload->k,'[]'))>0 then
   execute format('insert into %I.%I overriding system value select * from jsonb_populate_recordset(null::%I.%I,$1)',r.schema_name,r.table_name,r.schema_name,r.table_name) using s.payload->k;
   get diagnostics c=row_count; n:=n+c;
  end if;
 end loop;
 -- Clanprofil („Planung“) aus dem Snapshot zurückschreiben (nur vorhandene Zeile; nie neu anlegen)
 if 'plan'=any(s.datasets) and s.payload ? 'plan|public.cwl_cloud_profiles' then
  pj:=s.payload->'plan|public.cwl_cloud_profiles'->0->'profile_json';
  if pj is not null and jsonb_typeof(pj)='object' then
   update public.cwl_cloud_profiles set profile_json=pj,updated_by=u where clan_id=p_clan;
   get diagnostics c=row_count; n:=n+c; prof_written:=c>0;
  end if;
 end if;
 -- Soll/Ist nach dem Restore: Zeilenzahl je Tabelle gegen den Snapshot (Abweichungen werden gemeldet, nicht verschwiegen)
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.lab_registry where dataset=any(s.datasets) order by seq loop
  k:=r.dataset||'|'||r.schema_name||'.'||r.table_name;want:=jsonb_array_length(coalesce(s.payload->k,'[]'));
  execute format('select count(*) from %I.%I t where t.clan_id=$1 and (%s)',r.schema_name,r.table_name,r.filter) into have using p_clan;
  -- Das Zurückschreiben des Profils legt über den regulären Trigger genau einen neuen Profil-Snapshot an; das ist kein Datenverlust.
  if r.table_name='cwl_profile_snapshots' and prof_written then want:=want+1; end if;
  if have<>want then miss:=miss||jsonb_build_array(jsonb_build_object('table',r.schema_name||'.'||r.table_name,'expected',want,'found',have)); end if;
 end loop;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_state(clan_id,last_restore_at) values(p_clan,now()) on conflict(clan_id) do update set last_restore_at=now();
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'restore',jsonb_build_object('snapshot',p_snapshot,'rows',n,'mismatches',miss));
 return jsonb_build_object('ok',jsonb_array_length(miss)=0,'verified',jsonb_array_length(miss)=0,'restoredRows',n,'mismatches',miss);
end $$;

revoke all on function cwl_staging_pstthfgrkoklqstyftnx.lab_shift_clan_times(uuid,interval) from public,anon,authenticated,service_role;
revoke all on function public.cwl_lab_reset_apply(uuid,text[],text,text,boolean),public.cwl_lab_restore(uuid,uuid,text) from public,anon,service_role;
grant execute on function public.cwl_lab_reset_apply(uuid,text[],text,text,boolean),public.cwl_lab_restore(uuid,uuid,text) to authenticated;
