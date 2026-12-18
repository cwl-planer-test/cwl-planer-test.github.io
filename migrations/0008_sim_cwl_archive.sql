-- TEST-Migration 0008 (nur Test-Supabase): CWL-Gruppen- und Aufstellungsarchiv für Simulationsclans (Goldpass-Grundlage, CWL-Gesamtszenario).
-- Im Betrieb schreibt der Statusdienst (service_role) diese Archive direkt in public.cwl_group_archives / cwl_own_lineup_archives.
-- Die Funktion tut für den eigenen Simulationsclan dasselbe: gleiche Tabellen, gleiche CHECK-Regeln und die echten Trigger
-- (cwl_group_archive_merge: nur monoton fortschreiben; cwl_own_lineup_guard: Aufstellung ab Kriegsstart gesperrt). Keine Zeitverschiebung nötig.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;

create or replace function public.cwl_lab_sim_cwl_archive(p_clan uuid,p_season text,p_day int,p_group jsonb,p_lineup jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); tg text; wt text; st text; ts int;
begin
 perform pg_advisory_xact_lock(494005,hashtext(p_clan::text));
 select clash_tag into strict tg from public.cwl_clans where id=p_clan;
 if tg !~ '^#2PP[0289PYLQGRJCUV]$' or p_season !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' or p_day not between 1 and 7
  or jsonb_typeof(p_group) is distinct from 'object' or jsonb_typeof(p_lineup) is distinct from 'object' then
  raise exception 'Ungültiger CWL-Simulationsstand'; end if;
 -- Immer der eigene Simulationsclan: Gruppe muss zu ihm gehören, Aufstellung nur eigene Spieler dieses Clans
 if p_group->>'season' is distinct from p_season or p_group->>'clanTag' is distinct from tg then raise exception 'Gruppe passt nicht zum Simulationsclan'; end if;
 wt:=p_lineup->>'warTag'; st:=p_lineup->>'state'; ts:=(p_lineup->>'teamSize')::int;
 if st not in ('inWar','warEnded') or wt !~ '^#[0289PYLQGRJCUV]{3,15}$' or ts not between 1 and 50 or jsonb_typeof(p_lineup->'lineup') is distinct from 'object' then
  raise exception 'Ungültige Aufstellung'; end if;
 insert into public.cwl_group_archives(clan_id,season,clan_tag,group_json) values(p_clan,p_season,tg,p_group)
  on conflict(clan_id,season) do update set group_json=excluded.group_json;
 insert into public.cwl_own_lineup_archives(clan_id,season,day,war_tag,state,team_size,lineup_json) values(p_clan,p_season,p_day,wt,st,ts,p_lineup->'lineup')
  on conflict(clan_id,season,day) do update set state=excluded.state,lineup_json=excluded.lineup_json;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'sim_cwl_archive',jsonb_build_object('season',p_season,'day',p_day,'state',st));
 return jsonb_build_object('ok',true,'season',p_season,'day',p_day,'state',st);
end $$;
revoke all on function public.cwl_lab_sim_cwl_archive(uuid,text,int,jsonb,jsonb) from public,anon,service_role;
grant execute on function public.cwl_lab_sim_cwl_archive(uuid,text,int,jsonb,jsonb) to authenticated;
