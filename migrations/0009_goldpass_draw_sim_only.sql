-- TEST-Migration 0009 (nur Test-Supabase): Goldpass-Testziehung NUR in Simulationsclans erlauben.
-- Bisher sperrte die Staging-Prüfregel staging_no_draw (official IS NULL) jede Ziehung in TEST. Für die ausdrücklich beauftragte Testziehung
-- (18.12., Oliver) wird sie durch einen Trigger ersetzt, der Ziehungen nur noch für Simulationsclans (lab_clans.kind='sim') zulässt;
-- Praxisclans, die synthetischen CI-Clans und alle anderen Clans bleiben gesperrt. Die Sperre bei cwl_activity_campaigns (Games Champion) bleibt unverändert.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;

create or replace function cwl_staging_pstthfgrkoklqstyftnx.goldpass_draw_sim_only() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.official is not null and not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l where l.clan_id=new.clan_id and l.kind='sim') then
  raise exception 'TEST: Ziehungen sind nur in Simulationsclans erlaubt' using errcode='23514'; end if;
 return new;
end $$;
revoke all on function cwl_staging_pstthfgrkoklqstyftnx.goldpass_draw_sim_only() from public,anon,authenticated,service_role;

alter table public.cwl_goldpass_raffles drop constraint if exists staging_no_draw;
drop trigger if exists staging_no_draw on public.cwl_goldpass_raffles;
create trigger staging_no_draw before insert or update on public.cwl_goldpass_raffles
 for each row execute function cwl_staging_pstthfgrkoklqstyftnx.goldpass_draw_sim_only();
