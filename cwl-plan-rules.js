// Shared, pure CWL plan rules: played days, frozen player snapshots, lock/unlock decisions, API-confirmed planning locks.
// ONE implementation for the existing app and the new shell. Behaviour is characterised against the original inline
// functions of cloud-app.html (tests/cwl-plan-rules-parity.test.cjs). No DOM, no storage, no network, no clock (passed in).
// Day indexes are 0-based like state.locks in cloud-app.html. `profile` = {members, archivedMembers, locks, config:{slots,days}}.
(function(root){
const STRENGTH_KEYS=Object.freeze(["unknown","high","medium","low","verylow"]);
const own=v=>Array.isArray(v)?v:[];
// Storage boundary: reject anything that is not a real CWL configuration instead of guessing (fail closed).
const validDays=d=>Number.isInteger(d)&&d>=1&&d<=7;
const validSlots=n=>Number.isInteger(n)&&n>=1&&n<=50;
const validDay=(profile,day)=>validDays(profile.config?.days)&&Number.isInteger(day)&&day>=0&&day<profile.config.days;

function normalizePlayerTag(v){const t=String(v||"").trim().replace(/\s+/g,"").toUpperCase();if(!t)return"";return t.startsWith("#")?t:"#"+t}
function memberById(profile,id){return own(profile.members).find(m=>m.id===id)||own(profile.archivedMembers).find(m=>m.id===id)}
function allKnownMembers(profile){return [...own(profile.members),...own(profile.archivedMembers)]}

/** What a played lineup freezes about a player. */
function playerSnapshot(m){return{id:m.id,name:m.name,playerTag:m.playerTag||"",townHall:m.townHall,threeStar:m.threeStar,fixed:!!m.fixed}}
function normalizeSnapshot(m){
  if(!m||typeof m!=="object")return null;
  return{id:String(m.id||""),name:String(m.name||"Unbekannt"),playerTag:normalizePlayerTag(m.playerTag),
    townHall:Number(m.townHall)>=3&&Number(m.townHall)<=20?Number(m.townHall):null,
    threeStar:STRENGTH_KEYS.includes(m.threeStar)?m.threeStar:"unknown",fixed:!!m.fixed};
}
// Own, plain-object entries only: a key like "constructor" or "__proto__" must never resolve through the prototype chain.
const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const isPlain=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
function ownSnapshot(snapshots,id){return isPlain(snapshots)&&hasOwn(snapshots,id)&&isPlain(snapshots[id])?snapshots[id]:null}
function normalizeSnapshots(raw){
  const result={};
  if(isPlain(raw))for(const [id,value] of Object.entries(raw)){
    const m=normalizeSnapshot(value);
    // defineProperty creates an OWN property even for "__proto__" (plain assignment would change the prototype)
    if(m)Object.defineProperty(result,id,{value:m,enumerable:true,writable:true,configurable:true});
  }
  return result;
}

/** A played day shows its frozen snapshot over the current member; members who left (archived) still resolve. */
function lineupPlayer(profile,id,day){
  const m=memberById(profile,id),past=profile.locks?.[day]?.locked?ownSnapshot(profile.locks[day].snapshots,id):null;
  return past?{...m,...past,id}:m;
}
const lockedDays=profile=>own(profile.locks).slice(0,profile.config.days);
function playedCount(profile){return lockedDays(profile).filter(l=>l?.locked).length}
/** Number of consecutive played days from day 0; the next day that may be confirmed. */
function playedPrefixLength(profile){let n=0;for(let i=0;i<profile.config.days&&profile.locks?.[i]?.locked;i++)n++;return n}
/** The only day that may be unlocked again (-1 = none). */
function lastUnlockableDay(profile){for(let i=profile.config.days-1;i>=0;i--)if(profile.locks?.[i]?.locked)return i;return-1}
function usedInLockedDay(profile,id){return lockedDays(profile).some(l=>l?.locked&&own(l.lineup).includes(id))}

/** Vize (not owner) may not change played days while the plan is released. `ctx` comes from the cloud layer. */
const reviewLockedForVize=ctx=>!!(ctx?.cloudActive&&ctx.planReleased&&!ctx.isOwner);

/**
 * May the lineup of `day` be (re)confirmed now? Mirrors openLineupModal + the day-card actions:
 * released plan blocks Vize; a running API war (completion blocked) cannot be confirmed manually unless already played;
 * a new day must be the next playable one; an already played day may always be edited.
 */
function canConfirmDay(profile,day,ctx={}){
  if(!validDay(profile,day))return{ok:false,reason:"invalid_day"};
  if(reviewLockedForVize(ctx))return{ok:false,reason:"vize_released"};
  const played=!!profile.locks?.[day]?.locked;
  if(!played&&ctx.completionBlocked)return{ok:false,reason:"war_not_finished"};
  if(!played&&day!==playedPrefixLength(profile))return{ok:false,reason:"previous_days_first"};
  return{ok:true,edit:played};
}
/** Lock entry for `ids`: snapshots keep an existing frozen state (edit) and fall back to the current member (new). */
function buildLockEntry(profile,day,ids){
  const list=[...ids];
  return{locked:true,lineup:list,snapshots:Object.fromEntries(list.map(id=>[id,lineupPlayer(profile,id,day)||memberById(profile,id)])
    .map(([id,m])=>[id,m?playerSnapshot(m):null]).filter(x=>x[1]))};
}
/** Full save rule of the lineup dialog: the selection must fill every slot. */
function confirmDay(profile,day,ids,ctx={}){
  const can=canConfirmDay(profile,day,ctx);
  if(!can.ok)return can;
  if(!validSlots(profile.config?.slots))return{ok:false,reason:"invalid_slots"};
  if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length!==profile.config.slots)return{ok:false,reason:"lineup_size"};
  // every player must resolve (current, archived, or the frozen snapshot of THIS played day); no partial snapshots
  if(ids.some(id=>typeof id!=="string"||!id||!lineupPlayer(profile,id,day)))return{ok:false,reason:"unknown_player"};
  return{ok:true,edit:can.edit,entry:buildLockEntry(profile,day,ids)};
}
/** Unlocking: Vize-block first, then only the last confirmed day; the caller must ask for confirmation. */
function canUnlockDay(profile,day,ctx={}){
  if(reviewLockedForVize(ctx))return{ok:false,reason:"vize_released"};
  if(!validDay(profile,day)||!profile.locks?.[day]?.locked||day!==lastUnlockableDay(profile))return{ok:false,reason:"only_last_day"};
  return{ok:true,needsConfirmation:true};
}

/**
 * Read-only planning locks from a running/finished API CWL: once a battle starts its roster is immutable.
 * Does NOT mark a day played and never touches stored data. `env`: {cloudActive, hasApiClan, now: Date}.
 */
function confirmedPlanningLocks(profile,env={}){
  const locks=[...own(profile.locks)],live=profile.cwlLive;
  if(!env.cloudActive||!env.hasApiClan||!live||live.season===profile.cwlLiveIgnoredSeason||!Array.isArray(live.rounds))return locks;
  const date=env.now instanceof Date?env.now:new Date(),month=date.getUTCFullYear()*12+date.getUTCMonth()+1;
  const season=/^(\d{4})-(\d{2})$/.exec(String(live.season||""));
  const seasonMonth=season?Number(season[1])*12+Number(season[2]):0;
  if(!seasonMonth||month-seasonMonth<0||month-seasonMonth>1)return locks;
  const tags=new Map(allKnownMembers(profile).filter(m=>m.playerTag).map(m=>[normalizePlayerTag(m.playerTag),m.id]));
  for(let d=0;d<profile.config.days;d++){
    if(locks[d]?.locked)continue;
    const round=live.rounds[d],players=round?.clan?.members;
    if(round?.available!==true||!["inWar","warEnded"].includes(round.state)||
       round.teamSize!==profile.config.slots||!Array.isArray(players)||players.length!==profile.config.slots)continue;
    const ids=players.map(m=>tags.get(normalizePlayerTag(m.tag)));
    if(ids.some(id=>!id)||new Set(ids).size!==profile.config.slots)continue;
    locks[d]={locked:true,lineup:ids,source:"coc-roster-fixed-readonly"};
  }
  return locks;
}

/* ---- Plan review / approval gates (client side of cwl_*_plan_suggestion_checked, cwl_set_plan_lock_checked) ----
 * The decisions themselves (merge of concurrent changes, revision checks, played-days guard) stay in the database RPCs and must not be
 * re-implemented. Only the client gates before the RPC and the user-facing error texts live here. */
const REVIEW_PAUSED_MESSAGE="Diese CWL ist beendet. Die Freigabe ist ab der nächsten bestätigten CWL-Vorbereitung wieder möglich.";
function reviewErrorMessage(err){
  const message=String(err&&err.message||err);
  if(/suggestion_field_conflict/.test(message))return "Dieser Vorschlag und der aktuelle Plan ändern dieselbe Einstellung unterschiedlich. Bitte mit dem Vize abstimmen und neu einreichen.";
  if(/suggestion_base_unavailable/.test(message))return "Der ursprüngliche Planstand ist nicht mehr verfügbar. Bitte den Vorschlag neu einreichen.";
  if(/suggestion_preview_changed|suggestion_preview_required|stale_revision/.test(message))return "Der Plan wurde inzwischen geändert. Bitte aktualisieren und den Vorschlag erneut prüfen.";
  if(/played_days_changed|suggestion_strategic_outdated/.test(message))return "Ein Kriegstag oder die strategische Aufstellung hat sich inzwischen geändert. Bitte den Vorschlag aktualisieren.";
  if(/stale_plan_cycle|season_outdated|cwl_season_finished|new_season_not_confirmed/i.test(message))return "Die CWL-Planung hat sich geändert oder ist beendet. Bitte aktualisiere den gemeinsamen Plan.";
  return null; // unmapped: the caller shows the original error
}
/** Owner approves/reopens the plan (togglePlanLock). Order of checks equals the old app. */
function approveGate({clanId,role,paused}){
  if(!clanId||role!=="owner")return {ok:false,error:"Nur der Clanführer kann den Plan freigeben."};
  if(paused===true)return {ok:false,error:REVIEW_PAUSED_MESSAGE};
  return paused===false?{ok:true,error:null}:{ok:false,error:REVIEW_PAUSED_MESSAGE};
}
/** Vize submits a proposal (submitPlanSuggestion). */
function submitSuggestionGate({clanId,role,paused,planLocked,hasDraft}){
  if(paused!==false)return {ok:false,error:REVIEW_PAUSED_MESSAGE};
  if(!clanId||role!=="editor"||planLocked!==true||hasDraft!==true)return {ok:false,error:"Kein offener Änderungsvorschlag."};
  return {ok:true,error:null};
}
/** Withdraw / accept / reject (decidePlanSuggestion): withdraw for owner+editor, accept/reject only owner. */
function decideSuggestionGate({action,clanId,role,paused}){
  if(paused!==false)return {ok:false,error:REVIEW_PAUSED_MESSAGE};
  if(!clanId||!["owner","editor"].includes(role))return {ok:false,error:"Keine Berechtigung."};
  if(!["withdraw","accept","reject"].includes(action))return {ok:false,error:"Unbekannte Aktion."};
  if(action!=="withdraw"&&role!=="owner")return {ok:false,error:"Nur der Clanführer kann Vorschläge entscheiden."};
  return {ok:true,error:null};
}

/* ---- Roster rules (cloud-app.html: manualRosterRestricted, apiManagedRosterMember, manualStrengthAllowed, removeMembers) ---- */
/** With a linked API clan the roster is managed by Clash; only the explicit emergency editing lifts that. */
function manualRosterRestricted(env={}){return env.cloudActive===true&&env.hasApiClan===true&&env.emergencyEditing!==true}
function apiManagedRosterMember(m,env={}){return manualRosterRestricted(env)&&!!(m&&m.playerTag)&&Number.isInteger(m.cocOrder)&&m.cocSyncState!=="former"}
/** 3-star strength is typed by hand only without a linked API clan (otherwise it comes from statistics). */
function manualStrengthAllowed(env={}){return !(env.cloudActive===true&&env.hasApiClan===true)}
const REMOVE_BLOCKED_API="Spieler aus dem Clash-Clan können nur über den Mitgliederabgleich entfernt werden";
const REMOVE_BLOCKED_REVIEW="Plan freigegeben – Änderungen bitte als Vorschlag einreichen";
/**
 * Remove members from the current roster (pure, does not mutate). Whole batch is blocked when one is API-managed or the
 * approved plan is locked for a Vize. Members used in a played day move to `archivedMembers` (participating=false),
 * everyone else is deleted. env: {cloudActive, hasApiClan, emergencyEditing, reviewLocked}.
 */
function removeMembers(profile,ids,env={}){
  const list=[...ids],members=own(profile.members),archived=own(profile.archivedMembers);
  if(list.some(id=>apiManagedRosterMember(members.find(m=>m.id===id),env)))return {blocked:"api",toast:REMOVE_BLOCKED_API,archived:0,removed:0,members,archivedMembers:archived};
  if(env.reviewLocked!==false)return {blocked:"review",toast:REMOVE_BLOCKED_REVIEW,archived:0,removed:0,members,archivedMembers:archived};
  let nArchived=0,nRemoved=0,cur=members.slice(),arch=archived.slice();
  for(const id of list){
    const m=cur.find(x=>x.id===id);if(!m)continue;
    if(usedInLockedDay(profile,id)){if(!arch.some(x=>x.id===id))arch.push({...m,statuses:[...own(m.statuses)],participating:false});nArchived++}else nRemoved++;
    cur=cur.filter(x=>x.id!==id);
  }
  return {blocked:null,toast:null,archived:nArchived,removed:nRemoved,members:cur,archivedMembers:arch};
}

/* ---- Einsätze / Rotation / Verfügbarkeit (cloud-app.html: effectiveStatus, futureEligibilityCount, fairnessCandidateScore,
 * rotationStats, rotationWeightLabel, availabilityLabel, setFirstDay, setOutFromDay, displayMemberName, sortIdsByMemberOrder).
 * The planning solver itself stays in cwl-planning-core.js; nothing here chooses a lineup. ---- */
function effectiveStatus(m,d){const st=m&&m.statuses;return (Array.isArray(st)&&st[d])||"auto"}
function futureEligibilityCount(profile,m,start){
  let n=0;const days=profile&&profile.config&&profile.config.days;
  for(let k=start;k<days;k++)if(m.participating&&String(m.name).trim()&&effectiveStatus(m,k)!=="out")n++;
  return n;
}
function fairnessCandidateScore(profile,m,d,counts){
  return {used:(counts&&counts[m.id])||0,remaining:futureEligibilityCount(profile,m,d+1),priority:m.priority};
}
/** Spread of planned deployments among rotating (non-fixed) participants; null without any. */
function rotationStats(profile,counts){
  const rows=own(profile.members).filter(m=>m.participating&&!m.fixed&&String(m.name).trim()).map(m=>(counts&&counts[m.id])||0);
  if(!rows.length)return null;
  const min=Math.min(...rows),max=Math.max(...rows);
  return {min,max,spread:max-min};
}
function rotationWeightLabel(m){
  if(m.rotationWeight==="preferred")return "Bevorzugt";
  if(m.rotationWeight==="less")return "Seltener";
  if(m.rotationWeight==="balanced"||!(m.priority>0))return "Ausgewogen";
  return "Bisher Prio "+m.priority;
}
function availabilityLabel(profile,m){return m.targetDays&&!m.fixed?"Ziel: "+Math.min(m.targetDays,profile.config.days)+" Einsätze":""}
const FIRST_DAY_ERROR="Erst-ab muss vor Raus-ab liegen",OUT_FROM_ERROR="Raus-ab muss nach Erst-ab liegen";
/** Pure: returns {ok, error, member}. Days are 1-based as stored; clearing days before "first" resets forced statuses. */
function setFirstDay(m,value){
  if(value&&m.outFromDay&&value>=m.outFromDay)return {ok:false,error:FIRST_DAY_ERROR,member:m};
  const statuses=[...own(m.statuses)];
  if(value)for(let d=0;d<value-1;d++)statuses[d]="auto";
  return {ok:true,error:null,member:{...m,firstDay:value,statuses}};
}
function setOutFromDay(m,value){
  if(value&&m.firstDay&&value<=m.firstDay)return {ok:false,error:OUT_FROM_ERROR,member:m};
  const statuses=[...own(m.statuses)];
  if(value)for(let d=value-1;d<7;d++)statuses[d]="auto"; // the old app resets up to the CWL maximum of 7 days
  return {ok:true,error:null,member:{...m,outFromDay:value,statuses}};
}
function duplicateNameKeys(profile){
  const counts={};
  for(const m of own(profile.members)){const k=String(m.name).trim().toLocaleLowerCase("de");if(k)counts[k]=(counts[k]||0)+1}
  return new Set(Object.entries(counts).filter(([,n])=>n>1).map(([k])=>k));
}
/** Duplicate names among the CURRENT roster are told apart by their tag (also used for copy/export). */
function displayMemberName(profile,m){
  if(!m)return "Unbekannt";
  if(duplicateNameKeys(profile).has(String(m.name).trim().toLocaleLowerCase("de"))&&m.playerTag)return m.name+" ("+m.playerTag+")";
  return m.name;
}
/** Stable order: current roster order, then archived, unknown last; ties by display name (de). */
function sortIdsByMemberOrder(profile,ids){
  const members=own(profile.members),archived=own(profile.archivedMembers),order=new Map(members.map((m,i)=>[m.id,i]));
  archived.forEach((m,i)=>order.set(m.id,members.length+i));
  return [...ids].sort((a,b)=>(order.get(a)??9999)-(order.get(b)??9999)||displayMemberName(profile,memberById(profile,a)).localeCompare(displayMemberName(profile,memberById(profile,b)),"de"));
}

/* ---- Statistik-Darstellung (cloud-app.html: memberMetric, memberFormMode, memberMetricValue, currentCwlTripleRate,
 * currentCwlDisplayProgress). Unknown is never 0: only documented attacks count; closed days without evidence stay "unknown". ---- */
const METRICS=Object.freeze(["cw","cwl","combined","stars","triples","reliability"]);
/** prefs: {metric, sort, configSort} as the old app reads them (member metric preference, member sort preference, profile config). */
function memberMetric(prefs={}){
  if(METRICS.includes(prefs.metric))return prefs.metric;
  const old=prefs.sort||prefs.configSort;
  return ({"form-cw":"cw","form-combined":"combined","recent-stars":"stars"})[old]||"cwl";
}
/** The old default argument (current metric preference) is the caller's job: pass memberMetric(prefs). */
function memberFormMode(metric){return ["cw","cwl","combined"].includes(metric)?metric:"combined"}
/** One metric value of a form bucket; null (never 0) when the evidence is missing, historical or of a low tier. */
function memberMetricValue(b,metric){
  if(!b)return null;
  if(metric==="reliability")return Number.isFinite(b.currentReliability)?b.currentReliability:null;
  if(!(b.attacks>0)||b.historical||b.tier>2)return null;
  const n=metric==="stars"?b.averageStars:metric==="triples"?b.hitRate:(b.formIndex!=null?b.formIndex:b.performanceIndex);
  return Number.isFinite(n)?(metric==="stars"?Math.round(n*100)/100:Math.round(n)):null;
}
/** results: {day: {tag: {missed, stars, state}}} of documented attacks (played days). */
function currentCwlTripleRate(results,tag){
  const normalized=normalizePlayerTag(tag);
  const rows=Object.values(results||{}).map(day=>day&&day[normalized]).filter(r=>r&&!r.missed&&Number.isInteger(r.stars));
  const triples=rows.filter(r=>r.stars===3).length,attacks=rows.length;
  return {triples,attacks,label:attacks?"CWL aktuell · 3★-Quote: "+Math.round(100*triples/attacks)+" % ("+triples+"/"+attacks+" Dreier)":"CWL aktuell · 3★-Quote: noch keine belegten Angriffe"};
}
/**
 * Per member: documented attacks of the current CWL vs planned days. Tags that are not unique in the roster are not
 * identifiable (no attribution). Closed days without evidence count as "unknown", never as missed or as 0.
 * plan: {dayPlans:[{day (1-based), lineup:[ids]}]}; env.cloudActive required, otherwise null like the old app.
 */
function currentCwlDisplayProgress(profile,plan,results,env={}){
  if(env.cloudActive!==true||!plan)return null;
  const days=Number(profile.config&&profile.config.days)||7,members=allKnownMembers(profile),res=results||{};
  const tagOwners=new Map(),duplicates=new Set();
  for(const m of members){const tag=normalizePlayerTag(m.playerTag);if(!tag)continue;if(tagOwners.has(tag))duplicates.add(tag);else tagOwners.set(tag,m.id)}
  const byId=new Map(),closedDays=own(profile.locks);
  const isClosed=day=>!!(closedDays[day-1]&&closedDays[day-1].locked);
  for(const m of members){
    const tag=normalizePlayerTag(m.playerTag),uniqueTag=tag&&!duplicates.has(tag)&&tagOwners.get(tag)===m.id;
    const scheduled=new Set(own(plan.dayPlans).filter(dp=>own(dp.lineup).includes(m.id)).map(dp=>dp.day));
    const executed=new Map(),missed=new Set();
    if(uniqueTag)for(let day=1;day<=days;day++){
      const r=res[day]&&res[day][tag];if(!r)continue;
      if(r.missed===true&&r.state==="warEnded")missed.add(day);
      else if(r.missed!==true&&Number.isInteger(r.stars)&&r.stars>=0&&r.stars<=3)executed.set(day,r);
    }
    const unknown=[...scheduled].filter(day=>isClosed(day)&&!executed.has(day)&&!missed.has(day)).length;
    const open=[...scheduled].filter(day=>!isClosed(day)&&!executed.has(day)&&!missed.has(day)).length;
    const total=new Set([...scheduled,...executed.keys()]).size,attacks=executed.size;
    const stars=[...executed.values()].reduce((n,r)=>n+r.stars,0),threes=[...executed.values()].filter(r=>r.stars===3).length;
    const running=[...executed.values()].filter(r=>r.state==="inWar").length,completed=[...scheduled].filter(isClosed).length;
    byId.set(m.id,{identifiable:!!uniqueTag,executed:attacks,open,unknown,missed:missed.size,total,completed,threes,stars,running,
      hitRate:attacks?Math.round(threes/attacks*100):null,averageStars:attacks?stars/attacks:null});
  }
  return byId;
}

/* ---- Clanverwaltung / Goldpass (cloud-app.html: managementOpenCases, managementRowSummary, goldpassContext, activityGoldpassContext).
 * Promotion/loyalty evaluation lives in clan-management-core.js, the raffle in cwl-goldpass-core.mjs (both reused, not copied). ---- */
function managementOpenCases(person){
  return own(person&&person.reviewCases).filter(item=>item.state!=="acknowledged"&&item.state!=="exception");
}
/** [headline, detail] of a clan-management row; never invents a recommendation without evidence. */
function managementRowSummary(person,openCases){
  const kinds=new Set(openCases.map(item=>item.kind));
  if(kinds.has("return_rank"))return ["Früheren Rang prüfen","Als Ältester vor einem beobachteten Austritt erfasst"];
  if(kinds.has("performance")){
    const evidence=String(person.promotionNote||"").match(/Belegte Clanzeit (\d+)\/(\d+) Tage · API-AG (\d+)\/(\d+) · (\d+)\/(\d+) 3★/);
    return ["Beförderung prüfen",evidence?evidence[1]+"/"+evidence[2]+" Clantage · "+evidence[3]+"/"+evidence[4]+" Angriffe · "+evidence[5]+" von "+evidence[6]+" mit 3★":
      "Belegte Clanzeit und Angriffsleistung erfüllen die gewählten Kriterien"];
  }
  if(kinds.has("loyalty"))return ["Beförderung prüfen","Belegte Clanzeit und Spendenentwicklung erfüllen die Kriterien"];
  const cases=person.reviewCases||[];
  if(cases.length&&cases.every(x=>x.state==="exception"))return ["Ausgeblendet","Diese Prüfung wurde für diesen Clan ausgenommen"];
  if(cases.length&&cases.every(x=>x.state==="acknowledged"||x.state==="exception"))return ["Bereits geprüft","Ein Hinweis wurde bereits quittiert oder ausgeblendet"];
  if(person.rank==="unknown")return ["Rang unklar","Der aktuelle Clash-Rang ist nicht bestätigt"];
  const q=person.performanceQualification;
  if(q&&person.promotionStatus==="Nachweise offen"){
    const missing=[];
    if(!q.timeOK)missing.push("Clanzeit");
    if(!q.countOK)missing.push("Angriffsstichprobe");
    else if(!q.quoteOK)missing.push("3★-Quote");
    if(missing.length)return ["Kriterien noch nicht erreicht",missing.join(" · ")];
  }
  if(["Nachweise offen","Daten prüfen"].includes(person.promotionStatus))return ["Nachweise offen","Aktuelle Clanzeit oder Angriffsdaten nicht bestätigt"];
  if(person.rank==="elder")return ["Keine Empfehlung","Aktuell als Ältester im Clan geführt"];
  return ["Keine Empfehlung","Derzeit keine belegte Beförderungsempfehlung"];
}
/** Goldpass and activity draws are owner-only and need a linked API clan; `cloud` = {active,isOwner,hasApiClan,clanId,clanTag,session}. */
function goldpassAccess(cloud,kind="goldpass"){
  const c=cloud||{};
  if(!(c.active===true&&c.isOwner===true&&c.hasApiClan===true))return null;
  return {owner:true,clanId:c.clanId,clanTag:c.clanTag,session:kind==="activity"?c.activitySession:c.goldpassSession};
}

/* ---- Einladungen / Zugang (cloud-sync.mjs: isInviteCode, createInvite, joinInvite, unblockAccessMember) ----
 * Client gates only; membership, expiry and blocking are decided by the database RPCs. ---- */
const isInviteCode=v=>/^(?:[a-zA-Z0-9_-]{12}|[a-zA-Z0-9_-]{24})$/.test(String(v||""));
/** Owner and Vize may invite; single-use links are valid for 7 days, group links carry an optional label (max 60). */
function createInviteGate({role,reusable,label}){
  if(!["owner","editor"].includes(role))return {ok:false,error:"Nur Besitzer und Vize können einladen."};
  const text=String(label==null?"":label).trim();
  if(text.length>60)return {ok:false,error:"Die Bezeichnung darf maximal 60 Zeichen haben."};
  return {ok:true,error:null,reusable:reusable===true,label:reusable===true?(text||null):null};
}
/** A 24-character code is a group link, a 12-character code a named single-use invitation. */
function joinInviteGate({code,name}){
  if(!isInviteCode(code))return {ok:false,error:"Bitte einen gültigen Einladungscode eingeben."};
  const n=String(name==null?"":name).trim();
  if(!n||n.length>60)return {ok:false,error:"Bitte zuerst deinen Ingame-Namen eingeben."};
  return {ok:true,error:null,rpc:String(code).length===24?"cwl_redeem_reusable_invite":"cwl_redeem_named_invite",name:n};
}
/** Owner may lift any block, a Vize only the block he/she set on a viewer. */
function unblockGate({role,member,userId}){
  const m=member||{};
  return role==="owner"||(role==="editor"&&m.blocked_role==="viewer"&&m.blocked_by===userId&&userId!=null)?{ok:true,error:null}:{ok:false,error:"Keine Berechtigung zum Entsperren."};
}

const api=Object.freeze({STRENGTH_KEYS,normalizePlayerTag,memberById,allKnownMembers,playerSnapshot,normalizeSnapshot,normalizeSnapshots,
  lineupPlayer,playedCount,playedPrefixLength,lastUnlockableDay,usedInLockedDay,reviewLockedForVize,canConfirmDay,buildLockEntry,
  confirmDay,canUnlockDay,confirmedPlanningLocks,REVIEW_PAUSED_MESSAGE,reviewErrorMessage,approveGate,submitSuggestionGate,decideSuggestionGate,manualRosterRestricted,apiManagedRosterMember,manualStrengthAllowed,removeMembers,REMOVE_BLOCKED_API,REMOVE_BLOCKED_REVIEW,effectiveStatus,futureEligibilityCount,fairnessCandidateScore,rotationStats,rotationWeightLabel,availabilityLabel,setFirstDay,setOutFromDay,displayMemberName,duplicateNameKeys,sortIdsByMemberOrder,FIRST_DAY_ERROR,OUT_FROM_ERROR,METRICS,memberMetric,memberFormMode,memberMetricValue,currentCwlTripleRate,currentCwlDisplayProgress,managementOpenCases,managementRowSummary,goldpassAccess,isInviteCode,createInviteGate,joinInviteGate,unblockGate});
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.CWLPlanRules=api;
})(typeof globalThis!=="undefined"?globalThis:this);
