// Global strategic assignment using the existing hard-constraint min-cost
// solver. Unknown future pairings are provisional, not actual attack targets.
import {strategicReliabilityPenalty} from "./cwl-strategic-experiment.mjs";
import {compareUrgentLineupRepair} from "./cwl-strategic-repair.mjs";
const MODES={performance:{rotation:24,medal:8,development:0},balanced:{rotation:90,medal:110,development:12},development:{rotation:100,medal:135,development:65}};
const tag=x=>typeof x==="string"?x.trim().toUpperCase():"";
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
const th=x=>Number.isInteger(x)&&x>=3&&x<=30;
const exact=m=>m.targetDays!=null&&m.targetDays!=="";
function matching(p,a,b){
 const cells=(p?.contexts||[]).filter(c=>c.attackerTh===a&&c.defenderTh===b&&Number.isInteger(c.n)&&c.n>0&&Number.isFinite(c.smoothedStars)&&c.smoothedStars>=0&&c.smoothedStars<=3);
 const n=cells.reduce((s,c)=>s+c.n,0),w=cells.reduce((s,c)=>s+c.n*(c.kind==="cwl"?2:1),0);
 return n>=4&&w?{n,index:cells.reduce((s,c)=>s+c.smoothedStars*c.n*(c.kind==="cwl"?2:1),0)/w}:null;
}
export function planStrategicRest({group,evidence,registered,members,currentPlan,manualLocks,mode,slots,days,planStandard,stableDays=[],explain=false,comparisonPlan=null,shadowRepair=null,urgentRepair=null}){
 const fail=reason=>({ok:false,reason,changes:[],warnings:[]});
 if(!Object.hasOwn(MODES,mode)||!registered?.verified||registered.season!==group?.season||tag(registered.clanTag)!==group.selectedClanTag||registered.observedAt!==group.observedAt||
 !Array.isArray(registered.tags)||!Array.isArray(members)||!Array.isArray(currentPlan)||currentPlan.length!==days||typeof planStandard!=="function"||![15,30].includes(slots)||![5,7].includes(days))return fail("scope");
 const byTag=new Map(members.map(m=>[tag(m.playerTag),m.id])),ids=new Map(members.map(m=>[m.id,m])),reg=new Set(registered.tags);
 if(byTag.size!==members.length||ids.size!==members.length||reg.size!==registered.tags.length)return fail("identity");
 const locks=Array.from({length:days},()=>({locked:false,lineup:[]})),known=new Map(),provisional=[],held=[];
 const base=currentPlan.map(p=>({day:p.day,lineup:[...p.lineup]}));
 if(base.some((p,i)=>p.day!==i+1||p.lineup.length!==slots||new Set(p.lineup).size!==slots||p.lineup.some(id=>!ids.has(id))))return fail("current_plan");
 for(const l of manualLocks||[]){
  if(!Number.isInteger(l.day)||l.day<1||l.day>days||locks[l.day-1].locked||!same(l.lineup,base[l.day-1].lineup))return fail("lock");
  locks[l.day-1]={locked:true,lineup:[...l.lineup]};
 }
 const actualDays=new Set();let lastStarted=0;
 for(const w of group.wars||[]){
  if(!w.ownRoster)continue;
  if(!Number.isInteger(w.day)||w.day<1||w.day>days||actualDays.has(w.day)||w.teamSize!==slots||!["inWar","warEnded"].includes(w.state))return fail("actual_day");
  actualDays.add(w.day);lastStarted=Math.max(lastStarted,w.day);
  const actual=w.ownRoster.map(m=>byTag.get(tag(m.tag)));
  if(!same(actual,base[w.day-1].lineup))return fail("actual_lineup");
  locks[w.day-1]={locked:true,lineup:[...base[w.day-1].lineup]};
 }
 for(const w of group.upcoming||[]){
  if(!Number.isInteger(w.day)||w.day<=lastStarted||w.day>days||actualDays.has(w.day)||known.has(w.day)||w.teamSize!==slots||
    w.status!=="confirmed_preparation_roster"||w.roster?.length!==slots||w.roster.some(m=>!th(m.townHall)))return fail("preparation");
  // The Clash preparation roster can differ from the desired app plan.
  // Do not pretend either has been applied in-game. Future day assignment
  // is a proposal even if the current in-game lineup differs.
  known.set(w.day,w);
 }
 // A missing earlier day could already have started. Keep it frozen; only
 // plan unknown rounds AFTER the latest verified own war/preparation.
 const horizon=Math.max(lastStarted,...known.keys(),0);
 if(!horizon)return fail("unknown_phase");
 for(let d=1;d<=days;d++){
  if(locks[d-1].locked)continue;
  if(!known.has(d)&&d<=horizon){locks[d-1]={locked:true,lineup:[...base[d-1].lineup]};held.push(d)}
  else if(!known.has(d))provisional.push(d);
 }
 const roster=members.map(m=>({...m,participating:m.participating===true&&reg.has(tag(m.playerTag))&&m.cocSyncState!=="former"&&m.participationIntent!=="no"}));
 const active=roster.filter(m=>m.participating);
 const profiles=new Map(evidence.profiles.map(p=>[p.id,p])),strength=new Map((group.clanStrength||[]).map(x=>[x.clanTag,x]));
 const maxRh=Math.max(...active.map(m=>m.townHall)),rules=MODES[mode],match=new Map(),warnings=[];
 const stars=new Map();
 for(const x of group.ownMedals?.stars||[]){
  const t=tag(x.playerTag);
  if(!reg.has(t)||stars.has(t)||!Number.isInteger(x.stars)||x.stars<0||x.stars>days*3)return fail("medal_evidence");
  stars.set(t,x.stars);
 }
 // Unknown future rounds are not missing historical stars. Only the
 // independently verified prefix may establish a complete current total.
 const complete=group.ownMedals?.progressComplete===true||group.ownMedals?.complete===true;
 const pending=new Map(),pendingKeys=new Set();
 for(const w of group.liveTargets||[]){
  if(!group.wars.some(a=>a.day===w.day&&a.warTag===w.warTag&&a.state==="inWar")||w.observedAt!==group.observedAt)continue;
  for(const a of w.attackers||[]){
   const id=byTag.get(tag(a.tag));
   const key=w.day+"|"+id;
   if(id&&base[w.day-1].lineup.includes(id)&&!pendingKeys.has(key)){
    pendingKeys.add(key);pending.set(id,(pending.get(id)||0)+1);
   }
  }
 }
 const peerIndices=new Map();
 for(const m of active)for(let d=1;d<=days;d++){
  const w=known.get(d),p=profiles.get(m.id),dist=new Map();
  if(w)for(const o of w.roster)dist.set(o.townHall,(dist.get(o.townHall)||0)+1);
  const ref=w?[...dist].sort((a,b)=>Math.abs(a[0]-m.townHall)-Math.abs(b[0]-m.townHall)||b[1]-a[1]||b[0]-a[0])[0][0]:m.townHall;
  const cell=matching(p,m.townHall,ref),op=strength.get(w?.opponentTag),pressure=op?.attack?.adjusted==null?1:Math.max(.85,Math.min(1.2,1+(op.attack.adjusted-2.5)*.2));
  // Missing evidence receives neutral form, not a zero. RH mismatch is a
  // modest heuristic, not an expected star forecast. Actual target capacity
  // and primary target matching remain a separate step.
  const general=ref===m.townHall&&p?.previousRhN>0&&p.n>=4&&Number.isFinite(p.score)&&p.score>=0&&p.score<=3?p.score:null;
  // On a revealed opponent day, prefer an adequately sampled current
  // RH matchup. Old equal-RH history still informs general lineup form
  // when current matchup evidence is unavailable or the day is unknown.
  const observed=(w?cell?.index??general:general??cell?.index)??null,key=d+"|"+m.townHall+"|"+ref;
  if(observed!==null){if(!peerIndices.has(key))peerIndices.set(key,[]);peerIndices.get(key).push(observed)}
  match.set(m.id+"|"+d,{cell,ref,observed,key,pressure,
   ...(explain?{formSource:observed===null?"fallback":w?(cell?"matchup":"prior_rh"):(general!==null?"prior_rh":"matchup"),opponentN:op?.attack?.n??0,opponentAverage:op?.attack?.average??null,opponentAdjusted:op?.attack?.adjusted??null}: {})});
 }
 // Missing evidence receives the same-RH peer median when available.
 // General prior-RH form is for lineup costs, not target-specific claims.
 for(const m of active)for(let d=1;d<=days;d++){
  const x=match.get(m.id+"|"+d),peers=(peerIndices.get(x.key)||[]).slice().sort((a,b)=>a-b);
  const median=peers.length?(peers[Math.floor((peers.length-1)/2)]+peers[Math.floor(peers.length/2)])/2:2.5;
  x.index=(x.observed??median)-Math.max(0,x.ref-m.townHall)*.35;
  if(explain&&x.observed===null)x.formSource=peers.length?"peer_median":"neutral";
 }
 const stable=new Set(stableDays.filter(d=>Number.isInteger(d)&&d>=1&&d<=days));
 const dayCosts=active.map(m=>({id:m.id,costs:Array.from({length:days},(_,i)=>{
  const d=i+1,x=match.get(m.id+"|"+d),existing=base[i].lineup.includes(m.id);
  const value=(3-x.index+strategicReliabilityPenalty(profiles.get(m.id),mode))*180*x.pressure+Math.max(0,maxRh-m.townHall)*(known.has(d)?24:12);
  // Only penalize changes to a previously valid published schedule,
  // not a newly constructed standard plan. A confirmed preparation day
  // is more sensitive than a distant provisional slot.
  const stability=stable.has(d)?(known.has(d)?48:24):8;
  return Math.max(0,Math.round(value)+(existing?0:stability));
 })}));
 const countCosts=active.map(m=>({id:m.id,costs:Array.from({length:days},(_,i)=>{
  const n=i+1,lower=stars.get(tag(m.playerTag))||0,need=Math.max(0,Math.ceil(Math.max(0,8-lower)/3)-(pending.get(m.id)||0));
  const observed=profiles.get(m.id),development=observed?.n>=4&&Number.isFinite(observed.score)?Math.max(0,2.6-observed.score):0;
  // Only started wars count as past appearances. Future manual locks
  // already consume ordinal slots in the solver, never add extra medal credit.
  const played=[...actualDays].filter(day=>base[day-1].lineup.includes(m.id)).length;
  // Protect an ordinary first appearance whenever feasible; increasing
  // marginal costs preserve the solver's ordered nth-assignment invariant.
  return n===1?0:Math.round(1600+rules.rotation*(2*n-1)+(complete&&n>played+need?rules.medal:0)-(n<=3?rules.development*development:0));
 })}));
 // Warn only on a clear comparable disadvantage; respect FIX/MUSS regardless.
 if(mode==="performance")for(const m of active)for(const [day] of known){
  if(locks[day-1].locked||m.statuses[day-1]==="out"||!m.fixed&&m.statuses[day-1]!=="must")continue;
  const a=match.get(m.id+"|"+day);
  if(!a.cell||a.cell.n<8)continue;
  const b=active.filter(x=>x.id!==m.id&&x.townHall===m.townHall&&!base[day-1].lineup.includes(x.id)&&!x.fixed&&!exact(x)&&!["must","out"].includes(x.statuses[day-1]))
    .find(x=>{const c=match.get(x.id+"|"+day);return c.cell?.n>=8&&c.ref===a.ref&&c.cell.index-a.cell.index>=.25});
  if(b)warnings.push({day,id:m.id,alternative:b.id});
 }
 const standard=planStandard({members:roster,locks,slots,days});
 if(!standard.ok)return fail("hard_rules");
 let repairComparison=null,chosen;
 const repair=shadowRepair||urgentRepair;
 if(repair){
  if(shadowRepair&&urgentRepair||held.length||!known.has(repair.day)||locks[repair.day-1]?.locked)return fail("repair_phase");
  // Identical objective and registered roster in shadow and gated live paths.
  repairComparison=compareUrgentLineupRepair({planStandard,members:roster,locks,slots,days,
   strategicObjective:{mode,dayCosts,countCosts},preparationDay:repair.day,previousLineup:repair.lineup});
  if(shadowRepair)return repairComparison.ok?{ok:true,shadowOnly:true,comparison:repairComparison}:{...repairComparison,shadowOnly:true};
  if(!repairComparison.ok)return fail(repairComparison.reason||"repair_constraints");
  chosen={dayPlans:repairComparison.plan,counts:repairComparison.counts};
 }else{
  const result=planStandard({members:roster,locks,slots,days,strategicObjective:{mode,dayCosts,countCosts}});
  if(!result.ok)return fail("hard_rules");
  // No statistical zero-appearance exclusion, even if an expensive long
  // augmenting path would defeat the first-seat preference.
  chosen=active.some(m=>standard.counts[m.id]>0&&result.counts[m.id]===0)?standard:result;
 }
 const changes=chosen.dayPlans.flatMap((p,i)=>{
  const added=p.lineup.filter(id=>!base[i].lineup.includes(id)),removed=base[i].lineup.filter(id=>!p.lineup.includes(id));
  return added.length||removed.length?[{day:p.day,added,removed}]:[];
 });
 // Diagnostic evidence only. Never feed these fields back into the optimizer.
 // Keep per-day changes as sets, not invented one-to-one player pairings.
 // A published comparison with the old plan is a separate concern: base can
 // be a fresh standard plan after a rule change, not the last published plan.
 const resultView={ok:true,plan:chosen.dayPlans.map(p=>({day:p.day,lineup:[...p.lineup]})),changes,warnings,provisionalDays:provisional,heldDays:held,
  confirmedDays:[...known.keys()].filter(d=>!locks[d-1].locked),fallback:chosen===standard?"minimum_appearance":null,calibrated:false,
  ...(repairComparison?{repairComparison}: {})};
 if(explain)try{
  const dayById=new Map(dayCosts.map(row=>[row.id,row.costs]));
  const countById=new Map(countCosts.map(row=>[row.id,row.costs]));
  const counts=plan=>new Map(members.map(m=>[m.id,plan.filter(d=>d.lineup.includes(m.id)).length]));
  const before=counts(base),after=counts(resultView.plan);
  const previous=Array.isArray(comparisonPlan)&&comparisonPlan.length===days&&comparisonPlan.every((p,i)=>p?.day===i+1&&Array.isArray(p.lineup)&&p.lineup.length===slots&&new Set(p.lineup).size===slots&&p.lineup.every(id=>ids.has(id)))?comparisonPlan:null;
  const previousCounts=previous?counts(previous):null;
  const rowFor=(id,d)=>{
   const m=ids.get(id),x=match.get(id+"|"+d),p=profiles.get(id);
   if(!m)return null;
   const played=[...actualDays].filter(day=>base[day-1].lineup.includes(id)).length;
   const medalStars=complete?(stars.get(tag(m.playerTag))||0):null;
   const open=pending.get(id)||0;
   return {id,townHall:m.townHall,rule:!roster.find(a=>a.id===id)?.participating?"not_eligible":m.statuses?.[d-1]==="out"?"out":m.fixed?"fixed":m.statuses?.[d-1]==="must"?"must":exact(m)?"exact":"auto",
    targetDays:exact(m)?Number(m.targetDays):null,rotationWeight:m.rotationWeight??null,played,before:before.get(id),after:after.get(id),
    previousPublished:previousCounts?.get(id)??null,
    currentCwlAttacks:(p?.diagnosticCwlAttacks||[]).flatMap(a=>{
     const day=(group.wars||[]).find(w=>group.selectedClanTag+"|cwl:"+w.warTag===a.warKey)?.day;
     return Number.isInteger(day)?[{day,stars:a.stars,destruction:a.destruction,attackerTh:a.attackerTh,defenderTh:a.defenderTh}]:[];
    }),
    medalStars,openAttacks:open,form:x?{source:x.formSource,referenceRh:x.ref,index:x.index,observed:x.observed,
     n:x.formSource==="matchup"?x.cell?.n??0:x.formSource==="prior_rh"?p?.n??0:null}:null,
    reliability:p?.reliability?{performed:p.reliability.performed,missed:p.reliability.missed,verifiedSlots:p.reliability.verifiedSlots}:null,
    dayCost:dayById.get(id)?.[d-1]??null,countCost:after.get(id)>0?countById.get(id)?.[after.get(id)-1]??null:null};
  };
  resultView.decisionDetails={version:1,mode,fallback:resultView.fallback,baseline:"solver_input",days:resultView.plan.filter(d=>!locks[d.day-1].locked).map(d=>{
   const w=known.get(d.day),op=strength.get(w?.opponentTag),original=base[d.day-1].lineup;
   const actual=w&&Array.isArray(w.ownRoster)?w.ownRoster.map(m=>byTag.get(tag(m.tag))):null;
   const actualKnown=actual&&actual.length===slots&&actual.every(Boolean)&&new Set(actual).size===slots;
   const reference=actualKnown?actual:original;
   const added=d.lineup.filter(id=>!reference.includes(id)),removed=reference.filter(id=>!d.lineup.includes(id));
   // All eligible candidates for a future day can be compared on demand,
   // including a swap that was already present when the preview was opened.
   return {day:d.day,opponent:w?{known:true,tag:w.opponentTag,n:op?.attack?.n??0,average:op?.attack?.average??null,adjusted:op?.attack?.adjusted??null,
      pressure:Math.max(.85,Math.min(1.2,1+((op?.attack?.adjusted??2.5)-2.5)*.2))}: {known:false,n:0,average:null,adjusted:null,pressure:1},
    reference:actualKnown?"clash_preparation":"solver_input",added,removed,
    selected:[...d.lineup],previous:previous?{added:d.lineup.filter(id=>!previous[d.day-1].lineup.includes(id)),removed:previous[d.day-1].lineup.filter(id=>!d.lineup.includes(id))}:null,
    players:[...new Set([...d.lineup,...reference,...(previous?.[d.day-1].lineup||[]),...active.map(m=>m.id)])].map(id=>rowFor(id,d.day)).filter(Boolean)};
  })};
 }catch{
  // Diagnostics must never turn an otherwise valid solver result into a failure.
  // A missing trace is explicitly shown as unavailable by the presentation.
 }
 return resultView;
}
