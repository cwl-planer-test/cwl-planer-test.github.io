// Pure conservative three-way merge. No I/O, authorization, CAS, or
// solver verdict. A candidate is NOT permission to save. The caller must
// freshly verify role, plan cycle/lock, actual Clash phase and solver validity.
const RULES=new Set(["participating","fixed","targetDays","rotationWeight","statuses"]);
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const canon=v=>JSON.stringify(v,(_key,x)=>object(x)?
 Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const same=(a,b)=>canon(a)===canon(b);
const copy=v=>JSON.parse(JSON.stringify(v));
const status=v=>["auto","must","out"].includes(v);
function validRules(m){
 return typeof m.participating==="boolean"&&typeof m.fixed==="boolean"&&
  (m.targetDays===null||Number.isInteger(m.targetDays)&&m.targetDays>=1&&m.targetDays<=7)&&
  (m.rotationWeight===null||["preferred","balanced","less"].includes(m.rotationWeight))&&
  Array.isArray(m.statuses)&&m.statuses.length===7&&m.statuses.every(status);
}
function profileShape(p){
 if(!object(p)||typeof p.id!=="string"||!p.id||!object(p.config)||
  ![5,7].includes(p.config.days)||![15,30].includes(p.config.slots)||
  !Array.isArray(p.members)||!Array.isArray(p.locks)||p.locks.length!==7||p.locks.some(l=>!object(l)||typeof l.locked!=="boolean"||!Array.isArray(l.lineup))||
  (p.cwlLive!=null&&(!object(p.cwlLive)||!Array.isArray(p.cwlLive.rounds))))return false;
 const ids=new Set(),tags=new Set();
 for(const m of p.members){
  if(!object(m)||typeof m.id!=="string"||!m.id||ids.has(m.id)||!validRules(m))return false;
  if(typeof m.playerTag!=="string")return false;
  const tag=m.playerTag.trim().toUpperCase();
  if(tag&&tags.has(tag))return false;
  ids.add(m.id);if(tag)tags.add(tag);
 }
 return true;
}
const outsideMembers=p=>Object.fromEntries(Object.entries(p).filter(([k])=>k!=="members"&&k!=="updatedAt"));
const otherFields=m=>Object.fromEntries(Object.entries(m).filter(([k])=>!RULES.has(k)));
function delta(base,next){
 const changes=[];
 for(const key of RULES){
  if(key==="statuses"){
   for(let i=0;i<7;i++)if(base.statuses[i]!==next.statuses[i])changes.push({field:key,day:i+1,value:next.statuses[i]});
  }else if(!same(base[key],next[key]))changes.push({field:key,value:next[key]});
 }
 return changes;
}
const fieldKey=c=>c.field==="statuses"?"day:"+c.day:c.field;
function frozenDays(p){
 const set=new Set();
 for(let i=0;i<7;i++)if(p.locks[i]?.locked===true)set.add(i+1);
 for(const r of p.cwlLive?.rounds||[])if(r?.available===true&&["inWar","warEnded"].includes(r.state)&&Number.isInteger(r.day))set.add(r.day);
 return set;
}
export function mergeMemberRules({base,local,remote}={}){
 const fail=(reason,conflicts=[])=>({ok:false,reason,conflicts});
 if(![base,local,remote].every(profileShape))return fail("invalid_profile");
 if(!same(outsideMembers(base),outsideMembers(local))||!same(outsideMembers(base),outsideMembers(remote)))return fail("non_member_change");
 if(local.members.length!==base.members.length||remote.members.length!==base.members.length)return fail("roster_changed");
 const merged=copy(remote),frozen=frozenDays(remote),localChanges=[],remoteChanges=[],conflicts=[];
 for(let i=0;i<base.members.length;i++){
  const b=base.members[i],l=local.members[i],r=remote.members[i],m=merged.members[i];
  if(b.id!==l.id||b.id!==r.id||!same(otherFields(b),otherFields(l))||!same(otherFields(b),otherFields(r)))return fail("roster_or_member_metadata_changed");
  const ld=delta(b,l),rd=delta(b,r),remoteByField=new Map(rd.map(c=>[fieldKey(c),c]));
  const localOnly=[],remoteOnly=rd.filter(c=>!ld.some(d=>fieldKey(d)===fieldKey(c)));
  for(const c of ld){
   const other=remoteByField.get(fieldKey(c));
   if(c.field==="statuses"&&(c.day>base.config.days||frozen.has(c.day))){
    conflicts.push({id:b.id,field:c.field,day:c.day,reason:"day_not_editable"});continue;
   }
   if(other&&!same(other.value,c.value)){conflicts.push({id:b.id,field:c.field,...(c.day?{day:c.day}:{}),reason:"different_values",local:c.value,remote:other.value});continue}
   if(!other)localOnly.push(c);
  }
  // Distinct days can be combined; independently changed planning-wide
  // rules for the SAME player may interact with one another.
  if(localOnly.length&&remoteOnly.length&&[...localOnly,...remoteOnly].some(c=>c.field!=="statuses")){
   conflicts.push({id:b.id,reason:"dependent_player_rules"});continue;
  }
  for(const c of localOnly){
   if(c.field==="statuses")m.statuses[c.day-1]=c.value;
   else m[c.field]=c.value;
   localChanges.push({id:b.id,...c});
  }
  for(const c of rd)remoteChanges.push({id:b.id,...c});
 }
 if(conflicts.length)return fail("member_conflict",conflicts);
 return {ok:true,merged,localChanges,remoteChanges,requiresWrite:localChanges.length>0,requiresValidation:true};
}

// A normalized browser profile may contain defaults or transformed legacy
// fields that were never written to the server. Compare local intent against
// the normalized baseline, but apply only approved rule deltas to the raw
// server baseline. Never send a normalized full-document replacement on retry.
export function prepareMemberRuleMerge({rawBase,base,local,remote}={}){
 const fail=reason=>({ok:false,reason,conflicts:[]});
 if(![rawBase,base,local,remote].every(profileShape))return fail("invalid_profile");
 if(rawBase.id!==base.id||rawBase.config.days!==base.config.days||rawBase.config.slots!==base.config.slots||
  rawBase.members.length!==base.members.length||
  !same([...frozenDays(rawBase)].sort(),[...frozenDays(base)].sort()))return fail("baseline_mismatch");
 for(let i=0;i<base.members.length;i++){
  const raw=rawBase.members[i],b=base.members[i];
  if(raw.id!==b.id||raw.playerTag!==b.playerTag||delta(raw,b).length)return fail("baseline_rule_mismatch");
 }
 const localCheck=mergeMemberRules({base,local,remote:base});
 if(!localCheck.ok)return localCheck;
 const projected=copy(rawBase);
 const members=new Map(projected.members.map(m=>[m.id,m]));
 for(const c of localCheck.localChanges){
  const m=members.get(c.id);
  if(c.field==="statuses")m.statuses[c.day-1]=c.value;else m[c.field]=c.value;
 }
 return mergeMemberRules({base:rawBase,local:projected,remote});
}
