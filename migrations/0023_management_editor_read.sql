-- TEST-Migration 0023: Produkt-Migration 20261227230000_cwl_management_editor_read.sql (#506, #183), aus der Quelle erzeugt. Nur Lesezugriff des Vizes.
-- Die Quelle benennt sechs Policies um; der Vorspann nimmt eine schon erfolgte Umbenennung zurück, damit die Datei wiederholbar bleibt.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
do $p$ declare r record; begin
 for r in select * from (values
  ('cwl_clan_member_tenure','cwl_tenure_manager_read','cwl_tenure_owner_read'),
  ('cwl_clan_management_rules','cwl_management_rules_manager_read','cwl_management_rules_owner_read'),
  ('cwl_clan_donation_observations','cwl_clan_donation_observations_manager_read','cwl_clan_donation_observations_owner_read'),
  ('cwl_clan_absence_observations','cwl_clan_absence_observations_manager_read','cwl_clan_absence_observations_owner_read'),
  ('cwl_clan_review_decisions','cwl_review_manager_select','cwl_review_owner_select'),
  ('cwl_clan_cw_missed_decisions','cwl_clan_cw_missed_manager_read','cwl_clan_cw_missed_owner_read')) v(tbl,neu,alt) loop
  if exists(select 1 from pg_policies where schemaname='public' and tablename=r.tbl and policyname=r.neu)
  then execute format('alter policy %I on public.%I rename to %I',r.neu,r.tbl,r.alt); end if;
 end loop;
end $p$;
-- #183: the clan vice (app role "editor") may READ the clan management.
-- Only SELECT widens. Every INSERT/UPDATE policy stays owner-only, viewers
-- and foreign tenants stay excluded.
-- Rollback (new migration): set the six SELECT policies and both functions
-- back to private.cwl_is_owner; no data is changed by either direction.
ALTER POLICY cwl_tenure_owner_read ON public.cwl_clan_member_tenure
  USING (private.cwl_can_edit(clan_id));
ALTER POLICY cwl_tenure_owner_read ON public.cwl_clan_member_tenure
  RENAME TO cwl_tenure_manager_read;

ALTER POLICY cwl_management_rules_owner_read ON public.cwl_clan_management_rules
  USING (private.cwl_can_edit(clan_id));
ALTER POLICY cwl_management_rules_owner_read ON public.cwl_clan_management_rules
  RENAME TO cwl_management_rules_manager_read;

ALTER POLICY cwl_clan_donation_observations_owner_read ON public.cwl_clan_donation_observations
  USING (private.cwl_can_edit(clan_id));
ALTER POLICY cwl_clan_donation_observations_owner_read ON public.cwl_clan_donation_observations
  RENAME TO cwl_clan_donation_observations_manager_read;

ALTER POLICY cwl_clan_absence_observations_owner_read ON public.cwl_clan_absence_observations
  USING (private.cwl_can_edit(clan_id));
ALTER POLICY cwl_clan_absence_observations_owner_read ON public.cwl_clan_absence_observations
  RENAME TO cwl_clan_absence_observations_manager_read;

ALTER POLICY cwl_review_owner_select ON public.cwl_clan_review_decisions
  USING (
    private.cwl_can_edit(clan_id)
    AND EXISTS (SELECT 1 FROM public.cwl_clans c
      WHERE c.id=cwl_clan_review_decisions.clan_id
        AND c.clash_tag=cwl_clan_review_decisions.source_clash_tag)
  );
ALTER POLICY cwl_review_owner_select ON public.cwl_clan_review_decisions
  RENAME TO cwl_review_manager_select;

ALTER POLICY cwl_clan_cw_missed_owner_read ON public.cwl_clan_cw_missed_decisions
  USING (
    private.cwl_can_edit(clan_id)
    AND EXISTS (SELECT 1 FROM public.cwl_clans c
      WHERE c.id=cwl_clan_cw_missed_decisions.clan_id
        AND c.clash_tag=cwl_clan_cw_missed_decisions.source_clash_tag)
  );
ALTER POLICY cwl_clan_cw_missed_owner_read ON public.cwl_clan_cw_missed_decisions
  RENAME TO cwl_clan_cw_missed_manager_read;

-- Same bodies as before; only the role guard changes. Grants are preserved.
CREATE OR REPLACE FUNCTION public.cwl_promotion_attack_evidence(
  p_clan uuid, p_lookback_days integer
) RETURNS TABLE (
  player_tag text,
  attack_count integer,
  three_star_count integer,
  relevant_wars integer
) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $evidence$
 SELECT a.attacker_tag AS player_tag,
        count(*)::integer AS attack_count,
        count(*) FILTER (WHERE a.stars = 3)::integer AS three_star_count,
        count(DISTINCT w.war_key)::integer AS relevant_wars
 FROM public.cwl_stat_attacks a
 INNER JOIN public.cwl_stat_wars w
   ON w.clan_id = a.clan_id AND w.war_key = a.war_key
 WHERE private.cwl_can_edit(p_clan)
   AND p_lookback_days BETWEEN 7 AND 730
   AND a.clan_id = p_clan
   AND w.clan_id = p_clan
   AND w.finalized IS TRUE
   AND w.source = 'api'
   AND w.war_type IN ('normal', 'cwl')
   AND w.started_at >= now() - make_interval(days => p_lookback_days)
   AND w.started_at <= now()
   AND a.stars BETWEEN 0 AND 3
   AND a.attacker_tag ~ '^#[0289PYLQGRJCUV]{3,15}$'
 GROUP BY a.attacker_tag;
$evidence$;

CREATE OR REPLACE FUNCTION public.cwl_clan_loyalty_evidence(
 p_clan uuid, p_source_clash_tag text, p_lookback_days integer
) RETURNS TABLE (
 player_tag text,
 observed_positive_donations bigint,
 observed_donation_events integer,
 observed_donation_days integer,
 last_positive_donation_at timestamptz,
 observed_absence_windows integer,
 longest_observed_absence_seconds bigint
) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $loyalty$
 SELECT t.player_tag,
   COALESCE(d.donation_sum,0)::bigint,
   COALESCE(d.event_count,0)::integer,
   COALESCE(d.donation_days,0)::integer,
   d.last_positive_at,
   COALESCE(a.absence_count,0)::integer,
   COALESCE(a.longest_absence,0)::bigint
 FROM public.cwl_clan_member_tenure AS t
 INNER JOIN public.cwl_clans AS c
   ON c.id=t.clan_id AND c.clash_tag=t.source_clash_tag
 LEFT JOIN LATERAL (
   SELECT SUM(ev.positive_delta)::bigint AS donation_sum,
     COUNT(*)::integer AS event_count,
     COUNT(DISTINCT ((ev.observed_at AT TIME ZONE 'UTC')::date))::integer AS donation_days,
     MAX(ev.observed_at) AS last_positive_at
   FROM public.cwl_clan_donation_observations AS ev
   WHERE ev.clan_id=t.clan_id
     AND ev.source_clash_tag=t.source_clash_tag
     AND ev.player_tag=t.player_tag
     AND ev.observed_at >= now()-make_interval(days=>p_lookback_days)
     AND ev.observed_at <= now()
 ) AS d ON true
 LEFT JOIN LATERAL (
   SELECT COUNT(*)::integer AS absence_count,
     MAX(ev.max_streak_seconds)::bigint AS longest_absence
   FROM public.cwl_clan_absence_observations AS ev
   WHERE ev.clan_id=t.clan_id
     AND ev.source_clash_tag=t.source_clash_tag
     AND ev.player_tag=t.player_tag
 ) AS a ON true
 WHERE private.cwl_can_edit(p_clan)
   AND p_lookback_days BETWEEN 7 AND 365
   AND c.id=p_clan
   AND c.clash_tag=p_source_clash_tag
   AND t.clan_id=p_clan
   AND t.source_clash_tag=p_source_clash_tag
   AND t.is_present IS TRUE;
$loyalty$;
COMMENT ON FUNCTION public.cwl_clan_loyalty_evidence(uuid,text,integer) IS
 'Read-only leader/vice, tenant/Clash-clan-scoped observed donation and absence summary; zeros are not negative behavioral evidence.';
COMMENT ON TABLE public.cwl_clan_management_rules IS
 'Per-app-clan policy: leader writes, leader and vice read. No automatic sanction or in-game action.';
COMMENT ON FUNCTION public.cwl_promotion_attack_evidence(uuid,integer) IS
 'Read-only leader/vice, tenant-scoped attack evidence from finished API wars; recommendations stay manual.';
