-- TEST-Migration 0004: TEST-lokale Basislinie für die Import-UAT (#492), aus scripts/staging-uat/baseline.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-PROJECT ONLY (pstthfgrkoklqstyftnx). Not a repository migration, never apply to LIVE.
-- Deterministic baseline for the external UAT: removes ONLY imported ClashPerk wars/evidence of the
-- synthetic clan TEST Aurora. Callable only by the synthetic owner account of the isolated test project.
create or replace function public.cwl_staging_reset_import_baseline()
returns void language plpgsql security definer set search_path='' as $$
begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Not the isolated test project' using errcode='42501'; end if;
 if auth.uid() is null or auth.uid() is distinct from (select id from auth.users where email='owner@cwl.example.invalid') then
  raise exception 'Only the synthetic test owner' using errcode='42501'; end if;
 delete from private.cwl_clashperk_evidence where clan_id='00000000-0000-4000-8000-000000000001';
 delete from public.cwl_stat_wars where clan_id='00000000-0000-4000-8000-000000000001' and war_key like 'cp:%';
end $$;
revoke all on function public.cwl_staging_reset_import_baseline() from public,anon;
grant execute on function public.cwl_staging_reset_import_baseline() to authenticated;
