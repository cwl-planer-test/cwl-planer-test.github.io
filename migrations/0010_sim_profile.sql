-- TEST-Migration 0010 (nur Test-Supabase): Clanprofil (Planer-Daten) eines Simulationsclans schreiben oder zurücksetzen.
-- Grundlage fürs Mitten-in-der-CWL-Szenario: Plan, Rotation und Zusammenfassung zeigen dort realistische Daten, ohne dass die Clash-API gebraucht wird.
-- Gilt ausschließlich für Simulationsclans (lab_guard_sim); das Profil wird als Ganzes ersetzt, die Revision läuft über den echten Trigger weiter,
-- Sicherungs-Snapshot und Planschutz-Trigger greifen wie im Betrieb. Praxisclans und echte Clans bleiben unberührt.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;

create or replace function public.cwl_lab_sim_profile(p_clan uuid,p_profile jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); nm text; pj jsonb; m jsonb; l jsonb; mid text; rev bigint;
begin
 perform pg_advisory_xact_lock(494006,hashtext(p_clan::text));
 select name into strict nm from public.cwl_clans where id=p_clan;
 if p_profile is null then
  -- Zurücksetzen auf das leere Startprofil (wie „Planung“ zurücksetzen)
  pj:=jsonb_build_object('id',p_clan,'name',nm,'members','[]'::jsonb,'config','{"slots":15,"days":7}'::jsonb,'cwlLive',null,
   'locks',(select jsonb_agg('{"locked":false,"lineup":[],"snapshots":{}}'::jsonb) from generate_series(1,7)),'archives','[]'::jsonb,'dayGoals','[]'::jsonb,'archivedMembers','[]'::jsonb);
 else
  if jsonb_typeof(p_profile) is distinct from 'object' or jsonb_typeof(p_profile->'members') is distinct from 'array'
   or jsonb_typeof(p_profile->'locks') is distinct from 'array' or jsonb_array_length(p_profile->'locks')<>7
   or jsonb_array_length(p_profile->'members') not between 1 and 50 then raise exception 'Ungültiges Simulationsprofil'; end if;
  for m in select * from jsonb_array_elements(p_profile->'members') loop
   if jsonb_typeof(m) is distinct from 'object' or coalesce(m->>'playerTag','') !~ '^#2P[0289PYLQGRJCUV]{2,13}$' or coalesce(m->>'id','')='' then
    raise exception 'Ungültiges Simulationsprofil: Mitglied'; end if;
  end loop;
  -- Aufstellungen dürfen nur Mitglieder des Profils enthalten
  for l in select * from jsonb_array_elements(p_profile->'locks') loop
   if jsonb_typeof(l->'lineup') is distinct from 'array' then raise exception 'Ungültiges Simulationsprofil: Aufstellung'; end if;
   for mid in select jsonb_array_elements_text(l->'lineup') loop
    if not exists(select from jsonb_array_elements(p_profile->'members') x where x->>'id'=mid) then raise exception 'Ungültiges Simulationsprofil: Aufstellung enthält unbekanntes Mitglied'; end if;
   end loop;
  end loop;
  pj:=p_profile||jsonb_build_object('id',p_clan,'name',nm);
 end if;
 insert into public.cwl_cloud_profiles(clan_id,profile_json,updated_by) values(p_clan,pj,u)
  on conflict(clan_id) do update set profile_json=excluded.profile_json,updated_by=excluded.updated_by returning revision into rev;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail)
  values(u,p_clan,'sim_profile',jsonb_build_object('reset',p_profile is null,'members',jsonb_array_length(pj->'members'),'revision',rev));
 return jsonb_build_object('ok',true,'revision',rev,'members',jsonb_array_length(pj->'members'));
end $$;
revoke all on function public.cwl_lab_sim_profile(uuid,jsonb) from public,anon,service_role;
grant execute on function public.cwl_lab_sim_profile(uuid,jsonb) to authenticated;
