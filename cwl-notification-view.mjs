import {notificationScopeKey,projectCwlNotifications,updateNotificationReadState} from "./cwl-notification-core.mjs?v=1.74.0";
// Only authorized audit snapshots reach this view. No independent poll, RPC or
// permission escalation. Read markers contain IDs only, on this device.
export function createCwlNotificationView({doc=document,context,storage,onOpenAudit}){
 const trigger=doc.getElementById("cwlNotificationButton"),dialog=doc.getElementById("cwlNotificationDialog");
 if(!trigger||!dialog)return {reset(){},accept(){},invalidate(){}};
 const get=id=>doc.getElementById(id);
 const list=get("cwlNotificationList"),count=get("cwlNotificationCount"),note=get("cwlNotificationNote"),mark=get("cwlNotificationMarkAll"),all=get("cwlNotificationAll"),action=get("cwlNotificationAction");
 let snapshot=null,read=null,unread=new Set(),filter="all",storageFailed=false;
 const scopeOf=()=>{const c=context();return c&&notificationScopeKey(c)?c:null};
 const isCurrent=()=>{const c=scopeOf();return !!(snapshot&&c&&snapshot.key===notificationScopeKey(c)&&snapshot.epoch===c.epoch)};
 const storageKey=key=>"cwl_notification_read_v1:"+key;
 function close(){if(dialog.open)dialog.close()}
 function reset(){
  close();snapshot=null;read=null;unread.clear();storageFailed=false;filter="all";
  trigger.hidden=true;trigger.setAttribute("aria-label","Benachrichtigungen");
  count.hidden=true;count.textContent="";list.replaceChildren();note.textContent="";
 }
 function render(){
  if(!isCurrent()){reset();return}
  trigger.hidden=false;count.hidden=!unread.size;count.textContent=unread.size>99?"99+":String(unread.size);
  trigger.setAttribute("aria-label","Benachrichtigungen"+(unread.size?" · "+unread.size+" ungelesen":""));
  all.setAttribute("aria-pressed",String(filter==="all"));action.setAttribute("aria-pressed",String(filter==="action"));
  const entries=snapshot.entries.filter(e=>filter==="all"||e.action);
  mark.disabled=!entries.some(e=>unread.has(e.key));
  note.textContent="Letzte relevante Clanänderungen · "+(storageFailed?"Lesestatus nur für diese Sitzung.":"Lesestatus auf diesem Gerät.")+(snapshot.limited?" Verlauf begrenzt.":"");
  list.replaceChildren();
  if(!entries.length){const p=doc.createElement("p");p.className="statusline";p.textContent=filter==="action"?"Kein offener Freigabebedarf in den geladenen Meldungen.":"Keine relevanten Meldungen im geladenen Zeitraum.";list.append(p);return}
  for(const entry of entries){
   const item=doc.createElement("article");item.className="cwl-notification-item";item.dataset.unread=String(unread.has(entry.key));
   const header=doc.createElement("div");header.className="cwl-notification-item-head";
   const who=doc.createElement("strong");who.textContent=snapshot.names.get(entry.actor)||"Clanmitglied";
   const time=doc.createElement("time");time.dateTime=entry.at;time.textContent=new Date(entry.at).toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"});
   header.append(who,time);item.append(header);
   if(entry.action){const label=doc.createElement("p");label.className="cwl-notification-action-label";label.textContent="Freigabe prüfen";item.append(label)}
   const lines=doc.createElement("ul");for(const line of entry.lines){const li=doc.createElement("li");li.textContent=line;lines.append(li)}item.append(lines);
   if(unread.has(entry.key)){const b=doc.createElement("button");b.type="button";b.className="btn small";b.textContent="Gelesen";b.addEventListener("click",()=>markRead([entry.key]));item.append(b)}
   list.append(item);
  }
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
 reset();return {reset,accept,invalidate(){reset()}};
}
