import {notificationScopeKey,projectCwlNotifications,updateNotificationReadState} from "./cwl-notification-core.mjs?v=1.74.0";
// Only authorized audit snapshots reach this view. No independent poll, RPC or
// permission escalation. Read markers contain IDs only, on this device.
export function createCwlNotificationView({doc=document,context,storage,onOpenAudit}){
 const trigger=doc.getElementById("cwlNotificationButton"),dialog=doc.getElementById("cwlNotificationDialog");
 if(!trigger||!dialog)return {reset(){},accept(){},invalidate(){},model:()=>({available:false,unreadCount:0,filter:"all",entries:[],note:"",empty:"",markAllEnabled:false}),commands:{},subscribe:()=>()=>{}};
 const get=id=>doc.getElementById(id);
 const list=get("cwlNotificationList"),count=get("cwlNotificationCount"),note=get("cwlNotificationNote"),mark=get("cwlNotificationMarkAll"),all=get("cwlNotificationAll"),action=get("cwlNotificationAction");
 let snapshot=null,read=null,unread=new Set(),filter="all",storageFailed=false;
 const listeners=new Set(),emit=()=>{for(const fn of [...listeners]){try{fn()}catch(e){console.warn("Benachrichtigungs-Listener fehlgeschlagen",e)}}};
 const scopeOf=()=>{const c=context();return c&&notificationScopeKey(c)?c:null};
 const isCurrent=()=>{const c=scopeOf();return !!(snapshot&&c&&snapshot.key===notificationScopeKey(c)&&snapshot.epoch===c.epoch)};
 const storageKey=key=>"cwl_notification_read_v1:"+key;
 // One model, two views: this dialog and the shell render exactly these entries and texts (read-only snapshot, IDs only).
 function model(){
  if(!isCurrent())return{available:false,unreadCount:0,filter:"all",entries:[],note:"",empty:"",markAllEnabled:false};
  const entries=snapshot.entries.filter(e=>filter==="all"||e.action);
  return{available:true,unreadCount:unread.size,filter,
   note:"Letzte relevante Clanänderungen · "+(storageFailed?"Lesestatus nur für diese Sitzung.":"Lesestatus auf diesem Gerät.")+(snapshot.limited?" Verlauf begrenzt.":""),
   empty:filter==="action"?"Kein offener Freigabebedarf in den geladenen Meldungen.":"Keine relevanten Meldungen im geladenen Zeitraum.",
   markAllEnabled:entries.some(e=>unread.has(e.key)),
   entries:entries.map(e=>({key:e.key,who:snapshot.names.get(e.actor)||"Clanmitglied",at:e.at,action:!!e.action,lines:[...e.lines],unread:unread.has(e.key)}))};
 }
 function close(){if(dialog.open)dialog.close()}
 function reset(){
  close();snapshot=null;read=null;unread.clear();storageFailed=false;filter="all";
  trigger.hidden=true;trigger.setAttribute("aria-label","Benachrichtigungen");
  count.hidden=true;count.textContent="";list.replaceChildren();note.textContent="";
  emit();
 }
 function render(){
  if(!isCurrent()){reset();return}
  const m=model();
  trigger.hidden=false;count.hidden=!unread.size;count.textContent=unread.size>99?"99+":String(unread.size);
  trigger.setAttribute("aria-label","Benachrichtigungen"+(unread.size?" · "+unread.size+" ungelesen":""));
  all.setAttribute("aria-pressed",String(filter==="all"));action.setAttribute("aria-pressed",String(filter==="action"));
  mark.disabled=!m.markAllEnabled;
  note.textContent=m.note;
  list.replaceChildren();
  if(!m.entries.length){const p=doc.createElement("p");p.className="statusline";p.textContent=m.empty;list.append(p);emit();return}
  for(const entry of m.entries){
   const item=doc.createElement("article");item.className="cwl-notification-item";item.dataset.unread=String(entry.unread);
   const header=doc.createElement("div");header.className="cwl-notification-item-head";
   const who=doc.createElement("strong");who.textContent=entry.who;
   const time=doc.createElement("time");time.dateTime=entry.at;time.textContent=new Date(entry.at).toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"});
   header.append(who,time);item.append(header);
   if(entry.action){const label=doc.createElement("p");label.className="cwl-notification-action-label";label.textContent="Freigabe prüfen";item.append(label)}
   const lines=doc.createElement("ul");for(const line of entry.lines){const li=doc.createElement("li");li.textContent=line;lines.append(li)}item.append(lines);
   if(entry.unread){const b=doc.createElement("button");b.type="button";b.className="btn small";b.textContent="Gelesen";b.addEventListener("click",()=>markRead([entry.key]));item.append(b)}
   list.append(item);
  }
  emit();
 }
 function update(markRead=[]){
  if(!isCurrent())return reset();
  const result=updateNotificationReadState({scope:snapshot.scope,previous:read,entries:snapshot.entries,complete:true,markRead});
  read=result.state;unread=new Set(result.unread);
  try{if(!storage)throw Error("storage unavailable");storage.setItem(storageKey(snapshot.key),JSON.stringify(read))}catch{storageFailed=true}
  render();
 }
 function markRead(keys){update(keys)}
 function accept({scope,epoch,events,people,review,suggestions,complete,limited=false}){
  const c=scopeOf(),key=notificationScopeKey(scope);
  if(!c||!key||key!==notificationScopeKey(c)||epoch!==c.epoch)return;
  if(!complete){reset();return}
  const changed=!snapshot||snapshot.key!==key||snapshot.epoch!==epoch;
  if(changed){
   reset();
   try{if(!storage)throw Error("storage unavailable");read=JSON.parse(storage.getItem(storageKey(key))||"null")}catch{storageFailed=true;read=null}
  }
  snapshot={key,epoch,scope,entries:projectCwlNotifications({scope,events,review,suggestions}),names:new Map((people||[]).map(p=>[p.user_id,p.display_name||"Clanmitglied"])),limited};
  update();
 }
 trigger.addEventListener("click",()=>{if(!isCurrent())return reset();render();if(!dialog.open)dialog.showModal()});
 get("cwlNotificationClose").addEventListener("click",close);
 all.addEventListener("click",()=>{filter="all";render()});
 action.addEventListener("click",()=>{filter="action";render()});
 mark.addEventListener("click",()=>{if(isCurrent())markRead(snapshot.entries.filter(e=>filter==="all"||e.action).map(e=>e.key));else reset()});
 get("cwlNotificationAudit").addEventListener("click",()=>{if(!isCurrent())return reset();close();onOpenAudit?.()});
 // Commands of the shell (same effects as the dialog buttons); every one refuses when the scope is gone.
 const commands={
  setFilter(f){if(!isCurrent()){reset();return{ok:false,reason:"unavailable"}}if(f!=="all"&&f!=="action")return{ok:false,reason:"invalid_value"};filter=f;render();return{ok:true}},
  markRead(keys){if(!isCurrent()){reset();return{ok:false,reason:"unavailable"}}markRead((Array.isArray(keys)?keys:[]).filter(k=>typeof k==="string"));return{ok:true}},
  markVisible(){if(!isCurrent()){reset();return{ok:false,reason:"unavailable"}}markRead(snapshot.entries.filter(e=>filter==="all"||e.action).map(e=>e.key));return{ok:true}},
  openAudit(){if(!isCurrent()){reset();return{ok:false,reason:"unavailable"}}onOpenAudit?.();return{ok:true}}
 };
 reset();return {reset,accept,invalidate(){reset()},model,commands,subscribe(fn){if(typeof fn!=="function")return()=>{};listeners.add(fn);return()=>{listeners.delete(fn)}}};
}
