// Isolated bounded Battlelog runner. No live collector or database calls.
// Scope, cursor and callbacks are server-owned, never from browser input.
import {battleObservationBatch} from "./collector-grind-battle-evidence.mjs";
const tag=x=>typeof x==="string"&&/^#[0289PYLQGRJCUV]{3,15}$/.test(x);
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
const iso=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const modes=new Set(["RANKED","HOME_VILLAGE","LEGEND"]);
const bounded=(x,limit)=>Number.isInteger(x)&&x>=0&&x<=limit;
const key=(a,b)=>a+"|"+b;
const diagnosticFields=["windowRawEntries","windowAttackEntries","windowDefenseEntries","windowOtherEntries","windowRejectedAttacks","windowNormalizedVariants"];
function validScope(s){
 return uuid(s?.clan_id)&&tag(s.source_clash_tag)&&tag(s.player_tag)&&iso(s.start)&&iso(s.end)&&s.start<s.end&&
 Array.isArray(s.modes)&&s.modes.length>=1&&s.modes.length<=3&&new Set(s.modes).size===s.modes.length&&s.modes.every(m=>modes.has(m));
}
function rotated(keys,cursor){
 if(!cursor)return keys;
 const pos=keys.findIndex(x=>x>cursor);
 return pos<0?keys:keys.slice(pos).concat(keys.slice(0,pos));
}
// One verified profile and one battlelog GET per player. Multiple authorized
// tenant scopes can reuse those reads but never each other's observations.
// Cursor advances on an attempted player, including a failed fetch. Persist
// cursor atomically at the caller before using it in a later scheduled run.
export async function collectBattleEvidence({enabled,linkedGroups,scopes,cursor=null,read,record,deadline,now=Date.now,maxRequests=12,maxWrites=12,profileCounter=null}){
 if(enabled!=="true")return {enabled:false};
 if(!Array.isArray(linkedGroups)||linkedGroups.length>5000||!Array.isArray(scopes)||scopes.length>10000||
  scopes.some(s=>!validScope(s))||(cursor!==null&&!tag(cursor))||typeof read!=="function"||typeof record!=="function"||(profileCounter!==null&&typeof profileCounter!=="function")||
  !Number.isFinite(deadline)||typeof now!=="function"||!bounded(maxRequests,12)||!bounded(maxWrites,12))
  throw Error("invalid_battle_capture_context");
 const linked=new Map();
 for(const group of linkedGroups){
  if(!Array.isArray(group)||group.length!==2||!tag(group[0])||!Array.isArray(group[1])||group[1].length>5000||group[1].some(x=>!uuid(x)))throw Error("invalid_battle_linkage");
  for(const id of group[1]){
   if(linked.has(id)&&linked.get(id)!==group[0])throw Error("ambiguous_battle_linkage");
   linked.set(id,group[0]);
  }
 }
 const players=new Map();
 for(const s of scopes){
  if(linked.get(s.clan_id)!==s.source_clash_tag)continue;
  if(!players.has(s.player_tag))players.set(s.player_tag,new Map());
  const byClan=players.get(s.player_tag),k=key(s.clan_id,s.source_clash_tag);
  if(!byClan.has(k))byClan.set(k,[]);
  byClan.get(k).push(s);
 }
 const ordered=rotated([...players.keys()].sort(),cursor);
 const report={enabled:true,requests:0,writes:0,attemptedPlayers:0,successfulScopes:0,readFailures:0,writeFailures:0,
  identityMismatches:0,emptyScopes:0,skippedScopes:0,gamesPolls:0,gamesFailures:0,...Object.fromEntries(diagnosticFields.map(k=>[k,0])),rateLimited:false,nextCursor:cursor};
 for(const player of ordered){
  if(report.requests+2>maxRequests||report.writes>=maxWrites||deadline-now()<30000)break;
  const byClan=players.get(player);
  // Never start a profile read unless both GETs fit the request ceiling.
  report.attemptedPlayers++;report.nextCursor=player;
  const path="/players/"+encodeURIComponent(player);
  let profile;report.requests++;
  try{profile=await read(path)}catch{report.readFailures++;continue}
  if(profile?.status===429){report.rateLimited=true;break}
  if(profile?.status!==200){report.readFailures++;continue}
  if(profile.body?.tag!==player||!tag(profile.body?.clan?.tag)){report.identityMismatches++;continue}
  const currentTag=profile.body.clan.tag;
  const matching=[...byClan.values()].filter(list=>list[0].source_clash_tag===currentTag);
  if(!matching.length){report.identityMismatches++;continue}
  const sample=profileCounter?.(player,profile.body,new Date(now()).toISOString())??null;
  let batch=null,stop=false;
  if(deadline-now()>=18000){
   let battles;const readStarted=new Date(now()).toISOString();report.requests++;
   try{battles=await read(path+"/battlelog")}catch{}
   if(battles?.status===429){report.rateLimited=true;stop=true}
   else if(battles?.status!==200)report.readFailures++;
   else{
    const candidate=battleObservationBatch(player,profile.body.tag,battles.body,new Date(now()).toISOString(),matching.flat());
    if(candidate.issues.length)report.readFailures++;else{for(const field of diagnosticFields)report[field]+=candidate.windowCounts[field];batch={...candidate,pollMeta:{...candidate.pollMeta,readStarted}};}
   }
  }else stop=true;
  if(!batch&&!sample){if(stop)break;continue}
  const pollQuality=batch?(batch.rejected>0?"partial":"clean"):null;
  for(const list of matching){
   if(report.writes>=maxWrites||deadline-now()<10000){report.skippedScopes++;continue}
   // Send all window candidates to the guarded writer. It can see retained
   // variants from earlier polls and keep a later cross-mode correction.
   const rows=batch?batch.observations.filter(r=>list.some(s=>r.timestamp>=s.start&&r.timestamp<s.end)):null;
   report.writes++;
   try{
    const result=await record({p_clan:list[0].clan_id,p_tag:currentTag,p_player:player,p_rows:rows,p_poll_quality:pollQuality,...(batch?{p_poll_meta:batch.pollMeta}:{}),...(sample?{p_games_at:sample.observedAt,p_games_value:sample.value}:{})});
    if(result?.skipped){report.skippedScopes++;continue}
    if(sample){if(["baseline","increase","unchanged","new_visit","gap","reset","boundary","duplicate_or_old"].includes(result?.games?.status))report.gamesPolls++;else report.gamesFailures++;}
    if(!batch)continue;
    const filtered=result?.filtered??0;
    if(!Number.isSafeInteger(filtered)||filtered<0||!Number.isSafeInteger(result?.inserted)||!Number.isSafeInteger(result?.duplicates)||result.inserted<0||result.duplicates<0||
       result.inserted+result.duplicates+filtered!==rows.length){report.writeFailures++;continue}
    if(result.inserted+result.duplicates===0)report.emptyScopes++;
    else report.successfulScopes++;
   }catch{report.writeFailures++;if(sample)report.gamesFailures++}
  }
  if(stop)break;
 }
 return report;
}

// Lease-backed orchestration, still isolated. Only aggregate diagnostics are
// returned; token, cursor and player tags must not enter collector logs.
// The future live caller must provide time-bounded I/O and independently
// authorized scope/record callbacks.
export async function runCampaignBattleCapture({enabled,linkedGroups,claim,finish,loadScopes,read,record,deadline,now=Date.now,maxRequests=12,maxWrites=12,parallelism=1,profileCounter=null}){
 if(enabled!=="true")return {enabled:false};
 if(typeof claim!=="function"||typeof finish!=="function"||typeof loadScopes!=="function"||
  !Number.isFinite(deadline)||typeof now!=="function")throw Error("invalid_rotation_context");
 if(deadline-now()<35000)return {enabled:true,status:"budget"};
 let lease;
 try{lease=await claim()}catch{return {enabled:true,status:"claim_unavailable"}}
 if(lease?.claimed===false)return {enabled:true,status:"not_claimed"};
 if(lease?.claimed!==true||!uuid(lease.token)||!(lease.cursor===null||tag(lease.cursor))||
  typeof lease.expires!=="string"||!Number.isFinite(Date.parse(lease.expires)))return {enabled:true,status:"claim_unavailable"};
 let report={enabled:true,status:"scope_unavailable"},next=null;
 try{
  const until=Math.min(deadline,Date.parse(lease.expires)-5000);
  if(until-now()<47000)report={enabled:true,status:"budget"};
  else{
   const scopes=await loadScopes(lease.token);
   const capture=parallelism>1?collectBattleEvidenceFast:collectBattleEvidence;
   const result=await capture({enabled,linkedGroups,scopes,cursor:lease.cursor,read,record:rows=>record(rows,lease.token),deadline:until-12000,now,maxRequests,maxWrites,parallelism,profileCounter});
   const {nextCursor,...safe}=result;
   next=result.attemptedPlayers>0||result.oversizedPlayers>0?nextCursor:null;
   report={...safe,status:"checked"};
  }
 }catch{report={enabled:true,status:"scope_unavailable"}}
 let saved=false;
 try{saved=await finish(lease.token,next)===true}catch{}
 // A stale/expired lease may have permitted idempotent evidence writes, but
 // its cursor was not committed. The next run safely repeats observations.
 return {...report,cursorSaved:saved};
}

 // Fast lane: each wave reserves its full read and write capacity BEFORE any
 // I/O. Only already started requests can overlap a provider 429. The
 // sequential runner still validates identity, scopes and every stored row.
 export async function collectBattleEvidenceFast({enabled,linkedGroups,scopes,cursor=null,read,record,deadline,now=Date.now,maxRequests=48,maxWrites=48,parallelism=4,profileCounter=null}){
  if(enabled!=="true")return {enabled:false};
  if(!Array.isArray(linkedGroups)||!Array.isArray(scopes)||scopes.length>10000||scopes.some(s=>!validScope(s))||
   (cursor!==null&&!tag(cursor))||!bounded(maxRequests,48)||!bounded(maxWrites,48)||
   !Number.isInteger(parallelism)||parallelism<1||parallelism>4||!Number.isFinite(deadline)||typeof now!=="function"||
   typeof read!=="function"||typeof record!=="function"||(profileCounter!==null&&typeof profileCounter!=="function"))throw Error("invalid_fast_battle_context");
  const linked=new Map();
  for(const g of linkedGroups){
   if(!Array.isArray(g)||g.length!==2||!tag(g[0])||!Array.isArray(g[1])||g[1].some(id=>!uuid(id)))throw Error("invalid_battle_linkage");
   for(const id of g[1]){
    if(linked.has(id)&&linked.get(id)!==g[0])throw Error("ambiguous_battle_linkage");
    linked.set(id,g[0]);
   }
  }
  const players=new Map();
  for(const s of scopes){
   if(linked.get(s.clan_id)!==s.source_clash_tag)continue;
   if(!players.has(s.player_tag))players.set(s.player_tag,[]);
   players.get(s.player_tag).push(s);
  }
  const ordered=rotated([...players.keys()].sort(),cursor);
  const fields=["requests","writes","attemptedPlayers","successfulScopes","readFailures","writeFailures","identityMismatches","emptyScopes","skippedScopes","gamesPolls","gamesFailures",...diagnosticFields];
  const report={enabled:true,...Object.fromEntries(fields.map(k=>[k,0])),rateLimited:false,nextCursor:cursor,eligiblePlayers:ordered.length,oversizedPlayers:0};
  let offset=0,halt=false;
  const guardedRead=async path=>{
   if(halt)return {status:429};
   const result=await read(path);
   if(result?.status===429)halt=true;
   return result;
  };
  while(offset<ordered.length&&!halt&&deadline-now()>=30000){
   const wave=[];let reservedWrites=0;
   while(offset<ordered.length&&wave.length<parallelism&&report.requests+2*(wave.length+1)<=maxRequests){
    const player=ordered[offset],list=players.get(player);
    // One account may be linked to several independent tenant profiles.
    const counts=new Map();
    for(const s of list){
     if(!counts.has(s.source_clash_tag))counts.set(s.source_clash_tag,new Set());
     counts.get(s.source_clash_tag).add(s.clan_id);
    }
    const writes=Math.max(...[...counts.values()].map(x=>x.size));
    // Do not silently drop a tenant and claim a successful full poll.
    if(writes>12||writes>maxWrites){if(wave.length)break;report.oversizedPlayers++;report.nextCursor=player;offset++;continue}
    if(report.writes+reservedWrites+writes>maxWrites)break;
    wave.push({player,list,writes});reservedWrites+=writes;offset++;
   }
   if(!wave.length)break;
   const results=await Promise.all(wave.map(({list,writes})=>collectBattleEvidence({
    enabled,linkedGroups,scopes:list,cursor:null,read:guardedRead,record,deadline,now,maxRequests:2,maxWrites:writes,profileCounter
   })));
   for(let i=0;i<results.length;i++){
    const result=results[i];
    for(const field of fields)report[field]+=result[field];
    if(result.attemptedPlayers>0)report.nextCursor=wave[i].player;
    if(result.rateLimited)halt=true;
   }
  }
  report.rateLimited=halt;return report;
 }
