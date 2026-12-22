-- TEST-Migration 0012: Produkt-Migration 20261222120000_portable_restore_unused_plan.sql, aus der Quelle erzeugt
-- (scripts/staging/migrate/product-migration.cjs). Nur Prüfbedingungen und Zeitlimits der Wiederherstellung, idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- 22.12.2026 (#46 praxis finding): a full backup could not be restored when the saved plan had no live CWL data.
-- The app has no "cwlLive" key in a new plan and removes it when a new season is started, and writes "snapshots"
-- only after the first load. The rebuild treated those absent keys as an unsupported source / a used target.
-- Absent now means empty; anything present is judged exactly as before. The rebuild and the export may also take
-- longer than the 8 s API default (5.5 s locally for 200 wars). Owner-only functions; no data changes.
-- One read-only helper is added: the app asks, before it creates a replacement clan, whether this exact file was
-- issued here to the signed-in account. It reads only the caller's own witness rows (row level security).
do $migration$
declare
  f regprocedure;
  def text;
  change record;
begin
  foreach f in array array[
    'private.cwl_restore_witnessed_pristine_clan_worker(uuid,jsonb,uuid,bigint,text,boolean,text)'::regprocedure,
    'private.cwl_restore_witnessed_multi_member_worker(uuid,jsonb,integer,uuid[],uuid,bigint,text,boolean,text)'::regprocedure
  ] loop
    def := pg_get_functiondef(f);
    for change in select * from (values
      ($a$jsonb_typeof(v_src_profile->'cwlLive') IS DISTINCT FROM 'object'$a$,
       $b$jsonb_typeof(coalesce(v_src_profile->'cwlLive','{}'::jsonb)) IS DISTINCT FROM 'object'$b$),
      ($a$v_original_target_profile#>'{cwlLive,rounds}' IS DISTINCT FROM '[]'::jsonb$a$,
       $b$coalesce(v_original_target_profile#>'{cwlLive,rounds}','[]'::jsonb) IS DISTINCT FROM '[]'::jsonb$b$),
      ($a$d.day->'snapshots' IS DISTINCT FROM '{}'::jsonb$a$,
       $b$coalesce(d.day->'snapshots','{}'::jsonb) IS DISTINCT FROM '{}'::jsonb$b$)
    ) as c(old_text, new_text) loop
      if position(change.new_text in def) > 0 then continue; end if;
      if (length(def) - length(replace(def, change.old_text, ''))) <> length(change.old_text) then
        raise exception 'restore check anchor not found exactly once in %: %', f, change.old_text;
      end if;
      def := replace(def, change.old_text, change.new_text);
    end loop;
    execute def;
  end loop;
end
$migration$;
alter function public.cwl_restore_witnessed_pristine_clan(uuid,jsonb,uuid,bigint,text,boolean,text) set statement_timeout = '60s';
alter function public.cwl_restore_witnessed_multi_clans(uuid,jsonb,uuid[],bigint[],text[],boolean,text) set statement_timeout = '60s';
alter function public.cwl_issue_owned_backup_witness(uuid[]) set statement_timeout = '60s';
alter function public.cwl_verify_owned_backup_witness(uuid,jsonb,uuid[]) set statement_timeout = '60s';
alter function public.cwl_export_owned_backup(uuid[]) set statement_timeout = '60s';
create or replace function public.cwl_has_owned_backup_witness(p_receipt_id uuid, p_payload jsonb)
returns boolean language sql stable security invoker set search_path = '' set statement_timeout = '60s' as $has$
  select exists (
    select 1 from private.cwl_portable_backup_witnesses w
    where w.id = p_receipt_id and w.owner_user_id = auth.uid()
      and pg_catalog.octet_length(p_payload::text) <= 67108864
      and w.payload_sha256 = pg_catalog.encode(pg_catalog.sha256(
        pg_catalog.convert_to(private.cwl_canonical_backup_payload(p_payload)::text, 'UTF8')), 'hex'))
$has$;
revoke all on function public.cwl_has_owned_backup_witness(uuid,jsonb) from public, anon;
grant execute on function public.cwl_has_owned_backup_witness(uuid,jsonb) to authenticated;
