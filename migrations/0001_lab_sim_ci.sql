-- 0001: Simulationsclans + CI-Testidentitaet + Probe (Test-Supabase). Erzeugt aus lab-sim.sql + probe-sim.sql (bundle-pending.sh).
-- TEST-Labor Etappe C/D: Simulationsclans (synthetisch) + CI-Testidentität. Nur Test-Supabase.
do $$ begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null or to_regclass('cwl_staging_pstthfgrkoklqstyftnx.lab_admins') is null then
  raise exception 'Missing staging marker oder lab.sql nicht installiert'; end if;
end $$;
alter table cwl_staging_pstthfgrkoklqstyftnx.lab_admins add column if not exists scope text not null default 'practice';
do $$ begin
 if not exists(select from pg_constraint where conname='lab_admins_scope_check') then
  alter table cwl_staging_pstthfgrkoklqstyftnx.lab_admins add constraint lab_admins_scope_check check(scope in('practice','ci')); end if;
 alter table cwl_staging_pstthfgrkoklqstyftnx.lab_clans drop constraint if exists lab_clans_kind_check;
 alter table cwl_staging_pstthfgrkoklqstyftnx.lab_clans add constraint lab_clans_kind_check check(kind in('practice','sim'));
end $$;

-- Praxis-Funktionen verlangen scope='practice' und kind='practice'.
create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_guard(p_clan uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then raise exception 'Missing staging marker'; end if;
 if u is null or not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_admins where user_id=u and scope='practice') then raise exception 'TEST-Labor: keine Berechtigung'; end if;
 if p_clan is not null and not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l join public.cwl_clans c on c.id=l.clan_id
   where l.clan_id=p_clan and l.kind='practice' and c.owner_user_id=u) then
  raise exception 'TEST-Labor: Ziel ist kein privater Praxisclan dieses Testadmins'; end if;
 return u;
end $$;
create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_guard_any()
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then raise exception 'Missing staging marker'; end if;
 if u is null or not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_admins where user_id=u) then raise exception 'TEST-Labor: keine Berechtigung'; end if;
 return u;
end $$;
create or replace function cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_any();
begin
 if p_clan is not null and not exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l join public.cwl_clans c on c.id=l.clan_id
   where l.clan_id=p_clan and l.kind='sim' and c.owner_user_id=u) then
  raise exception 'TEST-Labor: Ziel ist kein Simulationsclan dieses Testadmins'; end if;
 return u;
end $$;
revoke all on function cwl_staging_pstthfgrkoklqstyftnx.lab_guard(uuid),cwl_staging_pstthfgrkoklqstyftnx.lab_guard_any(),cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(uuid) from public,anon,authenticated;

create or replace function public.cwl_lab_whoami() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if to_regprocedure('cwl_staging_pstthfgrkoklqstyftnx.rotate_logins()') is null then return jsonb_build_object('admin',false); end if;
 return jsonb_build_object('admin',auth.uid() is not null and exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_admins where user_id=auth.uid()),
  'scope',(select scope from cwl_staging_pstthfgrkoklqstyftnx.lab_admins where user_id=auth.uid()),
  'project','pstthfgrkoklqstyftnx','schemaVersion',(select max(version) from supabase_migrations.schema_migrations));
end $$;

create or replace function public.cwl_lab_list_clans() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_any();
begin
 return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'tag',c.clash_tag,'kind',l.kind,'createdAt',l.created_at,
   'lastResetAt',s.last_reset_at,'lastResetDatasets',s.last_reset_datasets,'lastRestoreAt',s.last_restore_at,
   'snapshots',(select count(*) from cwl_staging_pstthfgrkoklqstyftnx.lab_snapshots n where n.clan_id=c.id),
   'members',(select coalesce(jsonb_agg(jsonb_build_object('email',a.email,'role',m.role)),'[]') from public.cwl_clan_memberships m join auth.users a on a.id=m.user_id where m.clan_id=c.id and m.user_id<>u))
   order by l.created_at)
  from cwl_staging_pstthfgrkoklqstyftnx.lab_clans l join public.cwl_clans c on c.id=l.clan_id
  left join cwl_staging_pstthfgrkoklqstyftnx.lab_state s on s.clan_id=c.id where c.owner_user_id=u),'[]');
end $$;

create or replace function public.cwl_lab_sim_create_clan(p_name text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_any(); nm text:=trim(p_name); chars text:='0289PYLQGRJCUV'; tg text; id uuid; i int;
begin
 if nm is null or length(nm) not between 2 and 40 then raise exception 'Name 2–40 Zeichen'; end if;
 if exists(select from cwl_staging_pstthfgrkoklqstyftnx.lab_clans where created_by=u and kind='sim') then raise exception 'Nur ein Simulationsclan je Testadmin'; end if;
 for i in 1..14 loop
  tg:='#2PP'||substr(chars,i,1);
  exit when not exists(select from public.cwl_clans where upper(clash_tag)=tg);
  tg:=null;
 end loop;
 if tg is null then raise exception 'Keine freie Simulationskennung'; end if;
 insert into public.cwl_clans(name,clash_tag,owner_user_id) values('SIM '||nm,tg,u) returning cwl_clans.id into id;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_clans(clan_id,kind,label,created_by) values(id,'sim','SIM '||nm,u);
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,id,'sim_create',jsonb_build_object('tag',tg));
 return jsonb_build_object('id',id,'tag',tg);
end $$;

-- Schreibt einen im Browser durch die echte Collector-Logik (buildWarSnapshot) erzeugten Stand über die echte
-- Speicherfunktion; ausschließlich in den eigenen Simulationsclan. Quelle bleibt als Simulationsclan erkennbar.
create or replace function public.cwl_lab_sim_record(p_clan uuid,p_war jsonb,p_attacks jsonb,p_missed jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); tg text; res text;
begin
 select clash_tag into strict tg from public.cwl_clans where id=p_clan;
 if p_war->>'source_clash_tag' is distinct from tg or jsonb_typeof(p_attacks)<>'array' or jsonb_typeof(p_missed)<>'array'
  or jsonb_array_length(p_attacks)>200 or jsonb_array_length(p_missed)>50 then raise exception 'Ungültiger Simulationsstand'; end if;
 res:=public.cwl_record_api_stat_war(p_clan,p_war,p_attacks,p_missed);
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'sim_record',jsonb_build_object('result',res,'war',p_war->>'war_key'));
 return res;
end $$;

create or replace function public.cwl_lab_sim_reset(p_clan uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); r record; n bigint:=0; c bigint;
begin
 perform pg_advisory_xact_lock(494002,hashtext(p_clan::text));
 for r in select * from cwl_staging_pstthfgrkoklqstyftnx.lab_registry order by seq loop
  execute format('delete from %I.%I t where t.clan_id=$1 and (%s)',r.schema_name,r.table_name,r.filter) using p_clan;
  get diagnostics c=row_count; n:=n+c;
 end loop;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_audit(user_id,clan_id,action,detail) values(u,p_clan,'sim_reset',jsonb_build_object('rows',n));
 return jsonb_build_object('ok',true,'removedRows',n);
end $$;

create or replace function public.cwl_lab_sim_state(p_clan uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=cwl_staging_pstthfgrkoklqstyftnx.lab_guard_sim(p_clan); m jsonb;
begin
 m:=cwl_staging_pstthfgrkoklqstyftnx.lab_measure(p_clan,array['import','stats','plan','grind','management']);
 return jsonb_build_object('rows',m->'rows','tables',(select coalesce(jsonb_agg(e),'[]') from jsonb_array_elements(m->'tables') e where (e->>'rows')::bigint>0));
end $$;

revoke all on function public.cwl_lab_sim_create_clan(text),public.cwl_lab_sim_record(uuid,jsonb,jsonb,jsonb),public.cwl_lab_sim_reset(uuid),public.cwl_lab_sim_state(uuid) from public,anon,service_role;
grant execute on function public.cwl_lab_sim_create_clan(text),public.cwl_lab_sim_record(uuid,jsonb,jsonb,jsonb),public.cwl_lab_sim_reset(uuid),public.cwl_lab_sim_state(uuid) to authenticated;

-- CI-Testidentität (separat vom privaten Praxiskonto; besitzt nur Simulationsclans).
create or replace function cwl_staging_pstthfgrkoklqstyftnx.fixed_accounts()
returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' and new.email in('praxis@cwl.example.invalid','labci@cwl.example.invalid')
  and session_user not in('supabase_auth_admin','authenticator','anon','authenticated','service_role','supabase_admin') then return new; end if;
 if tg_op='INSERT' or new.email is distinct from old.email or new.phone is distinct from old.phone
 then raise exception 'Only existing staging identities allowed';end if;
 return new;
end $$;
do $$ declare uid uuid; begin
 if not exists(select from auth.users where email='labci@cwl.example.invalid') then
  uid:=gen_random_uuid();
  insert into auth.users(instance_id,id,aud,role,email,email_confirmed_at,encrypted_password,
   raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new)
  values('00000000-0000-0000-0000-000000000000',uid,'authenticated','authenticated','labci@cwl.example.invalid',now(),
   extensions.crypt(gen_random_uuid()::text,extensions.gen_salt('bf',10)),
   '{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
  insert into auth.identities(user_id,provider_id,identity_data,provider,created_at,updated_at)
  values(uid,uid::text,jsonb_build_object('sub',uid,'email','labci@cwl.example.invalid','email_verified',true),'email',now(),now());
 end if;
 insert into cwl_staging_pstthfgrkoklqstyftnx.lab_admins(user_id,scope) select id,'ci' from auth.users where email='labci@cwl.example.invalid' on conflict do nothing;
end $$;
create or replace function cwl_staging_pstthfgrkoklqstyftnx.rotate_ci_login()
returns table(login text,passphrase text) language plpgsql security invoker set search_path='' as $$
declare uid uuid;
begin
 select id into strict uid from auth.users where email='labci@cwl.example.invalid';
 login:='labci@cwl.example.invalid'; passphrase:=encode(extensions.gen_random_bytes(24),'base64');
 delete from auth.sessions where user_id=uid;
 update auth.users set encrypted_password=extensions.crypt(passphrase,extensions.gen_salt('bf',10)),updated_at=now() where id=uid;
 return next;
end $$;
revoke all on function cwl_staging_pstthfgrkoklqstyftnx.rotate_ci_login() from public,anon,authenticated,service_role;

-- TEST-Labor Sim/CI-Probe. Nur Test-Supabase. Läuft nach lab-sim.sql; jede Änderung wird per Sentinel zurückgerollt.
do $$
declare c uuid; o uuid; p uuid; l uuid; sc uuid; r jsonb; res text; n int; war jsonb; aur0 bigint;
begin
 select count(*) into aur0 from public.cwl_stat_wars where clan_id='00000000-0000-4000-8000-000000000001';
 begin
  select id into strict l from auth.users where email='labci@cwl.example.invalid';
  select id into strict p from auth.users where email='praxis@cwl.example.invalid';
  select id into strict o from auth.users where email='owner@cwl.example.invalid';
  perform set_config('request.jwt.claim.sub',l::text,true); set local role authenticated;
  if (public.cwl_lab_whoami()->>'scope')<>'ci' then raise exception 'FAIL scope'; end if;
  r:=public.cwl_lab_sim_create_clan('Probe'); sc:=(r->>'id')::uuid;
  begin perform public.cwl_lab_sim_create_clan('Zwei'); raise exception 'FAIL second sim'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
  -- CI darf keine Praxisfunktionen
  begin perform public.cwl_lab_create_practice_clan('X','#2PPP'); raise exception 'FAIL ci practice'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin perform public.cwl_lab_reset_preview(sc,array['import']); raise exception 'FAIL ci reset_preview'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin perform public.cwl_lab_sync_begin(sc); raise exception 'FAIL ci sync'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
  war:=jsonb_build_object('war_key','sim-1','war_type','normal','started_at','2026-12-01T10:00:00Z','team_size',2,'opponent_tag','#PPPP','opponent_name','Gegner',
    'source','api','source_clash_tag',r->>'tag','roster_tags','["#LLLL","#QQQQ"]'::jsonb,'finalized',false,'missed_log_complete',false);
  res:=public.cwl_lab_sim_record(sc,war,'[]'::jsonb,'[]'::jsonb);
  if res<>'saved' then raise exception 'FAIL record %',res; end if;
  begin perform public.cwl_lab_sim_record(sc,war||jsonb_build_object('source_clash_tag','#8888'),'[]','[]'); raise exception 'FAIL foreign tag';
  exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
 end;
 reset role;
 select count(*) into n from public.cwl_stat_wars w join public.cwl_clans k on k.id=w.clan_id where k.name='SIM Probe' and w.source='api';
 if n<>1 then raise exception 'FAIL sim war not stored (%)',n; end if;
 -- Praxis-Konto darf den Simulationsclan nicht berühren; Owner/anon sowieso nicht
 select id into strict sc from public.cwl_clans where name='SIM Probe';
 perform set_config('request.jwt.claim.sub',p::text,true); set local role authenticated;
 begin perform public.cwl_lab_sim_reset(sc); raise exception 'FAIL praxis sim reset'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
 begin perform public.cwl_lab_sim_record(sc,'{}','[]','[]'); raise exception 'FAIL praxis sim record'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
 reset role;
 perform set_config('request.jwt.claim.sub',o::text,true); set local role authenticated;
 begin perform public.cwl_lab_sim_state(sc); raise exception 'FAIL owner sim state'; exception when others then if sqlerrm like 'FAIL%' then raise; end if; end;
 reset role; set local role anon;
 begin perform public.cwl_lab_sim_create_clan('A'); raise exception 'FAIL anon'; exception when insufficient_privilege then null; end;
 reset role;
 -- Reset des eigenen Simulationsclans
 perform set_config('request.jwt.claim.sub',l::text,true); set local role authenticated;
 r:=public.cwl_lab_sim_reset(sc);
 reset role;
 select count(*) into n from public.cwl_stat_wars where clan_id=sc; if n<>0 then raise exception 'FAIL sim reset left %',n; end if;
 if (select count(*) from public.cwl_stat_wars where clan_id='00000000-0000-4000-8000-000000000001')<>aur0 then raise exception 'FAIL aurora changed'; end if;
 raise exception 'PROBE_OK';
exception when others then
 if sqlerrm<>'PROBE_OK' then raise; end if;
end $$;
select 'lab sim probe passed' as result;
