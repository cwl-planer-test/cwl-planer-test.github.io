-- TEST-Migration 0016: LIVE-Spiegel mit Planvorschlägen, aus scripts/staging/lab/lab-mirror-proposals.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-lokal: der LIVE-Spiegel übernimmt Planvorschläge mit Planständen des Ursprungsclans. Ohne diese Kennzeichnung
-- lehnt die Ausgangsstand-Prüfung sie ab („stale_revision“) und der ganze Spiegel scheitert. Setzt 0013 und die
-- Produkt-Migration 20261222180000 voraus. Idempotent.
do $patch$
declare
 def text := pg_get_functiondef('public.cwl_lab_mirror_apply(jsonb,text,boolean)'::regprocedure);
 anchor text := $a$perform set_config('cwl.mirror_import','on',true);$a$;
begin
 if position('cwl.portable_restore_clan' in def) > 0 then return; end if;
 if (length(def) - length(replace(def, anchor, ''))) <> length(anchor) then
  raise exception 'Spiegel-Übernahme: Ansatzpunkt nicht genau einmal gefunden'; end if;
 execute replace(def, anchor, anchor || $a$
  perform set_config('cwl.portable_restore_clan',id::text,true);$a$);
end
$patch$;
