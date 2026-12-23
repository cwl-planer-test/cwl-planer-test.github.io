// Research-only pure entry point: caller must supply a verified same-cycle
// previous assignment, the current registered roster, and confirmed preparation
// day. No inference from open attacks, timestamps or untrusted client input.
export function compareUrgentLineupRepair({planStandard, members, locks=[], slots, days,
  strategicObjective, preparationDay, previousLineup}={}) {
  if (typeof planStandard !== "function" || !strategicObjective || strategicObjective.repair ||
      !Array.isArray(members) || !Array.isArray(locks) ||
      ![15,30].includes(slots) || ![5,7].includes(days) ||
      !Number.isInteger(preparationDay) || preparationDay<1 || preparationDay>days ||
      locks[preparationDay-1]?.locked ||
      !Array.isArray(previousLineup) || previousLineup.length!==slots ||
      new Set(previousLineup).size!==slots)
    return {ok:false,reason:"repair_reference"};
  const byId=new Map(members.map(m=>[m.id,m]));
  if(byId.size!==members.length || previousLineup.some(id=>!byId.has(id)))
    return {ok:false,reason:"repair_reference"};
  const standard=planStandard({members,locks,slots,days});
  if(!standard.ok)return {ok:false,reason:"hard_rules",conflicts:standard.conflicts};
  const ordinary=planStandard({members,locks,slots,days,strategicObjective});
  const minimumIds=members.filter(m=>m.participating&&m.cocSyncState!=="former"&&
    String(m.name||"").trim()&&standard.counts[m.id]>0).map(m=>m.id);
  // Match the actual non-repair path, including its minimum-appearance fallback.
  const normal=ordinary.ok&&minimumIds.some(id=>!ordinary.counts[id])?standard:ordinary;
  const repaired=planStandard({members,locks,slots,days,strategicObjective:{
    ...strategicObjective,repair:{day:preparationDay,lineup:[...previousLineup],minimumIds}
  }});
  if(!repaired.ok)return {ok:false,reason:"repair_constraints",conflicts:repaired.conflicts};
  const changes=result=>{
    if(!result.ok)return null;
    const lineup=result.dayPlans[preparationDay-1].lineup;
    return {added:lineup.filter(id=>!previousLineup.includes(id)),
      removed:previousLineup.filter(id=>!lineup.includes(id))};
  };
  const delta=changes(repaired),previous=new Set(previousLineup),d=preparationDay-1;
  const eligible=m=>m.participating===true&&m.cocSyncState!=="former"&&String(m.name||"").trim()&&m.statuses?.[d]!=="out";
  const requiredRemovals=delta.removed.flatMap(id=>{
   const m=byId.get(id);
   return !eligible(m)?[{id,reason:m.statuses?.[d]==="out"?"out":"not_eligible"}]:[];
  });
  const requiredAdditions=delta.added.flatMap(id=>{
   const m=byId.get(id);
   return eligible(m)&&!previous.has(id)&&(m.fixed||m.statuses?.[d]==="must")?[{id,reason:m.fixed?"fixed":"must"}]:[];
  });
  return {ok:true,day:preparationDay,normal:changes(normal),repair:delta,
    explanation:{minimumSwaps:delta.added.length,requiredRemovals,requiredAdditions,
     otherNecessarySwaps:delta.added.length-Math.max(requiredRemovals.length,requiredAdditions.length),
     constraints:["daily_rules","exact_targets","minimum_appearance","started_rosters"]},
    plan:repaired.dayPlans.map(d=>({day:d.day,lineup:[...d.lineup]})),
    counts:repaired.counts,minimumIds,shadowOnly:true};
}

// Read-only research policy: explicit lead-time scenario, no default and no
// automatic activation. Only a previously published same-cycle preparation
// lineup can serve as the reference; current rules are always authoritative.
export function selectUrgentRepairReference({saved,review,clanId,clanTag,projection,observedRounds,locks,ruleKey,now,maxLeadMs}={}){
 const fail=reason=>({ok:false,reason});
 const p=saved?.profile_json,s=saved?.previous_published_snapshot;
 const slots=p?.config?.slots,days=p?.config?.days,season=review?.season,asOf=projection?.group?.observedAt;
 const reg=projection?.registered,quality=projection?.quality;
 const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
 if(!Number.isSafeInteger(maxLeadMs)||maxLeadMs<=0||maxLeadMs>86400000)return fail("lead_policy_required");
 if(![15,30].includes(slots)||![5,7].includes(days)||!review?.cycle_id||saved.previous_published_cycle!==review.cycle_id||
    s?.version!==1||s.source!=="collector"||s.clanId!==clanId||s.clanTag!==clanTag||s.season!==season||
    p.cwlLive?.season!==season||p.cwlLive?.clanTag!==clanTag||projection?.status!=="preview_data"||
    projection.group?.season!==season||projection.group?.selectedClanTag!==clanTag||
    reg?.verified!==true||reg.season!==season||reg.clanTag!==clanTag||reg.observedAt!==asOf||
    !same(s.registeredTags,reg.tags)||!Number.isSafeInteger(saved.automatic_revision)||
    saved.automatic_revision>saved.revision||!Number.isFinite(s.observedAt)||s.observedAt>asOf||
    !Number.isFinite(asOf)||!Number.isFinite(now)||asOf>now||!Number.isFinite(quality?.validUntil)||quality.validUntil<=now||
    quality.validUntil>asOf+300000)return fail("reference_scope");
 if(!Array.isArray(observedRounds)||observedRounds.length!==days||!Array.isArray(s.observedRounds)||s.observedRounds.length!==days||
    !Array.isArray(locks)||locks.length!==days||!Array.isArray(s.plan)||s.plan.length!==days)return fail("reference_shape");
 const all=[...(p.members||[]),...(p.archivedMembers||[])],byId=new Map(all.map(m=>[m.id,m]));
 if(byId.size!==all.length||s.plan.some((d,i)=>d?.day!==i+1||!Array.isArray(d.lineup)||d.lineup.length!==slots||
    new Set(d.lineup).size!==slots||d.lineup.some(id=>!byId.has(id))))return fail("reference_shape");
 const lastStarted=observedRounds.reduce((n,w)=>w?.available===true&&["inWar","warEnded"].includes(w.state)?Math.max(n,w.day):n,0);
 const day=lastStarted+1,round=observedRounds[day-1],prior=s.observedRounds[day-1];
 if(day>days||round?.day!==day||round.available!==true||round.state!=="preparation"||locks[day-1]?.locked||
    prior?.day!==day||prior.available!==true||prior.state!=="preparation"||prior.warTag!==round.warTag||
    !/^#[0289PYLQGRJCUV]{3,15}$/.test(round.warTag||"")||
    observedRounds.slice(0,day-1).some((w,i)=>w?.day!==i+1||w.available!==true||!["inWar","warEnded"].includes(w.state)||!locks[i]?.locked))
   return fail("not_same_preparation");
 // Previously started actual lineups are immutable. A former prep day can
 // have started with a different in-game lineup; only current locks win.
 for(let i=0;i<day-1;i++){
  const old=s.observedRounds[i],current=observedRounds[i];
  if(old?.available===true&&(old.warTag!==current.warTag||
     (["inWar","warEnded"].includes(old.state)&&!same(old.lineup,locks[i].lineup))))
    return fail("reference_history");
 }
 const marker=s.urgentRepair,continued=marker!==undefined;
 const windows=quality.preparationWindows;
 const w=Array.isArray(windows)?windows.filter(w=>w.day===day&&w.warTag===round.warTag):[];
 if(w.length!==1||!Number.isSafeInteger(w[0].startAt)||w[0].startAt<=now||
    quality.validUntil>w[0].startAt||(!continued&&w[0].startAt-asOf>maxLeadMs))return fail("outside_verified_window");
 // Compare full rule fingerprints except daily status fields. No inference
 // from attack count, form, profile names or opponent ratings. Other-day
 // rule changes may be solved globally, but cannot trigger urgent repair.
 let a,b;
 try{a=JSON.parse(s.ruleKey);b=JSON.parse(ruleKey)}catch{return fail("rule_fingerprint")}
 if(!Array.isArray(a)||!Array.isArray(b)||a.length!==4||b.length!==4||
    a[0]!==slots||b[0]!==slots||a[1]!==days||b[1]!==days||
    ![a[2],b[2]].every(m=>["balanced","performance","development"].includes(m))||![a[3],b[3]].every(rows=>Array.isArray(rows)&&
      rows.length<=200&&rows.every(r=>Array.isArray(r)&&r.length===12&&typeof r[0]==="string"&&Array.isArray(r[11]))&&
      new Set(rows.map(r=>r[0])).size===rows.length))return fail("rule_fingerprint");
 if(a[2]!==b[2])return fail("mode_changed");
 const old=new Map(a[3].map(r=>[r[0],r])),changes=[];
 if(old.size!==b[3].length&&!continued)return fail("other_rule_change");
 for(const row of b[3]){
  const before=old.get(row[0]);
  if(!before){if(continued)continue;return fail("other_rule_change")}
  if(before[1]!==row[1])return fail("reference_identity");
  if(!continued&&JSON.stringify(before.slice(0,11))!==JSON.stringify(row.slice(0,11)))return fail("other_rule_change");
  const x=before[11][day-1]??"auto",y=row[11][day-1]??"auto";
  if(!["auto","must","out"].includes(x)||!["auto","must","out"].includes(y))return fail("rule_fingerprint");
  if(x!==y)changes.push({id:row[0],before:x,after:y});
 }
 // A simulated previously accepted repair can keep its own latest lineup
 // stable on subsequent score-only reads. Never restart from the pre-repair
 // team. This marker is only consumed by the explicit shadow path.
 if(continued&&(!marker||marker.version!==1||marker.cycleId!==review.cycle_id||
    marker.day!==day||marker.warTag!==round.warTag||!Number.isSafeInteger(marker.startAt)||marker.startAt<=s.observedAt||
    marker.ruleKey!==s.ruleKey||marker.referenceRevision!==saved.automatic_revision||
    marker.referenceObservedAt!==s.observedAt||!same(marker.lineup,s.plan[day-1].lineup)))
   return fail("repair_marker_mismatch");
 if(!continued&&(!changes.length||saved.automatic_revision===saved.revision))return fail("no_target_rule_change");
 if(s.ruleKey!==ruleKey&&saved.automatic_revision===saved.revision)return fail("rule_fingerprint");
 return {ok:true,kind:continued?"continuation":"initial",day,warTag:round.warTag,startAt:w[0].startAt,leadMs:w[0].startAt-asOf,
   referenceObservedAt:s.observedAt,referenceRevision:saved.automatic_revision,lineup:[...s.plan[day-1].lineup],changes};
}
