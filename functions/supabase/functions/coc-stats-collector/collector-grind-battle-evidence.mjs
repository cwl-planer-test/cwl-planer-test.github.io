// #351: isolated reference for account-wide rolling battlelog evidence.
// No API calls, no persistence, no campaign criterion activation.
import {normalizeBattleLog,parseBattleTime} from "./collector-grind-battle-normalizer.mjs";
const tag=x=>typeof x==="string"&&/^#[0289PYLQGRJCUV]{3,15}$/.test(x);
const iso=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const validWindow=w=>iso(w?.start)&&iso(w?.end)&&w.start<w.end;
const modes=new Set(["RANKED","HOME_VILLAGE","LEGEND"]);
const eventKey=r=>[r.playerTag,r.timestamp].join("|");
const variantKey=r=>JSON.stringify([r.playerTag,r.timestamp,r.mode,r.stars,r.destruction,r.opponentTag]);
const validRow=r=>tag(r?.playerTag)&&iso(r.timestamp)&&modes.has(r.mode)&&Number.isInteger(r.stars)&&r.stars>=0&&r.stars<=3&&
 typeof r.destruction==="number"&&Number.isFinite(r.destruction)&&r.destruction>=0&&r.destruction<=100&&(r.opponentTag===null||tag(r.opponentTag));

// A trusted caller must verify profile identity and the requested route.
// Keep each independently valid variant even if the same response conflicts:
// the persistence layer must never forget conflicting evidence across polls.
export function battleObservationBatch(playerTag,verifiedProfileTag,payload,observedAt,windows=[]){
 if(!tag(playerTag)||playerTag!==verifiedProfileTag||!iso(observedAt))throw Error("unverified_battle_context");
 const items=Array.isArray(payload)?payload:Array.isArray(payload?.items)?payload.items:null;
 if(!items||items.length>200)return {observations:[],rejected:0,defenses:0,issues:[items?"battle_batch_too_large":"missing_battle_list"],coverage:"unknown"};
 const distinct=new Map();let rejected=0,defenses=0;
 // Diagnostic counts only, once per raw entry across the union of authorized windows.
 // Do not change normalization, storage, qualification or coverage decisions.
 const windowCounts={windowRawEntries:0,windowAttackEntries:0,windowDefenseEntries:0,windowOtherEntries:0,windowRejectedAttacks:0,windowNormalizedVariants:0};
 const within=at=>!!at&&at<=observedAt&&windows.some(w=>at>=w.start&&at<w.end);
 let oldestAt=null,newestAt=null,timedCount=0;
 for(const item of items){
  const at=parseBattleTime(item?.battleTimestamp);
  if(at&&at<=observedAt){timedCount++;if(oldestAt===null||at<oldestAt)oldestAt=at;if(newestAt===null||at>newestAt)newestAt=at;}
  const n=normalizeBattleLog(playerTag,[item]);rejected+=n.rejected;defenses+=n.defenses;
  if(within(at)){windowCounts.windowRawEntries++;if(item?.attack===true){windowCounts.windowAttackEntries++;if(n.rejected>0)windowCounts.windowRejectedAttacks++;}else if(item?.attack===false)windowCounts.windowDefenseEntries++;else windowCounts.windowOtherEntries++;}
  for(const r of n.records){
   if(r.timestamp>observedAt){rejected++;continue}
   const row={playerTag:r.playerTag,timestamp:r.timestamp,mode:r.mode,stars:r.stars,destruction:r.destruction,opponentTag:r.opponentTag};
   distinct.set(variantKey(row),row);
  }
 }
 windowCounts.windowNormalizedVariants=[...distinct.values()].filter(r=>within(r.timestamp)).length;
 return {observations:[...distinct.values()].sort((a,b)=>variantKey(a).localeCompare(variantKey(b))),rejected,defenses,issues:[],coverage:"unknown",windowCounts,pollMeta:{rawCount:items.length,timedCount,oldestAt,newestAt,receivedAt:observedAt,paged:!!(payload?.paging?.cursors?.after||payload?.paging?.cursors?.before)}};
}

// All retained variants from every poll must be supplied, not only the latest.
// One attack per player/instant is a conservative identity when no provider ID
// exists. Missing optional opponent metadata does not create another attack.
export function reconcileBattleObservations(playerTag,observations){
 if(!tag(playerTag)||!Array.isArray(observations))throw Error("invalid_battle_observations");
 const groups=new Map();
 for(const row of observations){
  if(!validRow(row)||row.playerTag!==playerTag)throw Error("invalid_battle_observation");
  const key=eventKey(row);
  if(!groups.has(key))groups.set(key,new Map());
  groups.get(key).set(variantKey(row),row);
 }
 const records=[],conflicts=[];
 for(const [key,variants] of groups){
  const rows=[...variants.values()],a=rows[0];
  const opponents=new Set(rows.map(r=>r.opponentTag).filter(Boolean));
  if(opponents.size>1||rows.some(r=>r.mode!==a.mode||r.stars!==a.stars||r.destruction!==a.destruction)){conflicts.push(key);continue}
  records.push({...a,opponentTag:opponents.values().next().value??null});
 }
 return {records:records.sort((a,b)=>a.timestamp.localeCompare(b.timestamp)),conflicts:conflicts.sort(),coverage:"unknown"};
}

// Explicit externally established membership intervals only. This module
// does NOT turn two roster polls into verified continuous membership. Until
// a trustworthy scope policy exists, pass [] and publish no clan credit.
export function scopedBattleProgress({clanTag,playerTag,window,observations,membershipIntervals=[]}){
 if(!tag(clanTag)||!tag(playerTag)||!validWindow(window)||!Array.isArray(membershipIntervals))throw Error("invalid_battle_scope");
 for(const m of membershipIntervals)if(m.clanTag!==clanTag||m.playerTag!==playerTag||!validWindow(m))throw Error("invalid_membership_scope");
 const {records,conflicts}=reconcileBattleObservations(playerTag,observations);
 const inWindow=records.filter(r=>r.timestamp>=window.start&&r.timestamp<window.end);
 const scoped=inWindow.filter(r=>membershipIntervals.some(m=>r.timestamp>=m.start&&r.timestamp<m.end));
 const counted=scoped.filter(r=>r.mode!=="HOME_VILLAGE"||r.stars>=1);
 const evidence={};
 for(const [mode,prefix] of [["RANKED","ranked"],["HOME_VILLAGE","home"],["LEGEND","legend"]]){
  const rows=counted.filter(r=>r.mode===mode);if(!rows.length)continue;
  const values={Attacks:rows.length,Stars:rows.reduce((n,r)=>n+r.stars,0)};
  if(mode!=="LEGEND")values.Triples=rows.filter(r=>r.stars===3).length;
  for(const [name,value] of Object.entries(values))evidence[prefix+name]={value,coverage:"lower_bound"};
 }
 return {evidence,unscoped:inWindow.length-scoped.length,excludedHomeLosses:scoped.length-counted.length,
  conflicts:conflicts.filter(k=>{const t=k.split("|")[1];return t>=window.start&&t<window.end}).length,coverage:"unknown"};
}
