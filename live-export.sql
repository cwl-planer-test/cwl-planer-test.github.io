-- LIVE-Spiegel: reiner LESE-Export (erzeugt von scripts/staging/mirror/build.cjs aus tables.cjs, nicht von Hand ändern).
-- Führt NUR der Clanbesitzer selbst im SQL-Editor des Live-Projekts aus. Eine einzige SELECT-Anweisung: ändert nichts.
-- Vorher in der Zeile "wanted" den Clan-Tag (oder * für alle eigenen Clans) und die eigene Anmelde-E-Mail eintragen; das
-- TEST-Labor setzt beides beim Kopieren ein. Exportiert werden nur Clans, die diesem Konto gehören (gleiche Tags anderer Konten bleiben außen vor). Gibt es davon mehrere mit demselben
-- Tag (z. B. einen Ersatzclan), zählt der mit den meisten Kriegen. Ergebnis als JSON oder CSV speichern und NUR auf der
-- Testseite im TEST-Labor hochladen. Nicht in Chats, Tickets oder das Repository legen (private Clandaten).
-- Nicht enthalten: Konten, E-Mail-Adressen, Mitgliedschaften, Einladungen, Sperren, Tokens, Problemmeldungen.
with wanted(tag, owner_email) as (values ('#DEIN_CLANTAG', 'DEINE_LOGIN_EMAIL')),
clans as (
 select distinct on (upper(c.clash_tag)) c.id, c.name, c.clash_tag from public.cwl_clans c
 join wanted w on c.clash_tag is not null and (w.tag = '*' or upper(c.clash_tag) = upper(w.tag))
 join auth.users u on u.id = c.owner_user_id and lower(u.email) = lower(w.owner_email)
 order by upper(c.clash_tag), (select count(*) from public.cwl_stat_wars s where s.clan_id = c.id) desc, c.created_at, c.id
),
mirror as (
 select jsonb_build_object('format', 'cwl-live-mirror', 'version', 1, 'createdAt', now(), 'clans',
  coalesce((select jsonb_agg(jsonb_build_object('sourceClanId', c.id, 'name', c.name, 'tag', c.clash_tag, 'tables',
   jsonb_build_object(
    'public.cwl_cloud_profiles', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('updated_by', case when t.updated_by is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_cloud_profiles t where t.clan_id=c.id),
    'public.cwl_clan_member_tenure', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_clan_member_tenure t where t.clan_id=c.id),
    'public.cwl_clan_absence_observations', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_clan_absence_observations t where t.clan_id=c.id),
    'public.cwl_clan_donation_observations', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_clan_donation_observations t where t.clan_id=c.id),
    'public.cwl_clan_review_decisions', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_clan_review_decisions t where t.clan_id=c.id),
    'public.cwl_stat_wars', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_stat_wars t where t.clan_id=c.id),
    'public.cwl_stat_attacks', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_stat_attacks t where t.clan_id=c.id),
    'public.cwl_stat_missed', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_stat_missed t where t.clan_id=c.id),
    'public.cwl_stat_collector_status', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_stat_collector_status t where t.clan_id=c.id),
    'private.cwl_ranked_tournament_facts', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_ranked_tournament_facts t where t.clan_id=c.id),
    'private.cwl_ranked_player_status', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_ranked_player_status t where t.clan_id=c.id),
    'public.cwl_group_archives', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_group_archives t where t.clan_id=c.id),
    'public.cwl_own_lineup_archives', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_own_lineup_archives t where t.clan_id=c.id),
    'public.cwl_profile_snapshots', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id','id']::text[]), '[]'::jsonb) from public.cwl_profile_snapshots t where t.clan_id=c.id),
    'public.cwl_plan_review_state', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('locked_by', case when t.locked_by is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_plan_review_state t where t.clan_id=c.id),
    'public.cwl_plan_suggestions', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('author_id', case when t.author_id is null then null else 'actor' end) || jsonb_build_object('decided_by', case when t.decided_by is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_plan_suggestions t where t.clan_id=c.id),
    'public.cwl_strategic_assignments', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_strategic_assignments t where t.clan_id=c.id),
    'public.cwl_strategic_manual_requests', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_strategic_manual_requests t where t.clan_id=c.id),
    'public.cwl_change_events', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id','id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_change_events t where t.clan_id=c.id),
    'public.cwl_clan_management_rules', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_clan_management_rules t where t.clan_id=c.id),
    'public.cwl_clan_cw_missed_decisions', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id','id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_clan_cw_missed_decisions t where t.clan_id=c.id),
    'public.cwl_missed_owner_decisions', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id','id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_missed_owner_decisions t where t.clan_id=c.id),
    'public.cwl_activity_campaigns', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_activity_campaigns t where t.clan_id=c.id),
    'public.cwl_activity_account_links', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_activity_account_links t where t.clan_id=c.id),
    'public.cwl_activity_member_marks', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from public.cwl_activity_member_marks t where t.clan_id=c.id),
    'public.cwl_goldpass_raffles', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('updated_by', case when t.updated_by is null then null else 'actor' end)), '[]'::jsonb) from public.cwl_goldpass_raffles t where t.clan_id=c.id),
    'private.cwl_grind_player_exceptions', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from private.cwl_grind_player_exceptions t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)),
    'private.cwl_grind_exception_facts', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from private.cwl_grind_exception_facts t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)),
    'private.cwl_grind_rule_changes', (select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object('actor', case when t.actor is null then null else 'actor' end)), '[]'::jsonb) from private.cwl_grind_rule_changes t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)),
    'private.cwl_grind_publications', (select coalesce(jsonb_agg(to_jsonb(t) - array['public_id']::text[]), '[]'::jsonb) from private.cwl_grind_publications t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)),
    'private.cwl_grind_confirmed_reviews', (select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object('reviewed_by', case when t.reviewed_by is null then null else 'actor' end)), '[]'::jsonb) from private.cwl_grind_confirmed_reviews t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)),
    'private.cwl_grind_raid_observations', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_raid_observations t where t.clan_id=c.id),
    'private.cwl_grind_battle_poll_observations', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_battle_poll_observations t where t.clan_id=c.id),
    'private.cwl_grind_battle_response_coverage', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_battle_response_coverage t where t.clan_id=c.id),
    'private.cwl_grind_battle_observations', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_battle_observations t where t.clan_id=c.id),
    'private.cwl_grind_battle_poll_status', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_battle_poll_status t where t.clan_id=c.id),
    'private.cwl_grind_battle_roster_points', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_battle_roster_points t where t.clan_id=c.id),
    'private.cwl_grind_games_baseline', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_games_baseline t where t.clan_id=c.id),
    'private.cwl_grind_games_deltas', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_games_deltas t where t.clan_id=c.id),
    'private.cwl_grind_donation_samples', (select coalesce(jsonb_agg(to_jsonb(t) - array['clan_id']::text[]), '[]'::jsonb) from private.cwl_grind_donation_samples t where t.clan_id=c.id))
  ) order by c.name) from clans c), '[]'::jsonb)) as doc
)
-- Zur Sicherheit werden E-Mail-Adressen, Zugangstokens und der Live-Projektname auch in Freitexten geschwärzt.
-- Ein JSON-Zeichen wie Zeilenumbruch direkt vor der Adresse bleibt stehen, damit die Datei gültig bleibt.
select regexp_replace(regexp_replace(regexp_replace(doc::text,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') as mirror
from mirror;
