-- TEST-Migration 0020: befristeter Zeitplan, aus scripts/staging/lab/lab-feed-schedule.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-Labor: befristetes Weitersammeln ohne offene App. Alle 10 Minuten, aber nur solange eine Frist aus 0019 läuft.
-- Ohne laufende Frist sendet der Zeitplan nichts. Er verlängert keine Frist. Abschalten: select cron.unschedule('cwl-test-feed');
-- Lokale Prüf-DBs haben die Erweiterungen nicht (dort Attrappen); im Projekt bricht cron.schedule sonst sichtbar ab.
do $x$ begin
 if exists(select from pg_available_extensions where name='pg_cron') then create extension if not exists pg_cron; end if;
 if exists(select from pg_available_extensions where name='pg_net') then create extension if not exists pg_net with schema extensions; end if;
end $x$;
select cron.schedule('cwl-test-feed','*/10 * * * *',$job$
 with signing as (
  select floor(extract(epoch from now()))::bigint seconds,decrypted_secret from vault.decrypted_secrets
  where name='cwl_collector_cron_hmac_v1' and exists(select from public.cwl_lab_feed_clans))
 select net.http_post(
  url:='https://pstthfgrkoklqstyftnx.supabase.co/functions/v1/coc-lab-feed',
  headers:=jsonb_build_object('Content-Type','application/json','X-CWL-Collector-Cron-At',seconds::text,
   'X-CWL-Collector-Cron-Signature',encode(extensions.hmac((seconds::text||':cwl:collector:cron:v1')::bytea,decode(decrypted_secret,'hex'),'sha256'),'hex')),
  body:='{}'::jsonb,timeout_milliseconds:=140000) from signing;
$job$);
-- Laufprotokoll des Zeitplans klein halten.
select cron.schedule('cwl-test-feed-cleanup','40 3 * * *',$job$delete from cron.job_run_details where end_time<now()-interval '3 days'$job$);
