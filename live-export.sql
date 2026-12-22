-- LIVE-Spiegel: reiner LESE-Export (erzeugt von scripts/staging/mirror/build.cjs aus tables.cjs, nicht von Hand ändern).
-- Führt NUR der Clanbesitzer selbst im SQL-Editor des Live-Projekts aus. Eine einzige SELECT-Anweisung: ändert nichts.
-- Vorher in der Zeile "wanted" den Clan-Tag (oder * für alle eigenen Clans) und die eigene Anmelde-E-Mail eintragen; das
-- TEST-Labor setzt beides beim Kopieren ein. Exportiert werden nur Clans, die diesem Konto gehören (gleiche Tags anderer Konten bleiben außen vor). Gibt es davon mehrere mit demselben
-- Tag (z. B. einen Ersatzclan), zählt der mit den meisten Kriegen. Ergebnis als JSON oder CSV speichern und NUR auf der
-- Testseite im TEST-Labor hochladen. Nicht in Chats, Tickets oder das Repository legen (private Clandaten).
-- Nicht enthalten: Konten, E-Mail-Adressen, Mitgliedschaften, Einladungen, Sperren, Tokens, Problemmeldungen.
-- E-Mail-Adressen, Zugangstokens und der Live-Projektname werden auch in Freitexten geschwärzt.
with wanted(tag, owner_email) as (values ('#DEIN_CLANTAG', 'DEINE_LOGIN_EMAIL')),
picked as (
 select distinct on (upper(c.clash_tag)) c.id, c.name, c.clash_tag from public.cwl_clans c
 join wanted w on c.clash_tag is not null and (w.tag = '*' or upper(c.clash_tag) = upper(w.tag))
 join auth.users u on u.id = c.owner_user_id and lower(u.email) = lower(w.owner_email)
 order by upper(c.clash_tag), (select count(*) from public.cwl_stat_wars s where s.clan_id = c.id) desc, c.created_at, c.id
),
clans as (select p.*, row_number() over (order by p.name, p.id) n from picked p),
pieces(clan_no, table_no, row_no, piece) as (
  select 0::bigint, 0, 0::bigint, concat('{"format":"cwl-live-mirror","version":1,"createdAt":', to_jsonb(now())::text, ',"clans":[')
  union all select c.n, 0, 0, concat(case when c.n > 1 then ',' else '' end, '{"sourceClanId":', to_jsonb(c.id)::text,
   ',"name":', regexp_replace(regexp_replace(regexp_replace(to_jsonb(c.name)::text,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g'), ',"tag":', to_jsonb(c.clash_tag)::text,
   ',"sourceRows":', jsonb_build_object(
   'private.cwl_grind_battle_poll_observations', (select count(*) from private.cwl_grind_battle_poll_observations t where t.clan_id=c.id),
   'private.cwl_grind_battle_response_coverage', (select count(*) from private.cwl_grind_battle_response_coverage t where t.clan_id=c.id),
   'private.cwl_grind_battle_roster_points', (select count(*) from private.cwl_grind_battle_roster_points t where t.clan_id=c.id),
   'private.cwl_grind_donation_samples', (select count(*) from private.cwl_grind_donation_samples t where t.clan_id=c.id))::text, ',"tables":{') from clans c
  union all
  select c.n, 1, 0, '"public.cwl_cloud_profiles":[' from clans c
  union all select c.n, 1, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('updated_by', case when t.updated_by is null then null else 'actor' end))::text j from public.cwl_cloud_profiles t where t.clan_id=c.id) r
  union all select c.n, 1, 2000000000, ']' from clans c
  union all
  select c.n, 2, 0, ',"public.cwl_clan_member_tenure":[' from clans c
  union all select c.n, 2, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_clan_member_tenure t where t.clan_id=c.id) r
  union all select c.n, 2, 2000000000, ']' from clans c
  union all
  select c.n, 3, 0, ',"public.cwl_clan_absence_observations":[' from clans c
  union all select c.n, 3, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_clan_absence_observations t where t.clan_id=c.id) r
  union all select c.n, 3, 2000000000, ']' from clans c
  union all
  select c.n, 4, 0, ',"public.cwl_clan_donation_observations":[' from clans c
  union all select c.n, 4, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_clan_donation_observations t where t.clan_id=c.id) r
  union all select c.n, 4, 2000000000, ']' from clans c
  union all
  select c.n, 5, 0, ',"public.cwl_clan_review_decisions":[' from clans c
  union all select c.n, 5, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_clan_review_decisions t where t.clan_id=c.id) r
  union all select c.n, 5, 2000000000, ']' from clans c
  union all
  select c.n, 6, 0, ',"public.cwl_stat_wars":[' from clans c
  union all select c.n, 6, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_stat_wars t where t.clan_id=c.id) r
  union all select c.n, 6, 2000000000, ']' from clans c
  union all
  select c.n, 7, 0, ',"public.cwl_stat_attacks":[' from clans c
  union all select c.n, 7, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_stat_attacks t where t.clan_id=c.id) r
  union all select c.n, 7, 2000000000, ']' from clans c
  union all
  select c.n, 8, 0, ',"public.cwl_stat_missed":[' from clans c
  union all select c.n, 8, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_stat_missed t where t.clan_id=c.id) r
  union all select c.n, 8, 2000000000, ']' from clans c
  union all
  select c.n, 9, 0, ',"public.cwl_stat_collector_status":[' from clans c
  union all select c.n, 9, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_stat_collector_status t where t.clan_id=c.id) r
  union all select c.n, 9, 2000000000, ']' from clans c
  union all
  select c.n, 10, 0, ',"private.cwl_ranked_tournament_facts":[' from clans c
  union all select c.n, 10, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_ranked_tournament_facts t where t.clan_id=c.id) r
  union all select c.n, 10, 2000000000, ']' from clans c
  union all
  select c.n, 11, 0, ',"private.cwl_ranked_player_status":[' from clans c
  union all select c.n, 11, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_ranked_player_status t where t.clan_id=c.id) r
  union all select c.n, 11, 2000000000, ']' from clans c
  union all
  select c.n, 12, 0, ',"public.cwl_group_archives":[' from clans c
  union all select c.n, 12, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_group_archives t where t.clan_id=c.id) r
  union all select c.n, 12, 2000000000, ']' from clans c
  union all
  select c.n, 13, 0, ',"public.cwl_own_lineup_archives":[' from clans c
  union all select c.n, 13, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_own_lineup_archives t where t.clan_id=c.id) r
  union all select c.n, 13, 2000000000, ']' from clans c
  union all
  select c.n, 14, 0, ',"public.cwl_profile_snapshots":[' from clans c
  union all select c.n, 14, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id','id']::text[])::text j from public.cwl_profile_snapshots t where t.clan_id=c.id) r
  union all select c.n, 14, 2000000000, ']' from clans c
  union all
  select c.n, 15, 0, ',"public.cwl_plan_review_state":[' from clans c
  union all select c.n, 15, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('locked_by', case when t.locked_by is null then null else 'actor' end))::text j from public.cwl_plan_review_state t where t.clan_id=c.id) r
  union all select c.n, 15, 2000000000, ']' from clans c
  union all
  select c.n, 16, 0, ',"public.cwl_plan_suggestions":[' from clans c
  union all select c.n, 16, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('author_id', case when t.author_id is null then null else 'actor' end) || jsonb_build_object('decided_by', case when t.decided_by is null then null else 'actor' end))::text j from public.cwl_plan_suggestions t where t.clan_id=c.id) r
  union all select c.n, 16, 2000000000, ']' from clans c
  union all
  select c.n, 17, 0, ',"public.cwl_strategic_assignments":[' from clans c
  union all select c.n, 17, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_strategic_assignments t where t.clan_id=c.id) r
  union all select c.n, 17, 2000000000, ']' from clans c
  union all
  select c.n, 18, 0, ',"public.cwl_strategic_manual_requests":[' from clans c
  union all select c.n, 18, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end))::text j from public.cwl_strategic_manual_requests t where t.clan_id=c.id) r
  union all select c.n, 18, 2000000000, ']' from clans c
  union all
  select c.n, 19, 0, ',"public.cwl_change_events":[' from clans c
  union all select c.n, 19, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id','id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end))::text j from public.cwl_change_events t where t.clan_id=c.id) r
  union all select c.n, 19, 2000000000, ']' from clans c
  union all
  select c.n, 20, 0, ',"public.cwl_clan_management_rules":[' from clans c
  union all select c.n, 20, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_clan_management_rules t where t.clan_id=c.id) r
  union all select c.n, 20, 2000000000, ']' from clans c
  union all
  select c.n, 21, 0, ',"public.cwl_clan_cw_missed_decisions":[' from clans c
  union all select c.n, 21, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id','id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end))::text j from public.cwl_clan_cw_missed_decisions t where t.clan_id=c.id) r
  union all select c.n, 21, 2000000000, ']' from clans c
  union all
  select c.n, 22, 0, ',"public.cwl_missed_owner_decisions":[' from clans c
  union all select c.n, 22, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id','id']::text[] || jsonb_build_object('actor_id', case when t.actor_id is null then null else 'actor' end))::text j from public.cwl_missed_owner_decisions t where t.clan_id=c.id) r
  union all select c.n, 22, 2000000000, ']' from clans c
  union all
  select c.n, 23, 0, ',"public.cwl_activity_campaigns":[' from clans c
  union all select c.n, 23, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_activity_campaigns t where t.clan_id=c.id) r
  union all select c.n, 23, 2000000000, ']' from clans c
  union all
  select c.n, 24, 0, ',"public.cwl_activity_account_links":[' from clans c
  union all select c.n, 24, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_activity_account_links t where t.clan_id=c.id) r
  union all select c.n, 24, 2000000000, ']' from clans c
  union all
  select c.n, 25, 0, ',"public.cwl_activity_member_marks":[' from clans c
  union all select c.n, 25, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from public.cwl_activity_member_marks t where t.clan_id=c.id) r
  union all select c.n, 25, 2000000000, ']' from clans c
  union all
  select c.n, 26, 0, ',"public.cwl_goldpass_raffles":[' from clans c
  union all select c.n, 26, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[] || jsonb_build_object('updated_by', case when t.updated_by is null then null else 'actor' end))::text j from public.cwl_goldpass_raffles t where t.clan_id=c.id) r
  union all select c.n, 26, 2000000000, ']' from clans c
  union all
  select c.n, 27, 0, ',"private.cwl_grind_player_exceptions":[' from clans c
  union all select c.n, 27, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t))::text j from private.cwl_grind_player_exceptions t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)) r
  union all select c.n, 27, 2000000000, ']' from clans c
  union all
  select c.n, 28, 0, ',"private.cwl_grind_exception_facts":[' from clans c
  union all select c.n, 28, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t))::text j from private.cwl_grind_exception_facts t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)) r
  union all select c.n, 28, 2000000000, ']' from clans c
  union all
  select c.n, 29, 0, ',"private.cwl_grind_rule_changes":[' from clans c
  union all select c.n, 29, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) || jsonb_build_object('actor', case when t.actor is null then null else 'actor' end))::text j from private.cwl_grind_rule_changes t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)) r
  union all select c.n, 29, 2000000000, ']' from clans c
  union all
  select c.n, 30, 0, ',"private.cwl_grind_publications":[' from clans c
  union all select c.n, 30, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['public_id']::text[])::text j from private.cwl_grind_publications t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)) r
  union all select c.n, 30, 2000000000, ']' from clans c
  union all
  select c.n, 31, 0, ',"private.cwl_grind_confirmed_reviews":[' from clans c
  union all select c.n, 31, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) || jsonb_build_object('reviewed_by', case when t.reviewed_by is null then null else 'actor' end))::text j from private.cwl_grind_confirmed_reviews t where t.campaign_id in (select id from public.cwl_activity_campaigns where clan_id=c.id)) r
  union all select c.n, 31, 2000000000, ']' from clans c
  union all
  select c.n, 32, 0, ',"private.cwl_grind_raid_observations":[' from clans c
  union all select c.n, 32, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_raid_observations t where t.clan_id=c.id) r
  union all select c.n, 32, 2000000000, ']' from clans c
  union all
  select c.n, 33, 0, ',"private.cwl_grind_battle_poll_observations":[' from clans c
  union all select c.n, 33, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_battle_poll_observations t where t.clan_id=c.id and exists(select 1 from public.cwl_activity_campaigns a where a.clan_id=t.clan_id
  and a.clan_tag=t.source_clash_tag and a.official is null and a.empty_closure is null and a.start_at is not null and a.end_at<=now()
  and t.observed_at>=a.start_at-interval '1 hour' and t.observed_at<a.end_at+interval '4 hours')) r
  union all select c.n, 33, 2000000000, ']' from clans c
  union all
  select c.n, 34, 0, ',"private.cwl_grind_battle_response_coverage":[' from clans c
  union all select c.n, 34, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_battle_response_coverage t where t.clan_id=c.id and exists(select 1 from public.cwl_activity_campaigns a where a.clan_id=t.clan_id
  and a.clan_tag=t.source_clash_tag and a.official is null and a.empty_closure is null and a.start_at is not null and a.end_at<=now()
  and t.observed_at>=a.start_at-interval '1 hour' and t.observed_at<a.end_at+interval '4 hours')) r
  union all select c.n, 34, 2000000000, ']' from clans c
  union all
  select c.n, 35, 0, ',"private.cwl_grind_battle_observations":[' from clans c
  union all select c.n, 35, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_battle_observations t where t.clan_id=c.id) r
  union all select c.n, 35, 2000000000, ']' from clans c
  union all
  select c.n, 36, 0, ',"private.cwl_grind_battle_poll_status":[' from clans c
  union all select c.n, 36, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_battle_poll_status t where t.clan_id=c.id) r
  union all select c.n, 36, 2000000000, ']' from clans c
  union all
  select c.n, 37, 0, ',"private.cwl_grind_battle_roster_points":[' from clans c
  union all select c.n, 37, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id','keep']::text[])::text j from (select p.*,(lag(p.is_present) over o is distinct from p.is_present or lag(p.visit_number) over o is distinct from p.visit_number or lag(floor(extract(epoch from p.observed_at)/3600)) over o is distinct from floor(extract(epoch from p.observed_at)/3600) or lead(p.is_present) over o is distinct from p.is_present or lead(p.visit_number) over o is distinct from p.visit_number or lead(floor(extract(epoch from p.observed_at)/3600)) over o is distinct from floor(extract(epoch from p.observed_at)/3600)) keep
  from private.cwl_grind_battle_roster_points p where p.clan_id=c.id
  window o as (partition by p.source_clash_tag,p.player_tag order by p.observed_at,p.is_present,p.visit_number)) t where t.keep) r
  union all select c.n, 37, 2000000000, ']' from clans c
  union all
  select c.n, 38, 0, ',"private.cwl_grind_games_baseline":[' from clans c
  union all select c.n, 38, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_games_baseline t where t.clan_id=c.id) r
  union all select c.n, 38, 2000000000, ']' from clans c
  union all
  select c.n, 39, 0, ',"private.cwl_grind_games_deltas":[' from clans c
  union all select c.n, 39, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_games_deltas t where t.clan_id=c.id) r
  union all select c.n, 39, 2000000000, ']' from clans c
  union all
  select c.n, 40, 0, ',"private.cwl_grind_donation_samples":[' from clans c
  union all select c.n, 40, r.k, case when r.k > 1 then ',' else '' end || regexp_replace(regexp_replace(regexp_replace(r.j,
  '(\\u[0-9a-f]{4}|\\[bfnrt])?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '\1entfernt', 'g'),
  'eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}', 'entfernt', 'g'),
  'yjldnvfwposfwmzmcsow', 'live', 'g') from clans c cross join lateral (
   select row_number() over () k, (to_jsonb(t) - array['clan_id']::text[])::text j from private.cwl_grind_donation_samples t where t.clan_id=c.id and exists(select 1 from public.cwl_activity_campaigns a where a.clan_id=t.clan_id
  and a.clan_tag=t.source_clash_tag and a.official is null and a.empty_closure is null and a.start_at is not null and a.end_at<=now()
  and t.read_started>=a.start_at-interval '1 hour' and t.read_started<a.end_at+interval '4 hours')) r
  union all select c.n, 40, 2000000000, ']' from clans c
  union all select c.n, 1000000, 0, '}}' from clans c
  union all select 9000000000000, 0, 0, ']}'
)
-- Das Ergebnis kommt in Teilen von rund 1 MB (Zeile für Zeile aneinandergehängt ergibt sie das Dokument), damit die
-- Datenbank nie das ganze Dokument auf einmal im Speicher halten muss. Das TEST-Labor setzt die Teile wieder zusammen.
select string_agg(piece, '' order by clan_no, table_no, row_no) as mirror
from (select p.*, (sum(octet_length(p.piece)) over (order by p.clan_no, p.table_no, p.row_no)) / 1000000 part from pieces p) s
group by part order by part;
