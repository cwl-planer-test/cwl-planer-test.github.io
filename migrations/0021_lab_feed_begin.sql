-- TEST-Migration 0021: Start des Clash-Abrufs korrigiert, aus scripts/staging/lab/lab-feed-begin.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-Labor: Start des Clash-Abrufs, ersetzt die Fassung aus lab-feed.sql. Nur Test-Supabase.
-- Supabase lehnt über die API jedes UPDATE/DELETE ohne WHERE ab (Erweiterung safeupdate, lokal nicht vorhanden).
-- Damit scheiterte der erste echte Abruf; an Regeln, Fristen und Rechten ändert sich nichts.
create or replace function public.cwl_lab_feed_begin() returns jsonb
language plpgsql security definer set search_path='' as $$
declare r cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run; fresh boolean; id uuid:=gen_random_uuid(); at bigint;
begin
 select * into r from cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run for update;
 if pg_database_size(current_database())>300*1024*1024 then
  update cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run set last_error='Speichergrenze von TEST erreicht. Es wird nichts mehr gesammelt.' where only_row; return null; end if;
 if not exists(select from public.cwl_lab_feed_clans) or r.running_until>now() or r.started_at>now()-interval '4 minutes' then return null; end if;
 fresh:=r.full_started_at is null or r.full_started_at<now()-interval '25 minutes'
  or exists(select from public.cwl_lab_feed_clans c left join public.cwl_stat_collector_status s on s.clan_id=c.id
     where s.last_checked_at is null or s.last_checked_at<now()-interval '25 minutes');
 update cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run set run_id=id,started_at=now(),running_until=now()+interval '3 minutes',
  full_started_at=case when fresh then now() else full_started_at end,runs=runs+1 where only_row;
 at:=floor(extract(epoch from clock_timestamp()))::bigint;
 return jsonb_build_object('run',id,'full',fresh,'at',at,'signature',(select encode(extensions.hmac((at::text||':cwl:collector:cron:v1')::bytea,
   decode(decrypted_secret,'hex'),'sha256'),'hex') from vault.decrypted_secrets where name='cwl_collector_cron_hmac_v1'));
end $$;
