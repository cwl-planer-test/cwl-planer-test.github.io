// Optional phase of the existing authenticated collector. All linked opted-in
// tenants are eligible; current owner binding is verified. Publish only the separate derived snapshot,
// never the approved profile or pending human proposals.
import "../../../cwl-planning-core.js";
import {projectStrategicGroup} from "../coc-cwl-status/strategic-projection.mjs";
import {automaticScope,buildAutomaticStrategicCandidate} from "./collector-strategic-cycle.mjs";
import {selectVerifiedStrategicHistory} from "./collector-strategic-history.mjs";
import {selectStrategicCwlScope} from "../../../cwl-strategic-history-adapter.mjs";
import {createStrategicSolverMemo} from "./collector-strategic-solver-memo.mjs";
const solverMemo=createStrategicSolverMemo();
export async function loadAutomaticContext({rest,settings,clanId,clanTag,enabled}){
 if(enabled!==true)return null;
 const [clans,saved,review]=await Promise.all([
  rest(settings,"cwl_clans?select=id,clash_tag,owner_user_id&id=eq."+encodeURIComponent(clanId)+"&limit=1"),
  rest(settings,"cwl_cloud_profiles?select=revision,profile_json&clan_id=eq."+encodeURIComponent(clanId)+"&limit=1"),
  rest(settings,"cwl_plan_review_state?select=cycle_id,season,locked&clan_id=eq."+encodeURIComponent(clanId)+"&limit=1")
 ]);
 const c=clans[0],p=saved[0],r=review[0];
 if(!c||c.id!==clanId||c.clash_tag!==clanTag||p?.profile_json?.config?.strategicAuto!==true||!r?.cycle_id)return null;
 const [membership]=await rest(settings,"cwl_clan_memberships?select=clan_id,user_id,role&clan_id=eq."+encodeURIComponent(clanId)+"&user_id=eq."+encodeURIComponent(c.owner_user_id)+"&limit=1");
 if(!automaticScope({enabled,clanId,clanTag,clan:c,ownerMembership:membership,saved:p,review:r}))return null;
 const rows=await rest(settings,"cwl_strategic_assignments?select=base_revision,cycle_id,snapshot&clan_id=eq."+encodeURIComponent(clanId)+"&limit=1");
 const last=rows[0];
 return {saved:{...p,automatic_revision:last?.base_revision??null,previous_published_cycle:last?.cycle_id??null,previous_published_snapshot:last?.cycle_id===r.cycle_id&&last.snapshot?.clanId===clanId&&last.snapshot?.clanTag===clanTag&&last.snapshot?.season===r.season?last.snapshot:null,automatic_snapshot:last?.cycle_id===r.cycle_id&&last.snapshot?.ruleKey===globalThis.CWLPlanningCore.strategicRuleKey(p.profile_json)?last.snapshot:null},review:r,clanId,clanTag,ownerId:c.owner_user_id};
}
async function readAll(rest,settings,table,query,max){
 const rows=[];
 for(let offset=0;offset<max;offset+=500){
  const page=await rest(settings,table+"?"+query+"&limit=500&offset="+offset);
  if(!Array.isArray(page))throw Error("invalid_page");
  rows.push(...page);if(page.length<500)return rows;
 }
 throw Error("history_limit"); // never silently truncate
}
// Shared bounded, independently scoped read path. Shadow callers may use
// it only after confirming the owner's source-clan memberships.
export async function readStrategicArchives({rest,settings,clanId,clanTag}){
 const scope="clan_id=eq."+encodeURIComponent(clanId);
 const groups=await readAll(rest,settings,"cwl_group_archives",scope+"&clan_tag=eq."+encodeURIComponent(clanTag)+"&select=clan_id,season,clan_tag,group_json,updated_at&order=season.desc",500);
 if(groups.some(g=>g.clan_id!==clanId||g.clan_tag!==clanTag))throw Error("history_scope");
 return groups;
}
export async function readVerifiedAutomaticHistory({rest,settings,clanId,clanTag,groups,asOf,activeSeason,completedSeason,deadline}){
 if(Date.now()>deadline-20000)return {ok:false,reason:"budget"};
 const scope="clan_id=eq."+encodeURIComponent(clanId);
 const cutoff=encodeURIComponent(new Date(asOf-30*86400000).toISOString());
 // The eventual adapter allows only exact war keys. Include a small
 // month-boundary buffer for timestamps and import reconciliation.
 const cwlCutoff=encodeURIComponent(new Date(Date.parse((completedSeason||activeSeason)+"-01T00:00:00Z")-3*86400000).toISOString());
 // Only this one app tenant. Legacy null-origin CWL rows require an
 // exact finished group/own-lineup witness; wrong non-null origin stays out.
 const allWars=await readAll(rest,settings,"cwl_stat_wars",scope+"&select=clan_id,war_key,war_type,started_at,source,source_clash_tag,updated_at,finalized,missed_log_complete,team_size,opponent_tag,roster_tags&finalized=eq.true&or=(and(war_type.eq.normal,started_at.gte."+cutoff+"),and(war_type.eq.cwl,started_at.gte."+cwlCutoff+"))&order=war_key.asc",500);
 if(allWars.some(w=>w.clan_id!==clanId))throw Error("history_scope");
 const wars=allWars.filter(w=>w.source_clash_tag===clanTag||w.source_clash_tag==null&&w.war_type==="cwl");
 // Normal CW keys include the fractional-second separator in the official UTC timestamp.
 // Keep the bounded allowlist; quoted PostgREST values still reject delimiters/quotes.
 const keys=wars.map(w=>w.war_key);
 if(keys.some(k=>typeof k!=="string"||!/^[A-Za-z0-9:#_.-]{1,100}$/.test(k)))return {ok:false,reason:"history_key"};
 const attacks=[],missedEvents=[];
 for(let i=0;i<keys.length;i+=20){
  if(Date.now()>deadline-15000)return {ok:false,reason:"budget"};
  const f=scope+"&war_key=in.("+keys.slice(i,i+20).map(k=>encodeURIComponent('"'+k+'"')).join(",")+")";
  const [a,m]=await Promise.all([
   readAll(rest,settings,"cwl_stat_attacks",f+"&select=clan_id,war_key,attacker_tag,attack_order,attacker_th,defender_tag,defender_th,stars,destruction,created_at&order=war_key.asc,attacker_tag.asc,attack_order.asc",4000),
   readAll(rest,settings,"cwl_stat_missed",f+"&select=clan_id,war_key,player_tag,missed_count,created_at&order=war_key.asc,player_tag.asc",2000)
  ]);attacks.push(...a);missedEvents.push(...m);
 }
 const legacy=wars.some(w=>w.source_clash_tag==null&&w.source==="api");
 const seasons=[...new Set([completedSeason,activeSeason])].filter(Boolean);
 let lineups=[];
 if(legacy&&seasons.length){
  if(Date.now()>=deadline-20000)return {ok:false,reason:"budget"};
  const filter=scope+"&season=in.("+seasons.join(",")+")";
  lineups=await readAll(rest,settings,"cwl_own_lineup_archives",filter+"&select=clan_id,season,day,war_tag,state,team_size,lineup_json,updated_at&order=season.asc,day.asc",500);
 }
 return {ok:true,historyRows:selectVerifiedStrategicHistory({clanId,clanTag,wars,attacks,missedEvents,groups,lineups,asOf})};
}
export async function calculateAutomatic({rest,settings,context,scan,deadline,urgentRepairPolicy=null}){
 if(Date.now()>deadline-35000||!scan.strategicGroup||!(scan.strategicResults instanceof Map))return {ok:false,reason:"budget_or_group"};
 const {clanId,clanTag}=context;
 if(!Number.isFinite(scan.strategicObservedAt))return {ok:false,reason:"history_cutoff"};
 const asOf=scan.strategicObservedAt,activeSeason=context.review?.season??new Date(asOf).toISOString().slice(0,7);
 const started=Date.now();
 const groups=await readStrategicArchives({rest,settings,clanId,clanTag});
 const initialScope=selectStrategicCwlScope({groups,clanId,clanTag,asOf,activeSeason});
 const read=await readVerifiedAutomaticHistory({rest,settings,clanId,clanTag,groups,asOf,activeSeason,completedSeason:initialScope.completedSeason,deadline});
 if(!read.ok)return read;
 const {historyRows}=read;
 const now=Date.now(),historyMs=Math.max(0,now-started);
 const projection=projectStrategicGroup({group:scan.strategicGroup,results:scan.strategicResults,clanTag,season:context.review.season,observedAt:scan.strategicObservedAt,readStartedAt:scan.strategicStartedAt});
 const cwlScope=selectStrategicCwlScope({groups,clanId,clanTag,asOf,activeSeason,liveRounds:(projection.group?.wars||[]).filter(w=>Array.isArray(w.ownRoster))});
 const core=globalThis.CWLPlanningCore;
 // All fresh evidence and authorization reads above remain mandatory.
 const memo=solverMemo.wrap(core,[clanId,clanTag,context.ownerId,context.review.cycle_id,context.review.locked,context.saved.revision],{warm:!!context.ownerId});
 const candidateStarted=Date.now();
 const result=buildAutomaticStrategicCandidate({...context,projection,historyRows:{...historyRows,cwlScope},liveSnapshots:scan.snaps,core,solve:memo.plan,now,urgentRepairPolicy});
 // This evidence timestamp is only eligible for recording after a successful
 // same-scope candidate, never after a skipped/failed/shadow calculation.
 const unchangedObservation=result.ok===true&&result.changed===false&&!result.shadowOnly?{observedAt:asOf,validUntil:projection.quality?.validUntil}:null;
 return {...result,unchangedObservation,performance:{historyMs,projectionMs:Math.max(0,candidateStarted-now),candidateMs:Math.max(0,Date.now()-candidateStarted),...memo.metrics}};
}

export async function publishAutomatic({rest,settings,context,result,deadline,manualRequestId=null}){
 if(result.shadowOnly===true||!result.ok||!result.changed||!Number.isFinite(result.validUntil)||Date.now()>=result.validUntil||Date.now()>deadline-12000)return false;
 if(manualRequestId!==null&&(typeof manualRequestId!=="string"||!manualRequestId))return false;
 const data=await rest(settings,manualRequestId?"rpc/cwl_publish_manual_strategic_assignment":"rpc/cwl_publish_strategic_assignment",{method:"POST",rows:{
  ...(manualRequestId?{p_request:manualRequestId}:{}),
  p_clan:context.clanId,p_owner:context.ownerId,p_tag:context.clanTag,p_cycle:result.expectedCycle,
  p_revision:result.expectedRevision,p_valid_until:new Date(result.validUntil).toISOString(),
  p_snapshot:result.publicationReference?{...result.next,_repairReference:result.publicationReference}:result.next
 },returnData:true});
 return data===true;
}

export async function claimPendingStrategic({rest,settings,enabled}){
 if(enabled!==true)return null;
 return await rest(settings,"rpc/cwl_claim_strategic_recompute_appwide",{method:"POST",rows:{},returnData:true});
}


// Manual jobs use the same validated collector, never an externally
// callable privileged computation endpoint. Deploy only after SQL UAT.
export async function claimManualStrategic({rest,settings,enabled}){
 if(enabled!==true)return null;
 return await rest(settings,"rpc/cwl_claim_manual_strategic_recompute",{method:"POST",rows:{},returnData:true});
}
export async function finishManualStrategic({rest,settings,requestId,status}){
 if(typeof requestId!=="string"||!["unchanged","failed","superseded"].includes(status))return false;
 return await rest(settings,"rpc/cwl_finish_manual_strategic_recompute",{method:"POST",rows:{p_request:requestId,p_status:status},returnData:true})===true;
}

// Best-effort telemetry. A missing timestamp RPC during rollout does not
// break the established manual receipt or normal collector.
export async function recordUnchangedAutomatic({rest,settings,context,result,deadline}){
 const evidence=result?.unchangedObservation,previous=context?.saved?.automatic_snapshot?.observedAt;
 if(result?.ok!==true||result.changed!==false||result.shadowOnly||!Number.isFinite(previous)||!Number.isFinite(evidence?.observedAt)||!Number.isFinite(evidence?.validUntil)||evidence.observedAt<=previous||Date.now()>=evidence.validUntil||Date.now()>deadline-12000)return false;
 try{return await rest(settings,"rpc/cwl_record_strategic_unchanged",{method:"POST",rows:{
  p_clan:context.clanId,p_owner:context.ownerId,p_tag:context.clanTag,p_cycle:context.review.cycle_id,p_revision:context.saved.revision,
  p_expected_observed_at:new Date(previous).toISOString(),p_observed_at:new Date(evidence.observedAt).toISOString(),p_valid_until:new Date(evidence.validUntil).toISOString()
 },returnData:true})===true}catch{return false}
}
