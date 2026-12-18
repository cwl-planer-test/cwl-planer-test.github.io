-- TEST-Migration 0003: Produkt-Migration 20261218100000_clashperk_cwl_ambiguity_v2.sql (#492), aus der Quelle erzeugt
-- (scripts/staging/migrate/product-migration.cjs). Idempotent (create or replace). 20261217190000 bleibt unverändert.
do $m$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then
  raise exception 'Nicht das isolierte Test-Projekt (Staging-Marker fehlt)' using errcode='42501'; end if;
end $m$;
-- #269 follow-up v2 (18.12.2026): replaces private.cwl_cp_check_links (create or replace, no data rewrite, no new grants).
-- 20261217190000 was already applied to the TEST project and is NOT edited. This migration brings TEST and fresh
-- databases to the same final function: (1) the CWL ambiguity rule also re-checks every STORED round scope, so a later
-- hits-only twin cannot make a stored round ambiguous (a full signed restore replays all rounds); (2) the twin
-- fingerprint adds roster position/target from the stored attack log (the client fingerprint) and only wars with
-- attack-log evidence compete for rounds. Idempotent, safe to run repeatedly.
create or replace function private.cwl_cp_check_links(c uuid,ct text,items jsonb)
returns void language plpgsql set search_path='' as $$
begin
  -- Undated exports are complete normalized snapshots. Verify the content
  -- address against the combined persisted state on write AND signed restore.
  if exists(
   with touched as (
    select distinct kind,scope from jsonb_to_recordset(items) i(kind text,scope text)
    where scope like 'u:%'
   ), normalized as (
    select e.kind,e.scope,e.subject,e.data,
      (select jsonb_agg(jsonb_build_array(f.key,trim_scale((f.value#>>'{}')::numeric)::text) order by f.key collate "C")
       from jsonb_each(e.data) f) fields
    from private.cwl_clashperk_evidence e join touched using(kind,scope)
    where e.clan_id=c and e.source_clash_tag=ct
   )
   select from normalized group by kind,scope
    having scope <> 'u:'||encode(sha256(convert_to(
       replace(jsonb_build_array(kind,jsonb_agg(jsonb_build_array(subject,fields) order by subject collate "C"))::text,' ',''),
       'UTF8')),'hex')
    or kind='raid' and count(distinct data->>'weekends')<>1
  ) then raise exception 'Invalid undated snapshot digest'; end if;
  if exists(select from private.cwl_clashperk_evidence e join
   (select distinct scope from jsonb_to_recordset(items) i(scope text) where scope like 'cp:%') i using(scope)
   where e.clan_id=c and e.source_clash_tag<>ct) then raise exception 'Source clan changed';end if;
  -- Validate the combined state, including pre-existing evidence, before commit.
  if exists(
   with touched as (select distinct scope from jsonb_to_recordset(items) i(kind text,scope text)
     where kind in ('hit','round','ranking','defense','league')),
   facts as materialized (select e.*,w.team_size,w.war_type from private.cwl_clashperk_evidence e
    join touched using(scope) left join public.cwl_stat_wars w on w.clan_id=c and w.source='import'
     and w.war_key=e.scope and (w.source_clash_tag is null or w.source_clash_tag=ct)
     and w.started_at<=now()-interval '3 days'
    where e.clan_id=c and e.source_clash_tag=ct),
   hits as materialized (select scope,team_size,war_type,subject::int ord,(data->>'home')::boolean home,
    data->>'attacker' a,data->>'defender' b,(data->>'stars')::int stars,(data->>'destruction')::numeric dmg,
    (data->>'gained')::int gained,(data->>'position')::int pos,(data->>'target')::int target,
    (data->>'th')::int th,(data->>'targetTh')::int target_th
    from facts where kind='hit'),
   participants as (
    select scope,home,a player,pos,th,team_size from hits
    union all select scope,not home,b,target,target_th,team_size from hits
   ),
   ranked as (select *,row_number() over(partition by scope,home,b order by stars desc,dmg desc,ord) idx from hits),
   scores as (select scope,home,count(*) attacks,sum(stars) filter(where idx=1) stars,
     round(sum(dmg) filter(where idx=1)/max(team_size),2) damage,sum(gained) gained,count(gained) reported
     from ranked group by scope,home),
   rounds as (select scope,data from facts where kind='round')
   select from facts where team_size is null or kind<>'hit' and war_type<>'cwl'
   union all select from participants group by scope,player having count(distinct home)>1
    or count(distinct pos)>1 or count(distinct th)>1
   union all select from participants where pos is not null group by scope,home,pos having count(distinct player)>1
   union all select from participants group by scope,home having count(distinct player)>max(team_size)
   union all select from hits where pos>team_size or target>team_size or ord>team_size*(case war_type when 'cwl' then 2 else 4 end)
   union all select from hits group by scope,home,a having count(*)>case max(war_type) when 'cwl' then 1 else 2 end
   union all select from (
     select scope,a,b,stars,round(dmg) from hits where home
     except all select war_key,attacker_tag,defender_tag,stars,destruction from public.cwl_stat_attacks where clan_id=c
   ) absent
   union all select from hits h join public.cwl_stat_attacks a on a.clan_id=c and a.war_key=h.scope
    and h.home and a.attacker_tag=h.a and a.defender_tag=h.b
    where a.attacker_th<>h.th or a.defender_th<>h.target_th
   union all select from facts f where kind='defense'  and not exists(select from hits where home and scope=f.scope and a=f.subject)
   union all select from rounds r cross join (values(true),(false)) side(own)
    left join scores z on z.scope=r.scope and z.home=own
    where z.attacks is null or z.reported<>z.attacks or z.stars<>z.gained
     or z.attacks<>(r.data->>case when own then 'attacks' else 'enemyAttacks' end)::int
     or z.stars<>(r.data->>case when own then 'stars' else 'enemyStars' end)::int
     or z.damage<>(r.data->>case when own then 'destruction' else 'enemyDestruction' end)::numeric
   union all select from facts f where f.kind in ('ranking','league','round','defense') and not exists(
     select from private.cwl_clashperk_evidence r where r.clan_id=c and r.source_clash_tag=ct and r.kind='round'
     and r.data->>'anchor'=case when f.kind in ('ranking','league') then f.scope else
      (select data->>'anchor' from rounds where scope=f.scope) end
     group by r.data->>'anchor' having count(*)=7 and count(distinct r.data->>'round')=7
       and bool_or(r.data->>'round'='1' and r.scope=r.data->>'anchor'))
  ) then raise exception 'Unverified war evidence'; end if;
  -- A CWL round must belong to exactly ONE imported war. A second imported war of the same clan
  -- with the same opponent, team size and identical own attacks (tags, stars, destruction, TownHalls AND the
  -- roster position/target from the stored attack log, exactly the client's fingerprint) makes the match ambiguous. The client
  -- already refuses to guess; every STORED round scope is re-checked too, so a later hits-only twin
  -- cannot make a stored round ambiguous (a full restore checks all rounds and would reject that state); repeat the rule here so a modified client or a stale preview cannot bypass it.
  if exists(
   with touched as (
    select scope from jsonb_to_recordset(items) i(kind text,scope text) where kind='round'
    union select e.scope from private.cwl_clashperk_evidence e
     where e.clan_id=c and e.source_clash_tag=ct and e.kind='round'),
   fp as (select w.war_key,w.opponent_tag,w.team_size,
     md5(coalesce(string_agg(concat_ws('|',a.attacker_tag,a.defender_tag,a.stars,a.destruction,a.attacker_th,a.defender_th,
       e.data->>'position',e.data->>'target'),',' order by a.attacker_tag,a.defender_tag,a.attack_order),'')) h
    from public.cwl_stat_wars w left join public.cwl_stat_attacks a on a.clan_id=w.clan_id and a.war_key=w.war_key
    left join private.cwl_clashperk_evidence e on e.clan_id=w.clan_id and e.source_clash_tag=ct and e.kind='hit'
     and e.scope=w.war_key and e.data->>'home'='true' and e.data->>'attacker'=a.attacker_tag and e.data->>'defender'=a.defender_tag
    where w.clan_id=c and w.war_type='cwl' and w.source='import' and w.war_key like 'cp:%'
     -- Only wars that carry attack-log evidence can compete for a round (rounds are verified against hits).
     and exists(select from private.cwl_clashperk_evidence z where z.clan_id=c and z.source_clash_tag=ct
       and z.kind='hit' and z.scope=w.war_key)
    group by w.war_key,w.opponent_tag,w.team_size)
   select from fp x join touched t on t.scope=x.war_key
    join fp y on y.war_key<>x.war_key and y.opponent_tag is not distinct from x.opponent_tag and y.team_size=x.team_size and y.h=x.h
  ) then raise exception 'Ambiguous CWL match'; end if;
  if exists(
   with linked as (select e.data->>'anchor' anchor, e.data d,w.started_at,w.opponent_tag
    from private.cwl_clashperk_evidence e join public.cwl_stat_wars w on w.clan_id=c and w.war_key=e.scope
    where e.clan_id=c and e.kind='round' and e.source_clash_tag=ct)
   select from linked group by anchor having max(started_at)-min(started_at)>=interval '10 days'
     or count(distinct opponent_tag)<>7 or count(*)<>7
     or not exists(select from private.cwl_clashperk_evidence z where z.clan_id=c and z.source_clash_tag=ct
       and z.kind='ranking' and z.scope=anchor and z.subject=ct
       and (z.data->>'attacks')::int=sum((linked.d->>'attacks')::int)
       and (z.data->>'bonusInclusiveStars')::int=sum((linked.d->>'stars')::int+
         case when row((linked.d->>'stars')::int,(linked.d->>'destruction')::numeric)>
                   row((linked.d->>'enemyStars')::int,(linked.d->>'enemyDestruction')::numeric) then 10 else 0 end))
  ) then raise exception 'Unverified CWL ranking'; end if;
  if exists(
   with totals as (select scope,sum((data->>'loot')::numeric) loot,sum((data->>'attacks')::numeric) attacks
    from private.cwl_clashperk_evidence where clan_id=c and source_clash_tag=ct and kind='raid' and data->>'weekends'='1' group by scope)
   select from totals t1 left join private.cwl_clashperk_evidence e on e.clan_id=c and e.source_clash_tag=ct
     and e.kind='capital' and (e.data->>'loot')::numeric=t1.loot and (e.data->>'attacks')::numeric=t1.attacks
    group by t1.scope having count(e.scope)<>1 or min(e.scope)<>t1.scope
  ) then raise exception 'Ambiguous weekend'; end if;
end $$;
revoke all on function private.cwl_cp_check_links(uuid,text,jsonb) from public,anon,authenticated;
