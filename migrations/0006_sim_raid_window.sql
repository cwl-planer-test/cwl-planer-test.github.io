-- TEST-Migration 0006 (nur Test-Supabase): Raid-Simulation: Die Simulations-Kampagne wird so aufgespannt, dass sie jedes übergebene
-- beendete Wochenende abdeckt (bis zu 120 Tage zurück). 0005 bleibt unverändert (angewendete Migrationen werden nie umgeschrieben).
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;

create or replace function public.cwl_lab_sim_raid(p_clan uuid,p_seasons jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); tg text; prev boolean; r jsonb; seasons jsonb; d date:=(statement_timestamp() at time zone 'Europe/Vienna')::date; lo date;
begin
 if jsonb_typeof(p_seasons) is distinct from 'array' or jsonb_array_length(p_seasons)>10 then raise exception 'Raid-Stand: Liste mit höchstens 10 Wochenenden erwartet'; end if;
 perform pg_advisory_xact_lock(494004,hashtext(p_clan::text));
 select clash_tag into strict tg from public.cwl_clans where id=p_clan;
 select coalesce(jsonb_agg(jsonb_set(e,'{clanTag}',to_jsonb(tg))),'[]'::jsonb) into seasons from jsonb_array_elements(p_seasons) e;   -- immer der eigene Simulationsclan
 -- Kampagnenbeginn: spätestens 10 Tage zurück, früher falls ein übergebenes Wochenende früher beginnt (höchstens 120 Tage)
 select least(d-10,coalesce(min(((e->>'start')::timestamptz at time zone 'Europe/Vienna')::date),d-10)) into lo from jsonb_array_elements(seasons) e where (e->>'start') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T';
 lo:=greatest(lo,d-120);
 if not exists(select from public.cwl_activity_campaigns where clan_id=p_clan and clan_tag=tg and official is null) then
  insert into public.cwl_activity_campaigns(clan_id,clan_tag,title,start_date,end_date,rules,official)
  values(p_clan,tg,'SIM Raid-Test',lo,d+10,'[{"metric":"raidAttacks","minimum":6}]'::jsonb,null);
 else
  update public.cwl_activity_campaigns set start_date=least(start_date,lo) where clan_id=p_clan and clan_tag=tg and official is null and title='SIM Raid-Test';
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
