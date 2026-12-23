-- TEST-Migration 0019: Clash-Daten beim Benutzen, befristet, aus scripts/staging/lab/lab-feed.sql erzeugt. Idempotent.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- TEST-Labor: aktuelle Clash-Daten für den eigenen Clan, solange TEST benutzt wird. NUR Test-Supabase pstthfgrkoklqstyftnx.
-- Die Sammellogik ist der unveränderte reguläre Collector; hier steht nur, für welchen Clan und wie lange er laufen darf.
-- Nur die Benutzung des eigenen Clans (cwl_lab_feed_touch) verlängert um 72 Stunden; Abruf und Zeitplan verlängern nie.
-- Danach endet das Sammeln von selbst. Aus-Schalter, Zurücksetzen und Speichergrenze (300 MB) unten. Setzt 0018 (Cron-Signatur) voraus.
create table if not exists cwl_staging_pstthfgrkoklqstyftnx.lab_feed(
 clan_id uuid primary key references public.cwl_clans(id) on delete cascade,
 user_id uuid not null, first_at timestamptz not null default now(), touched_at timestamptz not null default now(),
 lease_until timestamptz, paused boolean not null default false);
create table if not exists cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run(
 only_row boolean primary key default true check(only_row), run_id uuid, started_at timestamptz, running_until timestamptz,
 full_started_at timestamptz, last_ok_at timestamptz, last_error text, last_summary jsonb, runs bigint not null default 0);
insert into cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run(only_row) values(true) on conflict do nothing;
alter table cwl_staging_pstthfgrkoklqstyftnx.lab_feed enable row level security;
alter table cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run enable row level security;
revoke all on cwl_staging_pstthfgrkoklqstyftnx.lab_feed,cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run from public,anon,authenticated;

-- Einzige Clanliste, die der Collector in TEST liest: nur Clans mit laufender Frist.
create or replace view public.cwl_lab_feed_clans as
 select c.id,c.clash_tag,c.created_at from public.cwl_clans c
  join cwl_staging_pstthfgrkoklqstyftnx.lab_feed f on f.clan_id=c.id where f.lease_until>now() and not f.paused;
revoke all on public.cwl_lab_feed_clans from public,anon,authenticated,service_role;
grant select on public.cwl_lab_feed_clans to service_role;

-- Nur Spiegel-/Praxisclans, die diesem Testadmin gehören.
create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_feed_guard(p_clan uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard();
begin
 if not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l join public.cwl_clans c on c.id=l.clan_id
   where l.clan_id=p_clan and l.kind in('mirror','practice') and c.owner_user_id=u and c.clash_tag ~ '^#[0289PYLQGRJCUV]{3,15}$') then
  raise exception 'TEST-Labor: kein eigener echter Clan' using errcode='42501'; end if;
 return u;
end $$;

create or replace function public.cwl_lab_feed_status(p_clan uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform cwl_staging_pstthfgrkoklqstyftnx.lab_feed_guard(p_clan);
 return (select jsonb_build_object('activeUntil',(select f.lease_until from cwl_staging_pstthfgrkoklqstyftnx.lab_feed f where f.clan_id=p_clan and f.lease_until>now() and not f.paused),
   'paused',coalesce((select f.paused from cwl_staging_pstthfgrkoklqstyftnx.lab_feed f where f.clan_id=p_clan),false),
   'mirroredFrom',(select m.source_created_at from cwl_staging_pstthfgrkoklqstyftnx.mirrors m where m.clan_id=p_clan),
   'lastStartedAt',r.started_at,'lastOkAt',r.last_ok_at,'lastError',r.last_error)
  from cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run r);
end $$;

-- Benutzung meldet sich hier. Ausgeschaltet bleibt ausgeschaltet. Je Clash-Tag sammelt immer nur ein TEST-Clan: der zuletzt benutzte.
create or replace function public.cwl_lab_feed_touch(p_clan uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_feed_guard(p_clan);
begin
 perform pg_advisory_xact_lock(494003);
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_feed(clan_id,user_id,lease_until) values(p_clan,u,now()+interval '72 hours')
  on conflict(clan_id) do update set user_id=excluded.user_id,touched_at=now(),lease_until=excluded.lease_until where not lab_feed.paused;
 update cwl_staging_pstthfgrkoklqstyftnx.lab_feed f set lease_until=null from public.cwl_clans c,public.cwl_clans me
  where c.id=f.clan_id and me.id=p_clan and c.clash_tag=me.clash_tag and f.clan_id<>p_clan
   and not (select x.paused from cwl_staging_pstthfgrkoklqstyftnx.lab_feed x where x.clan_id=p_clan);
 return public.cwl_lab_feed_status(p_clan);
end $$;

create or replace function public.cwl_lab_feed_switch(p_clan uuid,p_on boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_feed_guard(p_clan);
begin
 if p_on is null then raise exception 'Schalterstellung fehlt'; end if;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_feed(clan_id,user_id,paused) values(p_clan,u,not p_on)
  on conflict(clan_id) do update set paused=not p_on,lease_until=null;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action) values(u,p_clan,case when p_on then 'feed_on' else 'feed_off' end);
 return case when p_on then public.cwl_lab_feed_touch(p_clan) else public.cwl_lab_feed_status(p_clan) end;
end $$;

-- Zurücksetzen: schaltet aus und entfernt nur, was TEST seit der ersten Benutzung selbst gesammelt hat. Gespiegeltes, Importe,
-- Planung und eigene Eingaben bleiben. Nach dem Einschalten kommen laufender Krieg und aktuelle CWL neu aus Clash.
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
  'delete from private.cwl_ranked_tournament_facts where clan_id=$1 and observed_at>=$2',
  'delete from private.cwl_ranked_player_status where clan_id=$1 and last_attempt_at>=$2',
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

-- Nur Edge Function: höchstens ein Lauf gleichzeitig und einer je 4 Minuten; Kriege und Mitglieder höchstens alle 25 Minuten
-- (außer ein Clan wurde seit dem letzten Lauf neu aufgenommen). Liefert die Signatur für den regulären Collector.
create or replace function public.cwl_lab_feed_begin() returns jsonb
language plpgsql security definer set search_path='' as $$
declare r cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run; fresh boolean; id uuid:=gen_random_uuid(); at bigint;
begin
 select * into r from cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run for update;
 if pg_database_size(current_database())>300*1024*1024 then
  update cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run set last_error='Speichergrenze von TEST erreicht. Es wird nichts mehr gesammelt.' where true; return null; end if;
 if not exists(select from public.cwl_lab_feed_clans) or r.running_until>now() or r.started_at>now()-interval '4 minutes' then return null; end if;
 fresh:=r.full_started_at is null or r.full_started_at<now()-interval '25 minutes'
  or exists(select from public.cwl_lab_feed_clans c left join public.cwl_stat_collector_status s on s.clan_id=c.id
     where s.last_checked_at is null or s.last_checked_at<now()-interval '25 minutes');
 update cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run set run_id=id,started_at=now(),running_until=now()+interval '3 minutes',
  full_started_at=case when fresh then now() else full_started_at end,runs=runs+1;
 at:=floor(extract(epoch from clock_timestamp()))::bigint;
 return jsonb_build_object('run',id,'full',fresh,'at',at,'signature',(select encode(extensions.hmac((at::text||':cwl:collector:cron:v1')::bytea,
   decode(decrypted_secret,'hex'),'sha256'),'hex') from vault.decrypted_secrets where name='cwl_collector_cron_hmac_v1'));
end $$;

create or replace function public.cwl_lab_feed_finish(p_run uuid,p_ok boolean,p_summary jsonb) returns void
language sql security definer set search_path='' as $$
 update cwl_staging_pstthfgrkoklqstyftnx.lab_feed_run set running_until=null,last_summary=p_summary,
  last_ok_at=case when p_ok then now() else last_ok_at end,
  last_error=case when p_ok then null else left(coalesce(p_summary->>'error','Abruf unvollständig'),200) end where run_id=p_run;
$$;

-- Ranked-Sammlung ist in TEST damit wirksam an dieselbe Clanliste gebunden: Sie nimmt nur Spieler, die der Collector zuletzt gesehen hat.
update private.cwl_ranked_collector_control set enabled=true where not enabled;

revoke all on function cwl_staging_pstthfgrkoklqstyftnx.lab_feed_guard(uuid),public.cwl_lab_feed_status(uuid),public.cwl_lab_feed_touch(uuid),
 public.cwl_lab_feed_switch(uuid,boolean),public.cwl_lab_feed_reset(uuid,text),public.cwl_lab_feed_begin(),public.cwl_lab_feed_finish(uuid,boolean,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.cwl_lab_feed_status(uuid),public.cwl_lab_feed_touch(uuid),public.cwl_lab_feed_switch(uuid,boolean),public.cwl_lab_feed_reset(uuid,text) to authenticated;
grant execute on function public.cwl_lab_feed_begin(),public.cwl_lab_feed_finish(uuid,boolean,jsonb) to service_role;
