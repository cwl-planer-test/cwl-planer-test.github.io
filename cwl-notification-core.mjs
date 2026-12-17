// Pure projection of already authorized audit rows. No network, DOM, storage,
// plan writes or access grants. The caller must enforce current account/clan scope.
const labels=Object.freeze({fixed:"Fix",participating:"Dabei",priority:"Priorität",targetDays:"Einsatzziel",firstDay:"Erst ab",outFromDay:"Raus ab",rotationWeight:"Rotation",threeStar:"3★-Stärke"});
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const id=v=>typeof v==="string"&&v.length>0&&v.length<=128||Number.isSafeInteger(v)&&v>0;
const date=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
const scalar=v=>v===null||typeof v==="boolean"||typeof v==="string"&&v.length<=100||typeof v==="number"&&Number.isFinite(v);
const pair=v=>Array.isArray(v)&&v.length===2&&v.every(scalar)&&v[0]!==v[1];
const format=v=>v===null?"–":typeof v==="boolean"?(v?"Ja":"Nein"):String(v);
const status=v=>typeof v==="string"&&Object.hasOwn({auto:1,must:1,out:1},v)?({auto:"AUTO",must:"MUSS",out:"RAUS"}[v]):null;
const validScope=s=>object(s)&&id(s.account)&&id(s.clan)&&["owner","editor","viewer"].includes(s.role);
export function notificationScopeKey(scope){
 return validScope(scope)?JSON.stringify([scope.account,scope.clan,scope.role]):null;
}
function memberLines(details){
 const lines=[];
 for(const p of Array.isArray(details.spieleraenderungen)?details.spieleraenderungen:[]){
  if(!object(p)||!object(p.felder))continue;
  const name=typeof p.name==="string"&&p.name.trim()?p.name.slice(0,100):"Spieler";
  for(const [field,value] of Object.entries(p.felder)){
   if(field==="statuses"){
    if(!Array.isArray(value)||value.length!==2||!value.every(v=>Array.isArray(v)&&v.length<=7))continue;
    const [before,after]=value;
    for(let i=0;i<Math.min(before.length,after.length);i++){
     const a=status(before[i]),b=status(after[i]);
     if(a&&b&&a!==b)lines.push(name+" · Tag "+(i+1)+": "+a+" → "+b);
    }
   }else if(Object.hasOwn(labels,field)&&pair(value)){
    lines.push(name+" · "+labels[field]+": "+format(value[0])+" → "+format(value[1]));
   }
  }
 }
 return [...new Set(lines)];
}
export function projectCwlNotifications({scope,events=[],review=null,suggestions=[]}={}){
 if(!validScope(scope))return [];
 const entries=new Map(),ambiguous=new Set();
 const add=e=>{
  if(ambiguous.has(e.key))return;
  const old=entries.get(e.key);
  if(old&&JSON.stringify(old)!==JSON.stringify(e)){entries.delete(e.key);ambiguous.add(e.key);return}
  entries.set(e.key,e);
 };
 const emit=(key,actor,at,lines,action=false)=>{
  if(actor===scope.account||!id(actor)||!date(at)||!lines.length)return;
  add({key,actor,at,lines,action});
 };
 for(const e of Array.isArray(events)?events:[]){
  if(!object(e)||!id(e.id)||e.event_type!=="profile_updated"||!object(e.details))continue;
  if(e.clan_id!=null&&e.clan_id!==scope.clan)continue;
  const d=e.details,lines=memberLines(d);
  for(const field of ["slots","days","strategicMode","strategicAuto"]){
   const change=object(d.config_differenzen)?d.config_differenzen[field]:null;
   if(pair(change))lines.push("CWL-Einstellung "+field+": "+format(change[0])+" → "+format(change[1]));
  }
  if(d.day_goals_geaendert===true)lines.push("Tagesziele geändert");
  if(d.plan_geaendert===true)lines.push("Gespielte Aufstellung geändert");
  emit("event:"+e.id,e.actor_id,e.created_at,lines);
 }
 const cycle=object(review)&&id(review.cycle_id)?review.cycle_id:null;
 if(cycle&&review.locked===true)emit("lock:"+cycle+":"+review.locked_at,review.locked_by,review.locked_at,["Plan freigegeben"]);
 // Never show other editors' proposals to editors, even if a caller supplies
 // broader data than intended. No proposal body or profile JSON is accepted.
 if(cycle&&scope.role!=="viewer"){
  for(const s of Array.isArray(suggestions)?suggestions:[]){
   if(!object(s)||!id(s.id)||s.cycle_id!==cycle||!date(s.submitted_at)||!id(s.author_id))continue;
   if(scope.role==="editor"&&s.author_id!==scope.account)continue;
   if(scope.role==="owner"&&s.status==="pending"&&review.locked===true){
    emit("proposal:"+s.id+":submitted",s.author_id,s.submitted_at,["Planungsvorschlag eingereicht"],true);
   }else if(scope.role==="owner"){
    emit("proposal:"+s.id+":submitted",s.author_id,s.submitted_at,["Planungsvorschlag eingereicht"]);
   }
   const decision=({accepted:"Vorschlag übernommen",rejected:"Vorschlag abgelehnt",withdrawn:"Vorschlag zurückgezogen",stale:"Vorschlag nicht mehr aktuell"})[s.status];
   if(typeof decision==="string"&&date(s.decided_at)&&Date.parse(s.decided_at)>=Date.parse(s.submitted_at))
    emit("proposal:"+s.id+":decision",s.decided_by,s.decided_at,[decision]);
  }
 }
 return [...entries.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.key.localeCompare(b.key));
}
// Explicit first successful snapshot becomes the read baseline. Invalid scope,
// incomplete fetch or failed storage restoration must not invent unread counts.
export function updateNotificationReadState({scope,previous=null,entries=[],complete=false,markRead=[]}={}){
 const key=notificationScopeKey(scope);
 if(!key||!complete)return {state:null,unread:[],available:false};
 const keys=[...new Set((Array.isArray(entries)?entries:[]).map(e=>e?.key).filter(k=>typeof k==="string"&&k.length<=300))];
 const same=previous?.scope===key&&Array.isArray(previous.read)&&previous.read.length<=1000&&previous.read.every(k=>typeof k==="string"&&k.length<=300);
 const read=new Set(same?previous.read:keys);
 for(const k of Array.isArray(markRead)?markRead:[])if(keys.includes(k))read.add(k);
 // Preserve recently read IDs even if they temporarily leave the server
 // window. Current read IDs take priority over older retained markers.
 const current=keys.filter(k=>read.has(k)),currentSet=new Set(current);
 const state={scope:key,read:[...current,...[...read].filter(k=>!currentSet.has(k))].slice(0,1000)};
 return {state,unread:keys.filter(k=>!read.has(k)),available:true};
}
