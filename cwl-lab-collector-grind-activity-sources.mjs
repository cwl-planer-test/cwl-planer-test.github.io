// #351 provider-shape reference only, no polling or persistence yet.
// Route identity must have been checked by the authenticated caller.
// A missing member/season is not proof of zero participation.
const tag=x=>typeof x==="string"&&/^#[0289PYLQGRJCUV]{3,15}$/.test(x);
const count=x=>Number.isSafeInteger(x)&&x>=0;
function timestamp(x){
 if(typeof x!=="string")return null;
 const compact=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(\.\d{3})?Z$/.exec(x);
 const iso=compact?compact[1]+"-"+compact[2]+"-"+compact[3]+"T"+compact[4]+":"+compact[5]+":"+compact[6]+(compact[7]||".000")+"Z":x.replace(/(:\d{2})Z$/,"$1.000Z");
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(iso))return null;
 const ms=Date.parse(iso);
 return Number.isFinite(ms)&&new Date(ms).toISOString()===iso?iso:null;
}
export function normalizeRaidSeasons(clanTag,payload){return checkedSeasons(clanTag,payload,false)}
function checkedSeasons(clanTag,payload,live){
 if(!tag(clanTag))throw Error("invalid_clan");
 const list=Array.isArray(payload?.items)?payload.items:null;
 if(!list)return {seasons:[],issues:["missing_season_list"],coverage:"unknown"};
 const seasons=new Map(),conflicts=new Set(),issues=[];
 for(const raw of list){
  if(!live&&raw?.state==="ongoing"){issues.push("ongoing_season");continue}
  const start=timestamp(raw?.startTime),end=timestamp(raw?.endTime);
  if(raw?.state!==(live?"ongoing":"ended")||!start||!end||start>=end){issues.push("invalid_season");continue}
  if(!Array.isArray(raw.members)){issues.push("missing_members");continue}
  const members=[],seen=new Set();let valid=true;
  for(const p of raw.members){
   if(!tag(p?.tag)||seen.has(p.tag)||!count(p.attacks)||!count(p.attackLimit)||p.attackLimit===0||
    !count(p.bonusAttackLimit)||!Number.isSafeInteger(p.attackLimit+p.bonusAttackLimit)||
    p.attacks>p.attackLimit+p.bonusAttackLimit||!count(p.capitalResourcesLooted)){valid=false;break}
   seen.add(p.tag);
   members.push({tag:p.tag,attacks:p.attacks,limit:p.attackLimit+p.bonusAttackLimit,capitalGold:p.capitalResourcesLooted});
  }
  if(!valid){issues.push("invalid_member_evidence");continue}
  members.sort((a,b)=>a.tag.localeCompare(b.tag));
  const sum=members.reduce((n,p)=>n+p.attacks,0);
  // A reconciled total supports the supplied member list, not the
  // eligibility of every clan member for every weekend.
  const row={clanTag,start,end,members,reconciled:count(raw.totalAttacks)&&Number.isSafeInteger(sum)&&sum===raw.totalAttacks};
  if(!row.reconciled){issues.push("attack_total_unreconciled");continue}
  if(conflicts.has(start))continue;
  if(seasons.has(start)&&JSON.stringify(seasons.get(start))!==JSON.stringify(row)){
   seasons.delete(start);conflicts.add(start);issues.push("conflicting_season");continue
  }
  seasons.set(start,row);
 }
 return {seasons:[...seasons.values()].sort((a,b)=>a.start.localeCompare(b.start)),issues,coverage:"lower_bound"};
}
// Counts are lower bounds over whole ended weekends within the window.
// Participation percentage is deliberately not calculated here: it requires
// independently verified eligible weekends, including missed weekends.
export function raidProgress(clanTag,playerTag,seasons,{start,end,raidByEnd=false}){
 if(!tag(clanTag)||!tag(playerTag)||!Array.isArray(seasons)||!timestamp(start)||!timestamp(end)||timestamp(start)>=timestamp(end))throw Error("invalid_raid_window");
 const lo=timestamp(start),hi=timestamp(end),seen=new Set();let attacks=0,capitalGold=0,completed=0,observedWeekends=0;
 for(const s of seasons){
  if(s?.clanTag!==clanTag||s.reconciled!==true||!timestamp(s.start)||!timestamp(s.end)||s.start>=s.end||seen.has(s.start))throw Error("invalid_raid_evidence");
  seen.add(s.start);
  if((raidByEnd===true?s.end<=lo:s.start<lo)||s.end>=hi)continue;
  const p=s.members.find(p=>p.tag===playerTag);
  if(!p)continue;
  if(s.start>=lo){attacks+=p.attacks;capitalGold+=p.capitalGold;}
  observedWeekends++;completed+=Number(p.attacks===p.limit);
 }
 return {raidAttacks:{value:attacks,coverage:"lower_bound"},capitalGold:{value:capitalGold,coverage:"lower_bound"},
  raidCompletedWeekends:{value:completed,coverage:"lower_bound"},observedWeekends,
  raidParticipationPct:{value:null,coverage:"unknown"}};
}
export function gamesChampionSnapshot(playerTag,profile,observedAt){
 if(!tag(playerTag)||profile?.tag!==playerTag||!timestamp(observedAt)||!Array.isArray(profile.achievements))return null;
 const found=profile.achievements.filter(a=>a?.name==="Games Champion"&&a.village==="home");
 if(found.length!==1||!count(found[0].value))return null;
 return {playerTag,observedAt:timestamp(observedAt),value:found[0].value,scope:"account"};
}
// Account-level delta only. Neither current clan membership nor the
// achievement proves the clan in which those points were earned.
export function gamesChampionDelta(previous,next){
 if(!previous||!next||!tag(previous.playerTag)||previous.playerTag!==next.playerTag||
  previous.scope!=="account"||next.scope!=="account"||!timestamp(previous.observedAt)||
  !timestamp(next.observedAt)||previous.observedAt>=next.observedAt||
  !count(previous.value)||!count(next.value)||next.value<previous.value)return null;
 return {playerTag:next.playerTag,from:previous.observedAt,to:next.observedAt,
  value:next.value-previous.value,scope:"account",clanVerified:false};
}

// Build a bounded append-only observation batch from an authenticated clan
// endpoint. Preserve distinct, individually reconciled variants so a conflict
// can be quarantined across polls as well as within a single response.
// Never select a "latest" variant as the truth.
export function raidObservationBatch(clanTag,payload){
 if(!tag(clanTag))throw Error("invalid_clan");
 const list=Array.isArray(payload?.items)?payload.items:null;
 if(!list||list.length>10)return {observations:[],issues:[list?"raid_batch_too_large":"missing_season_list"],coverage:"unknown"};
 const distinct=new Map(),byStart=new Map(),issues=[];
 for(const raw of list){
  const one=normalizeRaidSeasons(clanTag,{items:[raw]});
  issues.push(...one.issues);
  const s=one.seasons[0];if(!s)continue;
  if(s.members.length>200||s.members.some(p=>p.limit>100||p.capitalGold>9000000000000000)){issues.push("raid_member_outside_storage_bounds");continue}
  const limits=new Map(raw.members.map(p=>[p.tag,p]));
  const observation={clanTag,start:s.start,end:s.end,totalAttacks:raw.totalAttacks,
   members:s.members.map(p=>({...p,baseLimit:limits.get(p.tag).attackLimit,bonusLimit:limits.get(p.tag).bonusAttackLimit}))};
  const key=JSON.stringify(observation);
  distinct.set(key,observation);
  if(!byStart.has(s.start))byStart.set(s.start,new Set());
  byStart.get(s.start).add(key);
 }
 for(const variants of byStart.values())if(variants.size>1)issues.push("conflicting_season");
 return {observations:[...distinct.values()],issues,coverage:"lower_bound"};
}
// No identity-bearing values leave the operator diagnostic.
export function raidObservationSummary(clanTag,payload){
 const batch=raidObservationBatch(clanTag,payload);
 const starts=new Map();
 for(const x of batch.observations)starts.set(x.start,(starts.get(x.start)||0)+1);
 return {coverage:batch.coverage,validVariants:batch.observations.length,
  reconciledSeasons:[...starts.values()].filter(n=>n===1).length,
  conflictingSeasons:[...starts.values()].filter(n=>n>1).length,
  issueCounts:Object.fromEntries([...new Set(batch.issues)].map(issue=>[issue,batch.issues.filter(x=>x===issue).length]))};
}

// Display-only. Never pass ongoing data to the ended-weekend evidence writer.
export function liveRaidPreview(clanTag,payload,now=Date.now()){
 const candidates=Array.isArray(payload?.items)?payload.items.filter(r=>r?.state==="ongoing"):[];
 if(candidates.length!==1)return null;
 const raw=candidates[0],start=timestamp(raw.startTime),end=timestamp(raw.endTime);
 if(!start||!end||Date.parse(start)>now||Date.parse(end)<=now||raw.members?.length>200)return null;
 const {seasons}=checkedSeasons(clanTag,{items:[raw]},true);
 if(seasons.length!==1)return null;
 return {start,end,members:seasons[0].members.map(({tag,attacks,limit})=>({tag,attacks,limit}))};
}
