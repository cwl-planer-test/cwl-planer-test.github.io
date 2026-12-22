// Orchestration contract for one checked retry after a stale profile CAS.
// Still isolated: commitChecked MUST be an atomic server operation, not
// a plain PostgREST update following a client-side permission check.
import {prepareMemberRuleMerge,mergeMemberRules} from "./cloud-member-rule-merge.mjs";
import {sanitizeSnapshot,clashTime,tagOf} from "./cwl-live-core.mjs?v=1.74.0";
const validTag=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t||"");
const sameSet=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
const fail=(reason,extra={})=>({ok:false,reason,...extra});
const clone=v=>JSON.parse(JSON.stringify(v));
export const scopeEqual=(a,b)=>!!a&&!!b&&["clanId","clanTag","actor","role","cycleId","season","locked"].every(k=>a[k]===b[k]);
export const usableScope=s=>s&&typeof s.clanId==="string"&&!!s.clanId&&typeof s.actor==="string"&&!!s.actor&&
 validTag(s.clanTag)&&["owner","editor"].includes(s.role)&&typeof s.cycleId==="string"&&!!s.cycleId&&
 /^20\d\d-(0[1-9]|1[0-2])$/.test(s.season||"")&&typeof s.locked==="boolean"&&!(s.role==="editor"&&s.locked);
const positiveInt=n=>Number.isSafeInteger(n)&&n>=0;

// Only live CWL for the first automatic retry path. A partial response
// can legitimately have unknown future opponents, but cannot lose a
// previously known war or contradict a known war phase.
export function validateMergedMemberPlan({profile,scope,observation,core,now=Date.now()}={}){
 if(!usableScope(scope)||!profile||!core?.planCwl||!Number.isFinite(observation?.observedAt)||
  now-observation.observedAt<0||now-observation.observedAt>15000)return fail("fresh_phase_required");
 const payload=observation.payload,live=sanitizeSnapshot(payload),stored=profile.cwlLive;
 if(!live||payload.pending||live.clanTag!==scope.clanTag||live.season!==scope.season||
  stored?.clanTag!==scope.clanTag||stored?.season!==scope.season||
  profile.cwlLiveIgnoredSeason===scope.season||profile.cocManualEmergency?.pending)return fail("season_or_live_scope");
 const days=profile.config.days,slots=profile.config.slots;
 // Five-war leagues may have two explicit unavailable padding days.
 const exactRounds=rounds=>Array.isArray(rounds)&&rounds.length>=days&&rounds.length<=7&&
  rounds.slice(days).every((r,i)=>r?.day===days+i+1&&r.available===false);
 if(!exactRounds(live.rounds)||!exactRounds(stored.rounds)||
  (live.warCount!=null&&live.warCount!==days)||
  !live.rounds.some(r=>r.available&&["preparation","inWar"].includes(r.state)))return fail("live_rounds_incomplete");
 let validUntil=Infinity;
 const locks=clone(profile.locks);
 const roster=[...(profile.members||[]),...(profile.archivedMembers||[])],byTag=new Map(),ids=new Set();
 for(const m of roster){
  if(typeof m?.id!=="string"||!m.id||ids.has(m.id))return fail("ambiguous_roster");
  ids.add(m.id);
  if(!m.playerTag)continue;
  const tag=tagOf(m.playerTag);
  if(!validTag(tag)||byTag.has(tag))return fail("ambiguous_roster");
  byTag.set(tag,m.id);
 }
 for(let i=0;i<days;i++){
  const r=live.rounds[i],prior=stored.rounds[i],lock=locks[i];
  if(!prior||prior.day!==i+1||r.day!==i+1||prior.available!==r.available||
    (r.available&&(prior.warTag!==r.warTag||prior.state!==r.state)))return fail("phase_changed",{day:i+1});
  if(!r.available){if(lock.locked)return fail("unknown_locked_day",{day:i+1});continue}
  const start=clashTime(r.startTime),end=clashTime(r.endTime);
  if(clashTime(prior.startTime)!==start||clashTime(prior.endTime)!==end||r.teamSize!==slots||!Number.isFinite(start)||!Number.isFinite(end)||start>=end||
    (r.state==="preparation"&&start<=now+30000)||
    (r.state==="inWar"&&(start>now||end<=now))||
    (r.state==="warEnded"&&end>now))return fail("phase_or_format_changed",{day:i+1});
  if(r.state==="preparation")validUntil=Math.min(validUntil,start-30000);
  if(r.state==="inWar")validUntil=Math.min(validUntil,end);
  const tags=r.clan.members.map(m=>m.tag),priorTags=(prior.clan?.members||[]).map(m=>tagOf(m.tag));
  if(tags.length!==slots||!sameSet(tags,priorTags))return fail("actual_roster_changed",{day:i+1});
  const lineup=tags.map(t=>byTag.get(t));
  if(lineup.some(id=>!id)||new Set(lineup).size!==slots)return fail("unknown_actual_player",{day:i+1});
  if(r.state==="preparation"){if(lock.locked)return fail("unexpected_lock",{day:i+1});continue}
  if(lock.locked&&!sameSet(lock.lineup,lineup))return fail("locked_roster_changed",{day:i+1});
  locks[i]={...lock,locked:true,lineup:lock.locked?[...lock.lineup]:lineup};
 }
 let plan;
 try{plan=core.planCwl({members:profile.members,archivedMembers:profile.archivedMembers,locks,slots,days})}
 catch{return fail("solver_error")}
 if(!plan?.ok)return fail("combined_plan_invalid",{conflicts:(plan?.conflicts||[]).slice(0,8)});
 if(!Array.isArray(plan.dayPlans)||plan.dayPlans.length!==days||plan.dayPlans.some((p,i)=>
  p.day!==i+1||!Array.isArray(p.lineup)||p.lineup.length!==slots||new Set(p.lineup).size!==slots||
  (locks[i].locked&&!sameSet(p.lineup,locks[i].lineup))))return fail("combined_plan_invalid");
 return {ok:true,plan,locks,validUntil};
}

// readLatest returns a freshly authorized raw profile, revision and
// membership/review scope. readObservation gets a fresh authenticated
// Clash response. isCurrent checks the original local draft/session.
// commitChecked atomically checks scope, revision, exact remote baseline
// and observation bounds; false/missing acknowledgements are NOT success.
export async function retryMemberRuleConflict({scope,baseRevision,rawBase,base,local,
 readLatest,readObservation,isCurrent,commitChecked,core,clock=()=>Date.now(),serverValidatesOnly=false}={}){
 if(!usableScope(scope)||!positiveInt(baseRevision)||typeof readLatest!=="function"||
  (!serverValidatesOnly&&typeof readObservation!=="function")||typeof isCurrent!=="function"||
  typeof commitChecked!=="function")return fail("retry_unavailable");
 const expected=clone(scope),current=()=>isCurrent()===true;
 if(!current())return fail("local_context_changed");
 let remote,observation,merge,commitStarted=false;
 try{
  const original=clone({rawBase,base,local});
  remote=await readLatest(expected);
  if(!current())return fail("local_context_changed");
  if(!scopeEqual(expected,remote?.scope)||!positiveInt(remote.revision)||remote.revision<=baseRevision)
   return fail("remote_scope_changed");
  merge=prepareMemberRuleMerge({...original,remote:remote.profile});
  if(!merge.ok)return merge;
  // Browser integration delegates fresh Clash verification to the checked
  // Edge endpoint. Never label a cached client payload as a fresh observation.
  // Existing isolated callers can still perform the extra local validation.
  if(!serverValidatesOnly){
   observation=await readObservation(expected);
   if(!current())return fail("local_context_changed");
   const checked=validateMergedMemberPlan({profile:merge.merged,scope:expected,observation,core,now:clock()});
   if(!checked.ok)return checked;
   const commitNow=clock();
   if(!Number.isFinite(commitNow)||commitNow<observation.observedAt||commitNow-observation.observedAt>15000)return fail("fresh_phase_required");
   if(commitNow>=checked.validUntil)return fail("phase_or_format_changed");
  }
  if(!current())return fail("local_context_changed");
  commitStarted=true;
  const result=await commitChecked({scope:expected,expectedRevision:remote.revision,
   expectedProfile:remote.profile,profile:merge.merged,requiresWrite:merge.requiresWrite,
   observedAt:observation?.observedAt??null});
  // Only an explicit atomic rejection with a no-write guarantee is final.
  // Missing or malformed acknowledgements might follow a successful write.
  if(result?.ok===false&&result.written===false){
   const reason=["combined_plan_invalid","phase_changed","phase_or_format_changed","actual_roster_changed","fresh_phase_required","season_or_live_scope"].includes(result.reason)?result.reason:"checked_commit_rejected";
   return fail(reason);
  }
  if(result?.ok!==true||!positiveInt(result.revision)||
   result.revision!==remote.revision+(merge.requiresWrite?1:0)||
   result.written!==merge.requiresWrite)return fail("commit_outcome_unknown",{mustReadLatest:true});
  // A new local edit or clan switch while the server is committing must
  // never cause caller hydration of the older result.
  return {ok:true,revision:result.revision,profile:merge.merged,written:result.written,
   localChanges:merge.localChanges,remoteChanges:merge.remoteChanges,mayHydrate:current()};
 }catch{return fail(commitStarted?"commit_outcome_unknown":"retry_failed",{mustReadLatest:commitStarted})}
}


// The first checked write is confirmed. Rebase only the additional local
// intent against that exact result; preserve any concurrent remote fields.
// A second checked commit is bounded to one attempt. Never use ordinary UPDATE.
export async function continueConfirmedMemberRuleCommit({scope,confirmed,previousDraft,nextDraft,normalize,isCurrent,commitChecked}={}){
 if(!usableScope(scope)||confirmed?.ok!==true||!positiveInt(confirmed.revision)||
  typeof normalize!=="function"||typeof isCurrent!=="function"||typeof commitChecked!=="function")
  return fail("retry_unavailable");
 let began=false;
 try{
  if(!isCurrent())return fail("local_context_changed");
  const raw=clone(confirmed.profile),normalized=normalize(clone(raw));
  const rebase=mergeMemberRules({base:previousDraft,local:nextDraft,remote:normalized});
  if(!rebase.ok)return rebase;
  const projected=prepareMemberRuleMerge({rawBase:raw,base:normalized,local:rebase.merged,remote:raw});
  if(!projected.ok)return projected;
  if(!isCurrent())return fail("local_context_changed");
  began=true;
  const receipt=await commitChecked({scope,expectedRevision:confirmed.revision,expectedProfile:raw,
   profile:projected.merged,requiresWrite:projected.requiresWrite,observedAt:null});
  if(receipt?.ok===false&&receipt.written===false)return fail(
   receipt.reason==="combined_plan_invalid"?"combined_plan_invalid":"checked_commit_rejected");
  if(receipt?.ok!==true||receipt.written!==projected.requiresWrite||
   receipt.revision!==confirmed.revision+(projected.requiresWrite?1:0))
   return fail("commit_outcome_unknown",{mustReadLatest:true});
  return {ok:true,profile:projected.merged,revision:receipt.revision,written:receipt.written,mayHydrate:isCurrent()};
 }catch{return fail(began?"commit_outcome_unknown":"retry_failed",{mustReadLatest:began})}
}
