// Pure CWL multi-day assignment engine. Never mutates stored member, lock or profile data.
function planCwl({members = [], archivedMembers = [], locks = [], slots = 15, days = 7, strategicObjective = null} = {}) {
  if (!Number.isInteger(days) || days < 1 || days > 7 || !Number.isInteger(slots) || slots < 1 || slots > 50)
    throw new RangeError('Ungültige Anzahl an CWL-Tagen oder Plätzen.');
  // Optional bounded integer costs for the same global assignment solver.
  const strategic = strategicObjective !== null;
  if (strategic && (!["performance","balanced","development"].includes(strategicObjective?.mode) ||
      !Array.isArray(strategicObjective.dayCosts) || !Array.isArray(strategicObjective.countCosts)))
    throw new RangeError("Ungültige strategische Gewichtung.");
  const roster = members.filter(m => m && m.id);
  const costMap=rows=>{
    const map=new Map();
    for(const row of rows){
      if(!roster.some(m=>m.id===row?.id)||map.has(row.id)||!Array.isArray(row.costs)||
        row.costs.length!==days||row.costs.some(x=>!Number.isSafeInteger(x)||x<0||x>10000))
        throw new RangeError("Ungültige strategische Spielerkosten.");
      map.set(row.id,row.costs);
    }
    return map;
  };
  const dayCosts=strategic?costMap(strategicObjective.dayCosts):new Map();
  const countCosts=strategic?costMap(strategicObjective.countCosts):new Map();
  if([...countCosts.values()].some(v=>v.some((x,i)=>i>0&&x<v[i-1])))throw new RangeError("Strategische Einsatzkosten müssen aufsteigend sein.");
  const all = new Map([...archivedMembers, ...roster].filter(m => m && m.id).map(m => [m.id, m]));
  const counts = Object.fromEntries([...all.keys()].map(id => [id, 0]));
  const playedCounts = {...counts};
  const conflicts = [];
  const notices = [];
  const locked = Array.from({length: days}, (_, d) => !!locks[d]?.locked);
  const plans = Array.from({length: days}, (_, d) => ({day: d + 1, locked: locked[d], lineup: [], warnings: []}));
  const addConflict = text => { if (!conflicts.includes(text)) conflicts.push(text); };
  const participants = roster.filter(m => m.participating && m.cocSyncState !== 'former' && String(m.name || '').trim());
  const active = new Map(participants.map(m => [m.id, m]));
  // Experimental, explicitly requested urgent-day objective. No production
  // caller opts in yet. The reference is not a lock or a published candidate.
  const repair = strategicObjective?.repair ?? null;
  let preserve = null, minimum = new Set(), repairPenalty = 0;
  if (repair !== null) {
    if (!strategic || !Number.isInteger(repair.day) || repair.day < 1 || repair.day > days ||
        locked[repair.day - 1] || !Array.isArray(repair.lineup) || repair.lineup.length !== slots ||
        new Set(repair.lineup).size !== slots || repair.lineup.some(id => !all.has(id)) ||
        !Array.isArray(repair.minimumIds) || new Set(repair.minimumIds).size !== repair.minimumIds.length ||
        repair.minimumIds.some(id => !active.has(id)))
      throw new RangeError("Ungültige kurzfristige Reparaturreferenz.");
    preserve = new Set(repair.lineup);
    minimum = new Set(repair.minimumIds);
    // Each optional seat has at most 10,006 day cost + 10,150 count
    // cost. Forced/locked assignments have no variable objective cost.
    // Thus one extra urgent-day swap dominates the entire ordinary score
    // range. Integer arithmetic remains far below Number.MAX_SAFE_INTEGER.
    repairPenalty = slots * days * 20156 + 1;
  }
  const required = Array.from({length: days}, () => []);
  const available = new Map(participants.map(m => [m.id, []]));
  const lockedCount = new Map();
  const forcedCount = new Map();
  for (let d = 0; d < days; d++) {
    if (!locked[d]) continue;
    const lineup = Array.isArray(locks[d]?.lineup) ? [...locks[d].lineup] : [];
    plans[d].lineup = lineup;
    if (lineup.length !== slots) plans[d].warnings.push(`Gespielter Tag hat ${lineup.length} statt ${slots} Spieler.`);
    if (new Set(lineup).size !== lineup.length) plans[d].warnings.push('Gespielter Tag enthält doppelte Spieler.');
    for (const id of lineup) {
      counts[id] = (counts[id] || 0) + 1;
      playedCounts[id] = (playedCounts[id] || 0) + 1;
      lockedCount.set(id, (lockedCount.get(id) || 0) + 1);
    }
  }
  for (let d = 0; d < days; d++) {
    if (locked[d]) continue;
    const eligible = participants.filter(m => m.statuses?.[d] !== 'out');
    if (eligible.length < slots) addConflict(`Tag ${d + 1}: Nur ${eligible.length} von ${slots} benötigten Spielern verfügbar.`);
    for (const m of eligible) {
      if (m.fixed || m.statuses?.[d] === 'must') {
        required[d].push(m.id);
        forcedCount.set(m.id, (forcedCount.get(m.id) || 0) + 1);
      } else available.get(m.id).push(d);
    }
    if (required[d].length > slots) addConflict(`Tag ${d + 1}: ${required[d].length} Fix-/MUSS-Spieler für ${slots} Plätze.`);
  }
  const exact = new Map();
  for (const m of roster) {
    if (m.fixed || m.targetDays == null || m.targetDays === '') continue;
    const target = Number(m.targetDays);
    if (!Number.isInteger(target) || target < 1 || target >= days) {
      addConflict(`${m.name}: Einsatzziel ${String(m.targetDays)} ist bei ${days} Tagen nicht zulässig (maximal ${days - 1}; für alle Tage „Fix“ nutzen).`);
      continue;
    }
    const played = lockedCount.get(m.id) || 0;
    if (played > target) addConflict(`${m.name}: Bereits ${played} Einsätze gespielt, Ziel nur ${target}.`);
    if (!active.has(m.id)) continue; // Paused and departed players keep their settings, but receive no new assignments.
    const forced = forcedCount.get(m.id) || 0;
    const remaining = target - played - forced;
    if (remaining < 0) addConflict(`${m.name}: ${played + forced} gespielte/Fix-/MUSS-Einsätze überschreiten Ziel ${target}.`);
    if (remaining > (available.get(m.id)?.length || 0))
      addConflict(`${m.name}: Ziel ${target} nicht erreichbar – nur ${played + forced + (available.get(m.id)?.length || 0)} Einsätze möglich.`);
    exact.set(m.id, remaining);
  }
  const futureSeats = required.reduce((sum, ids, d) => sum + (locked[d] ? 0 : Math.max(0, slots - ids.length)), 0);
  const exactDemand = [...exact.values()].reduce((sum, n) => sum + Math.max(0, n), 0);
  if (exactDemand > futureSeats)
    addConflict(`Einsatzziele benötigen ${exactDemand} weitere Plätze, verfügbar sind nach Fix/MUSS nur ${futureSeats}.`);
  const minimumOptional = new Set([...minimum].filter(id => !exact.has(id) &&
    !(lockedCount.get(id) || forcedCount.get(id))));
  if (exactDemand + minimumOptional.size > futureSeats ||
      [...minimumOptional].some(id => !available.get(id)?.length))
    addConflict("Die Mindestteilnahme kann mit diesen Vorgaben nicht eingehalten werden.");

  const assigned = Array.from({length: days}, () => []);
  if (!conflicts.length && futureSeats) {
    // Min-cost circulation with lower bounds: exact targets and daily slots are hard constraints.
    // Each optional nth assignment has rising cost: fair total counts across the whole CWL.
    const S = 0, T = 1, memberNode = new Map(), dayNode = new Map();
    let next = 2;
    for (const m of participants) if (available.get(m.id).length) memberNode.set(m.id, next++);
    for (let d = 0; d < days; d++) if (!locked[d] && slots > required[d].length) dayNode.set(d, next++);
    const SS = next++, TT = next++, graph = Array.from({length: next}, () => []), balance = new Array(next).fill(0);
    const addEdge = (u, v, capacity, cost = 0) => {
      const forward = {to: v, cap: capacity, cost, rev: graph[v].length};
      const reverse = {to: u, cap: 0, cost: -cost, rev: graph[u].length};
      graph[u].push(forward); graph[v].push(reverse);
      return forward;
    };
    const addLower = (u, v, lower, upper, cost = 0) => {
      if (upper < lower) throw new Error('Invalid flow bounds');
      balance[u] -= lower; balance[v] += lower;
      return addEdge(u, v, upper - lower, cost);
    };
    const assignmentEdges = [];
    for (const m of participants) {
      const node = memberNode.get(m.id);
      if (node == null) continue;
      const options = available.get(m.id);
      if (exact.has(m.id)) {
        const needed = exact.get(m.id);
        addLower(S, node, needed, needed);
      } else {
        const previously = (lockedCount.get(m.id) || 0) + (forcedCount.get(m.id) || 0);
        const weight = m.rotationWeight === 'preferred' ? -45 : m.rotationWeight === 'less' ? 45 : 0;
        // One deliberate RAUS on an unlocked day should not automatically cost
        // an entire CWL appearance. Give AUTO rotation a modest, soft preference
        // on other eligible days (weaker than explicit preferred/less rotation).
        // Never overwrite hard daily rules, exact targets or locked lineups.
        const openOutDays = m.statuses?.slice(0, days).filter((status, day) => !locked[day] && status === 'out').length || 0;
        const compensation = openOutDays === 1 && options.length ? -30 : 0;
        const legacy = m.rotationWeight == null ? Math.max(0, Math.min(5, Number(m.priority) || 0)) : 0;
        for (let n = 1; n <= options.length; n++) {
          const cost = (countCosts.get(m.id)?.[previously+n-1] ?? (100 * (2 * (previously + n) - 1))) + weight + compensation - 6 * legacy + (strategic?105:0);
          if (n === 1 && minimumOptional.has(m.id)) addLower(S, node, 1, 1, cost);
          else addEdge(S, node, 1, cost);
        }
      }
      for (const d of options) {
        const day = dayNode.get(d);
        if (day == null) continue;
        const seed = [...String(m.id)].reduce((v, c) => (v * 31 + c.charCodeAt(0)) % 997, 0);
        const preserveCost = preserve && d === repair.day - 1 && !preserve.has(m.id) ? repairPenalty : 0;
        assignmentEdges.push({id: m.id, day: d, edge: addEdge(node, day, 1, (dayCosts.get(m.id)?.[d]??0)+(seed + d * 17) % 7 + preserveCost)});
      }
    }
    for (const [d, node] of dayNode) addLower(node, T, slots - required[d].length, slots - required[d].length);
    addEdge(T, S, futureSeats);
    let demand = 0;
    for (let i = 0; i < SS; i++) {
      if (balance[i] > 0) { addEdge(SS, i, balance[i]); demand += balance[i]; }
      else if (balance[i] < 0) addEdge(i, TT, -balance[i]);
    }
    // Successive shortest augmenting paths with nonnegative reduced costs.
    const potential = new Array(next).fill(0);
    let pushed = 0;
    while (pushed < demand) {
      const dist = new Array(next).fill(Infinity), prevNode = new Array(next).fill(-1), prevEdge = new Array(next).fill(-1);
      dist[SS] = 0;
      const heap = [[0, SS]];
      const push = entry => {
        heap.push(entry); let i = heap.length - 1;
        while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= entry[0]) break; heap[i] = heap[p]; i = p; }
        heap[i] = entry;
      };
      const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
          let i = 0;
          while (i * 2 + 1 < heap.length) {
            let c = i * 2 + 1;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[c][0] >= last[0]) break;
            heap[i] = heap[c]; i = c;
          }
          heap[i] = last;
        }
        return top;
      };
      while (heap.length) {
        const [score, u] = pop();
        if (score !== dist[u]) continue;
        for (let i = 0; i < graph[u].length; i++) {
          const e = graph[u][i]; if (!e.cap) continue;
          const nd = score + e.cost + potential[u] - potential[e.to];
          if (nd < dist[e.to]) { dist[e.to] = nd; prevNode[e.to] = u; prevEdge[e.to] = i; push([nd, e.to]); }
        }
      }
      if (prevNode[TT] < 0) break;
      for (let v = 0; v < next; v++) if (dist[v] < Infinity) potential[v] += dist[v];
      let amount = demand - pushed;
      for (let v = TT; v !== SS; v = prevNode[v]) amount = Math.min(amount, graph[prevNode[v]][prevEdge[v]].cap);
      for (let v = TT; v !== SS; v = prevNode[v]) {
        const e = graph[prevNode[v]][prevEdge[v]];
        e.cap -= amount; graph[v][e.rev].cap += amount;
      }
      pushed += amount;
    }
    if (pushed !== demand) {
      addConflict('Einsatzziele, Tagesregeln und verfügbare Plätze lassen sich über alle Kriegstage nicht gleichzeitig erfüllen. Bitte die Regeln prüfen.');
    } else for (const {id, day, edge} of assignmentEdges) if (edge.cap === 0) assigned[day].push(id);
  }
  // Preserve a tactical seventh-day reserve for players with exactly three
  // appearances: when possible, finish their third appearance by day 6.
  // This is a permutation ONLY: no extra attack is scheduled, no fixed/MUSS/RAUS
  // rule is changed, and all exact target counts remain intact.
  // A 4-appearance donor is preferred for day 7, so leaders can manually
  // exchange that slot later if the three-appearance player still needs stars.
  if (!strategic && !conflicts.length && days === 7 && !locked[6]) {
    const plannedIds = d => new Set([...required[d], ...assigned[d]]);
    const totals = new Map(participants.map(m => [m.id, (lockedCount.get(m.id) || 0) +
      (forcedCount.get(m.id) || 0) +
      assigned.reduce((n, group) => n + Number(group.includes(m.id)), 0)]));
    const finalDay = plannedIds(6);
    const shortFinals = assigned[6]
      .filter(id => totals.get(id) === 3 && active.get(id)?.statuses?.[6] !== 'must');
    for (const id of shortFinals) {
      const receiver = active.get(id);
      if (!receiver || !assigned[6].includes(id)) continue;
      let moved = false;
      for (let d = 5; d >= 0 && !moved; d--) {
        if (locked[d] || receiver.statuses?.[d] === 'out' || plannedIds(d).has(id)) continue;
        const donors = assigned[d].filter(donorId => {
          const donor = active.get(donorId);
          return donorId !== id && !finalDay.has(donorId) &&
            donor?.statuses?.[6] !== 'out' && (totals.get(donorId) || 0) >= 4;
        }).sort((a,b)=>(totals.get(b)||0)-(totals.get(a)||0) ||
          String(a).localeCompare(String(b)));
        if (!donors.length) continue;
        const donorId = donors[0];
        assigned[d].splice(assigned[d].indexOf(donorId), 1, id);
        assigned[6].splice(assigned[6].indexOf(id), 1, donorId);
        finalDay.delete(id);
        finalDay.add(donorId);
        moved = true;
      }
      if (!moved) {
        notices.push(`${receiver.name}: Dritter Einsatz bleibt an Tag 7, da ein früherer Tausch ohne Verletzung der Tagesregeln oder Einsatzziele nicht möglich ist.`);
      }
    }
  }
  const order = new Map(roster.map((m, i) => [m.id, i]));
  const running = Object.fromEntries(Object.keys(counts).map(id => [id, 0]));
  for (let d = 0; d < days; d++) {
    const p = plans[d];
    p.startingCounts = {...running};
    if (!locked[d]) {
      p.lineup = [...new Set([...required[d], ...(!conflicts.length ? assigned[d] : [])])].sort((a, b) => (order.get(a) ?? 999999) - (order.get(b) ?? 999999));
      if (conflicts.length) p.warnings.push(...conflicts);
      if (p.lineup.length !== slots && !conflicts.length) p.warnings.push(`Nur ${p.lineup.length} von ${slots} Plätzen besetzt.`);
    }
    for (const id of p.lineup) if (!locked[d]) counts[id] = (counts[id] || 0) + 1;
    for (const id of p.lineup) running[id] = (running[id] || 0) + 1;
    const previous = d ? plans[d - 1].lineup : [];
    p.rein = d ? p.lineup.filter(id => !previous.includes(id)) : [];
    p.raus = d ? previous.filter(id => !p.lineup.includes(id)) : [];
  }
  if (!conflicts.length) {
    const totals = participants.filter(m => !m.fixed).map(m => counts[m.id] || 0);
    const min = Math.min(...totals), max = Math.max(...totals);
    if (totals.length > 1 && max - min >= 3)
      notices.push(`Die Rotation ist deutlich ungleich verteilt (${max}:${min}). Feste Einsatzziele und Verfügbarkeiten werden eingehalten.`);
  }
  return {ok: conflicts.length === 0, conflicts, notices, dayPlans: plans, counts, playedCounts};
}


// Explicitly accepted lineup, separate from true played-day locks.
// Same pure validation in every browser, including viewer. Never change rules.
function strategicRuleKey(profile) {
 const mode=["balanced","performance","development"].includes(profile.config?.strategicMode)?profile.config.strategicMode:"balanced";
 return JSON.stringify([profile.config?.slots,profile.config?.days,mode,(profile.members||[]).map(m=>[
  m.id,m.playerTag,!!String(m.name||"").trim(),!!m.participating,!!m.fixed,m.cocSyncState??null,m.townHall??null,
  m.targetDays??null,m.rotationWeight??null,m.priority??null,m.participationIntent??null,m.statuses||[]
 ]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
}
// Server and browser use the same accepted-plan semantics. A collector
// observation is supplemental, never an archive or a played-day write.
function strategicObservedContext({profile,clanId,locks=[],live=profile?.cwlLive}={}){
 const s=profile?.strategicPlan,base={locks,live};
 if(s?.source!=="collector"||s.clanId!==clanId||s.season!==live?.season||
  s.clanTag!==live?.clanTag||!Array.isArray(s.observedRounds)||s.observedRounds.length!==profile.config?.days||
  !Number.isFinite(s.observedAt)||s.observedAt>Date.now()+30000)return base;
 const days=profile.config.days,slots=profile.config.slots;
 const all=[...(profile.members||[]),...(profile.archivedMembers||[])],ids=new Set(all.map(m=>m.id));
 const nextLocks=Array.from({length:days},(_,i)=>locks[i]||{locked:false,lineup:[]});
 const rounds=Array.from({length:days},(_,i)=>live.rounds?.[i]||{available:false});
 const order={preparation:1,inWar:2,warEnded:3};
 for(let i=0;i<days;i++){
  const w=s.observedRounds[i],local=rounds[i];
  if(!w?.available)continue;
  if(w.day!==i+1||!/^#[0289PYLQGRJCUV]{3,15}$/.test(w.warTag||"")||!Object.hasOwn(order,w.state))return base;
  if(local.available===true&&(local.warTag!==w.warTag||!Object.hasOwn(order,local.state)))return base;
  if(local.available&&order[local.state]>order[w.state])continue;
  if(w.state!=="preparation"){
   if(!Array.isArray(w.lineup)||w.lineup.length!==slots||new Set(w.lineup).size!==slots||w.lineup.some(id=>!ids.has(id)))return base;
   if(nextLocks[i]?.locked&&(nextLocks[i].lineup.length!==slots||!w.lineup.every(id=>nextLocks[i].lineup.includes(id))))return base;
   if(!nextLocks[i]?.locked)nextLocks[i]={locked:true,lineup:[...w.lineup],source:"coc-roster-fixed-readonly"};
  }
  if(!local.available||order[local.state]<order[w.state])rounds[i]={available:true,day:w.day,warTag:w.warTag,state:w.state};
 }
 return {locks:nextLocks,live:{...live,rounds}};
}

function resolvePublishedStrategicPlan({profile,clanId,locks,standard,live=profile?.cwlLive}={}){
 const s=profile?.strategicPlan;
 if(!s)return {status:"none",plan:standard};
 const stale=()=>({status:"stale",plan:standard});
 const days=profile.config?.days,slots=profile.config?.slots;
 if(!standard?.ok||!clanId||s.version!==1||s.clanId!==clanId||s.ruleKey!==strategicRuleKey(profile)||
  s.season!==live?.season||s.clanTag!==live?.clanTag||!/^#[0289PYLQGRJCUV]{3,15}$/.test(s.anchorWarTag||"")||
  !Array.isArray(live?.rounds)||!live.rounds.some(w=>w.available===true&&w.warTag===s.anchorWarTag)||
  profile.cwlLiveIgnoredSeason===s.season||!Array.isArray(s.plan)||s.plan.length!==days||
  !Array.isArray(s.registeredTags)||s.registeredTags.length<slots||s.registeredTags.length>50||
  new Set(s.registeredTags).size!==s.registeredTags.length||s.registeredTags.some(t=>typeof t!=="string"||!/^#[0289PYLQGRJCUV]{3,15}$/.test(t)))return stale();
 const members=profile.members||[],all=[...(profile.archivedMembers||[]),...members],map=new Map(all.map(m=>[m.id,m]));
 if(new Set(members.map(m=>m.id)).size!==members.length)return stale();
 const active=members.filter(m=>m.participating&&m.cocSyncState!=="former"&&m.participationIntent!=="no"&&String(m.name||"").trim()&&s.registeredTags.includes(m.playerTag));
 // An accepted unplayed day is not a hard lock. When the actual war
 // starts, the actual lineup takes precedence. Recheck all remaining rules.
 const counts=Object.fromEntries(all.map(m=>[m.id,0])),running={...counts},dayPlans=[];
 const equal=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
 for(let i=0;i<days;i++){
  const d=s.plan[i],locked=!!locks?.[i]?.locked,actual=locks?.[i]?.lineup;
  if(d?.day!==i+1||!Array.isArray(d.lineup)||d.lineup.length!==slots||new Set(d.lineup).size!==slots)return stale();
  const lineup=locked?[...(actual||[])]:[...d.lineup];
  if(lineup.length!==slots||new Set(lineup).size!==slots||lineup.some(id=>!map.has(id)))return stale();
  const round=live.rounds[i];
  // An observed started war with unresolved participant IDs must not be
  // displayed as a strategic future assignment.
  if(round?.available&&["inWar","warEnded"].includes(round.state)&&!locked)return stale();
  if(!locked){
   if(lineup.some(id=>!active.some(m=>m.id===id&&m.statuses?.[i]!=="out")))return stale();
   if(active.some(m=>m.statuses?.[i]!=="out"&&(m.fixed||m.statuses?.[i]==="must")&&!lineup.includes(m.id)))return stale();
  }
  const previous=dayPlans.at(-1)?.lineup||[];
  dayPlans.push({...standard.dayPlans[i],locked,lineup,startingCounts:{...running},
   rein:i?lineup.filter(id=>!previous.includes(id)):[],raus:i?previous.filter(id=>!lineup.includes(id)):[]});
  for(const id of lineup){counts[id]=(counts[id]||0)+1;running[id]=(running[id]||0)+1}
 }
 if(active.some(m=>!m.fixed&&m.targetDays!=null&&m.targetDays!==""&&counts[m.id]!==Number(m.targetDays)))return stale();
 // No automatic statistical exclusion compared with ordinary rotation.
 if(active.some(m=>standard.counts[m.id]>0&&!counts[m.id]))return stale();
 // Unregistered FIX/MUSS must not disappear silently from a published plan.
 if(members.some(m=>m.participating&&m.cocSyncState!=="former"&&!active.includes(m)&&
  (m.fixed||m.targetDays!=null&&m.targetDays!==""||m.statuses?.some((v,i)=>i<days&&!locks?.[i]?.locked&&v==="must"))))return stale();
 return {status:"published",plan:{...standard,dayPlans,counts,notices:["Strategische Aufstellung übernommen."]}};
}

// Browser is a classic script; Node's test runner imports the exact same implementation.
if (typeof window !== "undefined") window.CWLPlanningCore = Object.freeze({planCwl,strategicRuleKey,resolvePublishedStrategicPlan,strategicObservedContext});
if (typeof module !== "undefined" && module.exports) module.exports = {planCwl,strategicRuleKey,resolvePublishedStrategicPlan,strategicObservedContext};
// Deno Edge runs this classic script as a static side-effect import; no runtime eval.
if (typeof Deno !== "undefined" && typeof window === "undefined") globalThis.CWLPlanningCore=Object.freeze({planCwl,strategicRuleKey,resolvePublishedStrategicPlan,strategicObservedContext});
// Browser module workers use the same pure solver without a DOM.
if (typeof WorkerGlobalScope !== "undefined" && globalThis instanceof WorkerGlobalScope) globalThis.CWLPlanningCore=Object.freeze({planCwl,strategicRuleKey,resolvePublishedStrategicPlan,strategicObservedContext});
