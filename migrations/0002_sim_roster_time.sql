-- 0002: Simulations-Roster über den REGULÄREN Collector-Pfad mit simulierter Zeit (Variante A). Nur Test-Supabase, nur Simulationsclans.
-- Prinzip: Die produktiven Funktionen (cwl_observe_clan_roster_evidence_at und alles darunter, inkl. Trigger) laufen unverändert auf der echten DB-Uhr.
-- Davor werden die Zeitspalten der gespeicherten Simulationszeilen so verschoben, dass der Abstand zum vorherigen simulierten Schritt als realer
-- Abstand erscheint (Fenster wie "3 Stunden", "3 Minuten" wirken identisch); danach wird zurückverschoben. Abweichung vom regulären Pfad:
-- Zeitstempel sind um die Laufzeit des Aufrufs (< 1 s) ungenau; Abfragen mit "jetzt" (z. B. laufendes Event) nutzen die echte Uhr.
do $$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null or to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(uuid)') is null then
  raise exception 'Missing staging marker oder lab-sim nicht installiert'; end if;
end $$;

create table if not exists cwl_staging_pstthfgrkoklqstyftnx.lab_sim_clock(
 clan_id uuid primary key references public.cwl_clans(id) on delete cascade,
 last_at timestamptz not null, steps integer not null default 0);
alter table cwl_staging_pstthfgrkoklqstyftnx.lab_sim_clock enable row level security;
revoke all on cwl_staging_pstthfgrkoklqstyftnx.lab_sim_clock from public,anon,authenticated,service_role;

-- Verschiebt alle Zeit-Spalten der Simulationsclan-Zeilen (nur Collector-abgeleitete Tabellen). Trigger sind währenddessen aus (Transaktion), damit
-- die Verschiebung keine fachlichen Folgeereignisse erzeugt.
create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_shift_clan_times(p_clan uuid,p_delta interval)
returns bigint language plpgsql security definer set search_path='' as $$
declare r record; sets text; n bigint:=0; c bigint;
begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then raise exception 'Missing staging marker'; end if;
 if not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans where clan_id=p_clan and kind='sim') then raise exception 'Kein Simulationsclan'; end if;
 for r in select * from (values('public','cwl_clan_member_tenure'),('public','cwl_clan_absence_observations'),('public','cwl_clan_donation_observations'),('private','cwl_grind_battle_roster_points')) v(s,t)
  where to_regclass(format('%I.%I',v.s,v.t)) is not null loop
  select string_agg(format('%I=%I+$1',column_name,column_name),',') into sets from information_schema.columns
   where table_schema=r.s and table_name=r.t and data_type='timestamp with time zone' and is_generated='NEVER';
  continue when sets is null;
  execute format('alter table %I.%I disable trigger user',r.s,r.t);
  execute format('update %I.%I set %s where clan_id=$2',r.s,r.t,sets) using p_delta,p_clan;
  get diagnostics c=row_count; n:=n+c;
  execute format('alter table %I.%I enable trigger user',r.s,r.t);
 end loop;
 return n;
end $$;
revoke all on function cwl_staging_pstthfgrkoklqstyftnx.lab_shift_clan_times(uuid,interval) from public,anon,authenticated,service_role;

-- Schmaler Helfer, dessen Eigentümer service_role ist (die Collector-Funktion verlangt current_user='service_role'). Nur Simulationsclans, nur dieser Aufruf.
create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_observe_as_collector(p_clan uuid,p_tag text,p_members jsonb,p_started timestamptz)
returns integer language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.cwl_clans c where c.id=p_clan and c.clash_tag=p_tag and c.clash_tag ~ '^#2PP[0289PYLQGRJCUV]$' and c.name like 'SIM %') then
  raise exception 'Kein Simulationsclan'; end if;
 return public.cwl_observe_clan_roster_evidence_at(p_clan,p_tag,p_members,p_started,false);
end $$;
revoke all on function cwl_staging_pstthfgrkoklqstyftnx.lab_observe_as_collector(uuid,text,jsonb,timestamptz) from public,anon,authenticated,service_role;
grant create on schema cwl_staging_pstthfgrkoklqstyftnx to service_role;
alter function cwl_staging_pstthfgrkoklqstyftnx.lab_observe_as_collector(uuid,text,jsonb,timestamptz) owner to service_role;
revoke create on schema cwl_staging_pstthfgrkoklqstyftnx from service_role;
grant execute on function cwl_staging_pstthfgrkoklqstyftnx.lab_observe_as_collector(uuid,text,jsonb,timestamptz) to postgres;

create or replace function public.cwl_lab_sim_roster(p_clan uuid,p_at timestamptz,p_members jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); tg text; t0 timestamptz:=pg_catalog.clock_timestamp(); d interval; prev timestamptz; obs integer; moved bigint;
begin
 if p_at is null or p_at>t0 or p_at<t0-interval '400 days' then raise exception 'Simulationszeit außerhalb 400 Tagen bis jetzt'; end if;
 perform pg_advisory_xact_lock(494003,hashtext(p_clan::text));
 select last_at into prev from cwl_staging_pstthfgrkoklqstyftnx.lab_sim_clock where clan_id=p_clan;
 if prev is not null and p_at<=prev then raise exception 'Simulationszeit muss fortschreiten (letzter Schritt %)',prev; end if;
 select clash_tag into strict tg from public.cwl_clans where id=p_clan;
 d:=t0-p_at;
 moved:=cwl_staging_pstthfgrkoklqstyftnx.lab_shift_clan_times(p_clan,d);                       -- gespeicherte Simulationszeit -> echte Zeitachse
 obs:=cwl_staging_pstthfgrkoklqstyftnx.lab_observe_as_collector(p_clan,tg,p_members,t0);       -- REGULÄRER Collector-Pfad auf echter Uhr
 perform cwl_staging_pstthfgrkoklqstyftnx.lab_shift_clan_times(p_clan,-d);                      -- zurück auf Simulationszeit
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_sim_clock(clan_id,last_at,steps) values(p_clan,p_at,1)
  on conflict(clan_id) do update set last_at=excluded.last_at,steps=cwl_staging_pstthfgrkoklqstyftnx.lab_sim_clock.steps+1;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'sim_roster',jsonb_build_object('at',p_at,'members',obs,'shifted',moved));
 return jsonb_build_object('observed',obs,'at',p_at,'shiftedRows',moved);
end $$;
revoke all on function public.cwl_lab_sim_roster(uuid,timestamptz,jsonb) from public,anon,service_role;
grant execute on function public.cwl_lab_sim_roster(uuid,timestamptz,jsonb) to authenticated;

-- Reset des Simulationsclans muss auch die Simulationsuhr zurücksetzen.
create or replace function public.cwl_lab_sim_reset(p_clan uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); r record; n bigint:=0; c bigint;
begin
 perform pg_advisory_xact_lock(494002,hashtext(p_clan::text));
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.lab_registry order by seq loop
  execute format('delete from %I.%I t where t.clan_id=$1 and (%s)',r.schema_name,r.table_name,r.filter) using p_clan;
  get diagnostics c=row_count; n:=n+c;
 end loop;
 delete from cwl_staging_pstthfgrkoklqstyftnx.lab_sim_clock where clan_id=p_clan;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'sim_reset',jsonb_build_object('rows',n));
 return jsonb_build_object('ok',true,'removedRows',n);
end $$;
