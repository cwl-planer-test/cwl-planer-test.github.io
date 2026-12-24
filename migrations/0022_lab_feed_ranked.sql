-- TEST-Migration 0022: Ranked beim befristeten Clash-Abruf (Zurücksetzen, Clanliste), aus scripts/staging/lab/lab-feed-ranked.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-Labor: Ranked-Daten beim befristeten Clash-Abruf (Review 17 zu #496). Nur Test-Supabase. Setzt 0019 bis 0021 voraus.

-- Zurücksetzen, ersetzt die Fassung aus lab-feed.sql: Ein kopierter Turnierstand, den TEST später aufgefrischt hat, bleibt erhalten.
-- Selbst gesammelt ist nur, was TEST zum ersten Mal gesehen hat (first_observed_at). Den Abrufstand eines Spielers mit
-- kopierten Turnieren behält die Kopie ebenfalls; gelöscht wird er nur für Spieler, zu denen nichts Kopiertes vorliegt.
create or replace function public.cwl_lab_feed_reset(p_clan uuid,p_confirm_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_feed_guard(p_clan); t0 timestamptz; n bigint; total bigint:=0; stmt text;
begin
 perform pg_advisory_xact_lock(494003);
 if p_confirm_name is distinct from (select name from public.cwl_clans where id=p_clan) then raise exception 'Bestätigung stimmt nicht'; end if;
 if exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run where running_until>now()) then raise exception 'Gerade läuft ein Abruf. Bitte in einer Minute erneut versuchen.'; end if;
 select greatest(f.first_at,coalesce(m.imported_at,f.first_at)) into t0 from cwl_staging_pstthfgrkoklqstyftnx.lab_feed f
  left join cwl_staging_pstthfgrkoklqstyftnx.mirrors m on m.clan_id=f.clan_id where f.clan_id=p_clan;
 if t0 is null then raise exception 'Für diesen Clan wurde noch nichts gesammelt'; end if;
 perform set_config('cwl.portable_restore_clan',p_clan::text,true);
 foreach stmt in array array[
  'delete from public.cwl_stat_wars where clan_id=$1 and source=''api'' and updated_at>=$2',
  'delete from private.cwl_ranked_tournament_facts where clan_id=$1 and first_observed_at>=$2',
  'delete from private.cwl_ranked_player_status s where s.clan_id=$1 and s.last_attempt_at>=$2 and not exists(select from private.cwl_ranked_tournament_facts f
    where (f.clan_id,f.source_clash_tag,f.player_tag)=(s.clan_id,s.source_clash_tag,s.player_tag))',
  'delete from public.cwl_clan_donation_observations where clan_id=$1 and observed_at>=$2',
  'delete from public.cwl_clan_absence_observations where clan_id=$1 and leave_observed_at>=$2',
  'delete from private.cwl_grind_donation_samples where clan_id=$1 and read_started>=$2',
  'delete from private.cwl_grind_battle_roster_points where clan_id=$1 and observed_at>=$2',
  'delete from public.cwl_stat_collector_status where clan_id=$1 and last_checked_at>=$2'] loop
  execute stmt using p_clan,t0; get diagnostics n=row_count; total:=total+n;
 end loop;
 update cwl_staging_pstthfgrkoklqstyftnx.lab_feed set paused=true,lease_until=null,first_at=now() where clan_id=p_clan;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'feed_reset',jsonb_build_object('rows',total));
 return public.cwl_lab_feed_status(p_clan)||jsonb_build_object('removed',total);
end $$;

-- Ranked fragt nur noch Spieler von Clans mit laufender Frist ab. Die Produktfunktion bleibt die Quelle: Wie beim Collector
-- (functions/build.cjs) wird allein ihre Clanliste ausgetauscht. Ist sie anders aufgebaut als erwartet, bricht die Migration ab.
do $do$
declare def text:=pg_get_functiondef('public.cwl_ranked_claim(integer)'::regprocedure);
 live constant text:='join public.cwl_clans c on'; test constant text:='join public.cwl_lab_feed_clans c on';
begin
 if (length(def)-length(replace(def,test,'')))/length(test)=1 and position('public.cwl_clans' in def)=0 then return; end if;
 if (length(def)-length(replace(def,'public.cwl_clans','')))/length('public.cwl_clans')<>1 or position(live in def)=0 then
  raise exception 'Ranked-Abfrage anders aufgebaut als erwartet'; end if;
 execute replace(def,live,test);
end $do$;
