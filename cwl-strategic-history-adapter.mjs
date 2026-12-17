// #44 read-only bridge for a CURRENT, already permission-scoped merged
// member-form snapshot. No DB/client access. This is NOT historical replay:
// rows are mutable and created_at/updated_at are not per-attack event history.
const DAY=86400000;
const TAG=/^#[0289PYLQGRJCUV]{3,15}$/;
const tag=v=>typeof v==="string"?v.trim().toUpperCase():"";
const time=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\dT/.test(v)?Date.parse(v):NaN;
const th=v=>Number.isInteger(v)&&v>=3&&v<=30;
const seasonPattern=/^20\d\d-(0[1-9]|1[0-2])$/;
const officialKey=(clanTag,warTag)=>clanTag+"|cwl:"+warTag;
// Select ONE clan-wide completed season from independently captured group
// archives. No inference from individual attendance or a count of attack rows.
// A newer incomplete past archive prevents a silent fallback to an older league.
export function selectStrategicCwlScope({groups=[],clanId,clanTag,asOf,activeSeason=null,liveRounds=[]}={}){
 if(typeof clanId!=="string"||!clanId||!TAG.test(clanTag)||!Number.isFinite(asOf)||
  !Array.isArray(groups)||!Array.isArray(liveRounds)||groups.some(g=>g.clan_id!==clanId)||
  activeSeason!==null&&!seasonPattern.test(activeSeason))throw Error("invalid_cwl_scope");
 const month=new Date(asOf).toISOString().slice(0,7);
 if(activeSeason&&activeSeason>month)throw Error("future_cwl_scope");
 const archives=new Map(),duplicates=new Set();
 for(const row of groups){
  if(row.clan_tag!==clanTag||!seasonPattern.test(row.season)||row.season>month||!(time(row.updated_at)<=asOf))continue;
  if(archives.has(row.season))duplicates.add(row.season);
  const g=row.group_json,clans=Array.isArray(g?.clans)?g.clans.map(c=>tag(c?.tag)):[];
  const n=clans.length,rounds=g?.rounds;
  const keys=[],opponents=new Set(),days=new Set();let ended=0,invalid=false;
  if(g?.season!==row.season||tag(g?.clanTag)!==clanTag||![6,8].includes(n)||
   new Set(clans).size!==n||!clans.includes(clanTag)||clans.some(t=>!TAG.test(t))||!Array.isArray(rounds)){
    archives.set(row.season,{complete:false,keys:[]});continue;
  }
  for(const r of rounds){
   if(!Number.isInteger(r?.day)||r.day<1||r.day>=n||days.has(r.day)||!Array.isArray(r.matches)){invalid=true;break}
   days.add(r.day);
   const own=r.matches.filter(m=>m?.available===true&&[tag(m.clan?.tag),tag(m.opponent?.tag)].includes(clanTag));
   if(own.length>1){invalid=true;break}
   if(!own.length)continue;
   const m=own[0],op=tag(m.clan.tag)===clanTag?tag(m.opponent.tag):tag(m.clan.tag);
   const k=officialKey(clanTag,tag(m.warTag));
   if(!clans.includes(op)||op===clanTag||opponents.has(op)||!TAG.test(tag(m.warTag))||keys.some(x=>x.key===k)||
     ![15,30].includes(m.teamSize)||!["preparation","inWar","warEnded"].includes(m.state)){invalid=true;break}
   opponents.add(op);keys.push({key:k,state:m.state});if(m.state==="warEnded")ended++;
  }
  archives.set(row.season,{complete:!invalid&&days.size===n-1&&ended===n-1,keys:invalid?[]:keys});
 }
 const newestPast=[...archives.keys()].filter(s=>s!==activeSeason).sort().at(-1)??null;
 const current=activeSeason?archives.get(activeSeason):null;
 const completed=current?.complete&&!duplicates.has(activeSeason)?activeSeason:
  newestPast&&archives.get(newestPast).complete&&!duplicates.has(newestPast)?newestPast:null;
 const completedWarKeys=completed?archives.get(completed).keys.map(k=>k.key).sort():[];
 const running=activeSeason&&completed!==activeSeason?activeSeason:null;
 const activeKeys=new Set(running&&!duplicates.has(running)?(current?.keys||[]).filter(k=>k.state!=="preparation").map(k=>k.key):[]);
 // Caller supplies only already verified own live rounds; do not infer
 // season completion from these or manufacture attacks for preparation.
 if(running)for(const r of liveRounds)if(r?.available!==false&&["inWar","warEnded"].includes(r.state)&&TAG.test(tag(r.warTag)))activeKeys.add(officialKey(clanTag,tag(r.warTag)));
 return {completedSeason:completed,activeSeason:running,completedWarKeys,activeWarKeys:[...activeKeys].filter(k=>!completedWarKeys.includes(k)).sort(),incompleteSeason:newestPast&&!completed?newestPast:null};
}
// Linked clan evidence can supplement ONLY the selected clan's reference
// season, never determine it. Each source needs its own archive witness.
export function mergeStrategicCwlScopes(primary,linked=[]){
 const completed=new Set(primary.completedWarKeys),active=new Set(primary.activeWarKeys);
 for(const s of linked){
  if(primary.completedSeason&&s.completedSeason===primary.completedSeason)
   for(const k of s.completedWarKeys)completed.add(k);
  if(primary.activeSeason&&s.activeSeason===primary.activeSeason)
   for(const k of s.activeWarKeys)active.add(k);
  if(primary.activeSeason&&s.completedSeason===primary.activeSeason)
   for(const k of s.completedWarKeys)active.add(k);
 }
 return {...primary,completedWarKeys:[...completed].sort(),activeWarKeys:[...active].filter(k=>!completed.has(k)).sort()};
}
// Older research/backtest callers keep their explicit 30-day contract.
// Live callers pass a verified clan-wide scope; old CWL keys then never qualify.
export function inStrategicWindow({kind,warKey,eventAt,asOf,cwlScope}){
 if(cwlScope){
  if(kind==="cwl")return cwlScope.completedWarKeys.includes(warKey)||cwlScope.activeWarKeys.includes(warKey);
  if(kind!=="normal")return false;
 }
 return eventAt>=asOf-30*DAY;
}
export function adaptStrategicHistory({history,members=[],selectedClanId,authorizedClanIds=[],snapshotAt,asOf,cwlScope=null}={}){
 if(typeof selectedClanId!=="string"||!selectedClanId||!Array.isArray(authorizedClanIds)||
   !authorizedClanIds.includes(selectedClanId)||!Number.isFinite(snapshotAt)||!Number.isFinite(asOf)||snapshotAt!==asOf||
   !Array.isArray(members)||!history||!["wars","attacks","missedEvents"].every(k=>Array.isArray(history[k])))throw Error("invalid_current_snapshot");
 // A caller cannot turn a present-day DB export into a historical backtest by
 // passing a past cutoff. Snapshot time must be independently captured by
 // the signed-in loader. No permissions granted by this adapter.
 const allowed=new Set(authorizedClanIds),playerTags=new Set(members.map(m=>tag(m.playerTag)).filter(t=>TAG.test(t)));
 const facts=[],obligations=[],wars=new Map(),badWars=new Set();
 const audit={warStartProxy:true,strictHistoricalReplay:false,sourcePartial:!!history.partial,sourceExcluded:history.excluded||0,
  staleOrUnfinished:0,invalidWars:0,invalidRows:0,unknownTownHall:0,conflictingRows:0,obligationConflicts:0,unconfirmedCoverageWars:0};
 for(const w of history.wars){
  if(!allowed.has(w?.clan_id))throw Error("history_scope_mismatch");
  const start=time(w.started_at),updated=time(w.updated_at),clanTag=tag(w.formClanTag);
  if(typeof w.war_key!=="string"||!TAG.test(clanTag)||!w.war_key.startsWith(clanTag+"|")||
     !["normal","cwl"].includes(w.war_type)||!["api","import"].includes(w.source)||
     !Number.isFinite(start)||!Number.isFinite(updated)||updated<start){audit.invalidWars++;continue}
  if(wars.has(w.war_key)){badWars.add(w.war_key);audit.invalidWars++;continue}
  if(w.finalized!==true||start>asOf||!inStrategicWindow({kind:w.war_type,warKey:w.war_key,eventAt:start,asOf,cwlScope})||updated>snapshotAt){audit.staleOrUnfinished++;continue}
  if(w.missed_log_complete!==true)audit.unconfirmedCoverageWars++;
  wars.set(w.war_key,{w,start,updated});
 }
 const attacks=new Map(),misses=new Map(),badAttack=new Set(),badMiss=new Set(),badPlayerWar=new Set();
 for(const a of history.attacks){
  if(!allowed.has(a?.clan_id))throw Error("history_scope_mismatch");
  const entry=wars.get(a.war_key),t=tag(a.attacker_tag);
  if(!entry||badWars.has(a.war_key)||!playerTags.has(t))continue;
  if(a.clan_id!==entry.w.clan_id)throw Error("history_scope_mismatch");
  const created=time(a.created_at),pw=JSON.stringify([a.war_key,t]),cap=entry.w.war_type==="cwl"?1:2;
  if(!Number.isFinite(created)||created<entry.start||created>snapshotAt||!Number.isInteger(a.attack_order)||a.attack_order<0||
     a.attack_order>200||!Number.isInteger(a.stars)||a.stars<0||a.stars>3||
     !Number.isInteger(a.destruction)||a.destruction<0||a.destruction>100){
   audit.invalidRows++;badPlayerWar.add(pw);continue;
  }
  const key=JSON.stringify([a.war_key,t,a.attack_order]);
  const normalized={warKey:a.war_key,playerTag:t,attackOrder:a.attack_order,kind:entry.w.war_type,
    attackerTh:a.attacker_th,defenderTh:a.defender_th,stars:a.stars,destruction:a.destruction,
    defenderTag:tag(a.defender_tag),eventAt:entry.start,observedAt:snapshotAt,pw,cap};
  if(attacks.has(key)){
   if(JSON.stringify(attacks.get(key))!==JSON.stringify(normalized)){badAttack.add(key);badPlayerWar.add(pw);audit.conflictingRows++}
  }else attacks.set(key,normalized);
 }
 for(const m of history.missedEvents){
  if(!allowed.has(m?.clan_id))throw Error("history_scope_mismatch");
  const entry=wars.get(m.war_key),t=tag(m.player_tag);
  if(!entry||badWars.has(m.war_key)||!playerTags.has(t))continue;
  if(m.clan_id!==entry.w.clan_id)throw Error("history_scope_mismatch");
  const created=time(m.created_at),pw=JSON.stringify([m.war_key,t]),cap=entry.w.war_type==="cwl"?1:2;
  if(!Number.isFinite(created)||created<entry.start||created>snapshotAt||!Number.isInteger(m.missed_count)||m.missed_count<1||m.missed_count>cap){
   audit.invalidRows++;badPlayerWar.add(pw);continue;
  }
  if(misses.has(pw)&&misses.get(pw).count!==m.missed_count){badMiss.add(pw);badPlayerWar.add(pw);audit.conflictingRows++}
  else misses.set(pw,{warKey:m.war_key,playerTag:t,count:m.missed_count,cap,eventAt:entry.start});
 }
 const grouped=new Map();
 for(const [key,a] of attacks){
  if(badAttack.has(key))continue;
  if(!grouped.has(a.pw))grouped.set(a.pw,[]);
  grouped.get(a.pw).push(a);
 }
 for(const [pw,rows] of grouped){
  if(rows.length>rows[0].cap){badPlayerWar.add(pw);audit.obligationConflicts++;continue}
  if(badPlayerWar.has(pw))continue;
  for(const a of rows){
   if(!th(a.attackerTh)||!th(a.defenderTh)){audit.unknownTownHall++;continue}
   const {pw:_,cap,defenderTag,...fact}=a;facts.push(fact);
  }
 }
 for(const pw of new Set([...grouped.keys(),...misses.keys()])){
  const rows=grouped.get(pw)||[],miss=misses.get(pw);
  if(badPlayerWar.has(pw)||badMiss.has(pw))continue;
  const cap=rows[0]?.cap??miss.cap;
  if(rows.length+(miss?.count||0)>cap){audit.obligationConflicts++;continue}
  for(const a of rows)obligations.push({playerTag:a.playerTag,slotKey:JSON.stringify([a.warKey,"performed",a.attackOrder]),
    result:"performed",kind:a.kind,warKey:a.warKey,eventAt:a.eventAt,observedAt:snapshotAt,verified:true});
  if(miss)for(let i=0;i<miss.count;i++)obligations.push({playerTag:miss.playerTag,slotKey:JSON.stringify([miss.warKey,"missed",i]),
    result:"missed",kind:wars.get(miss.warKey).w.war_type,warKey:miss.warKey,eventAt:miss.eventAt,observedAt:snapshotAt,verified:true});
 }
 return {facts,obligations,audit,asOf,cwlScope,kind:"current_snapshot_war_start_proxy",calibrated:false};
}
