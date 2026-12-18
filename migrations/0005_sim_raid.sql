-- TEST-Migration 0005 (nur Test-Supabase): Raid-Wochenenden im Simulationsclan über den REGULÄREN Collector-Schreibweg
-- (public.cwl_record_grind_raid_campaign_evidence). Keine Zeitverschiebung nötig: der Weg verlangt nur beendete Wochenenden
-- (Ende vor der echten Uhr) und eine offene Kampagne des Clans. Der globale Schalter private.cwl_grind_raid_control.enabled
-- wird NUR innerhalb derselben Transaktion gesetzt und zurückgesetzt (andere Sitzungen sehen ihn nie verändert).
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_raid_as_collector(p_clan uuid,p_tag text,p_seasons jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.cwl_clans c where c.id=p_clan and c.clash_tag=p_tag and c.clash_tag ~ '^#2PP[0289PYLQGRJCUV]$' and c.name like 'SIM %') then
  raise exception 'Kein Simulationsclan'; end if;
 return public.cwl_record_grind_raid_campaign_evidence(p_clan,p_tag,p_seasons);
end $$;
revoke all on function cwl_staging_pstthfgrkoklqstyftnx.lab_raid_as_collector(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant create on schema cwl_staging_pstthfgrkoklqstyftnx to service_role;
alter function cwl_staging_pstthfgrkoklqstyftnx.lab_raid_as_collector(uuid,text,jsonb) owner to service_role;
revoke create on schema cwl_staging_pstthfgrkoklqstyftnx from service_role;
grant execute on function cwl_staging_pstthfgrkoklqstyftnx.lab_raid_as_collector(uuid,text,jsonb) to postgres;

create or replace function public.cwl_lab_sim_raid(p_clan uuid,p_seasons jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); tg text; prev boolean; r jsonb; seasons jsonb; d date:=(statement_timestamp() at time zone 'Europe/Vienna')::date;
begin
 if jsonb_typeof(p_seasons) is distinct from 'array' or jsonb_array_length(p_seasons)>10 then raise exception 'Raid-Stand: Liste mit höchstens 10 Wochenenden erwartet'; end if;
 perform pg_advisory_xact_lock(494004,hashtext(p_clan::text));
 select clash_tag into strict tg from public.cwl_clans where id=p_clan;
 select coalesce(jsonb_agg(jsonb_set(e,'{clanTag}',to_jsonb(tg))),'[]'::jsonb) into seasons from jsonb_array_elements(p_seasons) e;   -- immer der eigene Simulationsclan
 if not exists(select from public.cwl_activity_campaigns where clan_id=p_clan and clan_tag=tg and official is null) then
  insert into public.cwl_activity_campaigns(clan_id,clan_tag,title,start_date,end_date,rules,official)
  values(p_clan,tg,'SIM Raid-Test',d-10,d+10,'[{"metric":"raidAttacks","minimum":6}]'::jsonb,null);
 end if;
 select enabled into prev from private.cwl_grind_raid_control where singleton for update;
 update private.cwl_grind_raid_control set enabled=true where singleton;
 r:=cwl_staging_pstthfgrkoklqstyftnx.lab_raid_as_collector(p_clan,tg,seasons);
 update private.cwl_grind_raid_control set enabled=prev where singleton;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'sim_raid',jsonb_build_object('result',r));
 return r;
end $$;
revoke all on function public.cwl_lab_sim_raid(uuid,jsonb) from public,anon,service_role;
grant execute on function public.cwl_lab_sim_raid(uuid,jsonb) to authenticated;
