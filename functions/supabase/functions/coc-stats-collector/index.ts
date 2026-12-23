// Secure scheduled collection for every explicitly linked Clash clan.
// Runs without browser sessions; clan-scoped stats and service-only season rollover.
import {verifyCollectorIdentity} from "./collector-auth.mjs";
import {probeActivityApi} from "./collector-activity-probe.mjs";
import {hasCronHeaders,validCronHeaderShape,verifyIndependentCron} from "./collector-cron-auth.mjs";
import {tag,validTag,buildWarSnapshot,hasCapturedCwlRound} from "./collector-core.mjs";
import {rosterEvidence} from "./collector-roster.mjs";
import {officialNewLeague,buildSeasonRollover} from "./collector-season-rollover.mjs";
import {automaticEnabled,urgentRepairPolicy} from "./collector-strategic-config.mjs";

const GAME="https://cocproxy.royaleapi.dev/v1";
const MAX_TAGS=32,MAX_CLANS_PER_RUN=5,PER_RUN_BUDGET_MS=105000;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const ERROR={api: "clash_api_unavailable",save:"stats_storage_unavailable",
  invalid:"war_data_incomplete",config:"server_not_configured"};
function response(body,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
}
// Keep upstream failure classes without logging URLs, clan/player tags or keys.
async function game(path,apiKey) {
  for(let attempt=0;attempt<2;attempt++){
    let r;
    try{
      r=await fetch(GAME+path,{
        headers:{"Authorization":"Bearer "+apiKey,"Accept":"application/json"},
        signal:AbortSignal.timeout(8000)
      });
    }catch(e){
      if(attempt===0){await delay(400);continue}
      throw Error(ERROR.api+":"+(e?.name==="TimeoutError"?"timeout":"network"));
    }
    if(r.status===404)return null;
    if(!r.ok){
      if(attempt===0&&(r.status===429||r.status>=500)){
        await delay(r.status===429?1000:400);continue;
      }
      throw Error(ERROR.api+":http_"+r.status);
    }
    try{return await r.json()}catch{throw Error(ERROR.invalid)}
  }
  throw Error(ERROR.api+":network");
}
// Separate probe budget: one GET per endpoint, no retries, no database writes.
async function activityProbeRead(path,apiKey){
 try{
  const r=await fetch(GAME+path,{headers:{Authorization:"Bearer "+apiKey,Accept:"application/json"},
    redirect:"error",signal:AbortSignal.timeout(6000)});
  if(r.status!==200)return {status:r.status};
  try{return {status:200,body:await r.json()}}catch{return {status:"invalid_json"}}
 }catch{return {status:"network_error"}}
}
function apiDiagnostic(err,stage){
  // Strictly whitelist public status classes. Error messages might contain
  // upstream/tenant data, so never persist or return their original text.
  const raw=String(err?.message||"");
  const suffix=raw.startsWith(ERROR.api+":")?raw.slice(ERROR.api.length+1):"";
  const kind=/^(?:http_[1-5][0-9]{2}|network|timeout)$/.test(suffix)?suffix:
    raw===ERROR.invalid?"invalid_json":"invalid_war_data";
  return (raw===ERROR.invalid?ERROR.invalid:ERROR.api)+":"+stage+":"+kind;
}
function rosterDiagnostic(err){
  // Never persist/log raw upstream errors, clan tags or player data.
  const msg=String(err?.message||"");
  if(["roster_incomplete","roster_unverified","roster_duplicates"].includes(msg))
    return msg;
  if(msg.startsWith(ERROR.api+":"))return apiDiagnostic(err,"roster");
  return "roster_unavailable";
}
function adminSettings(){
  const url=String(Deno.env.get("SUPABASE_URL")||"").replace(/\/+$/,"");
  const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  const gameKey=Deno.env.get("COC_API_KEY")||"";
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||
     !key||!gameKey)throw Error(ERROR.config);
  return {url,key,gameKey};
}
async function rest(settings,path,{method="GET",rows=null,conflict="",returnData=false}={}){
  const params=conflict?"?on_conflict="+encodeURIComponent(conflict):"";
  const headers={
    apikey:settings.key,Authorization:"Bearer "+settings.key,
    Accept:"application/json"
  };
  if(rows!==null){
    headers["Content-Type"]="application/json";
    headers.Prefer=returnData?"return=representation":"resolution=merge-duplicates,return=minimal";
  }
  let r;
  try{
    r=await fetch(settings.url+"/rest/v1/"+path+params,{
      method,headers,body:rows!==null?JSON.stringify(rows):undefined,
      signal:AbortSignal.timeout(10000)
    });
  }catch{throw Error(ERROR.save)}
  if(!r.ok)throw Error(ERROR.save);
  if(method!=="GET"&&!returnData)return null;
  try{return await r.json()}catch{throw Error(ERROR.save)}
}
const upsert=(settings,table,rows,conflict)=>{
  if(!rows.length)return Promise.resolve();
  return rest(settings,table,{method:"POST",rows,conflict});
};
async function saveCollectorHealth(settings,clanId,changes){
  // Preserve the last known successful collection on partial/failed runs.
  // Explicitly merge prior values: PostgREST's missing-columns upsert
  // behavior differs with 'Prefer: missing=default' and schema defaults.
  const rows=await rest(settings,
    "cwl_stat_collector_status?select=*&clan_id=eq."+
    encodeURIComponent(clanId)+"&limit=1");
  await upsert(settings,"cwl_stat_collector_status",[{
    ...(rows[0]||{}),...changes,clan_id:clanId
  }],"clan_id");
}
async function loadLinkedClans(settings){
  // All app tenants are eligible, not just United Fighters. A duplicate
  // Clash tag can belong to multiple independently permissioned app clans.
  const all=[];
  for(let offset=0;offset<5000;offset+=500){
    const rows=await rest(settings,
      "cwl_lab_feed_clans?select=id,clash_tag&order=created_at.asc&offset="+offset+"&limit=500");
    all.push(...rows);
    if(rows.length<500)break;
  }
  const groups=new Map();
  for(const row of all){
    const gameTag=tag(row.clash_tag);
    if(!validTag(gameTag)||!/^[a-f0-9-]{36}$/.test(String(row.id)))continue;
    if(!groups.has(gameTag))groups.set(gameTag,[]);
    groups.get(gameTag).push(row.id);
  }
  return [...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
}
async function loadFullyCapturedLeagueKeys(settings,clanIds){
  let common=null;
  try{
    for(const id of clanIds){
      const rows=await rest(settings,
        "cwl_stat_wars?select=war_key&clan_id=eq."+encodeURIComponent(id)+
        "&war_type=eq.cwl&source=eq.api&finalized=eq.true&missed_log_complete=eq.true&order=started_at.desc&limit=200");
      const keys=new Set(rows.map(row=>row.war_key));
      common=common===null?keys:new Set([...common].filter(key=>keys.has(key)));
    }
  }catch{
    // Optimisation failure only: re-read from Clash. Never assume a shared
    // completed war or leak another tenant's private stored records.
    return new Set();
  }
  return common||new Set();
}
async function retrieveGames(gameTag,key,deadline,completedLeagueKeys=new Set(),onLeague=null,strategic=false,strategicOnly=false){
  const strategicStartedAt=Date.now(),strategicResults=new Map();
  const snaps=[],seen=new Set(),notes=[];
  // /currentwar is ephemeral. Keep non-final snapshots until the API
  // actually confirms the war ended; do not invent a completed war.
  if(!strategicOnly)try{
    const current=await game("/clans/"+encodeURIComponent(gameTag)+"/currentwar",key);
    if(current&&current.type!=="cwl"&&current.type!=="league"){
      const snapshot=buildWarSnapshot(current,gameTag,{warType:"normal"});
      if(snapshot){snaps.push(snapshot);seen.add(snapshot.war.war_key)}
    }
  }catch(e){notes.push(apiDiagnostic(e,"currentwar"))}
  let group;
  try{group=await game("/clans/"+encodeURIComponent(gameTag)+
    "/currentwar/leaguegroup",key)}
  catch(e){notes.push(apiDiagnostic(e,"leaguegroup"))}
  const league=officialNewLeague(group,gameTag);
  if(league&&onLeague)await onLeague(league);
  if(group?.rounds&&Array.isArray(group.rounds)){
    const requested=new Set();
    let calls=0;
    for(const round of group.rounds.slice(0,7)){
      if(Date.now()>deadline-10000){notes.push("time_budget_exceeded");break}
      if(!strategic&&hasCapturedCwlRound(round.warTags,completedLeagueKeys))continue;
      const candidates=(Array.isArray(round.warTags)?round.warTags:[])
        .map(tag).filter(validTag).filter(t=>!requested.has(t)).slice(0,4);
      let ours=null,identified=false;
      const roundErrors=[];
      // A league group lists all four match tags, but only one involves
      // this clan. Do not fire four parallel requests after finding ours.
      for(const warTag of candidates){
        if(calls>=MAX_TAGS||Date.now()>deadline-10000){
          roundErrors.push("time_budget_exceeded");break;
        }
        requested.add(warTag);calls++;
        let raw;
        try{raw=await game("/clanwarleagues/wars/"+encodeURIComponent(warTag),key)}
        catch(e){roundErrors.push(apiDiagnostic(e,"leaguewar"));continue}
        if(strategic)strategicResults.set(warTag,raw);
        if(!raw)continue;
        // Most tags belong to the other six clans; absence of our clan
        // is not a malformed record or an error for the current tenant.
        if(tag(raw.clan?.tag)!==gameTag&&tag(raw.opponent?.tag)!==gameTag)continue;
        identified=true;
        try{ours=buildWarSnapshot(raw,gameTag,{warType:"cwl",warTag,league:{
          season:group.season,day:group.rounds.indexOf(round)+1,
          group:(group.clans||[]).map(c=>({tag:tag(c.tag),name:String(c.name||"").slice(0,80)})),
          rounds:group.rounds.slice(0,7).map(r=>(r.warTags||[]).filter(validTag).map(tag))
        }})}
        catch(e){roundErrors.push(apiDiagnostic(e,"leaguewar"))}
        if(!strategic)break;
      }
      if(ours&&!seen.has(ours.war.war_key)){
        snaps.push(ours);seen.add(ours.war.war_key);
      }
      // If the own match is verified, an earlier inaccessible unrelated
      // match tag does not mean our archive is incomplete.
      if(!identified&&roundErrors.length)notes.push(roundErrors[0]);
      else if(identified&&!ours&&roundErrors.length)
        notes.push(roundErrors[roundErrors.length-1]);
    }
  }
  const leagueStarts=new Set(snaps.filter(x=>x.war.war_type==="cwl")
    .map(x=>x.war.started_at));
  return {snaps:snaps.filter(x=>x.war.war_type==="cwl"||
    !leagueStarts.has(x.war.started_at)),notes,...(strategic?{strategicGroup:group,strategicResults,strategicStartedAt,strategicObservedAt:Date.now()}: {})};
}
async function rollSeasonForAppClan(settings,clanId,league){
 if(!league)return false;
 const rows=await rest(settings,"cwl_cloud_profiles?select=revision,profile_json&clan_id=eq."+
   encodeURIComponent(clanId)+"&limit=1");
 const saved=rows[0];
 if(!saved||!Number.isSafeInteger(saved.revision))return false;
 const draft=buildSeasonRollover(saved.profile_json,league);
 if(!draft.ok){
  if(draft.reason!=="no_prior_matching_season")console.warn("collector_rollover_blocked="+draft.reason);
  return false;
 }
 // Only the already authenticated collector reaches this service-only RPC.
 // The DB validates source clan, current season and saved revision again.
 return await rest(settings,"rpc/cwl_collector_rollover",{
  method:"POST",returnData:true,rows:{p_clan:clanId,p_expected_revision:saved.revision,
   p_old_season:draft.oldSeason,p_group:league,p_next:draft.profile}
 })===true;
}
async function archiveForAppClan(settings,clanId,snapshots,checkedAt,partialError=null){
  const unique=new Map(snapshots.map(s=>[s.war.war_key,s]));
  let warCount=0,attacksCount=0,finalCount=0;
  for(const snapshot of unique.values()){
    const result=await rest(settings,"rpc/cwl_record_api_stat_war",{
      method:"POST",returnData:true,rows:{p_clan:clanId,p_war:snapshot.war,
       p_attacks:snapshot.attacks,p_missed:snapshot.missed}
    });
    if(result==="out_of_scope"||result==="conflicting_attacks"){
      partialError||="war_data_incomplete:"+result;
      continue;
    }
    if(result!=="saved"&&result!=="already_final")throw Error(ERROR.save);
    warCount++;
    if(result==="saved")attacksCount+=snapshot.attacks.length;
    if(snapshot.war.finalized||result==="already_final")finalCount++;
  }
  await saveCollectorHealth(settings,clanId,{
    last_checked_at:checkedAt,
    ...(partialError?{}:{last_success_at:new Date().toISOString()}),
    last_error:partialError,observed_wars:warCount,observed_attacks:attacksCount,
    observed_final_wars:finalCount
  });
  return {warCount,attacksCount,finalCount,partialError};
}
async function markFailure(settings,clanId,checkedAt,code){
  // Preserve last_success_at and prior totals on failures; do not claim data freshness.
  try{
    await saveCollectorHealth(settings,clanId,{
      last_checked_at:checkedAt,last_error:String(code).slice(0,80)
    });
  }catch{/* Best-effort monitoring cannot leak tenant data or block others. */}
}
// Only the verified internal Cron route can request the bounded fast lane.
// It never accepts caller-supplied clan IDs or writes archive/profile rows.
async function runPendingStrategic(settings){
 const enabled=automaticEnabled(Deno.env.get("CWL_STRATEGIC_AUTO_ENABLED"));
 if(!enabled)return response({ok:true,strategicComputed:0});
 const deadline=Date.now()+PER_RUN_BUDGET_MS;
 let runner,pending;
 const finish=async status=>{if(pending?.requestId)await runner.finishManualStrategic({rest,settings,requestId:pending.requestId,status});};
 try{
  runner=await import("./collector-strategic-runner.mjs");
  pending=await runner.claimPendingStrategic({rest,settings,enabled});
  // Preserve the automatic fast lane priority. Manual requests never bump the profile revision.
  if(!pending)pending=await runner.claimManualStrategic({rest,settings,enabled});
  if(!pending)return response({ok:true,strategicComputed:0});
  const context=await runner.loadAutomaticContext({rest,settings,clanId:pending.clanId,clanTag:pending.clanTag,enabled});
  if(!context||context.saved.revision!==pending.revision||context.review.cycle_id!==pending.cycleId){await finish("superseded");return response({ok:true,strategicComputed:0,strategicSkipped:1,strategicReason:"context_changed"});}
  const scan=await retrieveGames(context.clanTag,settings.gameKey,deadline,new Set(),null,true,true);
  const result=await runner.calculateAutomatic({rest,settings,context,scan,deadline,urgentRepairPolicy:urgentRepairPolicy(Deno.env.get("CWL_STRATEGIC_URGENT_REPAIR_MINUTES"))});
  if(!result.ok){await finish("failed");return response({ok:true,strategicComputed:0,strategicSkipped:1,strategicReason:result.reason,strategicPerformance:result.performance});}
  const changed=result.changed&&await runner.publishAutomatic({rest,settings,context,result,deadline,manualRequestId:pending.requestId??null});
  if(!result.changed)await runner.recordUnchangedAutomatic({rest,settings,context,result,deadline});
  // Successful manual publication commits its receipt in the same SQL transaction.
  if(!changed)await finish(result.changed?"failed":"unchanged");
  return response({ok:true,strategicComputed:1,strategicChanged:changed?1:0,strategicPerformance:result.performance,strategicSkipped:result.changed&&!changed?1:0,...(result.changed&&!changed?{strategicReason:"publication_rejected"}:{})});
 }catch{try{await finish("failed")}catch{/* Unconfirmed receipt will expire; never claim success. */}return response({ok:false,error:"strategic_recompute_unavailable"},503)}
}
// Isolated Grind fast lane: authenticated internal Cron only, no CWL work.
// Scheduled only. Read once per linked Clash tag, write through the same
// locked RPC as ordinary collection. Do not touch the full-run heartbeat.
async function collectLiveProgress(settings,groups,deadline){
 const call=(name,rows)=>rest(settings,"rpc/"+name,{method:"POST",rows,returnData:true});
 const scopes=await call("cwl_live_scopes",{});
 const {liveRaidPreview}=await import("./collector-grind-activity-sources.mjs");
 let requests=0,saved=0,errors=0;
 for(const [gameTag,ids] of groups){
  const targets=scopes.filter(s=>s.game_tag===gameTag&&ids.includes(s.clan_id));
  if(!targets.length||requests>=5||deadline-Date.now()<20000)continue;
  const at=new Date().toISOString();
  let raid=null,snap=null;
  if(targets.some(s=>s.raid)&&Deno.env.get("CWL_GRIND_RAID_CAPTURE_ENABLED")!=="false"){
   requests++;
   const r=await activityProbeRead("/clans/"+encodeURIComponent(gameTag)+"/capitalraidseasons?limit=1",settings.gameKey);
   if(r.status===429)break;
   if(r.status===200)raid=liveRaidPreview(gameTag,r.body);
   if(!raid)errors++;
  }
  if(targets.some(s=>s.war)&&requests<5){
   requests++;
   const r=await activityProbeRead("/clans/"+encodeURIComponent(gameTag)+"/currentwar",settings.gameKey);
   if(r.status===429)break;
   try{
    if(r.status===200&&!["league","cwl"].includes(r.body?.type))snap=buildWarSnapshot(r.body,gameTag);
    else if(r.status!==200)errors++;
   }catch{errors++}
  }
  for(const s of targets){
   if(deadline-Date.now()<8000)break;
   try{
    if(s.war&&snap){
     const result=await call("cwl_record_api_stat_war",{p_clan:s.clan_id,p_war:snap.war,p_attacks:snap.attacks,p_missed:snap.missed});
     if(!["saved","already_final"].includes(result))errors++;
    }
    saved+=await call("cwl_cache_live_progress",{p_clan:s.clan_id,p_tag:gameTag,p_raid:raid,p_at:at});
   }catch{errors++}
  }
 }
 return {requests,saved,errors};
}
async function runGrindBattleFastLane(settings){
 // The signed cron lane is opt-in via the administrator-owned DB lease.
 // Explicit false remains an emergency stop; ordinary collector stays unchanged.
 if(Deno.env.get("CWL_GRIND_BATTLE_CAPTURE_ENABLED")==="false"||Deno.env.get("CWL_GRIND_BATTLE_FAST_LANE_ENABLED")==="false")return response({ok:true,grindBattle:{enabled:false}});
 const deadline=Date.now()+PER_RUN_BUDGET_MS;
 try{
  const groups=await loadLinkedClans(settings);
  let grindRoster:Record<string,unknown>={enabled:false};
  if(Deno.env.get("CWL_GRIND_FAST_ROSTER_ENABLED")!=="false"){
   try{
    const scopes=await rest(settings,"rpc/cwl_grind_fast_roster_scopes",{method:"POST",rows:{},returnData:true});
    const {collectFastGrindRoster}=await import("./collector-grind-fast-roster.mjs");
    grindRoster={enabled:true,...await collectFastGrindRoster({scopes,linkedGroups:groups,deadline:Math.min(deadline-60000,Date.now()+35000),
     read:path=>activityProbeRead(path,settings.gameKey),record:rows=>rest(settings,"rpc/cwl_observe_clan_roster_evidence_at",{method:"POST",rows,returnData:true})})};
   }catch{grindRoster={enabled:true,status:"unavailable"}}
  }
  if(grindRoster.rateLimited===true)return response({ok:true,grindRoster,grindBattle:{enabled:true,status:"roster_rate_limited"}});
  const {collectScheduledGrindBattles}=await import("./collector-grind-battle-bridge.mjs");
  const grindBattle=await collectScheduledGrindBattles({enabled:"true",rest,settings,linkedGroups:groups,deadline,fastLane:true,
   read:path=>activityProbeRead(path,settings.gameKey)});
  let live;
  try{live=await collectLiveProgress(settings,groups,deadline)}catch{live={status:"unavailable"}}
  return response({ok:true,grindRoster,grindBattle,live});
 }catch{return response({ok:false,error:"grind_battle_unavailable"},503)}
}
export default {
  fetch:async request=>{
    if(request.method!=="POST")return response({ok:false,error:"method_not_allowed"},405);
    // Two independent fail-closed identities. A request carrying Cron headers
    // can NEVER downgrade to GitHub OIDC, or combine credentials.
    const mode=request.headers.get("x-cwl-collector-mode");
    if(mode!==null&&mode!=="activity-probe")return response({ok:false,error:"invalid_mode"},400);
    let settings;
    if(hasCronHeaders(request)){
      if(mode!==null)return response({ok:false,error:"unauthorized"},401);
      // Reject malformed, stale, future, or mixed-header calls before
      // consulting privileged environment variables or database RPC.
      if(!validCronHeaderShape(request))
        return response({ok:false,error:"unauthorized"},401);
      try{settings=adminSettings()}catch{return response({ok:false,error:ERROR.config},503)}
      if(!await verifyIndependentCron(request,settings))
        return response({ok:false,error:"unauthorized"},401);
      console.info("collector_verified_trigger=internal_cron");
      let body;try{body=await request.json()}catch{return response({ok:false,error:"invalid_body"},400)}
      if(body?.strategicPending===true)return runPendingStrategic(settings);
      if(body?.grindBattlePending===true)return runGrindBattleFastLane(settings);
    }else{
      // GitHub's short-lived JWT is verified against its real issuer's JWKS
      // and exact immutable workflow/repository identity (unchanged).
      const match=/^Bearer ([-_a-zA-Z0-9.]+)$/.exec(request.headers.get("authorization")||"");
      if(!match||!await verifyCollectorIdentity(match[1],{requiredEvent:mode==="activity-probe"?"workflow_dispatch":null}))
        return response({ok:false,error:"unauthorized"},401);
      try{settings=adminSettings()}catch{return response({ok:false,error:ERROR.config},503)}
    }
    const started=Date.now(),deadline=started+PER_RUN_BUDGET_MS;
    let groups;
    try{groups=await loadLinkedClans(settings)}
    catch{return response({ok:false,error:ERROR.save},503)}
    if(mode==="activity-probe"){
      if(!groups.length)return response({ok:false,error:"no_linked_clan"},409);
      try{
        const result=await probeActivityApi(groups[0][0],path=>activityProbeRead(path,settings.gameKey));
        return response({ok:true,...result});
      }catch{return response({ok:false,error:"activity_probe_failed"},503)}
    }
    const count=Math.max(1,Math.ceil(groups.length/MAX_CLANS_PER_RUN));
    const part=Math.floor(started/7200000)%count;
    const selected=groups.slice(part*MAX_CLANS_PER_RUN,(part+1)*MAX_CLANS_PER_RUN);
    let processed=0,errors=0,observedWars=0,observedAttacks=0,completed=0;
    let tenureObservedProfiles=0,tenureSkippedProfiles=0,tenureWriteErrors=0;
    let seasonRollovers=0,seasonRolloverErrors=0,strategicComputed=0,strategicChanged=0,strategicSkipped=0;
    const strategicPerformance={historyMs:0,projectionMs:0,candidateMs:0,calls:0,hits:0,solves:0,solverMs:0};
    const strategicEnabled=automaticEnabled(Deno.env.get("CWL_STRATEGIC_AUTO_ENABLED"));
    const rosterFailureClasses={};
    for(const [gameTag,clanIds] of selected){
      if(Date.now()>deadline-15000){errors++;break}
      const checkedAt=new Date().toISOString();
      // A full roster is independent of wars. A missed / partial API response
      // never becomes an absence observation or retroactive membership credit.
      let observedDetails=null,rosterError="time_budget_exceeded",rosterReadStarted=null;
      if(Date.now()<deadline-15000){
        try{
          rosterReadStarted=new Date().toISOString();
          observedDetails=rosterEvidence(await game(
            "/clans/"+encodeURIComponent(gameTag)+"/members?limit=50",
            settings.gameKey));
        }catch(e){rosterError=rosterDiagnostic(e)}
      }
      if(!observedDetails){
        tenureSkippedProfiles+=clanIds.length;
        rosterFailureClasses[rosterError]=(rosterFailureClasses[rosterError]||0)+clanIds.length;
      }
      let scan,strategicRunner=null;
      const strategicContexts=new Map();
      if(strategicEnabled&&Date.now()<deadline-50000){
        try{strategicRunner=await import("./collector-strategic-runner.mjs")}catch{strategicSkipped++}
        if(strategicRunner)for(const id of clanIds){
          if(Date.now()>deadline-50000)break;
          try{const c=await strategicRunner.loadAutomaticContext({rest,settings,clanId:id,clanTag:gameTag,enabled:strategicEnabled});if(c)strategicContexts.set(id,c)}
          catch{strategicSkipped++}
        }
      }
      const capturedKeys=await loadFullyCapturedLeagueKeys(settings,clanIds);
      try{scan=await retrieveGames(gameTag,settings.gameKey,deadline,capturedKeys,async league=>{
        // Handle a verified new group before potentially slow individual war
        // details. No final-war inference; the prior profile is archived as-is.
        for(const id of clanIds){
          if(Date.now()>deadline-15000){seasonRolloverErrors++;continue}
          try{if(await rollSeasonForAppClan(settings,id,league))seasonRollovers++}
          catch{seasonRolloverErrors++;console.warn("collector_rollover_failed")}
        }
      },strategicContexts.size>0)}
      catch{scan={snaps:[],notes:[ERROR.api]}}
      for(const id of clanIds){
        try{
          const result=await archiveForAppClan(settings,id,scan.snaps,checkedAt,
            scan.notes[0]||null);
          observedWars+=result.warCount;observedAttacks+=result.attacksCount;
          completed+=result.finalCount;processed++;
          if(result.partialError)errors++;
          if(observedDetails){
            try{
              await rest(settings,"rpc/cwl_observe_clan_roster_evidence_at",{
                method:"POST",rows:{p_clan:id,p_clash_tag:gameTag,p_members:observedDetails,p_read_started:rosterReadStarted,p_fast:false}
              });
              tenureObservedProfiles++;
            }catch{tenureWriteErrors++}
          }
        }catch(e){
          errors++;
          await markFailure(settings,id,checkedAt,
            e?.message==="time_budget_exceeded"?"time_budget_exceeded":
              e?.message===ERROR.save?ERROR.save:ERROR.api);
        }
      }
      // Optional strategic publication, after the normal collection writes.
      // No profile updates, no new schedule, no client-controlled grants.
      for(const [id,context] of strategicContexts){
        try{
          const current=await strategicRunner.loadAutomaticContext({rest,settings,clanId:id,clanTag:gameTag,enabled:strategicEnabled});
          if(!current||current.saved.revision!==context.saved.revision||current.review.cycle_id!==context.review.cycle_id){strategicSkipped++;continue}
          const result=await strategicRunner.calculateAutomatic({rest,settings,context:current,scan,deadline,urgentRepairPolicy:urgentRepairPolicy(Deno.env.get("CWL_STRATEGIC_URGENT_REPAIR_MINUTES"))});
          for(const key of Object.keys(strategicPerformance))strategicPerformance[key]+=result.performance?.[key]??0;
          if(result.ok){strategicComputed++;if(result.changed){if(await strategicRunner.publishAutomatic({rest,settings,context:current,result,deadline}))strategicChanged++;else strategicSkipped++}else await strategicRunner.recordUnchangedAutomatic({rest,settings,context:current,result,deadline})}else strategicSkipped++;
        }catch{strategicSkipped++}
      }
    }
    // Optional Grind capture only after ordinary CWL, roster and strategic work.
    // DB admin opt-in defaults off. Explicit env false remains an emergency stop.
    let grindRaid:Record<string,unknown>={enabled:false};
    if(Deno.env.get("CWL_GRIND_RAID_CAPTURE_ENABLED")!=="false"&&deadline-Date.now()>=35000){
      try{
        const capability=await rest(settings,"rpc/cwl_grind_raid_collector_status",{method:"POST",rows:{},returnData:true});
        const {runCampaignRaidCapture}=await import("./collector-grind-raid-runner.mjs");
        grindRaid=await runCampaignRaidCapture({
          enabled:capability?.enabled===true?"true":"false",linkedGroups:selected,deadline,
          loadScopes:()=>rest(settings,"rpc/cwl_grind_raid_capture_scopes",{method:"POST",rows:{},returnData:true}),
          read:path=>activityProbeRead(path,settings.gameKey),
          record:rows=>rest(settings,"rpc/cwl_record_grind_raid_campaign_evidence",{method:"POST",rows,returnData:true})
        });
      }catch{grindRaid={enabled:false,status:"unavailable"}}
    }
    // Experimental Battlelog capture is opt-in in BOTH environment and DB.
    // Always after ordinary collection and Raid. A failure is isolated.
    let grindBattle:Record<string,unknown>={enabled:false};
    if(Deno.env.get("CWL_GRIND_BATTLE_CAPTURE_ENABLED")==="true"&&Deno.env.get("CWL_GRIND_BATTLE_FAST_LANE_ENABLED")!=="true"){
      try{
        const {collectScheduledGrindBattles}=await import("./collector-grind-battle-bridge.mjs");
        grindBattle=await collectScheduledGrindBattles({
          enabled:"true",rest,settings,linkedGroups:selected,deadline,
          read:path=>activityProbeRead(path,settings.gameKey)
        });
      }catch{grindBattle={enabled:true,status:"unavailable"}}
    }
    // No tags, player identities, API keys or raw war data in logs/response.
    return response({
      ok:errors===0&&tenureWriteErrors===0&&tenureSkippedProfiles===0&&seasonRolloverErrors===0,
      tenantProfiles:processed,failedProfiles:errors,
      observedWars,observedAttacks,observedEndedWars:completed,
      tenureObservedProfiles,tenureSkippedProfiles,tenureWriteErrors,
      rosterFailureClasses,seasonRollovers,seasonRolloverErrors,strategicComputed,strategicChanged,strategicSkipped,strategicPerformance,
      grindRaid,grindBattle,moreBatches:count>1,scheduledBatch:part+1,batches:count
    },errors||tenureWriteErrors||tenureSkippedProfiles||seasonRolloverErrors?503:200);
  }
};
