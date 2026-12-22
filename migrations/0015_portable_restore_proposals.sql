-- TEST-Migration 0015: Produkt-Migration 20261222180000_portable_restore_proposals.sql, aus der Quelle erzeugt
-- (scripts/staging/migrate/product-migration.cjs). Nur Ausgangsstand von Planvorschlägen bei der Wiederherstellung, idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- 22.12.2026: a full backup that contains a plan proposal could not be restored at all ("stale_revision").
-- Proposals keep the revision numbers of the clan they were written in, but the baseline trigger only accepts the
-- current plan revision; a replacement clan counts its revisions from 1 again. The same applies to the recovery of
-- deleted history. Inside a verified restore (and only there) the trigger now takes the restored save point of that
-- revision as the submission baseline. Without one the proposal stays visible, but it cannot be merged silently:
-- the JSON null baseline makes accepting it report a conflict. Normal submissions are checked exactly as before.
create or replace function private.cwl_capture_suggestion_base() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if current_setting('cwl.portable_restore_clan',true)=new.clan_id::text then
  -- A baseline that the writer already carries over (TEST mirror) wins; backups contain none.
  new.base_profile:=coalesce(new.base_profile,
   (select profile_json from public.cwl_profile_snapshots
    where clan_id=new.clan_id and revision=new.base_revision order by created_at desc,id desc limit 1),'null'::jsonb);
  return new;
 end if;
 select profile_json into new.base_profile from public.cwl_cloud_profiles
 where clan_id=new.clan_id and revision=new.base_revision for share;
 if new.base_profile is null then raise exception 'stale_revision' using errcode='40001'; end if;
 return new;
end;$$;
revoke all on function private.cwl_capture_suggestion_base() from public,anon,authenticated;

-- Mark the restore target for the duration of the transaction, right before history rows are written.
do $migration$
declare
  change record;
  f regprocedure;
  def text;
begin
  for change in select * from (values
    ('private.cwl_restore_witnessed_pristine_clan_worker(uuid,jsonb,uuid,bigint,text,boolean,text)',
     'DELETE FROM public.cwl_profile_snapshots', 'p_target_clan_id'),
    ('private.cwl_restore_witnessed_multi_member_worker(uuid,jsonb,integer,uuid[],uuid,bigint,text,boolean,text)',
     'DELETE FROM public.cwl_profile_snapshots', 'p_target_clan_id'),
    ('private.cwl_restore_witnessed_missing_history_worker(uuid,jsonb,uuid,bigint,text,boolean,text)',
     'INSERT INTO private.cwl_portable_history_recovery_checkpoints(', 'p_clan_id')
  ) as c(worker, anchor, clan) loop
    f := change.worker::regprocedure;
    def := pg_get_functiondef(f);
    if position('cwl.portable_restore_clan' in def) > 0 then continue; end if;
    if (length(def) - length(replace(def, change.anchor, ''))) <> length(change.anchor) then
      raise exception 'restore proposal anchor not found exactly once in %', f;
    end if;
    execute replace(def, change.anchor,
      format('PERFORM pg_catalog.set_config(''cwl.portable_restore_clan'',%s::text,true);%s ', change.clan, chr(10)) || change.anchor);
  end loop;
end
$migration$;
