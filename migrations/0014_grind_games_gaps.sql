-- TEST-Migration 0014: Produkt-Migration 20261222081500_grind_games_gaps.sql (#500, #431), aus der Quelle erzeugt
-- (scripts/staging/migrate/product-migration.cjs). Nur Clanspiele-Differenzen nach Erfassungslücken.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- #431: only the distance between verified Clan Games readings may grow.
-- Existing freshness, event, roster, visit, ACL and donation checks stay in place.
-- Apply atomically. No backfill of overwritten baselines.
SET LOCAL lock_timeout='3s';
ALTER TABLE private.cwl_grind_games_deltas
 DROP CONSTRAINT cwl_grind_games_deltas_check,
 ADD CONSTRAINT cwl_grind_games_deltas_check CHECK (interval_start < observed_at);

CREATE OR REPLACE FUNCTION private.cwl_record_grind_games_counter(p_clan uuid, p_tag text, p_player text, p_at timestamp with time zone, p_value bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE previous private.cwl_grind_games_baseline%ROWTYPE; visit int; delta bigint:=0; reason text:='baseline'; had_previous boolean;
BEGIN
 IF current_user<>'service_role' THEN RAISE EXCEPTION 'collector only' USING ERRCODE='42501';END IF;
 IF p_at IS NULL OR p_at>clock_timestamp() OR p_at<clock_timestamp()-interval '3 hours'
 OR p_value IS NULL OR p_value NOT BETWEEN 0 AND 9007199254740991
 OR coalesce(p_tag,'') !~ '^#[0289PYLQGRJCUV]{3,15}$' OR coalesce(p_player,'') !~ '^#[0289PYLQGRJCUV]{3,15}$'
 THEN RAISE EXCEPTION 'invalid games counter' USING ERRCODE='22023';END IF;
 PERFORM 1 FROM public.cwl_clans WHERE id=p_clan AND clash_tag=p_tag FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','no_scope','delta',0);END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('grind-games|'||p_clan::text||'|'||p_tag||'|'||p_player,0));
 SELECT t.observed_visits INTO visit FROM public.cwl_clan_member_tenure t
 WHERE t.clan_id=p_clan AND t.source_clash_tag=p_tag AND t.player_tag=p_player AND t.is_present
 AND t.last_present_at BETWEEN p_at-interval '3 hours' AND clock_timestamp()
 AND t.state_changed_at<=p_at FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','no_scope','delta',0);END IF;
 PERFORM 1 FROM public.cwl_activity_campaigns a
 WHERE a.clan_id=p_clan AND a.clan_tag=p_tag AND a.official IS NULL
 AND p_at>=coalesce(a.start_at,a.start_date::timestamp AT TIME ZONE 'Europe/Vienna')
 AND p_at<coalesce(a.end_at,(a.end_date+1)::timestamp AT TIME ZONE 'Europe/Vienna') ORDER BY a.id FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','no_scope','delta',0);END IF;
 SELECT * INTO previous FROM private.cwl_grind_games_baseline b
 WHERE b.clan_id=p_clan AND b.source_clash_tag=p_tag AND b.player_tag=p_player FOR UPDATE;
 had_previous:=FOUND;
 IF had_previous THEN
  IF p_at<=previous.observed_at THEN
   RETURN jsonb_build_object('status',CASE WHEN p_at=previous.observed_at AND p_value<>previous.counter_value THEN 'conflict' ELSE 'duplicate_or_old' END,'delta',0);
  END IF;
  IF visit<>previous.visit_number THEN reason:='new_visit';
  ELSIF p_value<previous.counter_value THEN reason:='reset';
  ELSIF NOT EXISTS(SELECT 1 FROM public.cwl_activity_campaigns a
   WHERE a.clan_id=p_clan AND a.clan_tag=p_tag AND a.official IS NULL
   AND previous.observed_at>=coalesce(a.start_at,a.start_date::timestamp AT TIME ZONE 'Europe/Vienna')
   AND p_at<coalesce(a.end_at,(a.end_date+1)::timestamp AT TIME ZONE 'Europe/Vienna')) THEN reason:='boundary';
  ELSE
   delta:=p_value-previous.counter_value;reason:=CASE WHEN delta=0 THEN 'unchanged' ELSE 'increase' END;
   IF delta>0 THEN
    INSERT INTO private.cwl_grind_games_deltas VALUES(p_clan,p_tag,p_player,previous.observed_at,p_at,delta,visit);
   END IF;
  END IF;
 END IF;
 INSERT INTO private.cwl_grind_games_baseline AS b VALUES(p_clan,p_tag,p_player,p_at,p_value,visit)
 ON CONFLICT(clan_id,source_clash_tag,player_tag) DO UPDATE SET observed_at=excluded.observed_at,counter_value=excluded.counter_value,visit_number=excluded.visit_number;
 RETURN jsonb_build_object('status',reason,'delta',delta);
END
$function$;

CREATE OR REPLACE FUNCTION private.cwl_grind_exception_metrics(p_campaign uuid,p_hi timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$
 WITH scope AS (
 SELECT a.id,a.clan_id,a.clan_tag,a.start_at lo,greatest(a.start_at,e.authorized_from) games_lo,least(p_hi,a.end_at) hi,a.raid_by_end,e.player_tag
 FROM private.cwl_grind_player_exceptions e JOIN public.cwl_activity_campaigns a ON a.id=e.campaign_id
 WHERE e.campaign_id=p_campaign AND e.enabled AND a.start_at IS NOT NULL AND a.end_at IS NOT NULL
 ), samples AS (
 SELECT f.first_seen at, f.data->>'present'='true' present,(f.data->>'donations')::bigint donations,(f.data->>'games')::bigint games
 FROM private.cwl_grind_exception_facts f,scope s WHERE f.campaign_id=s.id AND f.kind='profile'
 ), seq AS (
 SELECT *,lag(at) OVER w prev_at,lag(present) OVER w prev_present,lag(donations) OVER w prev_donations
 FROM samples WINDOW w AS(ORDER BY at)
 ), game_samples AS (
 -- A missing counter on a present profile is not a departure. Ambiguous
 -- samples and observed absences break the chain, even over long gaps.
 SELECT at, bool_and(present) AND count(DISTINCT games)<=1 valid, CASE WHEN bool_and(present) AND count(DISTINCT games)<=1 THEN min(games) END games
 FROM samples,scope s WHERE at>=s.games_lo AND at<s.hi GROUP BY at
 ), game_pairs AS (
 SELECT at,games,lag(at) OVER w prev_at,lag(games) OVER w prev_games
 FROM game_samples WHERE NOT valid OR games IS NOT NULL
 WINDOW w AS (ORDER BY at)
 ), counters AS (
 SELECT coalesce(sum(greatest(donations-prev_donations,0)) FILTER(WHERE donations IS NOT NULL AND prev_donations IS NOT NULL),0)::bigint donations,
 (SELECT sum(g.games-g.prev_games)::bigint FROM game_pairs g,scope c
  WHERE g.games>g.prev_games AND NOT EXISTS (
   SELECT 1 FROM private.cwl_grind_games_deltas d
   WHERE d.clan_id=c.clan_id AND d.source_clash_tag=c.clan_tag AND d.player_tag=c.player_tag
   AND d.interval_start<g.at AND d.observed_at>g.prev_at
  )) games
 FROM seq,scope s WHERE present AND prev_present AND prev_at>=s.lo AND at<s.hi AND at-prev_at<=interval '3 hours'
 ), main_battles AS (
 SELECT r.battle_at,r.scope_status FROM scope s CROSS JOIN LATERAL
 private.cwl_grind_battle_membership_review(s.clan_id,s.clan_tag,s.player_tag,s.lo,s.hi) r
 ), battles AS (
 SELECT f.identity::timestamptz at,min(f.data->>'mode') mode,min((f.data->>'stars')::int) stars
 FROM private.cwl_grind_exception_facts f,scope s
 WHERE f.campaign_id=s.id AND f.kind='battle' AND f.identity::timestamptz>=s.lo AND f.identity::timestamptz<s.hi
 AND private.cwl_grind_exception_present_at(s.id,f.identity::timestamptz)
 AND NOT EXISTS(SELECT 1 FROM main_battles m WHERE m.battle_at=f.identity::timestamptz AND m.scope_status IN ('bracketed_present','conflict','battle_conflict'))
 GROUP BY f.identity HAVING count(DISTINCT (f.data->>'mode',f.data->>'stars',f.data->>'destruction'))=1
 AND count(DISTINCT nullif(f.data->>'opponentTag',''))<=1
 ), battle_counts AS (
 SELECT CASE mode WHEN 'HOME_VILLAGE' THEN 'home' WHEN 'RANKED' THEN 'ranked' ELSE 'legend' END prefix,
 count(*)::bigint attacks,sum(stars)::bigint stars,count(*) FILTER(WHERE stars=3)::bigint triples
 FROM battles WHERE mode<>'HOME_VILLAGE' OR stars>=1 GROUP BY mode
 ), final_wars AS (
 SELECT f.identity,(array_agg(f.data ORDER BY f.last_seen DESC,f.variant))[1] data
 FROM private.cwl_grind_exception_facts f,scope s
 WHERE f.campaign_id=s.id AND f.kind='war' AND f.data->>'finalized'='true'
 AND (f.data->>'start')::timestamptz>=s.lo AND (f.data->>'start')::timestamptz<s.hi
 AND NOT EXISTS(SELECT 1 FROM public.cwl_stat_wars w WHERE w.clan_id=s.clan_id AND w.source_clash_tag=s.clan_tag AND w.war_key=f.identity AND w.finalized)
 GROUP BY f.identity HAVING count(*)=1
 ), war_counts AS (
 SELECT count(*)::bigint attacks,coalesce(sum((a#>>'{}')::int),0)::bigint stars,count(*) FILTER(WHERE a#>>'{}'='3')::bigint triples
 FROM final_wars w CROSS JOIN LATERAL jsonb_array_elements(w.data->'attacks') a
 ), final_raids AS (
 SELECT f.identity::timestamptz start_at,(array_agg(f.data ORDER BY f.last_seen DESC,f.variant))[1] data
 FROM private.cwl_grind_exception_facts f,scope s
 WHERE f.campaign_id=s.id AND f.kind='raid' AND f.data->>'finalized'='true'
 AND (f.data->>'end')::timestamptz<s.hi
 AND (CASE WHEN s.raid_by_end THEN (f.data->>'end')::timestamptz>s.lo ELSE f.identity::timestamptz>=s.lo END)
 AND NOT EXISTS(SELECT 1 FROM private.cwl_grind_raid_observations r WHERE r.clan_id=s.clan_id AND r.source_clash_tag=s.clan_tag
  AND r.start_at=f.identity::timestamptz AND EXISTS(SELECT 1 FROM jsonb_array_elements(r.members) m WHERE m->>'tag'=s.player_tag))
 GROUP BY f.identity HAVING count(*)=1
 ), raid_counts AS (
 SELECT count(*) FILTER(WHERE data->>'attacks'=data->>'limit')::bigint weekends,
 coalesce(sum((data->>'attacks')::bigint) FILTER(WHERE start_at>=s.lo),0)::bigint attacks,
 coalesce(sum((data->>'capitalGold')::bigint) FILTER(WHERE start_at>=s.lo),0)::bigint gold
 FROM final_raids,scope s
 ), metrics AS (
 SELECT 'donations' key,donations value FROM counters UNION ALL SELECT 'clanGamesPoints',games FROM counters
 UNION ALL SELECT prefix||m.suffix,m.value FROM battle_counts b CROSS JOIN LATERAL
 (VALUES('Attacks',b.attacks),('Stars',b.stars),('Triples',b.triples)) m(suffix,value) WHERE prefix<>'legend' OR m.suffix<>'Triples'
 UNION ALL SELECT 'cwAttacks',attacks FROM war_counts UNION ALL SELECT 'cwStars',stars FROM war_counts UNION ALL SELECT 'cwTriples',triples FROM war_counts
 UNION ALL SELECT 'raidCompletedWeekends',weekends FROM raid_counts UNION ALL SELECT 'raidAttacks',attacks FROM raid_counts UNION ALL SELECT 'capitalGold',gold FROM raid_counts
 )
 SELECT coalesce(jsonb_object_agg(key,value) FILTER(WHERE value>0),'{}'::jsonb) FROM metrics
$$;
