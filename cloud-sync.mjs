import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import {createCwlNotificationView} from "./cwl-notification-view.mjs?v=1.76.0";
import { createCloudBackups } from "./cloud-backups.mjs?v=1.76.0";
import { createCloudPortableBackupUI } from "./cloud-portable-backup-ui.mjs?v=1.76.0";
import { createCwlLive } from "./cwl-live.mjs?v=1.76.0";
import { createCloudStats } from "./cwl-stats.mjs?v=1.76.0";
import { createCurrentWarOverview } from "./cwl-current-war.mjs?v=1.76.0";
import { createCwlSeasonView, seasonPageModel } from "./cwl-season-view.mjs?v=1.76.0";
import { createCwlGroupArchiveView } from "./cwl-group-archive.mjs?v=1.76.0";
import { createArchivedCwlRecapView } from "./cwl-archive-recap.mjs?v=1.76.0";

const SUPABASE_URL="https://pstthfgrkoklqstyftnx.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_n8kITw3GOi6cCeOA_jQPDg_0bZa0Eok";
if(location.origin!=="https://cwl-planer-test.github.io")throw Error("Falsche Testadresse");
const sb=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,
 {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'cwl-staging-auth-v1'}});
// The shell shows the roster comparison on its own nodes (cloud.embed.roster): while they are registered the same code writes to them.
const elementOverrides=new Map();
window.__cwlStagingSb=sb;
for(const action of ["signUp","resetPasswordForEmail","updateUser"])
 sb.auth[action]=async()=>({data:{},error:new Error("In der Testumgebung gesperrt")});
// Für den Simulationsclan antwortet die Labor-Simulation, sonst läuft der normale Aufruf.
{const real=sb.functions;Object.defineProperty(sb,"functions",{configurable:true,value:{invoke:async(name,options)=>
 (/^coc-(cwl-status|cwl-strategy-beta|clan-members)$/.test(name)&&await (await import("./cwl-lab-clash.mjs")).simInvoke(sb,name,options?.body))||real.invoke(name,options)}})}
const $=id=>elementOverrides.get(id)||document.getElementById(id);
const text=(id,value)=>{if($(id)){$(id).textContent=value;if(/^(inviteWelcome|cloudRole$|cloudSyncFeedback$)/.test(id))notifyAccount()}};
const toggle=(id,show)=>{if($(id)){$(id).hidden=!show;if(id.startsWith("inviteWelcome"))notifyAccount()}};
const storage=window.CWLLegacy;
let notificationReady=false,notificationSuspended=true,notificationEpoch=0,notificationReviewStamp=null;
const notificationContext=()=>notificationReady&&cloud.active&&user&&clanId&&role?
 {account:user.id,clan:clanId,role,epoch:notificationEpoch}:null;
const notifications=createCwlNotificationView({context:notificationContext,storage:{
 getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)
},onOpenAudit:()=>{
 open();
 const section=$("cloudAccountAuditSection");if(section){section.open=true;section.scrollIntoView?.({block:"start"});}
}});
function resetNotifications(suspend=true){notificationReady=false;notificationSuspended=suspend;notificationEpoch++;notificationReviewStamp=null;notifications.reset()}
function notificationReviewSignature(state,suggestions){
 return JSON.stringify([state?.cycle_id||null,state?.season||null,state?.locked===true,(suggestions||[]).map(s=>[s.id,s.cycle_id,s.status,s.author_id,s.submitted_at]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))])
}

let user=null,clanId=null,clans=[],role=null,revision=null,lastSerial=null,changedSerial=null;
// Read model of the account page for the app shell (same data the page renders; refreshed by the same functions).
const clone=v=>(v===undefined?undefined:JSON.parse(JSON.stringify(v)));
let accountAlias="",accountAudit=null,accountPresence="",accountMessage=null,accountNotice="",accountResetSent=false;
const accessData={clanId:null,members:[],invites:[],blocks:[]};
let accountNotifyQueued=false;
function notifyAccount(){if(accountNotifyQueued)return;accountNotifyQueued=true;queueMicrotask(()=>{accountNotifyQueued=false;try{window.dispatchEvent(new Event("cwl:account-model"))}catch{/* no window events */}})}
const LAST_CLAN_PREFIX="cwl_last_clan_";
const savedClan=()=>{try{return user?localStorage.getItem(LAST_CLAN_PREFIX+user.id):null}catch{return null}};
const rememberClan=id=>{try{if(user&&id)localStorage.setItem(LAST_CLAN_PREFIX+user.id,id)}catch{/* Storage can be unavailable. */}};
const INVITE_TOKEN_KEY="cwl_pending_invite_v1",INVITE_ALIAS_KEY="cwl_pending_invite_name_v1";
const isInviteCode=v=>/^(?:[a-zA-Z0-9_-]{12}|[a-zA-Z0-9_-]{24})$/.test(String(v||""));
// Keep an invitation across the new tab opened by email confirmation.
const storedInvite=(key)=>{try{return localStorage.getItem(key)||sessionStorage.getItem(key)||""}catch{return""}};
const saveInvite=(key,value)=>{
 for(const area of [localStorage,sessionStorage]){
  try{if(value)area.setItem(key,value);else area.removeItem(key)}catch{/* private mode */}
 }
};
const pendingInviteCode=()=>{const input=document.getElementById("cloudJoinCode")?.value?.trim();
 const query=new URLSearchParams(location.search).get("invite");
 const code=query||input||storedInvite(INVITE_TOKEN_KEY);
 return isInviteCode(code)?code:"";
};
let saving=false,blocked=false,hydrating=false,debounce=null,channel=null,roster=null,rosterDiff=null,inviteLink=null,accountEpoch=0,rosterAutoBusy=false,rosterRequestSerial=0;
let clanRoles=new Map(),presenceTimer=null,lastVersionCheck=0,appUpdatePending=false;
let recoveryMode=location.hash.includes("type=recovery")||new URLSearchParams(location.search).get("type")==="recovery";
let forgotOpen=false;
let invitePreview=null,inviteAuthMode="login",invitePreviewRequest=0,inviteSubmitting=false;
let pollTimer=null,pendingAssignmentTimer=null,syncInFlight=false,lastNotifiedRevision=0,remotePending=false,notifyTimer=null,changeToastScope=null;
const backupsOptions={
 sb,
 context:()=>({clanId,role,revision,clans,userId:user?.id||null,epoch:accountEpoch}),
 ensureSaved:()=>ensureSaved(),
 loadProfile:()=>loadCloudProfile(true),
 audit:()=>audit(),
 toast:message=>storage.toast(message),
 confirmAction:(message,options)=>storage.confirmAction(message,options),
 askAction:options=>storage.askAction(options)
};
const backups=createCloudBackups(backupsOptions);

// A new clan has no saved plan until its first change; a restore target gets an unused one up front.
async function ensureEmptyRestorePlan({id,name}){
 const {data,error:err}=await sb.from("cwl_cloud_profiles").select("clan_id").eq("clan_id",id).maybeSingle();
 if(err)throw err;
 if(data)return;
 // The server accepts only a plan with nothing in it as "nothing to overwrite".
 const plan={...storage.blank(name||"Neuer Clan"),members:[],archivedMembers:[],archives:[],
  locks:Array.from({length:7},()=>({locked:false,lineup:[],snapshots:{}})),cwlLive:{rounds:[],warCount:0}};
 const {error:insertError}=await sb.from("cwl_cloud_profiles").insert({clan_id:id,profile_json:plan});
 if(insertError)throw insertError;
 if(id===clanId)await loadCloudProfile(true);
}
// Replacement clan for a restore, without switching to it: opening it would start the member sync and fill it.
async function createRestoreClan({name,tag}){
 const {data,error:err}=await sb.from("cwl_clans")
  .insert({name,clash_tag:tag,owner_user_id:user.id}).select("id").single();
 if(err)throw err;
 try{localStorage.setItem("cwl_auto_roster_"+data.id,"off")}catch{/* sync runs only for the open clan */}
 clans=[...clans,{id:data.id,name,clash_tag:tag}];clanRoles.set(data.id,"owner");
 $("cloudClanSelect").add(new Option(name+" · Mein Clan",data.id));
 notifyAccount();
 await ensureEmptyRestorePlan({id:data.id,name});
 return data.id;
}
function restoreFinished(ids){
 for(const id of ids)try{localStorage.removeItem("cwl_auto_roster_"+id)}catch{/* stays switched off; resumable in settings */}
}
const portableBackupOptions={
 sb,
 ensureEmptyPlan:ensureEmptyRestorePlan,createReplacementClan:createRestoreClan,restoreFinished,
 context:()=>({
  active:cloud.active,clanId,role,revision,clans,
  userId:user?.id||null,epoch:accountEpoch,
  ownerClanIds:clans.filter(c=>clanRoles.get(c.id)==="owner").map(c=>c.id)
 }),
 ensureSaved:()=>ensureSaved(),
 loadProfile:()=>loadCloudProfile(true),
 toast:message=>storage.toast(message),
 confirmAction:(message,options)=>storage.confirmAction(message,options),
 askAction:options=>storage.askAction(options)
};
const portableBackupUI=createCloudPortableBackupUI(portableBackupOptions);
window.CWLPortableBackupUI=portableBackupUI;

let planReview=null,planSuggestions=[],rawSavedProfile=null,rosterApiFailed=false;
let lastSaveStatus={text:"",error:false,conflict:false};
let lastReviewNotice="";
let planReviewPeople=new Map();
function manualRosterPending(){return !!storage.getProfile()?.cocManualEmergency?.pending;}
function refreshRosterEmergencyUI(){
 const managed=cloud.active&&cloud.hasApiClan?.();
 const allowed=["owner","editor"].includes(role);
 const pending=managed&&manualRosterPending();
 const canActivate=managed&&rosterApiFailed&&!pending&&allowed&&!(role==="editor"&&planIsLocked());
 toggle("cloudEmergencyStatus",!!(managed&&(pending||rosterApiFailed)));
 text("cloudEmergencyStatus",pending?
  "Manuelle Notfallbearbeitung aktiv. Änderungen bleiben erhalten; beim nächsten API-Abgleich musst du die Übernahme ausdrücklich bestätigen.":
  "Der Clash-Abgleich ist fehlgeschlagen. Bekannte Spieler und Pläne bleiben erhalten.");
 toggle("cloudEmergencyEnable",!!canActivate);
 toggle("cloudManualMembers",!!(cloud.active&&allowed&&(!managed||pending)));
}
async function enableRosterEmergency(){
 if(!cloud.active||!cloud.hasApiClan?.()||!rosterApiFailed||
   !["owner","editor"].includes(role)||role==="editor"&&planIsLocked())return;
 if(!navigator.onLine)throw Error("Die Cloud ist offline. Änderungen können derzeit nicht gespeichert werden.");
 if(!await storage.confirmAction(
  "Nur wenn Clash nicht erreichbar ist: Name, Rathaus und Mitglieder vorübergehend manuell bearbeiten? Der nächste API-Abgleich braucht deine ausdrückliche Bestätigung.",
  {title:"Manuelle Notfallbearbeitung",confirmText:"Notfallmodus aktivieren"}))return;
 storage.getProfile().cocManualEmergency={pending:true,since:Date.now()};
 storage.rerender();
 await ensureSaved();
 refreshRosterEmergencyUI();
 storage.toast("Notfallbearbeitung aktiviert – API-Abgleich vorerst pausiert");
}

const currentSeason=()=>new Date().toISOString().slice(0,7);
const reviewCycleToken=()=>({
 p_expected_cycle:planReview?.cycle_id||null,
 p_expected_season:planReview?.season||currentSeason()
});
function reviewRpcError(err){
 const message=String(err?.message||err);
 if(/suggestion_field_conflict/.test(message))return Error("Dieser Vorschlag und der aktuelle Plan ändern dieselbe Einstellung unterschiedlich. Bitte mit dem Vize abstimmen und neu einreichen.");
 if(/suggestion_base_unavailable/.test(message))return Error("Der ursprüngliche Planstand ist nicht mehr verfügbar. Bitte den Vorschlag neu einreichen.");
 if(/suggestion_preview_changed|suggestion_preview_required|stale_revision/.test(message))return Error("Der Plan wurde inzwischen geändert. Bitte aktualisieren und den Vorschlag erneut prüfen.");
 if(/played_days_changed|suggestion_strategic_outdated/.test(message))return Error("Ein Kriegstag oder die strategische Aufstellung hat sich inzwischen geändert. Bitte den Vorschlag aktualisieren.");
 if(/stale_plan_cycle|season_outdated|cwl_season_finished|new_season_not_confirmed/i.test(String(err?.message||err)))
  return Error("Die CWL-Planung hat sich geändert oder ist beendet. Bitte aktualisiere den gemeinsamen Plan.");
 return err;
}
const planIsLocked=()=>!!planReview?.locked&&planReview.season===currentSeason();
// Never publish an impossible plan as approved, including a pending editor proposal.
function assertPlanningReady(profile){
 if(!window.CWLPlanningCore?.planCwl)throw Error("Die Einsatzplanung ist nicht verfügbar. Bitte Seite neu laden.");
 if(!profile||typeof profile!=="object")throw Error("Keine gültige CWL-Planung vorhanden.");
 // The preview may have newer Clash evidence than the open browser. Started
 // wars are immutable even before the completed-day archive was saved.
 const locks=[...(profile.locks||[])],live=profile.cwlLive,slots=profile.config?.slots,days=profile.config?.days;
 if(live?.season===new Date().toISOString().slice(0,7)&&profile.cwlLiveIgnoredSeason!==live.season&&Array.isArray(live.rounds)){
  const byTag=new Map(),ambiguous=new Set();
  for(const m of [...(profile.members||[]),...(profile.archivedMembers||[])]){
   const tag=String(m.playerTag||"").trim().toUpperCase();
   if(tag&&m.id){if(byTag.has(tag)&&byTag.get(tag)!==m.id)ambiguous.add(tag);byTag.set(tag,m.id);}
  }
  for(let i=0;i<days;i++){
   const round=live.rounds[i];
   if(round?.available!==true||!["inWar","warEnded"].includes(round.state))continue;
   const tags=Array.isArray(round.clan?.members)?round.clan.members.map(m=>String(m.tag||"").trim().toUpperCase()):[];
   const lineup=tags.map(tag=>ambiguous.has(tag)?null:byTag.get(tag));
   if(round.day!==i+1||round.teamSize!==slots||!live.clanTag||round.clan?.tag!==live.clanTag||
      lineup.length!==slots||lineup.some(id=>!id)||new Set(lineup).size!==slots)
    throw Error("Tatsächliche Aufstellung an Tag "+(i+1)+" noch nicht vollständig bestätigt. Bitte CWL-Daten aktualisieren.");
   if(locks[i]?.locked&&(!Array.isArray(locks[i].lineup)||locks[i].lineup.length!==slots||!lineup.every(id=>locks[i].lineup.includes(id))))
    throw Error("Gespeicherte und tatsächliche Aufstellung an Tag "+(i+1)+" stimmen nicht überein.");
   if(!locks[i]?.locked)locks[i]={locked:true,lineup,source:"coc-roster-fixed-readonly"};
  }
 }
 const result=window.CWLPlanningCore.planCwl({
  members:profile.members,archivedMembers:profile.archivedMembers,locks,slots,days
 });
 if(!result.ok)throw Error("CWL-Plan noch nicht freigabefähig: "+result.conflicts.slice(0,3).join(" · "));
 return result;
}
function suggestionChanges(suggestion){
 const prev=suggestion.base_profile||storage.getProfile(),draft=suggestion.suggested_profile;
 if(!prev||!draft)return ["Vorgeschlagene Planänderung"];
 const old=new Map((prev.members||[]).map(m=>[m.id,m]));
 const fields=["name","note","participating","fixed","priority","rotationWeight","townHall","threeStar","targetDays","statuses"];
 const labels={name:"Name",note:"Spielernotiz",participating:"Dabei",fixed:"Fix",priority:"Alte Priorität",rotationWeight:"Rotation",townHall:"Rathaus",
   threeStar:"3★-Stärke",targetDays:"Einsatzziel",statuses:"Tagesregeln"};
 const result=[];
 for(const m of draft.members||[]){
   const before=old.get(m.id);
   if(!before){result.push((m.name||"Mitglied")+" hinzugefügt");continue;}
   for(const key of fields)if(JSON.stringify(before[key]??null)!==JSON.stringify(m[key]??null)){
     const stringify=value=>Array.isArray(value)?value.map((v,i)=>v==="auto"?"":("T"+(i+1)+":"+v)).filter(Boolean).join(", ")||"Automatisch":String(value??"–");
     result.push((m.name||"Mitglied")+" · "+labels[key]+": "+stringify(before[key])+" → "+stringify(m[key]));
   }
 }
 for(const m of prev.members||[])if(!(draft.members||[]).some(x=>x.id===m.id))
   result.push((m.name||"Mitglied")+" entfernt");
 if(JSON.stringify(prev.dayGoals)!==JSON.stringify(draft.dayGoals))result.push("Tagesziele geändert");
 if(JSON.stringify(prev.strategicPlan??null)!==JSON.stringify(draft.strategicPlan??null)){
  if(!draft.strategicPlan)result.push("Strategische Aufstellung zurückgesetzt");
  else{const old=new Map((prev.strategicPlan?.plan||[]).map(d=>[d.day,d.lineup]));
   for(const d of draft.strategicPlan.plan||[])if(JSON.stringify(old.get(d.day))!==JSON.stringify(d.lineup))result.push("Strategische Aufstellung · Tag "+d.day+" geändert");
  }
 }
 {
 const names={balanced:"Ausgewogen",performance:"Leistung",development:"Förderung"};
 const mode=p=>Object.hasOwn(names,p.config?.strategicMode)?p.config.strategicMode:"balanced";
 if(mode(prev)!==mode(draft))result.push("Leistungsmodus: "+names[mode(prev)]+" → "+names[mode(draft)]);
 }
 const {strategicMode:oldMode,...oldConfig}=prev.config||{}, {strategicMode:newMode,...newConfig}=draft.config||{};
 if(JSON.stringify(oldConfig)!==JSON.stringify(newConfig))result.push("CWL-Grunddaten geändert");
 return result.length?result.slice(0,25):["Keine unterscheidbaren Planänderungen"];
}
// Match the already-verified off-season signal used by the Einsätze tab.
// Do not infer completion from local dates, 6/7, or stale API responses.
function isConfirmedReviewPause(){
 if(!cloud.active||!clanId||!clans.find(c=>c.id===clanId)?.clash_tag)return false;
 const plan=$("view-plan");
 return !!plan&&(plan.classList.contains("plan-postseason-mode")||
  plan.classList.contains("plan-between-cwl-mode"));
}
function assertReviewSeasonAvailable(){
 if(isConfirmedReviewPause())throw Error("Diese CWL ist beendet. Die Freigabe ist ab der nächsten bestätigten CWL-Vorbereitung wieder möglich.");
}
function renderMembersReview(){
 const bar=$("membersReviewContext");if(!bar)return;
 const active=cloud.active&&!!clanId;
 bar.hidden=!active;if(!active)return;
 if(isConfirmedReviewPause()){
  bar.classList.remove("has-draft");
  $("membersReviewTitle").textContent="Derzeit keine CWL-Planung";
  $("membersReviewHint").textContent="Mit der nächsten CWL-Vorbereitung kannst du wieder einen Plan freigeben.";
  $("membersSubmitSuggestion").hidden=true;
  $("membersReviewOpenPlan").hidden=true;
  $("membersReviewOpenPlan").setAttribute("aria-expanded","false");
  $("membersReviewManageHost").hidden=true;
  return;
 }
 const owner=role==="owner",editor=role==="editor",viewer=role==="viewer";
 const locked=planIsLocked(),draft=editor&&locked&&!!changedSerial;
 const pending=planSuggestions.filter(s=>s.status==="pending").length;
 bar.classList.toggle("has-draft",draft);
 $("membersReviewTitle").textContent=viewer?"Beobachter · Lesemodus":
   locked?"Plan freigegeben":"Gemeinsam bearbeitbar";
 $("membersReviewHint").textContent=viewer?
   "Du kannst die Mitglieder, Einsätze und Tagesregeln ansehen, aber nicht verändern.":
   owner?(locked?"Nur du bearbeitest direkt. Vize reichen Änderungen als Vorschlag ein.":
     "Vize können mitplanen. Du kannst die Planung jederzeit freigeben und für Vize sperren."):
   locked?(draft?"Dein Entwurf ist noch nicht eingereicht. Erst nach Freigabe durch den Clanführer werden Änderungen übernommen.":
      "Du kannst Einstellungen ändern und als Vorschlag an den Clanführer senden."):
     "Deine Änderungen werden direkt für den Clan gespeichert.";
 const submit=$("membersSubmitSuggestion");submit.hidden=!(editor&&locked);
 submit.disabled=!draft||storage.getPlanningState?.()?.ok===false;
 submit.title=!draft?"Ändere zuerst Mitglieder oder Tagesregeln.":submit.disabled?
   "Bitte Konflikte in der Planung beheben.":"Änderungsvorschlag dem Clanführer vorlegen.";
 const ownSuggestions=editor&&planSuggestions.some(x=>x.author_id===user?.id&&x.cycle_id===planReview?.cycle_id);
 const canReview=owner||ownSuggestions;
 const open=$("membersReviewOpenPlan");open.hidden=!canReview;
 if(!canReview&&$("membersReviewManageHost"))$("membersReviewManageHost").hidden=true;
 const expanded=!!$("membersReviewManageHost")&&!$("membersReviewManageHost").hidden;
 open.setAttribute("aria-expanded",String(canReview&&expanded));
 if(canReview)open.textContent=expanded?"Freigabe schließen":owner?
   (pending?pending+" offene Vorschläge prüfen":locked?"Freigabe verwalten":"Planfreigabe ansehen"):"Meine Vorschläge ansehen";
}
function renderPlanReview(){
 // The new shell shows the same release state and suggestions; tell it when they change.
 try{const sig=JSON.stringify(cloud.getReviewDraft?.()||null);if(sig!==lastReviewNotice){lastReviewNotice=sig;window.CWLLegacy?.notify?.()}}catch{}
 const panel=$("planReviewPanel");if(!panel)return;
 const active=cloud.active&&!!clanId&&role!=="viewer";
 const paused=isConfirmedReviewPause();
 panel.hidden=!active||paused;
 renderMembersReview();
 if(!active||paused){
  if($("membersReviewManageHost")?.contains(panel))restorePlanReviewToPlan();
  return;
 }
 const locked=planIsLocked(),owner=role==="owner",editor=role==="editor";
 const inMembers=!!$("membersReviewManageHost")?.contains(panel);
 const disclosure=$("planReviewDisclosure");
 const context=clanId+"|"+(planReview?.cycle_id||"")+"|"+role;
 if(disclosure&&panel.dataset.reviewContext!==context){
   disclosure.open=false;delete disclosure.dataset.liveFlat;panel.dataset.reviewContext=context;
   if($("membersReviewManageHost"))$("membersReviewManageHost").hidden=true;
   renderMembersReview();
   delete $("planReviewSuggestions").dataset.reviewSignature;
 }
 if(disclosure&&inMembers)disclosure.open=!$("membersReviewManageHost").hidden;
 const pending=planSuggestions.filter(s=>s.status==="pending"&&planReview?.season===currentSeason());
 panel.classList.toggle("has-pending",owner&&pending.length>0);
 $("planReviewSummaryTitle").textContent=locked?"Plan freigegeben":"Gemeinsam bearbeitbar";
 $("planReviewSummaryDetail").textContent=owner?
   (locked?"Nur du änderst direkt · Vize senden Vorschläge":"Vize planen mit · Freigabe verwalten"):
   (locked?changedSerial?"Entwurf offen · Noch nicht eingereicht":"Änderungen nur als Vorschlag":
    "Änderungen werden gemeinsam gespeichert");
 const count=$("planReviewPendingCount");
 count.hidden=!(owner&&pending.length);
 if(owner&&pending.length)count.textContent=pending.length+" "+(pending.length===1?"Vorschlag":"Vorschläge")+" offen";
 const statusNode=$("planReviewStatus");
 statusNode.textContent=locked?"Freigegeben":"Offen";
 statusNode.className="badge "+(locked?"ok":"");
 $("planReviewHint").textContent=owner?
   (locked?(inMembers?
     "Vorschläge prüfen oder die gemeinsame Bearbeitung wieder öffnen.":
     "Du kannst weiterhin direkt bearbeiten. Vize senden Vorschläge, die du übernehmen oder ablehnen kannst."):
     inMembers?"Vize dürfen mitbearbeiten. Nach der Freigabe reichen sie Änderungen zur Prüfung ein.":
     "Du und deine Vize könnt den Plan gemeinsam bearbeiten. Nach der Freigabe reichen Vize Änderungen nur noch als Vorschläge ein."):
   (locked?"Du kannst Spieler und Tagesregeln ändern, aber erst durch „Vorschlag einreichen“ gelangt der Entwurf zum Clanführer.":
    "Deine Änderungen werden direkt für alle gespeichert.");
 const toggleButton=$("planReviewToggle");
 toggleButton.hidden=!owner;
 toggleButton.textContent=locked?"Plan wieder öffnen":"Plan freigeben";
 const invalid=!locked&&storage.getPlanningState?.()?.ok===false;
 toggleButton.disabled=invalid;
 toggleButton.title=invalid?"Zuerst Konflikte bei Einsatzzielen und Tagesregeln beheben.":
   locked?"Vize können danach wieder direkt mitbearbeiten.":"Sperrt direkte Änderungen für Vize, nicht für dich.";
 const submitButton=$("planSubmitSuggestion");
 submitButton.hidden=!(editor&&locked);
 submitButton.disabled=!changedSerial||storage.getPlanningState?.()?.ok===false;
 submitButton.title=storage.getPlanningState?.()?.ok===false?"Bitte zuerst die Konflikte bei Einsatzzielen und Tagesregeln beheben.":changedSerial?"Vorschlag zur Freigabe einreichen":"Ändere zuerst Spieler oder Tagesregeln";
 const host=$("planReviewSuggestions");
 const visible=planSuggestions.filter(x=>planReview?.season===currentSeason()&&(owner?x.status==="pending":x.author_id===user?.id)).slice(0,20);
 // Do not replace an unchanged review list every 15 seconds (focus and open context).
 const signature=JSON.stringify(visible.map(s=>[s.id,s.status,s.base_revision,s.submitted_at,s.base_profile,s.suggested_profile]));
 if(host.dataset.reviewSignature===signature)return;
 host.dataset.reviewSignature=signature;host.replaceChildren();
 if(!visible.length){
   if(editor&&locked){const text=document.createElement("div");text.className="statusline";
     text.textContent="Noch keine Vorschläge eingereicht. Deine Änderungen werden erst nach dem Einreichen verschickt.";
     host.append(text);}
   return;
 }
 for(const item of visible){
   const row=document.createElement("div");row.className="plan-review-suggestion";
   const heading=document.createElement("div");heading.className="plan-review-suggestion-head";
   const title=document.createElement("strong");title.textContent=owner?
     "Vorschlag von "+(planReviewPeople.get(item.author_id)||"Vize"):
     "Dein Vorschlag · "+({pending:"Eingereicht",accepted:"Angenommen",rejected:"Abgelehnt",stale:"Veraltet",withdrawn:"Zurückgezogen"}[item.status]||item.status);
   const date=document.createElement("small");date.textContent=new Date(item.submitted_at).toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"});
   heading.append(title,date);row.append(heading);
   const list=document.createElement("ul");list.className="plan-review-diff";
   for(const line of suggestionChanges(item)){const li=document.createElement("li");li.textContent=line;list.append(li)}
   row.append(list);
   const actions=document.createElement("div");actions.className="actions";
   for(const [action,label,primary] of (item.status!=="pending"?[]:owner?
     [["accept","Übernehmen",true],["reject","Ablehnen",false]]:
     [["withdraw","Zurückziehen",false]])){
     const button=document.createElement("button");button.type="button";
     button.className="btn small"+(primary?" primary":"");
     button.dataset.suggestionId=item.id;button.dataset.planAction=action;button.textContent=label;actions.append(button);
   }
   row.append(actions);host.append(row);
 }
}
async function loadPlanReview(expected=clanId){
 if(!expected||!cloud.active)return;
 const wasLocked=planIsLocked();
 const [stateResult,suggestionResult]=await Promise.all([
   sb.from("cwl_plan_review_state").select("cycle_id,season,locked").eq("clan_id",expected).maybeSingle(),
   role==="viewer"?Promise.resolve({data:[],error:null}):
   sb.from("cwl_plan_suggestions")
     .select("id,cycle_id,author_id,base_revision,base_profile,suggested_profile,status,submitted_at")
     .eq("clan_id",expected).order("submitted_at",{ascending:false}).limit(40)
 ]);
 if(stateResult.error)throw stateResult.error;
 if(suggestionResult.error)throw suggestionResult.error;
 if(expected!==clanId)return;
 planReview=stateResult.data||null;
 planSuggestions=(suggestionResult.data||[]).filter(x=>x.cycle_id===planReview?.cycle_id);
 renderPlanReview();
 if(wasLocked!==planIsLocked())cloud.afterRender();
 void refreshAutomaticAssignment().catch(()=>{});
 if(!document.hidden)void manualRecompute.poll();
}
async function togglePlanLock(){
 if(!clanId||role!=="owner")throw Error("Nur der Clanführer kann den Plan freigeben.");
 assertReviewSeasonAvailable();
 const expectedClan=clanId,expectedCycle=planReview?.cycle_id,expectedEpoch=accountEpoch;
 const token=reviewCycleToken();
 const lock=!planIsLocked();
 if(lock)assertPlanningReady(storage.getProfile());
 await ensureSaved();
 const ok=await storage.confirmAction(lock?
    "Die aktuelle Planung für diese CWL freigeben? Vize können danach nur noch Vorschläge einreichen.":
    "Die Planung wieder zur gemeinsamen Bearbeitung öffnen? Ausstehende Vorschläge werden abgeschlossen.",
    {title:lock?"CWL-Plan freigeben":"Plan wieder öffnen",confirmText:lock?"Plan freigeben":"Bearbeitung öffnen"});
 if(!ok)return;
 if(expectedClan!==clanId||expectedCycle!==planReview?.cycle_id||
    expectedEpoch!==accountEpoch||role!=="owner")
  throw Error("Clan oder Saison haben sich geändert. Bitte die Planung erneut öffnen.");
 assertReviewSeasonAvailable();
 const {error:err}=await sb.rpc("cwl_set_plan_lock_checked",{
  p_clan:expectedClan,p_locked:lock,p_new_cycle:false,...token
 });
 if(err)throw reviewRpcError(err);
 await loadPlanReview();
 void audit().catch(console.warn);
 storage.toast(lock?"✓ CWL-Plan freigegeben":"✓ Plan wieder zur Bearbeitung geöffnet");
}
// `confirmed` (first argument, optional): the caller (new shell) already showed the changes in its own dialog; the legacy confirm would be invisible there.
async function submitPlanSuggestion(){
 const confirmed=arguments[0]?.confirmed===true;
 assertReviewSeasonAvailable();
 if(!clanId||role!=="editor"||!planIsLocked()||!changedSerial)throw Error("Kein offener Änderungsvorschlag.");
 const expectedClan=clanId,expectedEpoch=accountEpoch,token=reviewCycleToken(),expectedRevision=revision,expectedDraft=changedSerial;
 const proposal=buildSuggestionProposal();
 assertPlanningReady(proposal);
 const changes=suggestionChanges({suggested_profile:proposal});
 if(!confirmed&&!await storage.confirmAction(changes.slice(0,8).join("; ")+"\n\nDiesen Vorschlag dem Clanführer zur Prüfung vorlegen?",
   {title:"Änderung vorschlagen",confirmText:"Vorschlag einreichen"}))return;
 assertReviewSeasonAvailable();
 if(expectedClan!==clanId||expectedEpoch!==accountEpoch||role!=="editor"||!planIsLocked()||
    token.p_expected_cycle!==reviewCycleToken().p_expected_cycle||token.p_expected_season!==reviewCycleToken().p_expected_season)
  throw Error("Clan oder Saison haben sich geändert. Bitte neu laden.");
 if(revision!==expectedRevision||changedSerial!==expectedDraft)
  throw Error("Der Plan oder dein Entwurf wurde inzwischen geändert. Bitte den Vorschlag erneut prüfen.");
 const {error:err}=await sb.rpc("cwl_submit_plan_suggestion_checked",{
   p_clan:expectedClan,p_base_revision:expectedRevision,p_profile:proposal,...token
 });
 if(err)throw reviewRpcError(err);
 if(expectedClan!==clanId||expectedEpoch!==accountEpoch)return;
 // Do not discard another edit made while the network request was pending.
 if(changedSerial&&changedSerial!==expectedDraft){
  await loadPlanReview();
  storage.toast("✓ Vorschlag eingereicht · weitere Änderungen bleiben im Entwurf");
  return;
 }
 changedSerial=null;clearTimeout(debounce);
 await loadCloudProfile(true);await loadPlanReview();
 void audit().catch(console.warn);
 storage.toast("✓ Änderungsvorschlag eingereicht");
}
// The profile that would be proposed: the draft plus the server's protected snapshots (shared by the button and the new shell).
function buildSuggestionProposal(){
 const proposal=JSON.parse(changedSerial);
 // Legacy profiles are normalized in memory; preserve the server's exact
 // protected snapshots so an unrelated edit cannot invalidate a suggestion.
 if(rawSavedProfile)for(const key of ["locks","archives","archivedMembers"]){
   if(Object.prototype.hasOwnProperty.call(rawSavedProfile,key))
     proposal[key]=JSON.parse(JSON.stringify(rawSavedProfile[key]));
   else delete proposal[key];
 }
 return proposal;
}
async function decidePlanSuggestion(id,action){
 assertReviewSeasonAvailable();
 if(!clanId||!["owner","editor"].includes(role))throw Error("Keine Berechtigung.");
 const token=reviewCycleToken(),expectedClan=clanId,expectedEpoch=accountEpoch;
 if(action==="withdraw"){
   const {error}=await sb.rpc("cwl_withdraw_plan_suggestion_checked",{p_suggestion:id,...token});
   if(error)throw reviewRpcError(error);
 }else{
   if(role!=="owner")throw Error("Nur der Clanführer kann Vorschläge entscheiden.");
   await ensureSaved();
   let preview=null;
   if(action==="accept"){
     const {data,error}=await sb.rpc("cwl_preview_plan_suggestion_checked",{p_suggestion:id,...token});
     if(error)throw reviewRpcError(error);
     if(!data?.profile||!data?.current)throw Error("Vorschlag konnte nicht geprüft werden. Bitte aktualisieren.");
     preview=data;
     const standard=assertPlanningReady(preview.profile);
     if(JSON.stringify(preview.profile?.strategicPlan??null)!==JSON.stringify(preview.current?.strategicPlan??null)&&preview.profile?.strategicPlan){
      const p=preview.profile,core=window.CWLPlanningCore,locks=standard.dayPlans.map(d=>({locked:d.locked,lineup:d.locked?d.lineup:[]}));
      if(core.resolvePublishedStrategicPlan({profile:p,clanId,locks,standard,live:preview.current.cwlLive}).status!=="published")throw Error("Strategischer Vorschlag ist nicht mehr aktuell. Bitte neu berechnen.");
     }
   }
   const diff=preview?suggestionChanges({base_profile:preview.current,suggested_profile:preview.profile}):[];
   if(!await storage.confirmAction(action==="accept"?
     diff.join("; ")+"\n\nDiesen Vorschlag verbindlich übernehmen? Neuere unabhängige Änderungen bleiben erhalten.":
     "Diesen Änderungsvorschlag ablehnen?",
     {title:action==="accept"?"Vorschlag übernehmen":"Vorschlag ablehnen",
       confirmText:action==="accept"?"Übernehmen":"Ablehnen"}))return;
   assertReviewSeasonAvailable();
   if(expectedClan!==clanId||expectedEpoch!==accountEpoch||role!=="owner"||
      token.p_expected_cycle!==reviewCycleToken().p_expected_cycle||token.p_expected_season!==reviewCycleToken().p_expected_season)
     throw Error("Clan oder Saison haben sich geändert. Bitte aktualisieren.");
   const {error}=await sb.rpc("cwl_resolve_plan_suggestion_checked",{
    p_suggestion:id,p_accept:action==="accept",...token,...(preview?{p_expected_profile:preview.profile}:{})
   });
   if(error)throw reviewRpcError(error);
   if(action==="accept")await loadCloudProfile(true);
 }
 await loadPlanReview();cloud.afterRender();
 void audit().catch(console.warn);
 storage.toast(action==="accept"?"✓ Vorschlag übernommen":action==="reject"?"Vorschlag abgelehnt":"Vorschlag zurückgezogen");
}
async function openNewPlanCycle(){
 if(!cloud.active)return;
 if(role!=="owner"&&planIsLocked())throw Error("Nur der Clanführer kann einen freigegebenen CWL-Plan zurücksetzen.");
 if(role!=="owner")return;
 const expectedClan=clanId,expectedEpoch=accountEpoch,token=reviewCycleToken();
 const same=()=>cloud.active&&role==="owner"&&clanId===expectedClan&&accountEpoch===expectedEpoch;
 await ensureSaved();
 if(!same()||token.p_expected_cycle!==reviewCycleToken().p_expected_cycle||token.p_expected_season!==reviewCycleToken().p_expected_season)
  throw Error("Clan oder Saison haben sich geändert. Bitte die Planung erneut öffnen.");
 const {error:err}=await sb.rpc("cwl_set_plan_lock_checked",{
   p_clan:expectedClan,p_locked:false,p_new_cycle:true,...token
 });
 if(err)throw reviewRpcError(err);
 if(same())await loadPlanReview(expectedClan);
}

// Isolated staging-browser opt-in; never enabled by a URL or local storage.
// Not an authorization mechanism. The ordinary app stays unchanged.
const strategicPilotEnabled=globalThis.CWLStrategicStaging===true;
const strategicListeners=new Set();
let strategicPilot=null,strategicPilotLoading=null,strategicSuspended=false;
const strategicPreviewWorkers=new Set();
let betaGrant=null,betaProbe=null,autoAssignment=null,autoAssignmentLoading=null,autoAssignmentProbe=null;
const assignmentScope=()=>JSON.stringify([accountEpoch,user?.id,clanId,role,revision,planReview?.cycle_id]);
function automaticAssignmentActivity(){
 if(!cloud.active||storage.getProfile()?.config?.strategicAuto!==true)return {state:"idle"};
 if(!navigator.onLine)return {state:"offline"};
 if(changedSerial||saving||hydrating||blocked||editingDialog())return {state:"blocked"};
 if(!clanId||!user||revision==null||!planReview?.cycle_id)return {state:"initial"};
 const key=assignmentScope(),previous=autoAssignmentProbe?.key===key?autoAssignmentProbe:null;
 const stamps=previous&&automaticAssignment()?{calculatedAt:autoAssignment.last_calculated_at??null,lineupChangedAt:autoAssignment.lineup_changed_at??null,dataObservedAt:autoAssignment.calculation_observed_at??null}:{};
 if(autoAssignmentLoading?.key===key)return {state:"checking",pendingSince:autoAssignmentLoading.pendingSince,checkedAt:previous?.checkedAt??null,...stamps};
 if(previous)return {state:previous.state,checkedAt:previous.checkedAt,pendingSince:previous.pendingSince,...stamps};
 return {state:"initial"};
}
function automaticAssignment(){
 const p=storage.getProfile();
 if(!cloud.active||changedSerial||p?.config?.strategicAuto!==true||autoAssignment?.clan_id!==clanId||
   autoAssignment?.base_revision!==revision||autoAssignment?.cycle_id!==planReview?.cycle_id)return null;
 return autoAssignment.snapshot;
}
async function refreshAutomaticAssignment(force=false,fast=false){
 if(!cloud.active||!clanId||!user||changedSerial||saving||hydrating||blocked||editingDialog()||!navigator.onLine)return;
 if(storage.getProfile()?.config?.strategicAuto!==true)return;
 const id=clanId,epoch=accountEpoch,rev=revision,cy=planReview?.cycle_id,key=assignmentScope();
 if(!cy||rev==null||autoAssignmentLoading?.key===key)return;
 // Both the profile poll and review poll may arrive together. A read is not a
 // recomputation: only the collector publishes a new assignment.
 const checked=Date.now(),previous=autoAssignmentProbe?.key===key?autoAssignmentProbe:null;
 const pendingSince=previous?.pendingSince??checked;
 if(!force&&previous&&checked-previous.checkedAt<(fast?4000:10000))return;
 const request={key,pendingSince};autoAssignmentLoading=request;
 const current=()=>autoAssignmentLoading===request&&assignmentScope()===key&&id===clanId&&epoch===accountEpoch&&rev===revision&&cy===planReview?.cycle_id&&!changedSerial&&!saving&&!hydrating&&!blocked&&!editingDialog();
 storage.updateStrategicActivity?.();
 try{
  const read=columns=>sb.from("cwl_strategic_assignments").select(columns).eq("clan_id",id).eq("base_revision",rev).eq("cycle_id",cy).maybeSingle();
  const baseColumns="clan_id,base_revision,cycle_id,snapshot";
  let {data,error}=await read(baseColumns+",last_calculated_at,lineup_changed_at,calculation_observed_at");
  // Old schema or a delayed PostgREST schema refresh must not hide a valid plan.
  if(current()&&["42703","PGRST204"].includes(error?.code))({data,error}=await read(baseColumns));
  if(!current())return;
  autoAssignmentProbe={key,state:error?"error":data?"available":"waiting",checkedAt:Date.now(),pendingSince};
  if(!error){
   const planKey=x=>JSON.stringify(x?[x.clan_id,x.base_revision,x.cycle_id,x.snapshot]:null);
   const changed=planKey(data)!==planKey(autoAssignment);
   autoAssignment=data;
   // Telemetry-only changes must not close dialogs, reset scroll or rerun the solver.
   if(changed||(data&&document.getElementById?.("strategicPublishedStatus")?.dataset.planStatus==="pending"))storage.rerender();
  }
 }catch{
  if(current())autoAssignmentProbe={key,state:"error",checkedAt:Date.now(),pendingSince};
 }finally{
  if(autoAssignmentLoading===request){autoAssignmentLoading=null;storage.updateStrategicActivity?.()}
 }
}
// The regular membership/profile/review poll remains the authority. Only
// a missing result for a recently saved scope gets a short foreground read
// burst; after 90 seconds continue at the normal read cadence. No extra
// solver invocation and no fast retries on network errors.
function pollPendingAutomaticAssignment(){
 if(document.hidden)return;
 const activity=automaticAssignmentActivity();
 if(activity.state!=="initial"&&activity.state!=="waiting"&&activity.state!=="error")return;
 // Slow down after the estimate expires; never stop reading a pending result.
 if(activity.state==="error"||activity.state==="waiting"&&Date.now()-(autoAssignmentProbe?.pendingSince??0)>=90000)
  return refreshAutomaticAssignment(false,false).catch(()=>{});
 return refreshAutomaticAssignment(false,true).catch(()=>{});
}
const betaScope=()=>!strategicSuspended&&cloud.active&&user?.id&&clanId&&["owner","editor"].includes(role)&&clans.find(c=>c.id===clanId)?.clash_tag?
 JSON.stringify([accountEpoch,user.id,clanId,role,clans.find(c=>c.id===clanId).clash_tag]):null;
function betaAllowed(){const key=betaScope();return !!key&&betaGrant?.key===key&&betaGrant.ok&&Date.now()<betaGrant.until}
function suspendStrategicPilot(){strategicSuspended=true;manualRecompute.reset();betaGrant=null;betaProbe=null;autoAssignment=null;autoAssignmentLoading=null;autoAssignmentProbe=null;for(const cancel of strategicPreviewWorkers)cancel();strategicPilot?.sync()}
async function refreshBetaGrant(force=false){
 const key=betaScope(),tag=clans.find(c=>c.id===clanId)?.clash_tag;
 if(!key||!navigator.onLine)return false;
 if(!force&&betaGrant?.key===key&&Date.now()<betaGrant.until)return betaGrant.ok;
 if(betaProbe?.key===key)return betaProbe.promise;
 const request={key,promise:null};betaProbe=request;
 request.promise=(async()=>{
  let ok=false,unavailable=false;
  try{const {data,error}=await sb.functions.invoke("coc-cwl-strategy-beta",{body:{clanId,action:"capability"}});
   unavailable=!!error;ok=!error&&data?.ok===true&&data.enabled===true&&data.clanTag===tag;
  }catch{unavailable=true}
  if(betaProbe!==request||betaScope()!==key)return false;
  const displayOk=unavailable&&betaGrant?.key===key&&(betaGrant.ok||betaGrant.displayOk);
  betaGrant={key,ok,displayOk,until:Date.now()+120000};
  betaProbe=null;
  syncStrategicPilot();
  return ok;
 })();
 return request.promise;
}
const STRATEGIC_MODES=["balanced","performance","development"];
function sharedStrategicMode(profile){
 return STRATEGIC_MODES.includes(profile?.config?.strategicMode)?profile.config.strategicMode:"balanced";
}
async function setSharedStrategicMode(value,expected,enable=true){
 const valid=()=>{const c=strategicContext(true);return c?.key===expected.key&&c.settingsToken===expected.settingsToken&&c.settingsReady&&c.canSetMode};
 if(!STRATEGIC_MODES.includes(value)||!valid()||saving||hydrating||blocked||!navigator.onLine)throw Error("strategic_mode_unavailable");
 if(!await refreshBetaGrant(true)||!valid()||saving||hydrating||blocked)throw Error("strategic_mode_unavailable");
 if(storage.getProfile().config.strategicMode===value&&storage.getProfile().config.strategicAuto===enable)return;
 storage.getProfile().config.strategicMode=value;
 storage.getProfile().config.strategicAuto=enable;
 storage.rerender();
 cloud.onLocalChange();
 if(role==="editor"&&planIsLocked())return;
 await ensureSaved();
}
async function publishStrategicPlan(result,expected){
 const same=()=>{const c=strategicContext();return c?.key===expected.key&&c.token===expected.token&&c.ready&&c.canPublish};
 if(!same()||!result?.rest?.ok||result.kind!=="daily"||result.mode!==expected.sharedMode||result.expiresAt<=Date.now()||saving||changedSerial&&!(role==="editor"&&planIsLocked()))throw Error("strategic_publish_stale");
 const proposal=role==="editor"&&planIsLocked();
 if(!await storage.confirmAction(proposal?"Strategische Aufstellung in deinen Vorschlag übernehmen? Der gemeinsame Plan ändert sich erst nach Freigabe.":"Strategische Aufstellung für den Clan übernehmen? Gespielte und gestartete Tage bleiben unverändert. In Clash musst du die Aufstellung selbst anpassen.",
  {title:proposal?"In Entwurf übernehmen":"Aufstellung übernehmen",confirmText:proposal?"In Entwurf übernehmen":"Übernehmen"}))return false;
 if(!same()||result.expiresAt<=Date.now()||saving)throw Error("strategic_publish_stale");
 // Re-read the live group after confirmation. Require exactly the
 // reviewed lineup; never silently apply a changed recommendation.
 const fresh=await loadStrategicPilot(result.mode,expected,null);
 if(!same()||!fresh.rest?.ok||fresh.expiresAt<=Date.now()||
  JSON.stringify(fresh.rest.plan)!==JSON.stringify(result.rest.plan)||
  JSON.stringify(fresh.publication)!==JSON.stringify(result.publication))throw Error("strategic_publish_stale");
 const profile=storage.getProfile(),core=window.CWLPlanningCore,locks=storage.getPlanningLocks();
 const accepted={version:1,clanId:expected.clanId,...fresh.publication,ruleKey:core.strategicRuleKey(profile),
  plan:structuredClone(fresh.rest.plan)};
 const standard=core.planCwl({members:profile.members,archivedMembers:profile.archivedMembers,locks,slots:profile.config.slots,days:profile.config.days});
 if(core.resolvePublishedStrategicPlan({profile:{...profile,strategicPlan:accepted},clanId,locks,standard}).status!=="published")throw Error("strategic_publish_rules");
 if(!same()||saving)throw Error("strategic_publish_stale");
 profile.strategicPlan=accepted;
 storage.rerender();cloud.onLocalChange();
 if(proposal){storage.toast("Aufstellung im Entwurf · Vorschlag noch einreichen");return true}
 await ensureSaved();
 storage.toast("✓ Strategische Aufstellung übernommen");return true;
}
// Only the currently authorized and displayed automatic lineup may explain
// an active emergency protection. Never take the marker from an unsaved draft.
function visibleUrgentRepair({published,profile,plan,cycleId,revision,clanId,tag,season,now,ruleKey}){
 const r=published?.urgentRepair,slots=profile.config?.slots,days=profile.config?.days;
 const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===slots&&b.length===slots&&new Set(a).size===slots&&new Set(b).size===slots&&a.every(id=>b.includes(id));
 if(!r||r.version!==1||published.source!=="collector"||published.clanId!==clanId||published.clanTag!==tag||published.season!==season||
    !cycleId||r.cycleId!==cycleId||r.referenceRevision!==revision||r.referenceObservedAt!==published.observedAt||
    r.ruleKey!==published.ruleKey||r.ruleKey!==ruleKey||!Number.isInteger(r.day)||r.day<1||r.day>days||
    !Number.isSafeInteger(r.startAt)||r.startAt<=now||r.startAt<=published.observedAt)return null;
 const round=published.observedRounds?.[r.day-1],local=profile.cwlLive?.rounds?.[r.day-1],current=plan.find(p=>p.day===r.day);
 if(round?.available!==true||round.state!=="preparation"||round.warTag!==r.warTag||
    local?.available===true&&(local.warTag!==r.warTag||local.state!=="preparation")||
    !current||current.locked||!same(r.lineup,current.lineup)||!same(r.lineup,published.plan?.[r.day-1]?.lineup))return null;
 const known=new Set([...(profile.members||[]),...(profile.archivedMembers||[])].map(m=>m.id));
 const event=r.lastChange,e=event?.explanation;
 const ids=v=>Array.isArray(v)&&v.length<=slots&&new Set(v).size===v.length&&v.every(id=>typeof id==="string"&&known.has(id));
 const required=(v,allowed,delta)=>Array.isArray(v)&&v.length<=delta.length&&new Set(v.map(x=>x?.id)).size===v.length&&v.every(x=>x&&delta.includes(x.id)&&allowed.includes(x.reason));
 const validEvent=event&&Number.isSafeInteger(event.observedAt)&&event.observedAt<=published.observedAt&&event.observedAt>=0&&
  ids(event.added)&&ids(event.removed)&&event.added.length===event.removed.length&&event.added.every(id=>!event.removed.includes(id))&&
  e?.minimumSwaps===event.added.length&&required(e.requiredRemovals,["out","not_eligible"],event.removed)&&
  required(e.requiredAdditions,["fixed","must"],event.added)&&
  e.otherNecessarySwaps===e.minimumSwaps-Math.max(e.requiredRemovals.length,e.requiredAdditions.length);
 return {day:r.day,startAt:r.startAt,lastChange:validEvent?event:null};
}
function strategicContext(display=false){
 const grantReady=strategicPilotEnabled||betaAllowed();
 const knownGrant=!!betaScope()&&betaGrant?.key===betaScope()&&(betaGrant.ok||betaGrant.displayOk);
 if((!grantReady&&!(display&&knownGrant))||strategicSuspended||!cloud.active||!user?.id||!clanId||!["owner","editor"].includes(role))return null;
 const tag=clans.find(c=>c.id===clanId)?.clash_tag,profile=storage.getProfile();
 if(!tag||!profile)return null;
 const lifecycle=live.getLifecycle(),observation=live.getStrategicPhase({allowStale:display});
 if(!observation)return null;
 const {phase,season,previousSeason,observedAt}=observation;
 const stale=!grantReady||observation.stale===true;
 const plan=storage.getPlannedLineups(),ready=phase==="roster"||storage.getPlanningState()?.ok===true;
 // Shared configuration is not an approval of a computed lineup. The
 // derived result may change while the fresh access check is in flight.
 // Explain only the current, already-authorized automatic assignment.
 // Never present a freshly computed browser preview as its historical cause.
 const published=phase==="daily"&&!stale?automaticAssignment():null,trace=published?.decisionDetails;
 const publishedDecision=trace?.version===1&&trace.baseRevision===revision&&trace.observedAt===published.observedAt&&published.season===season&&published.clanTag===tag&&Array.isArray(trace.days)&&trace.days.length<=profile.config.days&&trace.days.every(d=>{
  const current=plan.find(p=>p.day===d.day);
  return current&&!current.locked&&Array.isArray(d.selected)&&Array.isArray(current.lineup)&&d.selected.length===current.lineup.length&&new Set(d.selected).size===d.selected.length&&d.selected.every(id=>current.lineup.includes(id));
 })?trace:null;
 const publishedRepair=published?visibleUrgentRepair({published,profile,plan,cycleId:planReview?.cycle_id,revision,clanId,tag,season,
  now:Date.now(),ruleKey:window.CWLPlanningCore.strategicRuleKey(profile)}):null;
 const settingsToken=JSON.stringify([revision,planReview?.cycle_id,planReview?.locked,profile.id,profile.config,changedSerial]);
 const settingsReady=grantReady&&!blocked&&!hydrating&&!saving&&navigator.onLine&&!manualRosterPending()&&
  (!changedSerial||role==="editor"&&planIsLocked())&&
  (phase==="daily"?!!planReview?.cycle_id&&planReview.season===season&&profile.cwlLive?.season===season&&!profile.cocManualEmergency?.pending:!stale);
 return {key:JSON.stringify([accountEpoch,user.id,clanId,tag,role,phase,season,previousSeason||null]),
   token:JSON.stringify([revision,planReview?.cycle_id,planReview?.locked,profile.id,profile.strategicPlan,profile.config,profile.members,profile.archivedMembers,profile.locks,plan.map(p=>[p.day,p.lineup]),lifecycle.snapshot?.rounds?.map(w=>[w.warTag,w.state,w.available]),publishedDecision?.observedAt??null,publishedRepair,ready]),
   phase,season,previousSeason:previousSeason||null,observedAt,clanId,clanTag:tag,role:role==="owner"?"owner":"vice",slots:profile.config.slots,days:profile.config.days,stale,
   settingsToken,settingsReady,
   sharedMode:strategicPilotEnabled?null:sharedStrategicMode(profile),canSetMode:!strategicPilotEnabled&&!(role==="editor"&&planIsLocked()&&phase==="roster"),modeDraft:role==="editor"&&planIsLocked()&&!!changedSerial,
   automatic:profile.config.strategicAuto===true,
   publishedDecision,publishedRepair,decisionPlayerNames:phase==="daily"?[...(profile.members||[]),...(profile.archivedMembers||[])].map(m=>({id:m.id,name:m.name})):[],
   canPublish:!strategicPilotEnabled&&profile.config.strategicAuto!==true&&phase==="daily"&&!!planReview&&planReview.season===season&&!saving&&revision!=null&&(!changedSerial||role==="editor"&&planIsLocked()),
   sharedParticipation:true,
   candidates:phase==="roster"?profile.members.filter(m=>!["former","kept"].includes(m.cocSyncState)&&m.participating!==false).map(m=>({id:m.id,tag:m.playerTag,name:m.name,fixed:!!m.fixed})):[],
   ready:ready&&!stale&&!blocked&&!hydrating&&!manualRosterPending()&&navigator.onLine};
}
function runStrategicPreviewInWorker(payload){
 return new Promise((resolve,reject)=>{
  let worker;
  try{worker=new Worker("./cwl-strategic-preview-worker.mjs?v=1.76.0",{type:"module"})}
  catch{reject(Error("strategic_preview_worker_unavailable"));return}
  let done=false,timer=null;
  const finish=(error,result)=>{
   if(done)return;done=true;clearTimeout(timer);worker.terminate();strategicPreviewWorkers.delete(cancel);
   if(error)reject(error);else resolve(result);
  };
  const cancel=()=>finish(Error("strategic_context_changed"));
  strategicPreviewWorkers.add(cancel);
  worker.onmessage=event=>event.data?.ok===true?finish(null,event.data.result):finish(Error(event.data?.error||"strategic_preview_failed"));
  worker.onerror=()=>finish(Error("strategic_preview_worker_unavailable"));
  worker.onmessageerror=()=>finish(Error("strategic_preview_worker_unavailable"));
  timer=setTimeout(()=>finish(Error("strategic_preview_timeout")),45000);
  try{worker.postMessage(payload)}catch{finish(Error("strategic_preview_worker_unavailable"))}
 });
}
async function loadStrategicPilot(mode,expected,draft,report=()=>{},allowRecentHistory=false){
 const same=()=>{const c=strategicContext();return c?.key===expected.key&&c.token===expected.token&&c.ready};
 const actor=user?.id,localRole=role;
 const started=performance.now(),timings={};
 const measure=async(key,task)=>{const at=performance.now();try{return await task()}finally{timings[key]=Math.max(0,Math.round(performance.now()-at))}};
 if(!same()||!actor||!["owner","editor"].includes(localRole))throw Error("strategic_context_changed");
 async function membership(){
  const {data,error}=await sb.from("cwl_clan_memberships").select("role").eq("clan_id",expected.clanId).eq("user_id",actor).maybeSingle();
  if(error||data?.role!==localRole||!same())throw Error("strategic_access");
 }
 report("Zugriff und Clanstand prüfen …");
 const [,,pilot]=await Promise.all([
  measure("membershipMs",membership),
  measure("capabilityMs",async()=>{if(!strategicPilotEnabled&&!await refreshBetaGrant(true))throw Error("strategic_access")}),
  measure("moduleMs",()=>import("./cwl-strategic-pilot.mjs"))
 ]);
 const {preparePilotInput,buildPilotPreview}=pilot;
 if(!same())throw Error("strategic_context_changed");
 const input=preparePilotInput({context:expected,profile:structuredClone(storage.getProfile()),currentPlan:structuredClone(storage.getPlannedLineups()),draft});
 report("Spielerhistorie für "+input.members.length+" Spieler laden und auswerten …");
 const history=await measure("historyMs",()=>stats.readStrategicHistory(input.members,{allowRecent:allowRecentHistory}));
 if(!same())throw Error("strategic_context_changed");
 let projection=null;
 if(expected.phase==="daily"){
  report("Aktuelle CWL- und Gegnerdaten abrufen …");
  // The live observation must be at least as recent as the history snapshot.
  // Do not parallelize these two reads and silently relax that cutoff.
  const {data,error}=await measure("projectionMs",()=>strategicPilotEnabled?sb.functions.invoke("coc-cwl-status",{body:{clanId:expected.clanId,strategic:true}}):sb.functions.invoke("coc-cwl-strategy-beta",{body:{clanId:expected.clanId,action:"preview"}}));
  if(error||!data?.ok||!data.active||data.clanTag!==expected.clanTag||data.season!==expected.season||!data.strategic)throw Error("strategic_live_unavailable");
  projection=data.strategic;
 }
 report("Datenstand und Berechtigungen abgleichen …");
 await Promise.all([measure("recheckMembershipMs",membership),measure("recheckCapabilityMs",async()=>{if(!strategicPilotEnabled&&!await refreshBetaGrant(true))throw Error("strategic_access")})]);
 if(!same())throw Error("strategic_context_changed");
 report("Aufstellung und Empfehlungen berechnen …");
 const payload={input,history,projection,mode,now:Date.now()};
 // Worker-capable browsers keep rendering/navigation responsive during CPU work.
 // Preserve the established pure fallback only for environments without Worker.
 const result=await measure("solverMs",()=>typeof Worker==="function"?runStrategicPreviewInWorker(payload):buildPilotPreview({...payload,planStandard:window.CWLPlanningCore.planCwl}));
 if(!same())throw Error("strategic_context_changed");
 // Duration-only diagnostic, scoped to this successful preview; never write it to the shared profile.
 return {...result,previewTiming:{...timings,totalMs:Math.max(0,Math.round(performance.now()-started))}};
}
function strategicAnchor(c){return $(c?.phase==="roster"?"membersStrategicAnchor":"planCwlSeasonEntry")}
function syncStrategicPilot(){
 for(const fn of [...strategicListeners])try{fn()}catch{/* a listener must never break the sync */}
 if(!strategicPilotEnabled&&!betaAllowed()){strategicPilot?.sync();void refreshBetaGrant();return}
 const c=strategicContext(true);
 if(strategicPilot){if(c)strategicPilot.relocate(strategicAnchor(c));strategicPilot.sync();return}
 if(!c||strategicPilotLoading)return;
 strategicPilotLoading=import("./cwl-strategic-pilot-view.mjs?v=1.76.0").then(({createStrategicPilotView})=>{
  const current=strategicContext(),anchor=current&&strategicAnchor(current);
  if(anchor){strategicPilot=createStrategicPilotView({anchor,getContext:()=>strategicContext(true),load:loadStrategicPilot,setMode:setSharedStrategicMode,publish:publishStrategicPlan,showMember:showStrategicMember});strategicPilot.sync()}
 }).catch(()=>{}).finally(()=>{strategicPilotLoading=null});
}
function showStrategicMember(id,expected){
 const c=strategicContext();
 if(!c||c.phase!=="roster"||c.key!==expected?.key||c.token!==expected?.token)return;
 const m=storage.getProfile().members.find(m=>m.id===id);
 if(!m?.playerTag)return;
 const search=$("memberSearch"),filter=$("memberFilter");
 if(!search||!filter)return;
 // Explicit navigation only: keep the existing member controls as the
 // sole editing path, including the normal locked-editor proposal rules.
 filter.value="all";filter.dispatchEvent(new Event("change",{bubbles:true}));
 search.value=m.playerTag;search.dispatchEvent(new Event("input",{bubbles:true}));
 search.scrollIntoView({block:"center"});search.focus({preventScroll:true});
}

// Manual requests are separate from the published assignment read path.
// Never clear or replace a valid plan just because a new request is queued.
function createManualRecomputeController({context,rpc,render,refresh,now=()=>Date.now()}){
 let scope=null,receipt=null,notice=null,available=false,readError=false,flight=null,lastRead=null;
 const statuses=new Set(["queued","running","published","unchanged","failed","superseded","expired"]);
 const pending=()=>["queued","running"].includes(receipt?.status);
 function reset(){
  scope=null;receipt=null;notice=null;available=false;readError=false;flight=null;lastRead=null;
  render({visible:false});
 }
 function current(){
  const ctx=context();
  if(!ctx){if(scope!==null)reset();return null}
  if(scope!==ctx.key){reset();scope=ctx.key}
  return ctx;
 }
 function view(ctx){
  if(!ctx){render({visible:false});return}
  const working=flight?.kind==="submit";
  const messages={queued:"Berechnung angefordert · wartet auf den Server.",running:"Server berechnet die Aufstellung …",published:"Neuberechnung abgeschlossen · neuer Serverplan verfügbar.",unchanged:"Berechnung abgeschlossen · Aufstellung unverändert.",failed:"Neuberechnung fehlgeschlagen. Der bisherige Plan bleibt erhalten.",superseded:"Auftrag durch einen neueren Planstand oder Rechtewechsel ungültig.",expired:"Berechnungsauftrag abgelaufen. Bitte erneut versuchen.",
   automatic_pending:"Automatische Berechnung bereits ausstehend.",busy:"Server gerade beschäftigt. Bitte erneut versuchen.",scope_changed:"Planstand geändert. Bitte den aktuellen Stand prüfen.",request_error:"Anforderung nicht bestätigt. Status wird erneut geprüft."};
  let message=working?"Berechnung wird angefordert …":(messages[notice]||messages[receipt?.status]||"Nur die intelligente Aufstellung neu berechnen.");
  if(readError&&!working)message="Auftragsstatus derzeit nicht abrufbar."+(pending()?" Letzter bekannter Stand: "+messages[receipt.status]:"");
  if(!ctx.ready&&!working&&!pending())message="Neuberechnung erst bei bestätigtem, gespeichertem CWL-Stand möglich.";
  render({visible:available,disabled:!ctx.ready||working||pending()||readError,
   label:working?"Wird angefordert …":pending()?"Berechnung läuft …":"Neu berechnen",message});
 }
 const validReceipt=(data,ctx)=>data&&typeof data.requestId==="string"&&statuses.has(data.status)&&
   String(data.revision)===String(ctx.revision)&&data.cycleId===ctx.cycle;
 function consume(data,ctx){
  if(!validReceipt(data,ctx))return false;
  const previous=receipt;receipt=data;notice=null;
  if(data.status==="published"&&(previous?.requestId!==data.requestId||previous?.status!=="published"))void Promise.resolve().then(refresh).catch(()=>{});
  return true;
 }
 function still(token){return flight===token&&current()?.key===token.key}
 async function poll(force=false){
  const ctx=current();view(ctx);
  if(!ctx||!ctx.online||flight)return;
  if(!force&&lastRead!==null&&now()-lastRead<(pending()?4000:15000))return;
  const token={kind:"read",key:ctx.key};flight=token;lastRead=now();
  try{
   const {data,error}=await rpc("cwl_read_strategic_request",{p_clan:ctx.clan});
   if(!still(token))return;
   if(error)throw error;
   if(data!==null&&!validReceipt(data,ctx)){
    // A previous revision may still have a receipt; it is not this scope's job.
    if(data?.status!=="superseded")throw Error("invalid receipt");
    receipt=null;
   }else if(data===null)receipt=null;
   else consume(data,ctx);
   available=true;readError=false;
   if(notice==="request_error")notice=null;
  }catch{if(still(token))readError=true}
  finally{if(flight===token){flight=null;view(current())}}
 }
 async function submit(){
  const ctx=current();
  if(!ctx||!ctx.ready||!available||readError||pending()||flight?.kind==="submit"){view(ctx);return}
  // Supersede an in-flight read; its response cannot overwrite this receipt.
  const token={kind:"submit",key:ctx.key};flight=token;notice=null;view(ctx);
  try{
   const {data,error}=await rpc("cwl_request_strategic_recompute",{p_clan:ctx.clan,p_revision:ctx.revision,p_cycle:ctx.cycle});
   if(!still(token))return;
   if(error)throw error;
   if(!consume(data,ctx)){
    if(!["automatic_pending","busy","scope_changed"].includes(data?.status))throw Error("invalid response");
    notice=data.status;
    if(data.status==="automatic_pending")void Promise.resolve().then(refresh).catch(()=>{});
   }
   readError=false;
  }catch{if(still(token)){notice="request_error";readError=true}}
  finally{
   if(flight===token){flight=null;lastRead=null;view(current());void poll(true)}
  }
 }
 return {poll,submit,reset,render:()=>view(current())};
}
const manualRecompute=createManualRecomputeController({
 context:()=>{
  if(strategicSuspended||!cloud.active||!user?.id||!clanId||revision==null||!planReview?.cycle_id||
   !["owner","editor"].includes(role)||(role==="editor"&&planIsLocked())||
   storage.getProfile()?.config?.strategicAuto!==true)return null;
  const phase=live.getStrategicPhase({allowStale:true});
  if(phase?.phase!=="daily"||phase.season!==planReview.season)return null;
  return {key:JSON.stringify([accountEpoch,user.id,clanId,role,revision,planReview.cycle_id,planReview.locked,phase.season]),
   clan:clanId,revision,cycle:planReview.cycle_id,online:navigator.onLine,
   ready:navigator.onLine&&!phase.stale&&!changedSerial&&!saving&&!hydrating&&!blocked&&!editingDialog()&&!manualRosterPending()};
 },
 rpc:(name,args)=>sb.rpc(name,args),
 refresh:()=>refreshAutomaticAssignment(true),
 render:({visible,disabled,label,message})=>{
  const host=$("strategicManualRecompute"),button=$("strategicManualButton"),caption=$("strategicManualStatus");
  if(!host||!button||!caption)return;
  host.hidden=!visible;
  if(!visible){caption.textContent="";return}
  button.disabled=!!disabled;
  if(button.textContent!==label)button.textContent=label;
  if(caption.textContent!==message)caption.textContent=message;
  button.onclick=()=>void manualRecompute.submit();
 }
});

const cloud={
 active:false,
 getActiveClanId:()=>clanId,
 getAutomaticStrategicPlan:automaticAssignment,
 getAutomaticAssignmentActivity:automaticAssignmentActivity,
 refreshAutomaticAssignment:async()=>{
  // Check for a newer saved revision first, then its actual published plan.
  // The ordinary conflict/role guards remain in charge of profile hydration.
  const id=clanId,epoch=accountEpoch;
  if(!id||!cloud.active||changedSerial||saving||hydrating||blocked||editingDialog()||!navigator.onLine)return;
  await checkRemoteChanges("manual-plan-check");
  if(id===clanId&&epoch===accountEpoch)await refreshAutomaticAssignment(true);
 },
 // Presentation only; never saved in a shared plan or change history.
 getMemberSortPreference(){
  if(!user?.id||!clanId)return null;
  try{return localStorage.getItem("cwl-member-sort:"+user.id+":"+clanId)}catch{return null}
 },
 setMemberSortPreference(value){
  if(!user?.id||!clanId)return;
  try{localStorage.setItem("cwl-member-sort:"+user.id+":"+clanId,value)}catch{}
 },
 getMemberMetricPreference(){
  if(!user?.id||!clanId)return null;
  try{return localStorage.getItem("cwl-member-metric:"+user.id+":"+clanId)}catch{return null}
 },
 setMemberMetricPreference(value){
  if(!user?.id||!clanId||!["cw","cwl","combined","stars","triples","reliability"].includes(value))return;
  try{localStorage.setItem("cwl-member-metric:"+user.id+":"+clanId,value)}catch{}
 },
 getPlanMetricPreference(){
  if(!user?.id||!clanId)return null;
  try{return localStorage.getItem("cwl-plan-metric:"+user.id+":"+clanId)}catch{return null}
 },
 setPlanMetricPreference(value){
  if(!user?.id||!clanId||!["combined","cw","cwl","hitrate","current-cwl"].includes(value))return;
  try{localStorage.setItem("cwl-plan-metric:"+user.id+":"+clanId,value)}catch{}
 },
 getActiveClanTag:()=>clans.find(c=>c.id===clanId)?.clash_tag||null,
 getActiveClanName:()=>clans.find(c=>c.id===clanId)?.name||null,
 getActivitySession:()=>accountEpoch,
 async activityMemberRequest(request){
  const expected=clanId,epoch=accountEpoch,actor=user?.id,tag=this.getActiveClanTag();
  const valid=()=>this.active&&role==="owner"&&!!actor&&!!expected&&clanId===expected&&accountEpoch===epoch&&user?.id===actor&&this.getActiveClanTag()===tag&&request?.context?.clanId===expected&&request?.context?.clanTag===tag&&request?.context?.session===epoch;
  if(!valid()||!navigator.onLine)throw Error("activity_context_unavailable");
  if(!["list","discord","link"].includes(request.action))throw Error("invalid_member_action");
  const args={p_clan:expected,p_action:request.action};
  for(const [key,name] of Object.entries({player:"p_player",discord:"p_discord",primary:"p_primary",expectedPrimary:"p_expected_primary"}))
   if(Object.hasOwn(request,key)&&request[key]!==undefined)args[name]=request[key];
  const {data,error:err}=await sb.rpc("cwl_activity_member_manage",args);
  if(!valid())throw Error("activity_context_changed");
  if(err)throw Error(err.message||"activity_unavailable");
  return data;
 },
 async activityCampaignRequest(request){
  const expected=clanId,epoch=accountEpoch,actor=user?.id,tag=this.getActiveClanTag();
  const valid=()=>this.active&&role==="owner"&&!!actor&&!!expected&&clanId===expected&&accountEpoch===epoch&&user?.id===actor&&this.getActiveClanTag()===tag&&request?.context?.clanId===expected&&request?.context?.clanTag===tag&&request?.context?.session===epoch;
  if(!valid()||!navigator.onLine)throw Error("activity_context_unavailable");
  if(["preview_targets","adjust_targets"].includes(request.action)){
   const {data,error:err}=await sb.rpc("cwl_grind_adjust_targets",{p_clan:expected,p_campaign:request.id,p_revision:request.revision,p_changes:request.changes,p_reason:request.reason,p_preview:request.action==="preview_targets"});
   if(!valid())throw Error("activity_context_changed");
   if(err)throw Error(err.message||"activity_unavailable");
   return data;
  }
  if(request.action==="confirm_handover"){
   const {data,error:err}=await sb.rpc("cwl_grind_confirm_handover",{p_clan:expected,p_id:request.id,p_revision:request.revision,p_confirm:request.confirmed===true});
   if(!valid())throw Error("activity_context_changed");
   if(err)throw Error(err.message||"activity_unavailable");
   return data;
  }
  if(request.action==="confirmed_review"){
   const {data,error:err}=await sb.rpc("cwl_grind_confirmed_review",{p_clan:expected,p_id:request.id,p_revision:request.revision,p_witness:request.witness,p_confirm:request.confirmed===true});
   if(!valid())throw Error("activity_context_changed");
   if(err)throw Error(err.message||"activity_unavailable");
   return data;
  }
  if(request.action==="coverage_review"){
   const {data,error:err}=await sb.rpc("cwl_grind_coverage_review",{p_clan:expected,p_id:request.id,p_witness:request.witness});
   if(!valid())throw Error("activity_context_changed");
   if(err)throw Error(err.message||"activity_unavailable");
   return data;
  }
  if(!["list","read","create","save","discord","draw","capabilities","delete","review_winner","replace_winner","close_unawarded","close_empty"].includes(request.action))throw Error("invalid_activity_action");
  const args={p_clan:expected,p_action:request.action};
  for(const [key,name] of Object.entries({id:"p_id",revision:"p_revision",title:"p_title",start:"p_start",end:"p_end",rules:"p_rules",decisions:"p_decisions",witness:"p_witness",player:"p_player",discord:"p_discord"})){
   if(Object.hasOwn(request,key)&&request[key]!==undefined)args[name]=request[key];
  }
  const timed=Object.hasOwn(request,"startLocal")||Object.hasOwn(request,"endLocal");
  if(timed){
   if(!["create","save"].includes(request.action)||typeof request.startLocal!=="string"||typeof request.endLocal!=="string")throw Error("invalid_activity_time");
   args.p_start_local=request.startLocal;args.p_end_local=request.endLocal;args.p_revision??=null;
  }
  const {data,error:err}=await sb.rpc(timed?"cwl_activity_manage_timed":"cwl_activity_manage",args);
  if(!valid())throw Error("activity_context_changed");
  if(err)throw Error(err.message||"activity_unavailable");
  return data;
 },
 async activityPublicationRequest(request){
  const expected=clanId,epoch=accountEpoch,actor=user?.id,tag=this.getActiveClanTag();
  const valid=()=>this.active&&role==="owner"&&!!actor&&!!expected&&clanId===expected&&accountEpoch===epoch&&user?.id===actor&&this.getActiveClanTag()===tag&&request?.context?.clanId===expected&&request?.context?.clanTag===tag&&request?.context?.session===epoch;
  if(!valid()||!navigator.onLine)throw Error("activity_context_unavailable");
  if(!["status","publish","refresh","withdraw"].includes(request.action)||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(request.id))throw Error("invalid_publication_request");
  const {data,error:err}=await sb.rpc("cwl_grind_publication_manage",{p_clan:expected,p_campaign:request.id,p_action:request.action});
  if(!valid())throw Error("activity_context_changed");
  if(err)throw Error(err.message||"publication_unavailable");
  return data;
 },
 async activityReportRequest(request){
  const expected=clanId,epoch=accountEpoch,actor=user?.id,tag=this.getActiveClanTag();
  const valid=()=>this.active&&role==="owner"&&!!actor&&!!expected&&clanId===expected&&accountEpoch===epoch&&user?.id===actor&&this.getActiveClanTag()===tag&&request?.context?.clanId===expected&&request?.context?.clanTag===tag&&request?.context?.session===epoch;
  if(!valid()||!navigator.onLine)throw Error("activity_context_unavailable");
  const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
  if(!["list","resolve","reopen"].includes(request.action)||!uuid(request.id)||(request.action!=="list"&&!uuid(request.report)))throw Error("invalid_report_request");
  const {data,error:err}=await sb.rpc("cwl_grind_report_manage",{p_clan:expected,p_campaign:request.id,p_action:request.action,p_report:request.report??null});
  if(!valid())throw Error("activity_context_changed");if(err)throw Error("report_unavailable");return data;
 },
 getGoldpassSession:()=>accountEpoch,
 // Goldpass is deliberately separate from profile saves, suggestions and
 // the planner solver. Context is checked before and after each request.
 async goldpassRequest(request){
  const expected=clanId,epoch=accountEpoch,actor=user?.id,tag=this.getActiveClanTag();
  const valid=()=>this.active&&role==="owner"&&!!actor&&!!expected&&clanId===expected&&
    accountEpoch===epoch&&user?.id===actor&&this.getActiveClanTag()===tag&&
    request?.context?.clanId===expected&&request?.context?.clanTag===tag&&request?.context?.session===epoch;
  if(!valid()||!navigator.onLine)throw Error("goldpass_context_unavailable");
  if(!["read","save","draw"].includes(request.action)||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(request.season))throw Error("goldpass_invalid_request");
  const args={p_clan:expected,p_season:request.season,p_action:request.action};
  if(request.action!=="read")args.p_expected_revision=request.expectedRevision;
  if(request.action==="save")Object.assign(args,{p_rules:request.rules,p_eligibility:request.eligibility,p_organizer_confirmed:request.organizerConfirmed});
  if(request.action==="draw")args.p_expected_witness=request.expectedWitness;
  const {data,error:err}=await sb.rpc("cwl_goldpass_manage",args);
  if(!valid())throw Error("goldpass_context_changed");
  if(err)throw Error(err.message||"goldpass_unavailable");
  return data;
 },
 async goldpassSeasons(context){
  const expected=clanId,epoch=accountEpoch,actor=user?.id,tag=this.getActiveClanTag();
  const valid=()=>this.active&&role==="owner"&&!!actor&&!!expected&&clanId===expected&&accountEpoch===epoch&&
   user?.id===actor&&this.getActiveClanTag()===tag&&context?.clanId===expected&&context?.clanTag===tag&&context?.session===epoch;
  if(!valid()||!navigator.onLine)throw Error("goldpass_context_unavailable");
  const [a,b]=await Promise.all([
   sb.from("cwl_group_archives").select("season").eq("clan_id",expected).eq("clan_tag",tag).order("season",{ascending:false}).limit(100),
   sb.from("cwl_goldpass_raffles").select("season").eq("clan_id",expected).eq("clan_tag",tag).order("season",{ascending:false}).limit(100)
  ]);
  if(!valid())throw Error("goldpass_context_changed");
  if(a.error||b.error)throw Error("goldpass_unavailable");
  return [...new Set([...(a.data||[]),...(b.data||[])].map(r=>r.season))];
 },
 // Read-only management preview. Unlike getRoster()/applyRoster(), this must
 // NEVER mutate the current member profile, call ensureSaved or save a snapshot.
 async fetchManagementRoster(){
  const expectedClan=clanId,expectedEpoch=accountEpoch;
  // Leader and vice (editor) may read; every write below stays owner-only.
  const expectedRole=role;
  if(!this.active||!expectedClan||!this.canReadManagement()||
     !clans.find(c=>c.id===expectedClan)?.clash_tag)
    throw Error("Nur Clanführer und Vize des verknüpften Clans können diese Prüfung öffnen.");
  if(!navigator.onLine)throw Error("Für den aktuellen Clash-Rang ist eine Onlineverbindung nötig.");
  const {data,error:fetchError}=await sb.functions.invoke("coc-clan-members",{
   body:{clanId:expectedClan}
  });
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Der Clan oder die Sitzung hat während des Abrufs gewechselt. Bitte neu öffnen.");
  if(fetchError)throw Error("Clash-Ränge konnten nicht geladen werden. Bitte erneut versuchen.");
  const expectedTag=clans.find(c=>c.id===expectedClan)?.clash_tag;
  if(!data?.ok||!Array.isArray(data.members)||
     normalizeTag(data.clanTag)!==normalizeTag(expectedTag))
   throw Error("Die Clash-Mitgliederantwort ist unvollständig oder gehört zu einem anderen Clan.");
  // RLS-enforced manager read: no roster import, no profile saves,
  // no automatic rank recommendation or editing endpoint.
  const {data:tenure,error:tenureError}=await sb.from("cwl_clan_member_tenure").select(
   "player_tag,first_observed_at,last_present_at,last_observed_at,is_present,confirmed_seconds,observed_visits,last_clash_rank,last_clash_rank_at,rank_before_leave,rank_before_leave_at,last_donations,last_donations_at,last_donation_increase_at,last_donation_increase_by"
  ).eq("clan_id",expectedClan).eq("source_clash_tag",normalizeTag(expectedTag));
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Der Clan oder die Sitzung hat während des Abrufs gewechselt. Bitte neu öffnen.");
  // Tenant-local management criteria are separate from the CWL planner
  // profile. Missing settings means defaults, NOT a guessed prior decision.
  const {data:storedRules,error:ruleError}=await sb.from("cwl_clan_management_rules")
   .select("performance_enabled,performance_min_days,performance_min_attacks,performance_three_star_percent,performance_lookback_days,loyalty_min_days,absence_reset_days,loyalty_enabled,loyalty_min_donations,loyalty_min_active_days,loyalty_lookback_days,revision")
   .eq("clan_id",expectedClan).maybeSingle();
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Der Clan oder die Sitzung hat während des Abrufs gewechselt. Bitte neu öffnen.");
  if(ruleError)throw Error("Clanregeln konnten nicht geladen werden. Bitte erneut versuchen.");
  const rules=window.CWLClanManagement.normalizeRules(storedRules||{});
  // Manager-checked, SECURITY INVOKER RPC; only actual finalized local
  // API-source attacks, never imports or another app-clan's private data.
  const {data:evidence,error:evidenceError}=await sb.rpc("cwl_promotion_attack_evidence",{
   p_clan:expectedClan,p_lookback_days:rules.performance_lookback_days
  });
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Der Clan oder die Sitzung hat während des Abrufs gewechselt. Bitte neu öffnen.");
  // Only a manager-scoped SECURITY INVOKER projection, never raw other clans.
  // Failed evidence retrieval blocks loyalty suggestions, not rank viewing.
  let loyalty=null;
  if(rules.loyalty_enabled){
   const {data:summary,error:loyaltyError}=await sb.rpc("cwl_clan_loyalty_evidence",{
    p_clan:expectedClan,p_source_clash_tag:normalizeTag(expectedTag),
    p_lookback_days:rules.loyalty_lookback_days
   });
   if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
    throw Error("Der Clan oder die Sitzung hat während des Abrufs gewechselt. Bitte neu öffnen.");
   if(!loyaltyError&&Array.isArray(summary))loyalty=summary;
  }
  // Clan-private, current Clash-tag-scoped leader decisions, not a shared
  // player attribute. An unavailable read disables all review write controls.
  const {data:reviewDecisions,error:reviewError}=await sb.from("cwl_clan_review_decisions")
   .select("player_tag,review_kind,disposition,evidence_fingerprint,revision,updated_at")
   .eq("clan_id",expectedClan).eq("source_clash_tag",normalizeTag(expectedTag));
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Der Clan oder die Sitzung hat während des Abrufs gewechselt. Bitte neu öffnen.");

  // Preview only: no invented misses from absent attacks or missing war data.
  // Normal CW 2-attack coverage is not collector-proven yet, so CWL only.
  // All reads are constrained by the logged-in manager's tenant RLS.
  let missedReview=null;
  const cutoff=new Date(Date.now()-90*86400000).toISOString();
  const {data:recentWars,error:warError}=await sb.from("cwl_stat_wars")
   .select("war_key,war_type,started_at,team_size,roster_tags,source,finalized,missed_log_complete")
   .eq("clan_id",expectedClan).eq("war_type","cwl").eq("source","api")
   .eq("finalized",true).eq("missed_log_complete",true)
   .gte("started_at",cutoff).order("started_at",{ascending:false}).limit(100);
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Clan oder Sitzung während der Fehlangriffsprüfung gewechselt.");
  if(!warError&&Array.isArray(recentWars)&&recentWars.length<100){
   if(recentWars.length===0)missedReview={wars:[],missed:[],decisions:[]};
   else{
    const keys=recentWars.map(w=>w.war_key);
    const [mr,dr]=await Promise.all([
     sb.from("cwl_stat_missed").select("war_key,player_tag,missed_count")
      .eq("clan_id",expectedClan).in("war_key",keys),
     sb.from("cwl_missed_owner_decisions").select("id,war_key,player_tag,decision")
      .eq("clan_id",expectedClan).in("war_key",keys)
      .order("id",{ascending:false}).limit(500)
    ]);
    if(!mr.error&&!dr.error&&Array.isArray(mr.data)&&
       Array.isArray(dr.data)&&dr.data.length<500)
     missedReview={wars:recentWars,missed:mr.data,decisions:dr.data};
   }
  }
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Clan oder Sitzung während der Fehlangriffsprüfung gewechselt.");

  // Normal CW: include all captured finished own-clan API wars as blockers
  // for a possible streak; only complete logs can yield an incident.
  // Newly source-tagged wars only; old and relinked-clan archives are unknown.
  let normalCwReview=null;
  const {data:normalWars,error:normalWarsError}=await sb.from("cwl_stat_wars")
   .select("war_key,war_type,started_at,team_size,roster_tags,source,source_clash_tag,finalized,missed_log_complete")
   .eq("clan_id",expectedClan).eq("source_clash_tag",normalizeTag(expectedTag))
   .eq("war_type","normal").eq("source","api").eq("finalized",true)
   .gte("started_at",cutoff).order("started_at",{ascending:false}).limit(100);
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Clan oder Sitzung während der CW-Prüfung gewechselt.");
  if(!normalWarsError&&Array.isArray(normalWars)&&normalWars.length<100){
   if(normalWars.length===0)normalCwReview={wars:[],missed:[],decisions:[]};
   else{
    const keys=normalWars.map(w=>w.war_key);
    const [misses,decisions]=await Promise.all([
     sb.from("cwl_stat_missed").select("war_key,player_tag,missed_count")
      .eq("clan_id",expectedClan).in("war_key",keys).limit(500),
     sb.from("cwl_clan_cw_missed_decisions")
      .select("id,war_key,player_tag,decision,note,created_at")
      .eq("clan_id",expectedClan).eq("source_clash_tag",normalizeTag(expectedTag))
      .in("war_key",keys).order("id",{ascending:false}).limit(500)
    ]);
    if(!misses.error&&!decisions.error&&Array.isArray(misses.data)&&
       Array.isArray(decisions.data)&&misses.data.length<500&&
       decisions.data.length<500)
     normalCwReview={wars:normalWars,missed:misses.data,decisions:decisions.data};
   }
  }
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!==expectedRole)
   throw Error("Clan oder Sitzung während der CW-Prüfung gewechselt.");
  return {clanId:expectedClan,clashTag:normalizeTag(expectedTag),members:data.members,checkedAt:Date.now(),
   tenure:tenureError?null:(tenure||[]),
   rules,ruleRevision:storedRules?.revision??null,
   evidence:evidenceError?null:(evidence||[]),loyalty,
   reviewDecisions:reviewError?null:(reviewDecisions||[]),missedReview,normalCwReview};
 },
 isEmergencyEditing:()=>manualRosterPending(),
 // Per-event append-only human judgment; this cannot edit a Clash rank or plan.
 async saveManagementNormalCwDecision(warKey,playerTag,decision,note=""){
  const expectedClan=clanId,expectedEpoch=accountEpoch;
  const current=clans.find(c=>c.id===expectedClan);
  if(!this.active||role!=="owner"||!current?.clash_tag||!navigator.onLine)
   throw Error("Nur der Clanführer kann verpasste CW-Angriffe prüfen.");
  const linkedTag=normalizeTag(current.clash_tag),normalized=normalizeTag(playerTag);
  if(!window.CWLClanManagement?.validTag(normalized)||
     typeof warKey!=="string"||!/^normal:20\d{6}T\d{6}(?:\.\d+)?Z:#[0289PYLQGRJCUV]{3,15}$/.test(warKey)||
     !["acknowledged","excused","reopened"].includes(decision)||
     typeof note!=="string"||note.trim().length>280)
   throw Error("Ungültige CW-Prüfentscheidung.");
  const {data,error}=await sb.from("cwl_clan_cw_missed_decisions")
   .insert({clan_id:expectedClan,source_clash_tag:linkedTag,
    war_key:warKey,player_tag:normalized,decision,note:note.trim()})
   .select("id,war_key,player_tag,decision,note,created_at").single();
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!=="owner"||
     normalizeTag(clans.find(c=>c.id===expectedClan)?.clash_tag)!==linkedTag)
   throw Error("Clan oder Sitzung während der Entscheidung gewechselt. Bitte neu öffnen.");
  if(error||!data)throw Error("Entscheidung nicht gespeichert. Bitte Clanstand neu laden.");
  return data;
 },
 async saveManagementReview(playerTag,kind,disposition,fingerprint,expectedRevision){
  const expectedClan=clanId,expectedEpoch=accountEpoch;
  const linked=clans.find(c=>c.id===expectedClan);
  if(!this.active||!expectedClan||role!=="owner"||!linked?.clash_tag||!navigator.onLine)
   throw Error("Nur der Clanführer kann Prüfhinweise für seinen Clan bearbeiten.");
  const normalizedPlayer=normalizeTag(playerTag);
  if(!window.CWLClanManagement?.validTag(normalizedPlayer)||
    !["return_rank","performance","loyalty"].includes(kind)||
    !["open","acknowledged","exception"].includes(disposition)||
    typeof fingerprint!=="string"||fingerprint.length<2||fingerprint.length>768)
   throw Error("Ungültiger Prüfhinweis.");
  const revision=expectedRevision===null?null:Number(expectedRevision);
  if(revision!==null&&(!Number.isSafeInteger(revision)||revision<1))
   throw Error("Prüfstand ungültig. Bitte neu laden.");
  const clashTag=normalizeTag(linked.clash_tag);
  const base=sb.from("cwl_clan_review_decisions");
  const query=revision===null
   ?base.insert({clan_id:expectedClan,source_clash_tag:clashTag,
      player_tag:normalizedPlayer,review_kind:kind,disposition,
      evidence_fingerprint:fingerprint})
   :base.update({disposition,evidence_fingerprint:fingerprint,
      revision:revision+1,updated_at:new Date().toISOString()})
     .eq("clan_id",expectedClan).eq("source_clash_tag",clashTag)
     .eq("player_tag",normalizedPlayer).eq("review_kind",kind)
     .eq("revision",revision);
  const {data,error}=await query
   .select("player_tag,review_kind,disposition,evidence_fingerprint,revision,updated_at")
   .maybeSingle();
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!=="owner"||
    normalizeTag(clans.find(c=>c.id===expectedClan)?.clash_tag)!==clashTag)
   throw Error("Clan oder Sitzung während der Prüfung gewechselt. Bitte neu laden.");
  if(error||!data)throw Error("Prüfung nicht übernommen – vielleicht wurde parallel geändert. Bitte Clanstand neu laden.");
  return data;
 },
 async saveManagementRules(input,expectedRevision){
  const expectedClan=clanId,expectedEpoch=accountEpoch;
  if(!this.active||!expectedClan||role!=="owner"||
    !clans.find(c=>c.id===expectedClan)?.clash_tag||!navigator.onLine)
   throw Error("Nur der angemeldete Clanführer kann Clanregeln online speichern.");
  const validated=window.CWLClanManagement.normalizeRules(input);
  const revision=expectedRevision===null?null:Number(expectedRevision);
  if(revision!==null&&(!Number.isSafeInteger(revision)||revision<1))
   throw Error("Regelstand ungültig. Bitte neu laden.");
  // INSERT only for a never-configured clan; UPDATE is a revision-checked
  // compare-and-swap. RLS enforces owner-only on the target clan_id.
  const base=sb.from("cwl_clan_management_rules");
  const query=revision===null
   ?base.insert({clan_id:expectedClan,...validated})
   :base.update({...validated,revision:revision+1,updated_at:new Date().toISOString()})
     .eq("clan_id",expectedClan).eq("revision",revision);
  const {data:stored,error:saveError}=await query
    .select("performance_enabled,performance_min_days,performance_min_attacks,performance_three_star_percent,performance_lookback_days,loyalty_min_days,absence_reset_days,loyalty_enabled,loyalty_min_donations,loyalty_min_active_days,loyalty_lookback_days,revision")
    .maybeSingle();
  if(expectedClan!==clanId||expectedEpoch!==accountEpoch||!this.active||role!=="owner")
   throw Error("Der Clan hat während des Speicherns gewechselt. Bitte neu öffnen.");
  if(saveError||!stored)throw Error("Clanregeln nicht übernommen – möglicherweise wurde der Stand parallel geändert. Bitte neu laden.");
  return {rules:window.CWLClanManagement.normalizeRules(stored),revision:stored.revision};
 },
 hasApiClan:()=>!!clans.find(c=>c.id===clanId)?.clash_tag,
 renderLive(){if(this.active)live.render()},
 refreshLive:()=>live.refresh(),
 getCwlLifecycle:()=>live.getLifecycle(),
 getFetchTimes:()=>({rosterAt:clanId?rosterSuccessAt.get(clanId)||null:null,live:live.getFetchStatus?.()||null}),
 getMedalOverview:()=>live.getMedalOverview(),
 getPlayedAttackResults:()=>live.getPlayedAttackResults(),
 getObservedCwlAttackResults:()=>live.getObservedCwlAttackResults(),
 isPlanLocked:()=>planIsLocked(),
 // Read-only status for the new shell: what the save badge says and the open draft of a Vize (never mutates).
 getSaveStatus:()=>({...lastSaveStatus,conflict:!!(blocked||remotePending),offline:!navigator.onLine}),
 // Same as a tap on the save badge while a Cloud conflict is pending (the shell has no badge).
 async openConflict(){
  if(!blocked&&!remotePending)return{ok:false,reason:"no_conflict"};
  try{showChangeToast("Ein neuer Cloud-Stand liegt vor. Prüfe die betroffenen Änderungen, bevor du neu lädst.",true);await showRemoteChangeDetails();return{ok:true}}
  catch(err){error(err);return{ok:false,reason:"failed",message:String(err?.message||err)}}
 },
 getReviewDraft(){
  const editor=role==="editor",locked=planIsLocked(),draft=this.active&&editor&&locked&&!!changedSerial;
  let changes=[];
  if(draft){try{changes=suggestionChanges({suggested_profile:buildSuggestionProposal()})}catch{changes=["Vorgeschlagene Planänderung"]}}
  const owner=this.active&&role==="owner",inSeason=planReview?.season===currentSeason();
  // Same list the plan panel shows: the owner sees the open suggestions, a Vize sees their own (with status).
  const visible=!this.active||!clanId||!["owner","editor"].includes(role)||!inSeason?[]:
   planSuggestions.filter(x=>owner?x.status==="pending":x.author_id===user?.id).slice(0,20).map(x=>{
    let lines=[];try{lines=suggestionChanges(x)}catch{lines=["Vorgeschlagene Planänderung"]}
    return {id:x.id,status:x.status,author:owner?(planReviewPeople.get(x.author_id)||"Vize"):null,submittedAt:x.submitted_at,changes:lines}});
  return {isEditor:this.active&&editor,isOwner:owner,paused:this.active&&isConfirmedReviewPause(),planReleased:locked,hasDraft:draft,changes,
   planningOk:storage.getPlanningState?.()?.ok!==false,suggestions:visible,
   pending:planSuggestions.filter(x=>x.status==="pending"&&x.author_id===user?.id&&x.cycle_id===planReview?.cycle_id).length};
 },
 // Same functions as the plan panel buttons (the confirmation of the existing app is shown on top of the new surface).
 async toggleReviewRelease(){
  try{await togglePlanLock();return{ok:true}}catch(err){return{ok:false,reason:"failed",message:String(err?.message||err)}}
 },
 async decideSuggestion(id,action){
  if(!["accept","reject","withdraw"].includes(action))return{ok:false,reason:"unknown_action"};
  try{await decidePlanSuggestion(id,action);return{ok:true}}catch(err){return{ok:false,reason:"failed",message:String(err?.message||err)}}
 },
 // Same function as the "Vorschlag einreichen" button; the shell asks for confirmation in its own dialog first.
 async submitSuggestion({confirmed=false}={}){
  try{await submitPlanSuggestion({confirmed});return{ok:true}}
  catch(err){return{ok:false,reason:"failed",message:String(err?.message||err)}}
 },
 isOwner:()=>role==="owner",
 canReadManagement:()=>role==="owner"||role==="editor",
 isViewer:()=>role==="viewer",
 openNewCycle:()=>openNewPlanCycle(),
 // Used by authorized automatic CWL rollover to persist the cleared plan
 // immediately, rather than rely on a delayed browser debounce.
 flushPendingChanges:()=>ensureSaved(),
 onLocalChange(){
  if(!this.active||hydrating||role==="viewer")return;
  if(!navigator.onLine){msg("Cloud ist offline. Bearbeiten ist nicht möglich; bitte neu laden, wenn die Verbindung zurück ist.",true);blocked=true;return}
  if(blocked){status("Cloud: Konflikt – neu laden",true);return}
  const serialized=JSON.stringify(storage.getProfile());
  if(serialized===lastSerial){changedSerial=null;renderPlanReview();return}
  if(serialized===changedSerial)return;
  changedSerial=serialized;
  if(role==="editor"&&planIsLocked()){
    clearTimeout(debounce);status("Cloud: Änderungsvorschlag noch nicht eingereicht",true);
    renderPlanReview();return;
  }
  status("Cloud: nicht gespeichert",true);
  clearTimeout(debounce);
  debounce=setTimeout(()=>writeCloud().catch(err=>msg("Speichern fehlgeschlagen: "+err.message,true)),600);
 },
 afterRender(){
  document.body.classList.toggle("cloud-mode",this.active);
  document.body.classList.toggle("cloud-role-viewer",this.active&&role==="viewer");
  const activeClan=clans.find(c=>c.id===clanId);
  // Cloud + a real Clash tag starts each CWL from the API, never a manual
  // new-season control. The offline plan keeps its existing button.
  const startButton=$("manageCwlBtn");
  if(startButton)startButton.hidden=this.active&&!!activeClan?.clash_tag;
  const managementAllowed=this.active&&role==="owner"&&!!activeClan?.clash_tag;
  const managementEntry=document.querySelector('[data-more-action="management"]');
  // Vices read the clan management; Goldpass and member attributes stay owner-only.
  const managementReadable=this.active&&this.canReadManagement()&&!!activeClan?.clash_tag;
  if(managementEntry)managementEntry.hidden=!managementReadable;
  window.CWLClanManagementView?.accessChanged?.(managementReadable?clanId:null,role==="owner");
  const goldpassEntry=document.querySelector('[data-more-action="goldpass"]');
  if(goldpassEntry)goldpassEntry.hidden=!managementAllowed;
  window.CWLActivityMembers?.accessChanged?.(managementAllowed?{owner:true,clanId,clanTag:activeClan.clash_tag,session:accountEpoch}:null);
  window.CWLActivityGoldpass?.accessChanged?.(managementAllowed?{owner:true,clanId,clanTag:activeClan.clash_tag,session:accountEpoch}:null);
  window.CWLGoldpassPreview?.accessChanged?.(managementAllowed?{owner:true,clanId,clanTag:activeClan.clash_tag,session:accountEpoch}:null);
  const label=activeClan?.name||"Clan";
  const accountBtn=$("cloudOpen");
  accountBtn.querySelector(".cloud-toggle-icon").textContent=this.active?"☁️":"👤";
  accountBtn.querySelector(".cloud-toggle-label").textContent=this.active?"Clan":"Login";
  const headerClan=$("headerClanName");
  if(headerClan){headerClan.hidden=!this.active;headerClan.textContent=this.active?label:"";headerClan.title=label;}
  accountBtn.title=this.active?label+" · Clan und Konto öffnen":"Anmelden oder registrieren";
  accountBtn.setAttribute("aria-label",this.active?label+" · Clan und Konto öffnen":"Anmelden oder registrieren");
  const cta=$("cloudMembersSyncBtn");if(cta)cta.textContent=storage.getProfile().members.length?"↻ Mitglieder aktualisieren":"↓ Mitglieder importieren";
  toggle("cloudAutoRosterInfo",!!(this.active&&activeClan?.clash_tag));
  syncAutoRosterSetting();
  $("cloudOpen").classList.toggle("cloud-on",this.active);
  toggle("cloudMembersTools",!!this.active&&!!clanId);
  toggle("guestMembersTools",!this.active);
  refreshRosterEmergencyUI();
  toggle("statsNav",!!this.active&&!!clanId);
  installNameEditors();
  live.render();
  window.CWLSeasonView?.render?.();
  renderPlanReview();
  syncStrategicPilot();
  manualRecompute.render();
  if(!this.active)return;
  // The UI is deliberately non-editable for viewers; RLS also enforces this server-side.
  const keep=new Set(["planRefreshSuggestions","copyFullPlanBtn","singleDayMode","allDaysMode","nextDayBtn",
    "mobileOverviewToggle","cwlLiveRefresh","planCwlSeasonOpen","planMetricSelect","memberMetricSelect","memberSearch","memberFilter","summarySearch","summaryFilter","themeSelect","updateAppBtn",
    "exportProfileBtn","exportAllBtn","settingsCloudManage","settingsClose","openReleaseHistory","reportBugBtn","moreSettingsBack","moreSettingsCloudBackup"]);
  for(const el of document.querySelectorAll("#view-plan button,#view-plan input,#view-plan select,#view-members button,#view-members input,#view-members select,#view-summary button,#view-summary input,#view-summary select,#view-settings button,#view-settings input,#view-settings select,"+
    "#view-more-settings button,#view-more-settings input,#view-more-settings select")){
    if(el.closest("#cloudAccountImportSection"))continue; // dedicated backup permissions and selection state
    if(el.dataset.openHelp)continue; // Hilfelinks ändern nichts und bleiben auch für Beobachter nutzbar
    if(el.dataset.cloudDisabled==="1"){el.disabled=false;delete el.dataset.cloudDisabled}
    const memberReadOnlyControl=el.closest("#view-members")&&el.matches(
      "#memberSearch,#memberFilter,#memberSortSelect,.member-edit-toggle,.toggle-rules,.member-config-help,.dup-warning,.close-duplicate");
    if(role==="viewer" && !keep.has(el.id) && !memberReadOnlyControl &&
       !el.closest(".mobile-day-tabs") && !el.closest(".archive-list")){
      el.disabled=true;el.dataset.cloudDisabled="1";
    }
  }
  if(role==="viewer"){
    for(const id of ["modalSave","bulkSave","inlineMemberSave","resetBtn","deleteProfileBtn"]){
      const el=$(id);if(el)el.disabled=true;
    }
  }
  // Proposals may change planning rules, but cannot rewrite played rosters
  // or destructive account/season data while the owner's approval is active.
  const restricted=role==="editor"&&planIsLocked();
  for(const el of document.querySelectorAll(
    "#manageCwlBtn,#slotsPreset,#slotsCustomInput,#daysInput,#deleteAllBtn,#deleteSelectedBtn,"+
    "#view-plan .lock-day,#view-plan .edit-day,#view-plan .unlock-day,#memberList .delete-member"
  )){
    if(restricted){
      el.disabled=true;el.dataset.reviewDisabled="1";
      el.title="Plan freigegeben – diese Aktion ist nur für den Clanführer möglich";
    }else if(el.dataset.reviewDisabled==="1"){
      delete el.dataset.reviewDisabled;
      if(role!=="viewer")el.disabled=false;
    }
  }
 }
};
// Account page for the app shell: ONE read model and the same functions as the page (confirmations go through
// window.CWLShellDialogs when the shell provides it). Every command answers {ok, message?, done?}; nothing throws.
const accountRun=async fn=>{try{const r=await fn();return r===false?{ok:true,done:false}:{ok:true,done:true}}catch(e){return{ok:false,reason:"failed",message:String(e?.message||e)}}};
const accountExpected=()=>{if(!clanId||accessData.clanId!==clanId)throw Error("Die Zugangsdaten werden noch geladen. Bitte kurz warten.");return clanId};
const accountMember=id=>accessData.members.find(m=>m.user_id===id)||(()=>{throw Error("Person nicht gefunden. Bitte Seite aktualisieren.")})();
const accountInvite=id=>accessData.invites.find(i=>i.id===id)||(()=>{throw Error("Einladung nicht gefunden. Bitte Seite aktualisieren.")})();
function inviteModel(){
 const box=$("inviteWelcome");if(!box)return null;
 const shown=id=>$(id)&&!$(id).hidden;
 return{open:box.classList.contains("open"),title:$("inviteWelcomeTitle")?.textContent||"",intro:$("inviteWelcomeIntro")?.textContent||"",
  role:shown("inviteWelcomeRole")?$("inviteWelcomeRole").textContent:"",error:shown("inviteWelcomeError")?$("inviteWelcomeError").textContent:"",
  errorIsError:!!$("inviteWelcomeError")?.classList.contains("error"),ready:shown("inviteWelcomeActions"),signedIn:shown("inviteWelcomeSigned"),
  name:$("inviteWelcomeName")?.value||"",mode:inviteAuthMode,busy:inviteSubmitting};
}
cloud.account={
 getModel(){
  const you=user?.id||null;
  return{signedIn:!!user,email:user?.email||null,userId:you,recovery:recoveryMode,forgot:forgotOpen,invitePending:!!pendingInviteCode(),
   clanId,role,hasClan:!!clanId,busy:clanSelectionBusy||saving,alias:accountAlias,sync:$("cloudSyncFeedback")?.textContent||"",presence:accountPresence,
   clans:clans.map(c=>({id:c.id,name:c.name,tag:c.clash_tag||null,role:clanRoles.get(c.id)||null})),
   access:{ready:accessData.clanId===clanId&&!!clanId,
    members:accessData.members.map(m=>({userId:m.user_id,role:m.role,name:m.display_name||null,joinedAt:m.joined_at||null,you:m.user_id===you,
     canRemove:m.role!=="owner"&&m.user_id!==you&&(role==="owner"||(role==="editor"&&m.role==="viewer")),canChangeRole:role==="owner"&&m.role!=="owner"&&m.user_id!==you})),
    invites:accessData.invites.map(i=>({id:i.id,role:i.role,label:i.link_label||null,reusable:!!i.reusable,useCount:i.use_count||0,expiresAt:i.expires_at||null,mine:i.created_by===you,
     canManage:role==="owner"||(role==="editor"&&i.created_by===you)})),
    blocks:accessData.blocks.map(b=>({userId:b.user_id,name:b.display_name||null,permanent:!!b.permanent,blockedAt:b.blocked_at||null,
     canUndo:role==="owner"||(role==="editor"&&b.blocked_by===you&&b.blocked_role==="viewer")}))},
   canInvite:["owner","editor"].includes(role),lastInvite:accountMessage?.kind==="invite"?{reusable:accountMessage.reusable}:null,
   audit:accountAudit?clone(accountAudit):null,notice:accountNotice,resetSent:accountResetSent,invite:inviteModel()};
 },
 commands:{
  selectClan:id=>accountRun(()=>switchClan(String(id||""))),
  refresh:()=>accountRun(refreshCloud),
  logout:()=>accountRun(logout),
  saveAlias:name=>accountRun(()=>saveAliasAs(name)),
  createClan:o=>accountRun(()=>createClanWith(o||{})),
  join:o=>accountRun(()=>joinInviteWith(o||{})),
  createInvite:o=>accountRun(()=>createInviteWith(o||{})),
  copyNewInvite:()=>accountRun(async()=>{if(!inviteLink)throw Error("Bitte zuerst eine Einladung erstellen.");await navigator.clipboard.writeText(inviteLink);storage.toast("✓ Einladungslink kopiert")}),
  changeRole:(userId,next)=>accountRun(()=>changeAccessRole(accountExpected(),accountMember(userId),next)),
  removeMember:userId=>accountRun(()=>removeAccessMember(accountExpected(),accountMember(userId))),
  unblock:userId=>accountRun(()=>unblockAccessMember(accountExpected(),accessData.blocks.find(b=>b.user_id===userId)||(()=>{throw Error("Eintrag nicht gefunden. Bitte Seite aktualisieren.")})())),
  copyInvite:id=>accountRun(()=>copyExistingInvite(accountExpected(),accountInvite(id))),
  editInvite:id=>accountRun(()=>editReusableInvite(accountExpected(),accountInvite(id))),
  revokeInvite:id=>accountRun(()=>revokeInvite(accountExpected(),accountInvite(id))),
  signIn:o=>accountRun(()=>signWith("login",o||{})),
  signUp:o=>accountRun(()=>signWith("signup",o||{})),
  forgotOpen:()=>accountRun(async()=>showForgotPassword()),
  forgotBack:()=>accountRun(async()=>backToLogin()),
  forgotSend:email=>accountRun(()=>sendPasswordResetWith(email)),
  recover:o=>accountRun(()=>completeRecoveryWith((o||{}).password,(o||{}).confirm)),
  inviteName:name=>accountRun(async()=>{const v=String(name||"");$("inviteWelcomeName").value=v;$("cloudJoinName").value=v.trim();saveInvite(INVITE_ALIAS_KEY,v.trim())}),
  inviteJoin:()=>accountRun(async()=>{await confirmInviteJoin();if(inviteModel().error&&inviteModel().errorIsError)throw Error(inviteModel().error)}),
  inviteAuth:o=>accountRun(async()=>{inviteAuthMode=(o||{}).mode==="signup"?"signup":"login";$("inviteWelcomeEmail").value=String((o||{}).email||"");$("inviteWelcomePassword").value=String((o||{}).password||"");await submitInviteAuth();const m=inviteModel();if(m.error&&m.errorIsError)throw Error(m.error)}),
  inviteClose:()=>accountRun(async()=>closeInviteDialog(true)),
  leaveClan:()=>accountRun(leaveSharedClan),
  deleteClan:()=>accountRun(deleteOwnedClan),
 }
};
window.CWLCloud=cloud;
notifications.subscribe(()=>{try{window.dispatchEvent(new Event("cwl:notifications"))}catch{}});
// Notifications (bell + dialog): the same model and commands as the dialog of the page; the shell renders them in its own header and dialog.
cloud.notifications={model:()=>notifications.model(),subscribe:fn=>notifications.subscribe(fn),commands:{setFilter:f=>notifications.commands.setFilter(f),markRead:k=>notifications.commands.markRead(k),markVisible:()=>notifications.commands.markVisible()}};
portableBackupUI.init();
const stats=createCloudStats({
 sb,notify:message=>storage.toast(message),
 confirmAction:(message,options)=>storage.confirmAction(message,options),
 askAction:options=>storage.askAction(options),
 context:()=>({active:cloud.active,clanId,role,clanName:clans.find(c=>c.id===clanId)?.name,clanTag:clans.find(c=>c.id===clanId)?.clash_tag,
  // Historical attacks remain in this clan's history even if their
  // players later left. Stored former/kept CWL guests are NOT current
  // roster members, so the statistics badge must not present them as such.
  cwlSnapshot:storage.getProfile()?.cwlLive||null,
  memberTags:storage.getProfile()?.members?.filter(m=>
    m.cocSyncState!=="former"&&m.cocSyncState!=="kept")
    .map(m=>m.playerTag).filter(Boolean)||[],
  memberProfiles:storage.getProfile()?.members?.filter(m=>m.playerTag)
    .map(m=>({playerTag:m.playerTag,name:m.name,townHall:m.townHall}))||[]})
});
let currentWarOverview=null;
const finishStartup=()=>window.CWLStartup?.finish?.();
const live=createCwlLive({
 sb,storage,notify:message=>storage.toast(message),
 ensureCloudSaved:()=>ensureSaved(),
 applyVerifiedPause:args=>applyVerifiedPause(args),
 onInitialSettled:expectedClan=>{if(cloud.active&&clanId===expectedClan)finishStartup()},
 onStatus:(data,options)=>{
  currentWarOverview?.update(data,options);
  window.CWLSeasonView?.render?.();
  syncStrategicPilot();
  if(document.getElementById("view-archive")?.classList.contains("active")||/^#\/archiv/.test(location.hash))
    window.CWLGroupArchive?.invalidate?.();
 },
 onPhaseApplied:()=>{if(cloud.active)renderPlanReview();syncStrategicPilot()},
 onSnapshot:data=>stats.captureCwl(data),
 context:()=>({active:cloud.active,clanId,role,clanTag:clans.find(c=>c.id===clanId)?.clash_tag,
   hasClanTag:!!clans.find(c=>c.id===clanId)?.clash_tag,profile:storage.getProfile(),
   canApply:(role==="owner"||!planIsLocked())&&!changedSerial&&!saving&&!blocked&&!hydrating&&!editingDialog()&&navigator.onLine})
});
// Read model of the CWL workspace for the app shell: the same decisions and texts as the legacy page (never mutates).
cloud.live={model:()=>live.workspaceModel(),subscribe:fn=>live.subscribe(fn),commands:{copySwaps:day=>live.copyLiveSwaps(day),ack:key=>live.commands.ackAttention(key),resetAck:key=>live.commands.resetAttention(key),selectMissDay:day=>live.commands.selectMissDay(day),setMissOpen:open=>live.commands.setMissReviewOpen(open),decide:(tag,action)=>live.commands.decideMissed(tag,action),pause:(tag,day)=>live.commands.pauseMissed(tag,day)}};
live.subscribe(()=>window.dispatchEvent(new Event("cwl:live")));
window.CWLArchivedRecap=createArchivedCwlRecapView({
 sb,
 getClanId:()=>cloud.active?clanId:null
});
const groupArchiveOptions={
 sb,
 getClanId:()=>cloud.active?clanId:null,
 getClanTag:()=>clans.find(c=>c.id===clanId)?.clash_tag||null,
 getProfile:()=>storage.getProfile(),
 isConnected:()=>!!cloud.active&&!!clanId,
 isViewer:()=>cloud.active&&!["owner","editor"].includes(role),
 onDeletePlan:id=>storage.deleteArchivedCwl?.(id)??false,
 refreshFromClash:()=>live.refresh()
};
const seasonViewOptions={
 getProfile:()=>storage.getProfile(),
 getSnapshot:()=>live.getSnapshot(),
 getGroup:()=>live.getGroupSnapshot(),
 isConnected:()=>!!cloud.active&&!!clanId,
 refresh:()=>live.refresh()
};
const legacyGroupArchive=createCwlGroupArchiveView(groupArchiveOptions);
window.CWLGroupArchive=legacyGroupArchive;
// Archive of past CWLs for the app shell: the one instance of the old page; the shell reads its model and calls its commands (open/refresh/delete).
cloud.archive={model:()=>legacyGroupArchive.model(),subscribe:fn=>legacyGroupArchive.subscribe(fn),open:force=>legacyGroupArchive.open(force),
 commands:{refresh:()=>legacyGroupArchive.refresh(),deletePlan:id=>legacyGroupArchive.deletePlan(id)}};
const legacySeasonView=createCwlSeasonView(seasonViewOptions);
window.CWLSeasonView={...legacySeasonView,render(){legacySeasonView.render();window.dispatchEvent(new Event("cwl:season"))}};
// Read model of the season page for the app shell (same function as the old page draws from); refresh is the same button action.
cloud.season={model:()=>seasonPageModel(seasonViewOptions),refresh:()=>{if(seasonViewOptions.isConnected())seasonViewOptions.refresh?.()}};
// Intelligenter Planer (Beta) for the app shell: the same context, load, setting and publish functions the existing view receives (no second path).
// Listeners are told on every strategic sync; the shell reads nothing else.
cloud.strategic={context:()=>strategicContext(true),load:loadStrategicPilot,setMode:setSharedStrategicMode,publish:publishStrategicPlan,
 subscribe(fn){strategicListeners.add(fn);return()=>strategicListeners.delete(fn)}};
cloud.embed={
 /* Discord and multi-account attributes of the clan management: the same view module as the existing page, created into a container of the shell. */
 /* CWL-Goldpass and Grind raffles: the same view modules and requests as the existing page, created into containers of the shell.
    Contexts are the same as the existing page builds (owner of a Clash-linked clan); the shell supplies its own confirmation dialog. */
 goldpassContext(){return cloud.active&&cloud.isOwner?.()&&cloud.hasApiClan?.()?{owner:true,clanId:cloud.getActiveClanId(),clanTag:cloud.getActiveClanTag?.(),session:cloud.getGoldpassSession?.()}:null},
 activityContext(){return cloud.active&&cloud.isOwner?.()&&cloud.hasApiClan?.()?{owner:true,clanId:cloud.getActiveClanId(),clanTag:cloud.getActiveClanTag?.(),session:cloud.getActivitySession?.()}:null},
 async goldpass({root,getProfile,confirm}){const [module,{goldpassDrawConfirmation}]=await Promise.all([import("./cwl-goldpass-view.mjs?v=1.76.0"),import("./cwl-goldpass-confirms.mjs?v=1.76.0")]);
  return module.createGoldpassPreview({root,getProfile,getContext:()=>cloud.embed.goldpassContext(),api:request=>cloud.goldpassRequest(request),listSeasons:context=>cloud.goldpassSeasons(context),confirmDraw:goldpassDrawConfirmation(confirm)})},
 async campaign({root,confirm,isActive}){const [module,{campaignConfirmations}]=await Promise.all([import("./cwl-activity-campaign-view.mjs?v=1.76.0"),import("./cwl-goldpass-confirms.mjs?v=1.76.0")]);
  return module.createActivityCampaignView({root,getContext:()=>cloud.embed.activityContext(),api:request=>cloud.activityCampaignRequest(request),autoRefresh:true,isActive,
   loadCapabilities:context=>cloud.activityCampaignRequest({action:"capabilities",context}),publicationApi:request=>cloud.activityPublicationRequest(request),reportApi:request=>cloud.activityReportRequest(request),...campaignConfirmations(confirm)})},
 /* Backup & Import in the shell: second instances of the portable cloud backup (#178) and of the plan restore points, on the shell's own nodes
    (same modules, same context, same RPCs); plus the older plan-file import and the plan download of the account page. Errors are returned, not shown in the account dialog. */
 backup(elements){
  const portable=createCloudPortableBackupUI({...portableBackupOptions,elements});
  const snapshots=createCloudBackups({...backupsOptions,elements});
  const run=async f=>{try{await f();return{ok:true}}catch(e){console.warn("Cloud Planner:",e);return{ok:false,message:e?.message||String(e)}}};
  return {portable,snapshots,
   context:()=>({active:cloud.active,role:cloud.active?role:null,clanId:cloud.active?clanId:null,userId:user?.id||null,epoch:accountEpoch}),
   listSnapshots:()=>run(()=>snapshots.list()),
   downloadSnapshot:()=>run(()=>snapshots.download()),
   restoreSnapshot:()=>run(()=>snapshots.restore()),
   // false = cancelled in the confirmation (or the clan changed meanwhile): nothing was replaced, so no success message
   importPlan:async input=>{try{return await importCloud(input)?{ok:true}:{ok:false,reason:"cancelled",message:""}}catch(e){console.warn("Cloud Planner:",e);return{ok:false,message:e?.message||String(e)}}},
   exportPlan:()=>run(()=>exportCloud())}},
 /* Roster comparison (Mitglieder abgleichen, Clash-Vergleich, Notfallbearbeitung, automatischer Abgleich) on the shell's own nodes: the same functions
    (safeRosterRefresh, applyRoster, enableRosterEmergency, onAutoRosterChange) write to the nodes registered here; ids are the ones of the existing page. */
 roster(elements){
  const ids=Object.keys(elements||{}),status=["cloudRosterStatus","autoRosterStatus","cloudEmergencyStatus"],lists=["cloudRosterDiff","cloudDepartedWarnings"];
  for(const id of ids){
   const own=document.getElementById(id),el=elements[id];
   if(own&&own!==el){ // adopt what the page already showed (an automatic comparison may have run before the shell view existed)
    el.hidden=own.hidden;
    if(status.includes(id)){el.textContent=own.textContent;el.classList.toggle("error",own.classList.contains("error"));if(own.hasAttribute("data-cwl-loading"))el.setAttribute("data-cwl-loading","true")}
    if(lists.includes(id))el.replaceChildren(...[...own.childNodes].map(n=>n.cloneNode(true)));
   }
   elementOverrides.set(id,el);
  }
  try{refreshRosterEmergencyUI();syncAutoRosterSetting();cloud.afterRender?.()}catch(e){console.warn("Cloud Planner:",e)}
  const guard=async f=>{try{await f()}catch(err){error(err)}};
  return{check:()=>guard(safeRosterRefresh),apply:()=>guard(applyRoster),emergency:()=>guard(enableRosterEmergency),autoChanged:ev=>guard(()=>onAutoRosterChange(ev)),
   destroy(){for(const id of ids)if(elementOverrides.get(id)===elements[id])elementOverrides.delete(id)}}},
 async activityMembers(){const module=await import("./cwl-activity-member-view.mjs?v=1.76.0");
  return {create:options=>module.createActivityMemberView({...options,api:request=>cloud.activityMemberRequest(request)})}}
};
currentWarOverview=createCurrentWarOverview({
 context:()=>({active:cloud.active,clanId,hasClanTag:!!clans.find(c=>c.id===clanId)?.clash_tag}),
 refresh:()=>live.refresh(),
 onChange:()=>window.dispatchEvent(new Event("cwl:currentwar"))
});
cloud.currentWar={model:()=>currentWarOverview.model(),refresh:()=>currentWarOverview.refresh()};
// Die neue Oberfläche kann früher gestartet sein als dieses Modul: ab hier stehen alle Lese-Schnittstellen bereit.
window.dispatchEvent(new Event("cwl:cloud-ready"));
/* Delegate to the persistent list, not individual cards. Search, filters and
   expanding a card re-create card DOM without re-running the cloud bootstrap. */
function installNameEditors(){
 const list=$("memberList");
 if(!list||list.dataset.editorDelegated==="1")return;
 list.dataset.editorDelegated="1";
 list.addEventListener("click",event=>{
  const pencil=event.target.closest(".member-name-edit");
  if(!pencil)return;
  event.preventDefault();event.stopPropagation();
  if(cloud.active&&role==="viewer")return;
  const member=storage.getProfile()?.members?.find(m=>m.id===pencil.closest(".member")?.dataset.id);
  if(cloud.active&&cloud.hasApiClan?.()&&!cloud.isEmergencyEditing?.()&&member?.playerTag&&Number.isInteger(member.cocOrder)&&member.cocSyncState!=="former")return;
  const input=pencil.closest(".name-wrap")?.querySelector(".member-name");
  if(!input)return;
  const name= input.closest(".name-wrap")?.querySelector(".member-name-label");
  if(name)name.hidden=true;
  input.hidden=false;
  input.readOnly=false;
  pencil.setAttribute("aria-pressed","true");
  input.focus({preventScroll:true});
  try{input.setSelectionRange(input.value.length,input.value.length)}catch{}
 });
 list.addEventListener("focusout",event=>{
  const input=event.target;
  if(!input.matches?.(".member-name"))return;
  input.readOnly=true;
  input.hidden=true;
  const label=input.closest(".name-wrap")?.querySelector(".member-name-label");
  if(label){label.textContent=input.value.trim()||label.textContent;label.hidden=false;label.title=label.textContent;}
  input.closest(".name-wrap")?.querySelector(".member-name-edit")?.setAttribute("aria-pressed","false");
 },true);
 list.addEventListener("keydown",event=>{
  const input=event.target;
  if(!input.matches?.(".member-name"))return;
  if(event.key==="Enter"){event.preventDefault();input.blur()}
  if(event.key==="Escape"){
   event.preventDefault();
   input.value=storage.getProfile().members.find(m=>m.id===input.closest(".member")?.dataset.id)?.name||input.value;
   input.blur();
  }
 });
}
// Last save status for the new shell (read-only copy of what the badge shows); the shell is told about every change.
function status(value,isError=false){lastSaveStatus={text:String(value||""),error:!!isError,conflict:!!(blocked||remotePending)};try{window.CWLLegacy?.notify?.()}catch{}text("saveBadge",value);$("saveBadge").className="badge "+(isError?"warn":"ok")+(blocked||remotePending?" cloud-conflict-link":"");$("saveBadge").title=blocked||remotePending?"Antippen, um den Cloud-Konflikt zu prüfen":""}
function msg(value,isError=false){
 for(const id of ["cloudMsg","cloudAccountMessage"]){
  const element=$(id);if(!element)continue;
  element.hidden=!isError;
  element.classList.toggle("error",isError);
  if(isError)element.textContent=value;
 }
 if(value)storage.toast((isError?"⚠ ":"")+value);
}
function error(e){msg(e?.message||String(e),true);
 if($("cloudRosterBox")&&!$("cloudRosterBox").hidden){
  text("cloudRosterStatus",e?.message||String(e));$("cloudRosterStatus").classList.add("error")
 }
 console.warn("Cloud Planner:",e)}
function open(){
 // The app shell shows login, password reset and the account itself in its own account page.
 if(typeof window.CWLShellAccount?.open==="function"){try{close();window.CWLShellAccount.open();return}catch{/* fall back to the existing dialog or page */}}
 // Login and password reset remain dialogs; signed-in account management is a page.
 if(user&&!recoveryMode&&typeof window.CWLShowAccountPage==="function"){
  close();window.CWLShowAccountPage();return;
 }
 const o=$("cloudOverlay");o.classList.add("open");o.setAttribute("aria-hidden","false");
}
function close(){const o=$("cloudOverlay");o.classList.remove("open");o.setAttribute("aria-hidden","true");if(pendingRelease)setTimeout(installPendingRelease,0)}
function inviteFeedback(message,isError=false){
 const target=$("inviteWelcomeError");if(!target)return;
 target.hidden=!message;target.textContent=message||"";
 target.classList.toggle("error",isError);
}
function closeInviteDialog(discard=false){
 const box=$("inviteWelcome");
 box.classList.remove("open");box.setAttribute("aria-hidden","true");
 if(discard){
  saveInvite(INVITE_TOKEN_KEY,"");saveInvite(INVITE_ALIAS_KEY,"");
  $("cloudJoinCode").value="";$("inviteWelcomeName").value="";
  const next=new URL(location.href);next.searchParams.delete("invite");
  history.replaceState(null,"",next.pathname+next.search+next.hash);
 }
}
async function suggestedInviteName(){
 if($("inviteWelcomeName").value.trim())return;
 const localName=$("cloudJoinName").value.trim()||storedInvite(INVITE_ALIAS_KEY);
 if(localName){$("inviteWelcomeName").value=localName;return}
 if(!user)return;
 const meta=String(user.user_metadata?.display_name||user.user_metadata?.name||"").trim();
 try{
  const {data,error:err}=await sb.from("cwl_clan_memberships")
   .select("display_name").eq("user_id",user.id)
   .order("joined_at",{ascending:false}).limit(1);
  if(!err&&data?.[0]?.display_name&&!$("inviteWelcomeName").value.trim()){
   $("inviteWelcomeName").value=data[0].display_name;return;
  }
 }catch{/* Existing user may not yet belong to a planner. */}
 if(meta&&!$("inviteWelcomeName").value.trim())$("inviteWelcomeName").value=meta.slice(0,60);
}
function updateInviteGuestView(){
 const active=!!user&&!recoveryMode;
 toggle("inviteWelcomeSigned",active);
 toggle("inviteWelcomeGuest",!active);
 if(active){
  $("inviteWelcomeAuthForm").hidden=true;
  $("inviteWelcomeAuthChoices").hidden=false;
 }
}
async function showInviteDialog(code=pendingInviteCode()){
 if(!isInviteCode(code)||recoveryMode)return;
 const seq=++invitePreviewRequest;
 $("cloudJoinCode").value=code;
 saveInvite(INVITE_TOKEN_KEY,code);
 const box=$("inviteWelcome");box.classList.add("open");box.setAttribute("aria-hidden","false");
 text("inviteWelcomeTitle","Einladung wird geladen …");
 text("inviteWelcomeIntro","Wir prüfen den Einladungslink.");
 toggle("inviteWelcomeRole",false);toggle("inviteWelcomeActions",false);
 inviteFeedback("");
 updateInviteGuestView();
 try{
  const {data,error:err}=await sb.rpc("cwl_preview_invite",{p_code:code});
  if(seq!==invitePreviewRequest)return;
  if(err)throw err;
  const row=Array.isArray(data)?data[0]:null;
  if(!row){invitePreview=null;
   text("inviteWelcomeTitle","Einladung nicht verfügbar");
   text("inviteWelcomeIntro","Dieser Link ist abgelaufen, wurde zurückgezogen oder ist nicht mehr gültig. Bitte die Clanführung um eine neue Einladung.");
   return;
  }
  invitePreview=row;
  text("inviteWelcomeTitle",row.planner_name);
  text("inviteWelcomeIntro","Du hast eine Einladung erhalten, diesen CWL-Planer gemeinsam zu nutzen.");
  const title=row.invited_role==="editor"?"Vize · Planung bearbeiten":"Beobachter · Plan ansehen";
  const until=row.valid_until?" · Gültig bis "+new Date(row.valid_until).toLocaleString("de-AT",{dateStyle:"medium",timeStyle:"short"}):" · Ohne Ablaufdatum";
  text("inviteWelcomeRole","Dein Zugang: "+title+until);
  toggle("inviteWelcomeRole",true);toggle("inviteWelcomeActions",true);
  await suggestedInviteName();
  if(seq!==invitePreviewRequest)return;
  updateInviteGuestView();
 }catch(err){
  if(seq!==invitePreviewRequest)return;
  text("inviteWelcomeTitle","Einladung kann nicht geprüft werden");
  text("inviteWelcomeIntro","Die Einladung konnte nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.");
  inviteFeedback(err?.message||"Bitte später erneut versuchen.",true);
 }
}
async function confirmInviteJoin(){
 if(inviteSubmitting||!user)return;
 const code=pendingInviteCode();
 const name=$("inviteWelcomeName").value.trim();
 if(!isInviteCode(code))return inviteFeedback("Bitte öffne einen gültigen Einladungslink.",true);
 if(!name||name.length>60)return inviteFeedback("Bitte gib deinen Namen für den Planer ein.",true);
 inviteSubmitting=true;
 $("inviteWelcomeJoin").disabled=true;
 inviteFeedback("");
 try{
  $("cloudJoinCode").value=code;$("cloudJoinName").value=name;
  saveInvite(INVITE_ALIAS_KEY,name);
  await joinInvite();
  closeInviteDialog();
  close();
  document.querySelector('.navbtn[data-view="plan"]')?.click();
  storage.toast("✓ Beitritt erfolgreich · gemeinsamer Planer geöffnet");
 }catch(err){inviteFeedback("Beitritt nicht möglich: "+(err?.message||err),true)}
 finally{inviteSubmitting=false;$("inviteWelcomeJoin").disabled=false}
}
async function submitInviteAuth(){
 if(inviteSubmitting)return;
 inviteSubmitting=true;
 $("inviteWelcomeAuthSubmit").disabled=true;
 inviteFeedback("");
 try{
  $("cloudEmail").value=$("inviteWelcomeEmail").value.trim();
  $("cloudPassword").value=$("inviteWelcomePassword").value;
  const chosen=$("inviteWelcomeName").value.trim();
  if(chosen.length>60)throw Error("Der Name darf höchstens 60 Zeichen haben.");
  if(chosen){$("cloudJoinName").value=chosen;$("cloudAuthName").value=chosen}
  await sign(inviteAuthMode);
  if(!user&&inviteAuthMode==="signup")
   inviteFeedback("Konto erstellt. Prüfe jetzt deine E-Mails und bestätige die Registrierung. Danach kannst du über die Einladung beitreten.");
 }catch(err){inviteFeedback(err?.message||"Anmeldung fehlgeschlagen.",true)}
 finally{inviteSubmitting=false;$("inviteWelcomeAuthSubmit").disabled=false}
}
function resetRoster(){rosterRequestSerial++;roster=null;rosterDiff=null;
 for(const id of ["cloudRosterStatus","autoRosterStatus"])$(id)?.removeAttribute?.("data-cwl-loading");toggle("cloudRosterDiff",false);toggle("cloudApplyRoster",false);toggle("cloudDepartedWarnings",false)}
function showSignedIn(){
 toggle("cloudAuth",!user&&!recoveryMode&&!forgotOpen);
 toggle("cloudForgotRequest",!user&&!recoveryMode&&forgotOpen);
 toggle("cloudAccount",!!user&&!recoveryMode);
 toggle("cloudRecovery",recoveryMode);
 text("cloudIdentity",user?user.email:"");
 const invited=!user&&!!pendingInviteCode();
 toggle("cloudAuthInvite",invited);
 toggle("cloudAuthNameWrap",invited);
 notifyAccount();
}
function cleanTag(raw){const s=String(raw||"").trim().toUpperCase();return s.startsWith("#")?s:"#"+s}
function showForgotPassword(){
 forgotOpen=true;recoveryMode=false;
 $("cloudRecoveryEmail").value=$("cloudEmail").value.trim();
 toggle("cloudResetSent",false);accountResetSent=false;
 showSignedIn();open();$("cloudRecoveryEmail").focus({preventScroll:true});
}
function backToLogin(){
 forgotOpen=false;accountResetSent=false;showSignedIn();toggle("cloudResetSent",false);
}
async function sendPasswordReset(){return sendPasswordResetWith($("cloudRecoveryEmail").value.trim())}
async function sendPasswordResetWith(email){
 email=String(email||"").trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error("Bitte zuerst eine gültige E-Mail-Adresse eingeben.");
 const {error:err}=await sb.auth.resetPasswordForEmail(email,{
  redirectTo:location.origin+location.pathname
 });
 if(err)throw err;
 accountResetSent=true;toggle("cloudResetSent",true);notifyAccount();
 storage.toast("✓ Wiederherstellungsanfrage gesendet");
}
function beginRecovery(){
 forgotOpen=false;
 recoveryMode=true;
 showSignedIn();
 open();
 $("cloudNewPassword").focus({preventScroll:true});
}
async function completeRecovery(){return completeRecoveryWith($("cloudNewPassword").value,$("cloudConfirmPassword").value)}
async function completeRecoveryWith(first,second){
 if(!recoveryMode)throw Error("Kein Wiederherstellungslink aktiv.");
 first=String(first||"");second=String(second||"");
 if(first.length<8)throw Error("Bitte ein Passwort mit mindestens 8 Zeichen eingeben.");
 if(first!==second)throw Error("Die beiden Passwörter stimmen nicht überein.");
 const {error:err}=await sb.auth.updateUser({password:first});
 if(err)throw err;
 recoveryMode=false;
 $("cloudNewPassword").value="";$("cloudConfirmPassword").value="";
 const {error:signoutError}=await sb.auth.signOut();
 if(signoutError)throw signoutError;
 await useSession(null);
 showSignedIn();open();
 storage.toast("✓ Passwort geändert. Bitte neu anmelden.");
}
async function sign(kind){return signWith(kind,{email:$("cloudEmail").value.trim(),password:$("cloudPassword").value})}
async function signWith(kind,{email,password,name:chosenName=""}){
 email=String(email||"").trim();password=String(password||"");
 if(!email||password.length<8)throw Error("Bitte E-Mail und mindestens 8 Zeichen Passwort eingeben.");
 const invite=pendingInviteCode();
 accountNotice="";
 if(invite){
  const name=String(chosenName||"").trim()||$("inviteWelcomeName").value.trim()||$("cloudAuthName").value.trim()||
   $("cloudJoinName").value.trim()||storedInvite(INVITE_ALIAS_KEY);
  if(name.length>60)throw Error("Der Anzeigename darf maximal 60 Zeichen haben.");
  if(name){$("cloudJoinName").value=name;saveInvite(INVITE_ALIAS_KEY,name)}
  saveInvite(INVITE_TOKEN_KEY,invite);
 }
 const redirect=new URL(location.pathname,location.origin);
 if(invite)redirect.searchParams.set("invite",invite);
 const out=kind==="signup"?
  await sb.auth.signUp({email,password,options:{emailRedirectTo:redirect.href}}):
  await sb.auth.signInWithPassword({email,password});
 if(out.error)throw out.error;
 if(!out.data.session){if(!$("inviteWelcome").classList.contains("open")){accountNotice="Registrierung angelegt. Bitte deine E-Mail bestätigen. Deine Einladung bleibt für die anschließende Anmeldung erhalten.";msg(accountNotice)}notifyAccount();return}
 await useSession(out.data.session);
 clearPasswordFields();
}
function clearPasswordFields(){for(const id of ["cloudPassword","inviteWelcomePassword"])if($(id))$(id).value=""} // a password never stays in a field after login or logout (shared devices)
// Every account change clears tenant-specific UI before any async permissions query.
// The server still enforces RLS; this protects against stale DOM/response flashes.
function clearClanAccountDetails(){
 resetNotifications();
 for(const id of ["cloudAccessList","cloudPendingList","cloudBlockedList",
  "cloudAudit","cloudActiveMembers"]){$(id)?.replaceChildren();}
 for(const id of ["cloudAccessCount","cloudPendingCount","cloudBlockedCount"])text(id,"");
 accessData.clanId=null;accessData.members=[];accessData.invites=[];accessData.blocks=[];accountAlias="";accountAudit=null;accountPresence="";accountMessage=null;notifyAccount();
 if($("cloudAlias"))$("cloudAlias").value="";
 if($("cloudImportFile"))$("cloudImportFile").value="";
 if($("cloudAccountImportSection"))$("cloudAccountImportSection").open=false;
 if($("cloudBackupPanel"))$("cloudBackupPanel").open=false;
 for(const id of ["cloudAccessDetails","cloudBlockedDetails","cloudPendingDetails",
  "cloudAliasControls","cloudAccountAuditSection","cloudAccountImportSection",
  "cloudDangerZone","cloudReload","cloudRoleExplanation","cloudSyncFeedback",
  "cloudActiveMembers"])toggle(id,false);
}
function showClanAccountDetails(){
 for(const id of ["cloudAccessDetails","cloudAliasControls","cloudAccountAuditSection",
  "cloudAccountImportSection","cloudDangerZone","cloudReload",
  "cloudRoleExplanation","cloudSyncFeedback","cloudActiveMembers"])toggle(id,true);
}
async function useSession(session){
 const epoch=++accountEpoch;
 const wasAuthDialogOpen=$("cloudOverlay").classList.contains("open");
 const previousUserId=user?.id||null;
 user=session?.user||null;
 clearClanAccountDetails();
 if(previousUserId!==user?.id){
  clans=[];clanRoles=new Map();
  $("cloudClanSelect")?.replaceChildren(new Option("Clans werden geladen …",""));
 }
 showSignedIn();
 if(previousUserId&&previousUserId!==user?.id&&cloud.active)await leaveCloud();
 if(!user){
  await leaveCloud();
  return;
 }
 await listClans(epoch);
 if(epoch!==accountEpoch)return;
 const code=pendingInviteCode();
 if(code){
  close();
  await showInviteDialog(code);
 }else if(wasAuthDialogOpen){
  // Only explicit login opens the account page; existing sessions retain their current view.
  open();
 }
}
async function leaveCloud(){
 suspendStrategicPilot();
 clearClanAccountDetails();
 // Immediately leave the Cloud-only statistics view. Otherwise logging out
 // can strand the guest on a private screen with no visible navigation tab.
 toggle("statsNav",false);
 document.querySelector('.navbtn[data-view="plan"]')?.click();
 clearTimeout(debounce);
 live.stop();currentWarOverview?.reset();stats.reset();stopPresence();stopRemoteChecks();hideChangeToast();backups.reset();
 window.CWLPortableBackupUI?.reset?.();
 toggle("cloudMembersTools",false);
 toggle("guestMembersTools",true);
 if(channel){await sb.removeChannel(channel);channel=null}
 cloud.active=false;clanId=null;role=null;revision=null;lastSerial=null;changedSerial=null;
 window.CWLPortableBackupUI?.render?.();
 window.CWLGroupArchive?.invalidate?.();
 planReview=null;planSuggestions=[];rawSavedProfile=null;
 blocked=false;hydrating=false;resetRoster();
 storage.restoreGuest();cloud.afterRender();
 msg("Lokaler Modus. Deine bisherigen lokalen Daten bleiben auf diesem Gerät.");
}
async function listClans(epoch=accountEpoch,selected){
 window.CWLPortableBackupUI?.reset?.();
 if(!user||epoch!==accountEpoch)return;
 window.CWLStartup?.stage?.("Verbundene Clans und Zugriffsrechte abrufen …");
 const [{data,error:err},{data:links,error:membershipError}]=await Promise.all([
  sb.from("cwl_clans").select("id,name,clash_tag").order("name"),
  sb.from("cwl_clan_memberships").select("clan_id,role").eq("user_id",user.id)
 ]);
 if(err)throw err;if(membershipError)throw membershipError;
 if(epoch!==accountEpoch)return;
 clanRoles=new Map((links||[]).map(m=>[m.clan_id,m.role]));
 clans=data||[];notifyAccount();
 window.CWLPortableBackupUI?.render?.();
 const s=$("cloudClanSelect");s.replaceChildren(new Option(clans.length?"Clan wählen":"Noch kein Clan",""));
 clans.forEach(c=>{
   const kind=clanRoles.get(c.id)==="owner"?"Mein Clan":clanRoles.get(c.id)==="editor"?"Gemeinsam · Vize":"Gemeinsam · Beobachter";
   s.add(new Option(c.name+" · "+kind,c.id));
 });
 const desired=selected||clanId||savedClan();
 s.value=clans.find(x=>x.id===desired)?.id||clans[0]?.id||"";
 await chooseClan(epoch);
}
async function chooseClan(epoch=accountEpoch){
 if(epoch!==accountEpoch)return;
 suspendStrategicPilot();
 // The old clan's screen should not be visible while another tenant's
 // profile, memberships, stats and first Clash snapshot are still loading.
 // The initial login has its own shield already; no flash for same-clan
 // refreshes, no overlay on routine realtime changes.
 const nextClan=$("cloudClanSelect").value||null;
 resetNotifications();
 if(cloud.active&&clanId&&nextClan&&clanId!==nextClan)
  window.CWLStartup?.begin?.("Der gewählte Clan wird geladen …",{strict:true});
 clearTimeout(debounce);
 live.stop();currentWarOverview?.reset();stats.reset();stopPresence();stopRemoteChecks();hideChangeToast();
 const previousChannel=channel;channel=null;
 if(previousChannel)await sb.removeChannel(previousChannel);
 if(epoch!==accountEpoch)return;
 window.CWLPortableBackupUI?.reset?.();
 clanId=nextClan;revision=null;role=null;
 clearClanAccountDetails();
 window.CWLGroupArchive?.invalidate?.();
 lastSerial=null;changedSerial=null;blocked=false;remotePending=false;lastNotifiedRevision=0;resetRoster();
 if(!clanId){toggle("cloudMembersTools",false);$("cloudNewClanDetails").open=true;cloud.active=true;role="viewer";hydrating=true;storage.switchToCloud(storage.blank("Clan verbinden"));hydrating=false;lastSerial=JSON.stringify(storage.getProfile());toggle("cloudInviteBox",false);toggle("cloudRosterBox",false);text("cloudRole","Noch kein Clan verbunden.");text("cloudActiveMembers","");
 toggle("cloudClanActions",false);toggle("cloudBackupPanel",false);cloud.afterRender();if(!pendingInviteCode())open();msg("Noch kein Clan verknüpft. Erstelle deinen eigenen Bereich oder gib einen Einladungscode ein.");finishStartup();return}
 const {data,error:err}=await sb.from("cwl_clan_memberships").select("role,display_name")
  .eq("clan_id",clanId).eq("user_id",user.id).single();
 if(err)throw err;
 if(epoch!==accountEpoch)return;
 role=data.role;
 const kind=role==="owner"?"Mein Clan · Besitzer":role==="editor"?"Gemeinsamer Clan · Vize (Bearbeiten)":"Gemeinsamer Clan · Beobachter (Lesen)";
 text("cloudRole",kind);
 toggle("cloudClanActions",true);
 toggle("cloudLeaveBtn",role!=="owner");
 toggle("cloudDeleteBtn",role==="owner");
 $("cloudAlias").value=data.display_name||"";accountAlias=data.display_name||"";notifyAccount();
 toggle("cloudInviteBox",role==="owner"||role==="editor");
 toggle("cloudRosterBox",false);
 toggle("cloudMembersTools",true);
 $("cloudNewClanDetails").open=false;
 window.CWLStartup?.stage?.("Clanmitglieder und Berechtigungen laden …");
 await loadAccessList(clanId);
 if(epoch!==accountEpoch||!user||clanId!==nextClan)return;
 showClanAccountDetails();
 toggle("cloudBackupPanel",true);
 window.CWLPortableBackupUI?.render?.();
 toggle("cloudRestoreSnapshot",role==="owner");
 backups.reset();
 toggle("cloudImportProfile",role!=="viewer");
 toggle("cloudImportFile",role!=="viewer");
 // Switch modes before rendering so cloud records never enter localStorage.
 cloud.active=true;hydrating=true;
 window.CWLStartup?.stage?.("Gespeicherten Clanplan laden …");
 const loaded=await loadCloudProfile(false);
 if(epoch!==accountEpoch)return;
 if(!loaded)throw Error("Das gewählte Clanprofil konnte nicht geladen werden.");
 window.CWLStartup?.stage?.("Planfreigabe und Cloud-Stand abgleichen …");
 await loadPlanReview(clanId);
 text("cloudSyncFeedback",(revision==null?"✓ Noch kein gemeinsames Profil gespeichert":"✓ Gemeinsamer Stand geladen")+" · "+new Date().toLocaleTimeString("de-AT",{hour:"2-digit",minute:"2-digit"}));
 notificationSuspended=false;notificationReady=true;
 await audit();
 channel=sb.channel("cloud-profile-"+clanId)
 .on("postgres_changes",{event:"*",schema:"public",table:"cwl_cloud_profiles",filter:"clan_id=eq."+clanId},
   ()=>{checkRemoteChanges("realtime").catch(error)})
 .on("postgres_changes",{event:"*",schema:"public",table:"cwl_clan_memberships",filter:"clan_id=eq."+clanId},
   ()=>{if(notificationSuspended)return;resetNotifications(false);checkRemoteChanges("membership").catch(error);loadAccessList(clanId).catch(console.warn)})
 .on("postgres_changes",{event:"INSERT",schema:"public",table:"cwl_change_events",filter:"clan_id=eq."+clanId},
   ()=>{checkRemoteChanges("activity").catch(error);audit().catch(console.warn)})
 .subscribe((state,err)=>{
   if(state==="SUBSCRIBED"){
     checkRemoteChanges("reconnected").catch(error);
   }else if(state==="CHANNEL_ERROR"||state==="TIMED_OUT"){
     text("cloudSyncFeedback","Verbindung unterbrochen · automatische Abgleichprüfung bleibt aktiv");
     console.warn("CWL Realtime",state,err);
   }
 });
 startRemoteChecks();
 strategicSuspended=false;
 cloud.afterRender();
 await startPresence();
 window.CWLStartup?.stage?.("Aktuellen CWL-Status abrufen …");
 live.start();
 // Only remember a fully loaded clan; after an error reload must return to
 // the last healthy clan, not to the partially loaded selection.
 rememberClan(clanId);
 // No official Clash war request will settle for unlinked or offline clans.
 if(!clans.find(c=>c.id===clanId)?.clash_tag||!navigator.onLine)finishStartup();
 stats.load().catch(console.warn);
 syncAutoRosterSetting();
 setTimeout(()=>maybeAutoRoster().catch(console.warn),1500);
 msg((clans.find(c=>c.id===clanId)?.name||"Clan")+" ist verbunden. Deine Änderungen werden gemeinsam gespeichert.");
}

function stopRemoteChecks(){
 if(pollTimer!==null){clearInterval(pollTimer);pollTimer=null}
 if(pendingAssignmentTimer!==null){clearInterval(pendingAssignmentTimer);pendingAssignmentTimer=null}
 remotePending=false;
}
function startRemoteChecks(){
 stopRemoteChecks();
 pollTimer=setInterval(()=>{
  if(cloud.active&&clanId&&navigator.onLine&&!document.hidden){
   const scope=notificationContext();
   checkRemoteChanges("interval").catch(error);
   loadPlanReview(clanId).then(()=>{
    const current=notificationContext();
    if(scope&&current&&scope.epoch===current.epoch&&scope.clan===current.clan&&
      notificationReviewStamp!==notificationReviewSignature(planReview,planSuggestions))void audit().catch(console.warn);
   }).catch(console.warn);
  }
 },15000);
 pendingAssignmentTimer=setInterval(()=>{pollPendingAutomaticAssignment();if(!document.hidden)void manualRecompute.poll()},5000);
}
function hideChangeToast(){
 changeToastScope=null;
 if(notifyTimer!==null){clearTimeout(notifyTimer);notifyTimer=null}
 toggle("cloudChangeNotice",false);
}
function showChangeToast(message,sticky=false,from=Number(revision||0),to=null){
 if(!cloud.active)return;
 hideChangeToast();
 changeToastScope={clanId,epoch:accountEpoch,from,to};
 text("cloudChangeText",message);
 text("cloudChangeTitle",blocked||remotePending?"Gemeinsame Änderung prüfen":"Gemeinsamer Plan aktualisiert");
 $("cloudChangeDetailList").hidden=true;
 $("cloudChangeDetailList").replaceChildren();
 $("cloudChangeReload").hidden=!(blocked||remotePending);
 toggle("cloudChangeNotice",true);
 if(!sticky)notifyTimer=setTimeout(()=>toggle("cloudChangeNotice",false),9500);
}
function describeRemoteEvent(event){
 const data=event?.details||{},lines=[];
 const labels={name:"Name",fixed:"Fix",participating:"Dabei",priority:"Priorität",
  targetDays:"Einsatzziel",townHall:"Rathaus",threeStar:"3★-Stärke",rotationWeight:"Rotation",
  playerTag:"Spieler-Tag",cocSyncState:"Clanstatus",cocOrder:"Clash-Reihenfolge",
  firstDay:"Erst ab",outFromDay:"Raus ab"};
 const fmt=value=>value==null?"–":typeof value==="boolean"?(value?"Ja":"Nein"):String(value);
 if(event?.event_type==="profile_created")return ["Gemeinsamen Clanplan erstellt"];
 for(const player of data.spieleraenderungen||[]){
   const n=player.name||"Spieler";
   for(const [key,pair] of Object.entries(player.felder||{})){
     if(key==="hinzugefuegt"){lines.push(n+" hinzugefügt");continue}
     if(key==="entfernt"){lines.push(n+" entfernt");continue}
     if(!Array.isArray(pair)||pair.length<2)continue;
     if(key==="statuses"&&Array.isArray(pair[0])&&Array.isArray(pair[1])){
       const statusLabel=v=>({auto:"AUTO",must:"MUSS",out:"RAUS"}[v]||String(v||"AUTO").toUpperCase());
       const before=pair[0],after=pair[1];
       for(let i=0;i<Math.max(before.length,after.length);i++)
         if(before[i]!==after[i])lines.push(n+" · Tag "+(i+1)+": "+
           statusLabel(before[i])+" → "+statusLabel(after[i]));
       continue;
     }
     lines.push(n+" · "+(labels[key]||key)+": "+fmt(pair[0])+" → "+fmt(pair[1]));
   }
 }
 for(const [key,pair] of Object.entries(data.config_differenzen||{}))
   if(Array.isArray(pair))lines.push("CWL-Einstellung "+key+": "+fmt(pair[0])+" → "+fmt(pair[1]));
 const dayList=values=>Array.isArray(values)&&values.length?" (Tag "+values.join(", ")+")":"";
 if(data.day_goals_geaendert)lines.push("Tagesziele verändert"+dayList(data.tagesziele_tage));
 if(data.plan_geaendert)lines.push("Gespielte Aufstellung verändert"+dayList(data.gespielte_tage));
 if(data.archiv_geaendert)lines.push("CWL-Archiv aktualisiert");
 const sections=new Set(data.bereiche||[]);
 if(sections.has("name"))lines.push("Name des Clanplans geändert");
 if(sections.has("archivedMembers"))lines.push("Archivierte Clanmitglieder aktualisiert");
 if(sections.has("cwlLive"))lines.push("CWL-Kriegs- und Gegnerdaten synchronisiert");
 if(sections.has("members")&&!(data.spieleraenderungen||[]).length)
   lines.push("Mitgliederdaten abgeglichen (z. B. Clanstatus oder Spieler-Tag)");
 if(sections.has("config")&&!data.config_geaendert&&!Object.keys(data.config_differenzen||{}).length)
   lines.push("CWL-Einstellungen synchronisiert");
 if(sections.has("config")&&data.config_geaendert&&!Object.keys(data.config_differenzen||{}).length)
   lines.push("Weitere CWL-Einstellungen geändert");
 if(data.weitere_spieler)lines.push("Weitere "+data.weitere_spieler+" Spieler betroffen");
 if(lines.length)return [...new Set(lines)];
 if(sections.size===1&&sections.has("updatedAt"))return ["Nur Speicherzeitpunkt aktualisiert – keine sichtbare Änderung"];
 if(sections.size)return ["Andere Profildaten aktualisiert: "+[...sections].filter(x=>x!=="updatedAt").join(", ")];
 return ["Älterer Eintrag: Die genauen Änderungen wurden damals nicht aufgezeichnet"];
}
async function showRemoteChangeDetails(){
 const host=$("cloudChangeDetailList");host.replaceChildren();host.hidden=false;
 if(!clanId){host.textContent="Kein aktiver Clan.";return}
 const scope=changeToastScope||{clanId,epoch:accountEpoch,from:Number(revision||0),to:null};
 let query=sb.from("cwl_change_events").select("details,actor_id,revision,created_at").eq("clan_id",scope.clanId).gt("revision",scope.from);
 if(scope.to!==null)query=query.lte("revision",scope.to);
 const {data,error:err}=await query.order("revision",{ascending:true}).limit(20);
 if(scope.clanId!==clanId||scope.epoch!==accountEpoch||changeToastScope!==scope)return;
 if(err)throw err;
 const changes=data?.length?data:[];
 if(!changes.length){host.textContent="Keine neueren Änderungsdetails gespeichert. Du kannst den aktuellen Cloud-Stand trotzdem laden.";return}
 for(const ev of changes){
  const p=document.createElement("p");
  p.textContent="Revision "+ev.revision+" · "+new Date(ev.created_at).toLocaleString("de-AT")+
   ": "+describeRemoteEvent(ev).join("; ");
  host.append(p);
 }
}

function formatChangeSummary(entry){
 const changes=describeRemoteEvent(entry);
 return changes[0]+(changes.length>1?" und "+(changes.length-1)+" weitere Änderungen":"");
}
async function remoteChangeMessage(id,oldRevision){
 const {data:events,error:err}=await sb.from("cwl_change_events")
  .select("actor_id,revision,details,event_type")
  .eq("clan_id",id).gt("revision",oldRevision)
  .order("revision",{ascending:false}).limit(5);
 if(err)throw err;
 const foreign=(events||[]).find(e=>e.actor_id!==user?.id);
 if(!foreign)return null;
 const {data:member,error:memberError}=await sb.from("cwl_clan_memberships")
  .select("display_name,role").eq("clan_id",id).eq("user_id",foreign.actor_id).maybeSingle();
 if(memberError)throw memberError;
 const byRole={owner:"Clanführer",editor:"Vize",viewer:"Beobachter"};
 const actor=member?.display_name||byRole[member?.role]||"Ein Clanmitglied";
 return actor+": "+formatChangeSummary(foreign);
}
async function checkRemoteChanges(reason="poll"){
 const id=clanId,epoch=accountEpoch,noticeEpoch=notificationEpoch;
 if(!cloud.active||!id||!user||syncInFlight||!navigator.onLine)return;
 syncInFlight=true;
 try{
  const {data:myAccess,error:accessError}=await sb.from("cwl_clan_memberships")
   .select("role").eq("clan_id",id).eq("user_id",user.id).maybeSingle();
  if(accessError)throw accessError;
  if(id!==clanId||epoch!==accountEpoch)return;
  if(!myAccess){
   resetNotifications();stopRemoteChecks();stopPresence();
   await listClans(accountEpoch);
   storage.toast("Dein Zugriff auf den bisherigen Clan wurde beendet.");
   return;
  }
  if(notificationSuspended||noticeEpoch!==notificationEpoch)return;
  if(myAccess.role!==role){
   resetNotifications(false);role=myAccess.role;
   const label=role==="owner"?"Mein Clan · Besitzer":role==="editor"?
    "Gemeinsamer Clan · Vize (Bearbeiten)":"Gemeinsamer Clan · Beobachter (Lesen)";
   text("cloudRole",label);
   toggle("cloudInviteBox",role==="owner"||role==="editor");
   toggle("cloudImportProfile",role!=="viewer");
   toggle("cloudImportFile",role!=="viewer");
   toggle("cloudRestoreSnapshot",role==="owner");
   backups.reset();
   if($("cloudImportFile"))$("cloudImportFile").value="";
   cloud.afterRender();
   loadAccessList(id).catch(console.warn);
   storage.toast("Deine Berechtigung wurde geändert: "+(role==="editor"?"Vize":role==="viewer"?"Beobachter":"Besitzer"));
  }
  if(!notificationReady&&!notificationSuspended){notificationReady=true;void audit().catch(console.warn)}
 const {data,error:err}=await sb.from("cwl_cloud_profiles")
   .select("revision").eq("clan_id",id).maybeSingle();
  if(err)throw err;
  if(id!==clanId||epoch!==accountEpoch)return;
  const remoteRev=Number(data?.revision||0),localRev=Number(revision||0);
  if(remoteRev<=localRev){if(reason!=="manual-plan-check")void refreshAutomaticAssignment().catch(()=>{});return}
  // An in-flight CAS save will decide whether the revision actually collided.
  // Do not turn our own successful save into a conflict while awaiting its reply.
  if(saving)return;
  if(changedSerial&&!blocked&&memberRuleMergeScope()){
   remotePending=true;
   if(editingDialog()){text("cloudSyncFeedback","Neuer Stand verfügbar · Bearbeitung zuerst schließen");return}
   clearTimeout(debounce);
   await writeCloud({knownRemoteRevision:remoteRev});
   return;
  }
  const isConflict=Boolean(changedSerial||blocked);
  const isEditing=editingDialog();
  if(isConflict||isEditing){
   remotePending=true;
   if(isConflict){blocked=true;status("Cloud: gemeinsame Änderung – Konflikt",true)}
   if(isConflict&&remoteRev>lastNotifiedRevision){
    lastNotifiedRevision=remoteRev;
    const message=await remoteChangeMessage(id,localRev).catch(()=>null);
    if(id===clanId&&epoch===accountEpoch&&isConflict)showChangeToast((message||"Ein neuer gemeinsamer Stand liegt vor")+
      " · Deine offenen Änderungen bleiben geschützt.",true,localRev,remoteRev);
   }
   text("cloudSyncFeedback",isConflict?"Konflikt: Ein anderer Stand liegt vor":"Neuer Stand verfügbar · Bearbeitung zuerst schließen");
   return;
  }
  const fromRevision=localRev;
  const applied=await loadCloudProfile("background");
  if(!applied||id!==clanId||epoch!==accountEpoch)return;
  remotePending=false;
  // Refresh only the changed profile context, not on every normal poll.
  live.refreshAfterProfileChange?.();
  void loadPlanReview(id).catch(console.warn);
  // Successful automatic sync is routine, not an interruption. Keep the
  // audit trail available and show concrete details only in the sync status.
  const message=await remoteChangeMessage(id,fromRevision).catch(()=>null);
  if(id!==clanId||epoch!==accountEpoch)return;
  lastNotifiedRevision=Math.max(lastNotifiedRevision,Number(revision||0));
  hideChangeToast();
  $("cloudSyncFeedback").title=message||"Gemeinsamer Stand automatisch übernommen";
  text("cloudSyncFeedback","✓ Automatisch synchronisiert · "+new Date().toLocaleTimeString("de-AT",{hour:"2-digit",minute:"2-digit"}));
  await audit();
 }finally{syncInFlight=false}
}

async function loadCloudProfile(automatic=false){
 if(!clanId)return;
 if(changedSerial&&automatic)return;
 const target=clanId,epoch=accountEpoch,actor=user?.id,baseline=revision;
 const {data,error:err}=await sb.from("cwl_cloud_profiles")
  .select("profile_json,revision").eq("clan_id",target).maybeSingle();
 if(err)throw err;
 if(target!==clanId||epoch!==accountEpoch||actor!==user?.id)return false;
 if(automatic==="background"&&(changedSerial||saving||blocked||revision!==baseline||editingDialog()))return false;
 if(!automatic && changedSerial && !await storage.confirmAction("Nicht gespeicherte Änderungen verwerfen und Cloud-Stand laden?",{title:"Änderungen verwerfen?",confirmText:"Cloud-Stand laden",danger:true}))return false;
 if(target!==clanId||epoch!==accountEpoch||actor!==user?.id)return false;
 const profile=data?.profile_json||storage.blank(clans.find(c=>c.id===clanId)?.name||"Neuer Clan");
 const original=data?.profile_json?JSON.parse(JSON.stringify(data.profile_json)):null;
 revision=data?.revision??null;
 blocked=false;changedSerial=null;hydrating=true;
 try{storage.switchToCloud(profile);rawSavedProfile=original;lastSerial=JSON.stringify(storage.getProfile())}finally{hydrating=false}
 status(data?"Cloud: gespeichert":"Cloud: noch leer",!data);
 return true;
}
// An opt-in server adapter is the only permitted stale-CAS retry path.
// No client-side merge may reach the ordinary full-profile UPDATE.
function memberRuleMergeScope(){
 const clanTag=clans.find(c=>c.id===clanId)?.clash_tag;
 if(!cloud.active||!user?.id||!clanId||!clanTag||!["owner","editor"].includes(role)||
  !planReview?.cycle_id||planReview.season!==currentSeason()||typeof planReview.locked!=="boolean"||
  (role==="editor"&&planReview.locked)||manualRosterPending())return null;
 return {clanId,clanTag,actor:user.id,role,cycleId:planReview.cycle_id,season:planReview.season,locked:planReview.locked};
}
async function readMemberRuleMergeLatest(expected){
 const id=expected.clanId,actor=expected.actor;
 const [m,c,r,p]=await Promise.all([
  sb.from("cwl_clan_memberships").select("role").eq("clan_id",id).eq("user_id",actor).maybeSingle(),
  sb.from("cwl_clans").select("clash_tag,owner_user_id").eq("id",id).maybeSingle(),
  sb.from("cwl_plan_review_state").select("cycle_id,season,locked").eq("clan_id",id).maybeSingle(),
  sb.from("cwl_cloud_profiles").select("revision,profile_json").eq("clan_id",id).maybeSingle()
 ]);
 if([m,c,r,p].some(x=>x.error||!x.data)||
   (m.data.role==="owner")!==(c.data.owner_user_id===actor))return null;
 return {scope:{clanId:id,clanTag:c.data.clash_tag,actor,role:m.data.role,
  cycleId:r.data.cycle_id,season:r.data.season,locked:r.data.locked},revision:p.data.revision,profile:p.data.profile_json};
}
function memberRuleConflictMessage(result,profile){
 const conflict=result?.conflicts?.[0],member=profile?.members?.find(m=>m.id===conflict?.id);
 const field={participating:"Teilnahme",fixed:"FIX",targetDays:"Einsatzziel",rotationWeight:"Rotation",statuses:"Tagesregel"}[conflict?.field]||"Einsatzregeln";
 const label=v=>({auto:"AUTO",must:"MUSS",out:"RAUS",true:"Ja",false:"Nein"}[String(v)]??(v===null?"–":String(v)));
 if(conflict&&member){
  const prefix=member.name+" · "+field+(conflict.day?" · Tag "+conflict.day:"");
  if(conflict.reason==="different_values")return prefix+": Du "+label(conflict.local)+", Cloud "+label(conflict.remote)+".";
  if(conflict.reason==="day_not_editable")return prefix+" ist nicht mehr bearbeitbar.";
  return prefix+": abhängige Änderungen müssen gemeinsam geprüft werden.";
 }
 if(result?.mustReadLatest)return "Speicherbestätigung fehlt. Bitte zuerst den aktuellen Cloud-Stand prüfen.";
 if(result?.reason==="combined_plan_invalid")return "Die kombinierten Regeln ergeben keine gültige Aufstellung.";
 return "Der neue gemeinsame Stand kann nicht sicher automatisch übernommen werden.";
}
async function checkedMemberRuleCommit(body){
 // Non-2xx, timeout or lost receipt: never assume no write and retry blindly.
 const {data,error}=await sb.functions.invoke("coc-member-rule-commit",{body});
 if(error)throw error;
 return data;
}
async function tryMemberRuleMerge({scope,expectedRevision,snapshot,rawBase,baseSerial,isCurrent}){
 if(!scope||!rawBase||!baseSerial||!Number.isSafeInteger(expectedRevision))
  return {ok:false,reason:"retry_unavailable"};
 if(!isCurrent())return {ok:false,reason:"local_context_changed"};
 let module;
 try{module=await import("./cloud-member-rule-retry.mjs?v=1.76.0")}catch{return {ok:false,reason:"retry_unavailable"}}
 if(!isCurrent())return {ok:false,reason:"local_context_changed"};
 return module.retryMemberRuleConflict({scope,baseRevision:expectedRevision,rawBase,
  base:JSON.parse(baseSerial),local:JSON.parse(snapshot),isCurrent,readLatest:readMemberRuleMergeLatest,
  serverValidatesOnly:true,commitChecked:checkedMemberRuleCommit});
}
async function writeCloud({knownRemoteRevision=null}={}){
 if(!cloud.active||blocked||hydrating||saving||role==="viewer"||!changedSerial||!clanId)return;
 if(role==="editor"&&planIsLocked()){
   status("Cloud: Änderungsvorschlag noch nicht eingereicht",true);
   renderPlanReview();return;
 }
 if(!navigator.onLine){blocked=true;status("Cloud: offline – nicht gespeichert",true);return}
 const snapshot=changedSerial,id=clanId,expectedRevision=revision,epoch=accountEpoch,actor=user?.id;
 const baseSerial=lastSerial,rawBase=rawSavedProfile?JSON.parse(JSON.stringify(rawSavedProfile)):null,scope=memberRuleMergeScope();
 const sameAccount=()=>id===clanId&&epoch===accountEpoch&&actor===user?.id;
 const currentDraft=()=>sameAccount()&&revision===expectedRevision&&changedSerial===snapshot&&
  JSON.stringify(storage.getProfile())===snapshot&&!!scope&&JSON.stringify(memberRuleMergeScope())===JSON.stringify(scope)&&
  !blocked&&!hydrating&&!editingDialog()&&navigator.onLine;
 let committed=false,deferred=false;
 saving=true;status("Cloud: speichert …",false);
 try{
  let out;
  const profile=JSON.parse(snapshot);
  if(expectedRevision==null){
   out=await sb.from("cwl_cloud_profiles").insert({clan_id:id,profile_json:profile})
     .select("revision").single();
  }else{
   const res=Number.isSafeInteger(knownRemoteRevision)&&knownRemoteRevision>expectedRevision?{data:[],error:null}:
     await sb.from("cwl_cloud_profiles").update({profile_json:profile})
     .eq("clan_id",id).eq("revision",expectedRevision).select("revision");
   if(!sameAccount())return;
   if(!res.error && (res.data||[]).length!==1){
    if(editingDialog()&&scope){deferred=true;remotePending=true;status("Cloud: Abgleich nach Bearbeitung",true);return}
    status("Cloud: gemeinsame Änderungen werden geprüft …");
    let result=await tryMemberRuleMerge({scope,expectedRevision,snapshot,rawBase,baseSerial,isCurrent:currentDraft});
    if(!sameAccount())return;
    let hydrationDraft=snapshot,canHydrate=currentDraft;
    const confirmedFirst=result.ok?result:null;
    const latestDraft=JSON.stringify(storage.getProfile());
    if(confirmedFirst&&!currentDraft()&&latestDraft!==snapshot&&
     !blocked&&!hydrating&&!editingDialog()&&navigator.onLine&&revision===expectedRevision&&
     JSON.stringify(memberRuleMergeScope())===JSON.stringify(scope)){
     // Capture the actual local profile, even if a revert cleared changedSerial.
     // The first receipt is final; do not resend its original local changes.
     hydrationDraft=latestDraft;
     canHydrate=()=>sameAccount()&&revision===expectedRevision&&
      JSON.stringify(storage.getProfile())===latestDraft&&!blocked&&!hydrating&&!editingDialog()&&navigator.onLine&&
      JSON.stringify(memberRuleMergeScope())===JSON.stringify(scope);
     try{
      const module=await import("./cloud-member-rule-retry.mjs?v=1.76.0");
      result=await module.continueConfirmedMemberRuleCommit({scope,confirmed:confirmedFirst,
       previousDraft:profile,nextDraft:JSON.parse(latestDraft),normalize:p=>storage.normalize(p),
       isCurrent:canHydrate,commitChecked:checkedMemberRuleCommit});
     }catch{result={ok:false,reason:"retry_failed"}}
     if(!sameAccount())return;
    }
    if(result.ok&&result.mayHydrate&&canHydrate()){
     // Preserve local UI selections with the existing same-clan hydration path.
     // Store raw confirmed JSON separately from browser-normalized defaults.
     hydrating=true;
     try{
      // The render must see the confirmed revision, not the previous plan.
      revision=result.revision;changedSerial=null;blocked=false;remotePending=false;
      rawSavedProfile=JSON.parse(JSON.stringify(result.profile));
      storage.switchToCloud(result.profile);
      lastSerial=JSON.stringify(storage.getProfile());committed=true;
     }catch{
      // The server already acknowledged the commit. Keep a recoverable draft
      // and prevent any automatic second write if local hydration fails.
      blocked=true;remotePending=true;changedSerial=hydrationDraft;
      try{storage.switchToCloud(JSON.parse(hydrationDraft))}catch{/* Retain the serialized draft. */}
      showChangeToast("Gemeinsame Änderungen gespeichert. Anzeige konnte nicht aktualisiert werden – bitte Cloud-Stand prüfen.",true,expectedRevision,result.revision);
      status("Cloud: Anzeige prüfen",true);return;
     }finally{hydrating=false}
     lastNotifiedRevision=Math.max(lastNotifiedRevision,Number(revision||0));
     hideChangeToast();
     text("cloudSyncFeedback","✓ Gemeinsame Änderungen automatisch zusammengeführt");
     status("Cloud: gespeichert");live.refreshAfterProfileChange?.();void loadPlanReview(id).catch(console.warn);audit().catch(console.warn);
     return;
    }
    // A changed draft before the checked write can be retried on the next
    // normal save. A successful/uncertain commit with a newer local draft
    // must never be overwritten by hydration or an unchecked full update.
    if(!result.ok&&result.reason==="local_context_changed"&&changedSerial!==snapshot&&!blocked&&
      JSON.stringify(memberRuleMergeScope())===JSON.stringify(scope)){
     deferred=editingDialog();remotePending=true;status("Cloud: neuere Änderungen werden geprüft",true);return;
    }
    blocked=true;remotePending=true;
    // Preserve the actual draft, including a revert during an in-flight save.
    if(confirmedFirst||result.mustReadLatest)changedSerial=JSON.stringify(storage.getProfile());
    const detail=memberRuleConflictMessage(result,storage.getProfile());
    const message=result.ok?"Gemeinsame Änderungen gespeichert. Neuere lokale Eingaben bleiben geschützt.":
     confirmedFirst?"Erste Änderung gespeichert. "+detail:detail;
    showChangeToast(message+" · Deine offenen Änderungen bleiben erhalten.",true,expectedRevision,result.revision??confirmedFirst?.revision??knownRemoteRevision);
    text("cloudSyncFeedback",message);status("Cloud: gemeinsame Änderung prüfen",true);
    return;
   }
   out={data:res.data?.[0],error:res.error};
  }
  if(out.error)throw out.error;
  if(!sameAccount())return;
  revision=out.data.revision;lastSerial=snapshot;rawSavedProfile=JSON.parse(snapshot);committed=true;
  const currentSerial=JSON.stringify(storage.getProfile());
  changedSerial=currentSerial===snapshot?null:currentSerial;
  status(changedSerial?"Cloud: neue Änderungen offen":"Cloud: gespeichert");
  audit().catch(console.warn);
 }catch(e){
  if(!sameAccount())return;
  if(/duplicate key|23505|revision|Konflikt/i.test(String(e.message)))blocked=true;
  status("Cloud: nicht gespeichert",true);
  error(e);
 }finally{
  saving=false;
  if(committed&&id===clanId&&epoch===accountEpoch&&actor===user?.id&&!changedSerial&&!blocked){
   storage.updateStrategicActivity?.();
   pollPendingAutomaticAssignment();
  }
  if(sameAccount()&&!deferred&&!blocked&&changedSerial&&changedSerial!==lastSerial)debounce=setTimeout(()=>writeCloud(),250);
 }
}
async function applyVerifiedPause({preview,note}){
 if(!cloud.active||role!=="owner"||!clanId||!user||!navigator.onLine||
    blocked||hydrating||saving||typeof preview?.day!=="number")
   throw Error("Die Cloud-Planung kann gerade nicht sicher geändert werden.");
 await ensureSaved();
 if(!Number.isSafeInteger(Number(revision))||revision==null)
   throw Error("Cloud-Revision fehlt. Bitte erneut laden.");
 const ownerClan=clanId,ownerEpoch=accountEpoch,expectedRevision=revision;
 const {data,error:err}=await sb.rpc("cwl_apply_verified_missed_pause",{
  p_clan:ownerClan,p_season:preview.season,
  p_war_key:"cwl:"+preview.warTag,
  p_miss_day:preview.missDay,p_player_tag:preview.tag,
  p_target_day:preview.day,p_expected_revision:expectedRevision,
  p_note:String(note||"").slice(0,300)
 });
 if(err)throw err;
 if(ownerClan!==clanId||ownerEpoch!==accountEpoch||role!=="owner")
   return {saved:true,switched:true};
 // RPC changed only one server-side AUTO rule and atomically wrote the
 // decision; never copy a proposed full profile from the browser.
 const loaded=await loadCloudProfile(true);
 if(!loaded)throw Error("Pause gespeichert, aber Cloud-Profil noch nicht neu geladen. Bitte manuell aktualisieren.");
 await loadPlanReview();
 cloud.afterRender();
 return {saved:true,revision:data};
}

async function ensureSaved(){
 clearTimeout(debounce);
 if(role==="editor"&&planIsLocked()&&changedSerial)throw Error("Plan freigegeben: Änderungen bitte als Vorschlag einreichen.");
 if(blocked)throw Error("Speicherkonflikt: bitte Cloud neu laden.");
 if(changedSerial&&!saving)await writeCloud();
 let tries=0;
 while(saving&&tries++<30)await new Promise(resolve=>setTimeout(resolve,100));
 if(saving||changedSerial)throw Error("Nicht alle Änderungen sind in der Cloud gespeichert.");
}
async function createClan(){return createClanWith({name:$("cloudClanName").value.trim(),tag:cleanTag($("cloudClanTag").value)})}
async function createClanWith({name,tag}){
 if(clanId)await ensureSaved();
 name=String(name||"").trim();tag=cleanTag(tag);
 if(!name||!/^#[0289PYLQGRJCUV]{3,15}$/.test(tag))throw Error("Bitte Clanname und gültigen Clash-Clan-Tag angeben.");
 const {data,error:err}=await sb.from("cwl_clans")
  .insert({name,clash_tag:tag,owner_user_id:user.id}).select("id").single();
 if(err)throw err;
 msg("Clan hinzugefügt.");
 await listClans(accountEpoch,data.id);
}
async function saveAlias(){return saveAliasAs($("cloudAlias").value.trim())}
async function saveAliasAs(name){
 if(!clanId||!user)throw Error("Kein Clan ausgewählt.");
 name=String(name||"").trim();
 const {error:err}=await sb.rpc("cwl_set_my_alias",{p_clan:clanId,p_name:name});
 if(err)throw err;accountAlias=name;$("cloudAlias").value=name;notifyAccount();msg("Anzeigename gespeichert.");await audit();
}

async function loadAccessList(expected=clanId){
 if(!expected||!user)return;
 const expectedEpoch=accountEpoch,expectedActor=user.id;
 const canInvite=["owner","editor"].includes(role);
 const [{data:members,error:e1},{data:invites,error:e2},{data:blocks,error:e3}]=await Promise.all([
  sb.from("cwl_clan_memberships").select("user_id,role,display_name,joined_at").eq("clan_id",expected).order("joined_at"),
  canInvite?sb.from("cwl_clan_invites").select("id,role,created_by,expires_at,reusable,link_label,use_count")
   .eq("clan_id",expected).is("used_at",null)
   .or("expires_at.is.null,expires_at.gt."+new Date().toISOString())
   .order("created_at",{ascending:false}).limit(100):Promise.resolve({data:[],error:null}),
  canInvite?sb.from("cwl_access_blocks").select("user_id,blocked_by,blocked_role,display_name,blocked_at,permanent")
   .eq("clan_id",expected).order("blocked_at",{ascending:false}).limit(100):
   Promise.resolve({data:[],error:null})
 ]);
 if(e1)throw e1;if(e2)throw e2;if(e3)throw e3;
 if(expected!==clanId||expectedEpoch!==accountEpoch||expectedActor!==user?.id)return;
 accessData.clanId=expected;accessData.members=members||[];accessData.invites=invites||[];accessData.blocks=blocks||[];notifyAccount();
 planReviewPeople=new Map((members||[]).map(m=>[m.user_id,m.display_name||"Vize"]));
 delete $("planReviewSuggestions")?.dataset.reviewSignature;
 renderPlanReview();
 const list=$("cloudAccessList");list.replaceChildren();
 for(const m of members||[]){
  const row=document.createElement("div");row.className="cloud-access-row";
  const name=document.createElement("strong");
  name.textContent=(m.display_name||({owner:"Besitzer",editor:"Vize",viewer:"Beobachter"}[m.role]||"Clanmitglied"))+(m.user_id===user.id?" (du)":"");
  row.append(name);
  const canRemove=m.role!=="owner"&&m.user_id!==user.id&&
    (role==="owner"||(role==="editor"&&m.role==="viewer"));
  if(canRemove){
   const actions=document.createElement("div");actions.className="cloud-access-controls";
   if(role==="owner"){
    const select=document.createElement("select");select.setAttribute("aria-label","Berechtigung für "+name.textContent);
    select.add(new Option("Vize · Bearbeiten","editor"));select.add(new Option("Beobachter · Lesen","viewer"));
    select.value=m.role;
    select.onchange=async()=>{
     const previous=m.role;select.disabled=true;
     try{const changed=await changeAccessRole(expected,m,select.value);if(!changed)select.value=previous}
     catch(e){select.value=previous;error(e)}
     finally{select.disabled=false}
    };
    actions.append(select);
   }
   const remove=document.createElement("button");remove.className="btn small danger";remove.type="button";remove.textContent="Entfernen";
   remove.onclick=()=>removeAccessMember(expected,m).catch(error);
   actions.append(remove);row.append(actions);
  }else{
   const label=document.createElement("span");
   label.textContent=m.role==="owner"?"Besitzer · volle Rechte":
      m.role==="editor"?"Vize · bearbeiten":"Beobachter · lesen";
   row.append(label);
  }
  list.append(row);
 }
 if(!members?.length)list.textContent="Noch keine Personen mit Zugriff.";
 text("cloudAccessCount","("+(members||[]).length+")");
 const pending=invites||[];
 toggle("cloudPendingDetails",canInvite);
 text("cloudPendingCount","("+pending.length+")");
 const root=$("cloudPendingList");root.replaceChildren();
 if(canInvite&&!pending.length)root.textContent="Keine offenen Einladungen.";
 for(const inv of pending){
  const row=document.createElement("div");row.className="cloud-invite-row";
  const details=document.createElement("div"),title=document.createElement("strong"),date=document.createElement("span");
  title.textContent=(inv.link_label?inv.link_label+" · ":"")+
   (inv.reusable?"Gruppenlink":"Einmaliger Link")+" · "+(inv.role==="editor"?"Vize":"Beobachter");
  date.textContent=(inv.reusable?"Beliebig viele Beitritte"+(inv.use_count?" · "+inv.use_count+" beigetreten":""):
    "Einmalige Einladung")+
    (inv.expires_at?" · gültig bis "+new Date(inv.expires_at).toLocaleString("de-AT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):" · gültig bis Widerruf")+
   (inv.created_by===user.id?" · von dir":" · anderer Clanführer");
  details.append(title,date);row.append(details);
  if(role==="owner"||role==="editor"&&inv.created_by===user.id){
   const actions=document.createElement("div");actions.className="cloud-access-controls";
   const copy=document.createElement("button");copy.type="button";copy.className="btn small";
   copy.textContent="Link kopieren";copy.setAttribute("aria-label","Einladungslink "+(inv.link_label||inv.id)+" erneut kopieren");
   copy.onclick=async()=>{
    copy.disabled=true;
    try{await copyExistingInvite(expected,inv)}catch(e){error(e)}
    finally{copy.disabled=false}
   };
   actions.append(copy);
   if(inv.reusable){
    const edit=document.createElement("button");edit.type="button";edit.className="btn small";edit.textContent="Bearbeiten";
    edit.onclick=()=>editReusableInvite(expected,inv).catch(error);actions.append(edit);
   }
   const button=document.createElement("button");button.type="button";button.className="btn small danger";button.textContent="Widerrufen";
   button.onclick=()=>revokeInvite(expected,inv).catch(error);
   actions.append(button);row.append(actions);
  }
  root.append(row);
 }
 toggle("cloudBlockedDetails",canInvite);
 text("cloudBlockedCount","("+(blocks||[]).length+")");
 const blockedList=$("cloudBlockedList");blockedList.replaceChildren();
 if(canInvite&&!(blocks||[]).length)blockedList.textContent="Keine entfernten oder gesperrten Zugänge.";
 for(const item of blocks||[]){
  const row=document.createElement("div");row.className="cloud-access-row";
  const label=document.createElement("strong");
  label.textContent=(item.permanent?"Gesperrt: ":"Entfernt: ")+(item.display_name||"Unbekannte Person");
  const meta=document.createElement("span");
  meta.textContent=" · "+(item.permanent?"Alle künftigen Einladungen gesperrt":"Vorherige Einladungen ungültig");
  row.append(label,meta);
  if(role==="owner"||(role==="editor"&&item.blocked_by===user.id&&item.blocked_role==="viewer")){
   const undo=document.createElement("button");undo.className="btn small";undo.type="button";
   undo.textContent=item.permanent?"Sperre aufheben":"Frühere Links freigeben";
   undo.onclick=()=>unblockAccessMember(expected,item).catch(error);
   row.append(undo);
  }
  blockedList.append(row);
 }
}
async function changeAccessRole(expected,m,next){
 if(role!=="owner"||m.role==="owner"||!["editor","viewer"].includes(next))throw Error("Keine Berechtigung.");
 if(!await storage.confirmAction("Berechtigung von "+(m.display_name||"Clanmitglied")+" auf "+(next==="editor"?"Vize":"Beobachter")+" ändern?",{title:"Berechtigung ändern",confirmText:"Ändern"}))return false;
 const {data,error:e}=await sb.from("cwl_clan_memberships").update({role:next})
 .eq("clan_id",expected).eq("user_id",m.user_id).neq("role","owner").select("user_id");
 if(e)throw e;if(!data?.length)throw Error("Änderung nicht übernommen. Bitte neu laden.");
 if(expected===clanId){storage.toast("✓ Berechtigung geändert");await loadAccessList(expected)}
 return true;
}
async function removeAccessMember(expected,m){
 if(m.role==="owner"||m.user_id===user.id||!(role==="owner"||role==="editor"&&m.role==="viewer"))
  throw Error("Keine Berechtigung.");
 const choice=await storage.askAction({
  title:"Planer-Zugang verwalten",
  message:(m.display_name||"Diese Person")+" hat danach keinen Zugriff mehr. Beim Entfernen funktionieren bisherige Links für diese Person nicht mehr. Mit einer neu erstellten Einladung kann sie wieder beitreten. Sperren verhindert auch neue Einladungen.",
  buttons:[{value:"remove",text:"Zugriff entfernen",primary:true},
   {value:"ban",text:"Dauerhaft sperren",danger:true},{value:"cancel",text:"Abbrechen"}]
 });
 if(!["remove","ban"].includes(choice.value))return;
 const {error:e}=await sb.rpc(choice.value==="ban"?"cwl_ban_clan_member":"cwl_remove_clan_member",
  {p_clan:expected,p_user:m.user_id});
 if(e)throw e;
 if(expected===clanId){storage.toast(choice.value==="ban"?"✓ Person gesperrt":"✓ Zugang entfernt");await loadAccessList(expected)}
}
async function unblockAccessMember(expected,m){
 if(!(role==="owner"||(role==="editor"&&m.blocked_role==="viewer"&&m.blocked_by===user.id)))
   throw Error("Keine Berechtigung zum Entsperren.");
 if(!await storage.confirmAction((m.display_name||"Diese Person")+" wieder für Einladungen freigeben? Danach kann sie einen gültigen Einladungslink verwenden.",{title:"Sperre aufheben",confirmText:"Freigeben"}))return;
 const {error:e}=await sb.rpc("cwl_unblock_clan_member",{p_clan:expected,p_user:m.user_id});
 if(e)throw e;
 if(expected===clanId){storage.toast("✓ Sperre aufgehoben");await loadAccessList(expected)}
}
async function editReusableInvite(expected,inv){
 if(!inv.reusable||!(role==="owner"||role==="editor"&&inv.created_by===user.id))
  throw Error("Nur der Besitzer oder der erstellende Vize darf diesen Link bearbeiten.");
 const name=await storage.askAction({
  title:"Gruppenlink bearbeiten",message:"Bezeichnung des Links ändern. Danach legst du Berechtigung und Gültigkeit fest.",
  inputLabel:"Bezeichnung (maximal 60 Zeichen)",inputValue:inv.link_label||"",
  buttons:[{value:"confirm",text:"Weiter",primary:true},{value:"cancel",text:"Abbrechen"}]
 });
 if(name.value!=="confirm")return;
 const label=name.input.trim();
 if(label.length>60)throw Error("Bezeichnung darf maximal 60 Zeichen haben.");
 const rights=await storage.askAction({
  title:"Berechtigung für neue Beitritte",
  message:"Bereits beigetretene Personen behalten ihre Rolle.",
  buttons:[{value:"editor",text:"Vize"},{value:"viewer",text:"Beobachter",primary:true},{value:"cancel",text:"Abbrechen"}]
 });
 if(!["editor","viewer"].includes(rights.value))return;
 const expiry=await storage.askAction({
  title:"Gültigkeit ab jetzt",
  message:"Die neue Gültigkeit beginnt ab dem Speichern.",
  buttons:[{value:"24h",text:"24 Stunden"},{value:"7d",text:"7 Tage"},{value:"never",text:"Bis Widerruf",primary:true},{value:"cancel",text:"Abbrechen"}]
 });
 if(!["24h","7d","never"].includes(expiry.value))return;
 const {error:e}=await sb.rpc("cwl_update_reusable_invite",
  {p_id:inv.id,p_role:rights.value,p_duration:expiry.value,p_label:label||null});
 if(e)throw e;
 if(expected===clanId){storage.toast("✓ Gruppenlink aktualisiert");await loadAccessList(expected)}
}
async function revokeInvite(expected,inv){
 if(!["owner","editor"].includes(role)||role==="editor"&&inv.created_by!==user.id)throw Error("Keine Berechtigung.");
 if(!await storage.confirmAction("Diese offene Einladung zurückziehen? Der Link wird sofort ungültig.",{title:"Einladung zurückziehen",confirmText:"Zurückziehen",danger:true}))return;
 const {data,error:e}=await sb.from("cwl_clan_invites").delete().eq("id",inv.id)
 .eq("clan_id",expected).is("used_at",null).select("id");
 if(e)throw e;if(!data?.length)throw Error("Einladung bereits eingelöst oder nicht mehr verfügbar.");
 if(expected===clanId){storage.toast("✓ Einladung zurückgezogen");await loadAccessList(expected)}
}
function inviteUrlForCode(code){
 return location.origin+location.pathname+"?invite="+encodeURIComponent(code);
}
async function copyExistingInvite(expected,inv){
 if(!user||expected!==clanId||
    !(role==="owner"||(role==="editor"&&inv.created_by===user.id)))
   throw Error("Keine Berechtigung für diese Einladung.");
 const {data, error:err}=await sb.rpc("cwl_read_copyable_invite",{p_id:inv.id});
 if(err)throw err;
 // Historic invitation codes are deliberately irretrievable: only their
 // SHA-256 hashes exist. The old invitations remain valid and unmodified.
 if(typeof data!=="string"||!/^[A-Za-z0-9_-]{12}(?:[A-Za-z0-9_-]{12})?$/.test(data)){
  storage.toast("Dieser ältere Link kann nicht erneut angezeigt werden. Er bleibt gültig. Neue Links lassen sich jederzeit wieder kopieren.");
  return;
 }
 await navigator.clipboard.writeText(inviteUrlForCode(data));
 storage.toast("✓ Einladungslink kopiert");
}
async function createInvite(){
 return createInviteWith({reusable:$("cloudInviteKind").value==="reusable",label:$("cloudInviteLabel").value.trim(),role:$("cloudInviteRole").value,duration:$("cloudInviteDuration").value});
}
async function createInviteWith({reusable,label,role:inviteRole,duration}){
 if(!["owner","editor"].includes(role))throw Error("Nur Besitzer und Vize können einladen.");
 label=String(label||"").trim();
 if(label.length>60)throw Error("Die Bezeichnung darf maximal 60 Zeichen haben.");
 const {data,error:err}=await sb.rpc("cwl_create_copyable_invite",{
  p_clan:clanId,p_role:inviteRole,p_reusable:reusable,
  p_duration:reusable?duration:"7d",p_label:reusable?label||null:null
 });
 if(err)throw err;
 inviteLink=inviteUrlForCode(data);accountMessage={kind:"invite",reusable,link:inviteLink};notifyAccount();
 toggle("cloudInviteOutput",true);
 text("cloudInviteOutput",reusable?
  "Gruppenlink erstellt · beliebig viele Beitritte während der eingestellten Gültigkeit. Link jetzt kopieren und teilen.":
  "Einmaliger Einladungslink erstellt · 7 Tage gültig. Link jetzt kopieren.");
 toggle("cloudCopyInvite",true);
 await loadAccessList(clanId);
}
async function joinInvite(){return joinInviteWith({code:pendingInviteCode(),name:$("cloudJoinName").value.trim()})}
async function joinInviteWith({code,name}){
 if(clanId)await ensureSaved();
 code=String(code||"").trim();name=String(name||"").trim();
 if(!isInviteCode(code))throw Error("Bitte einen gültigen Einladungscode eingeben.");
 if(!name||name.length>60)throw Error("Bitte zuerst deinen Ingame-Namen eingeben.");
 const {data,error:err}=await sb.rpc(code.length===24?"cwl_redeem_reusable_invite":"cwl_redeem_named_invite",
  {p_code:code,p_name:name});
 if(err)throw err;
 const current=new URL(location.href);
 current.searchParams.delete("invite");
 history.replaceState(null,"",current.pathname+current.search+current.hash);
 $("cloudJoinCode").value="";
 $("cloudJoinName").value="";
 $("cloudAuthName").value="";
 saveInvite(INVITE_TOKEN_KEY,"");
 saveInvite(INVITE_ALIAS_KEY,"");
 msg("Du bist "+name+" und hast jetzt Zugriff auf den gemeinsamen Planer.");
 storage.toast("✓ Dem Planer beigetreten");
 await listClans(accountEpoch,data);
}
function normalizeTag(t){return String(t||"").trim().toUpperCase()}
const autoRosterChecks=new Map();
const rosterSuccessAt=new Map(); // clan id -> last member list actually received from Clash in this browser
let autoRosterStatusScope=null;
function isAutoRosterEnabled(){
 if(!clanId)return false;
 try{return localStorage.getItem("cwl_auto_roster_"+clanId)!=="off"}catch{return true}
}
function syncAutoRosterSetting(){
 const control=$("settingsAutoRoster"),hint=$("autoRosterStatus"),label=$("resumeAutoRosterLabel");
 const linked=!!(cloud.active&&cloud.hasApiClan?.());
 const allowed=["owner","editor"].includes(role);
 const enabled=isAutoRosterEnabled();
 const scope=linked?JSON.stringify([accountEpoch,clanId,role]):null;
 if(control){control.checked=enabled;control.disabled=!allowed||!linked}
 if(label)label.hidden=!linked||!allowed||enabled;
 if(hint&&scope!==autoRosterStatusScope){
  hint.textContent=!linked?"":!allowed?"Der Abgleich erfolgt durch die Clanführung.":!enabled?
   "Automatischer Abgleich ist auf diesem Gerät deaktiviert.":"Noch kein Abgleich in dieser Sitzung.";
 }
 autoRosterStatusScope=scope;
}
async function maybeAutoRoster(force=false){
 if(!clanId||!user||!cloud.active||!cloud.hasApiClan?.()||manualRosterPending()||!["owner","editor"].includes(role)||!isAutoRosterEnabled()||
    !navigator.onLine||document.hidden||rosterAutoBusy||blocked||changedSerial||saving)return;
 const now=Date.now();
 if(!force&&now-(autoRosterChecks.get(clanId)||0)<900000)return;
 const expectedClan=clanId,expectedEpoch=accountEpoch,expectedRole=role;
 autoRosterChecks.set(expectedClan,now);
 try{await getRoster({automatic:true})}
 catch(e){
  if(clanId===expectedClan&&accountEpoch===expectedEpoch&&role===expectedRole)
   text("autoRosterStatus","Automatischer Abgleich vorübergehend nicht verfügbar. Bitte später erneut prüfen.");
  console.warn("Automatischer Mitgliederabgleich:",e?.message||e)}
}
async function getRoster({automatic=false}={}){
 let stage="Vorbereitung",isCurrentRequest=()=>true,loadingStatus=null,loadingSerial=null;
 try{
 if(!clanId)throw Error("Bitte Clan auswählen");
 const initialClan=clanId,initialProfile=storage.getProfile()?.id||null;
 const initialEpoch=typeof accountEpoch==="undefined"?null:accountEpoch;
 if(automatic&&(role==="viewer"||changedSerial||saving||blocked||rosterAutoBusy||(typeof manualRosterPending==="function"&&manualRosterPending())))return;
 await ensureSaved();
 if(initialClan!==clanId||initialProfile!==(storage.getProfile()?.id||null)||
    initialEpoch!==(typeof accountEpoch==="undefined"?null:accountEpoch))return;
 if(automatic)rosterAutoBusy=true;
 resetRoster();
 const requestContext={
  clanId,profileId:storage.getProfile()?.id||null,
  accountEpoch:typeof accountEpoch==="undefined"?null:accountEpoch,
  revision:typeof revision==="undefined"?null:revision,
  requestSerial:typeof rosterRequestSerial==="undefined"?null:rosterRequestSerial
 };
 isCurrentRequest=()=>requestContext.clanId===clanId&&
  requestContext.profileId===(storage.getProfile()?.id||null)&&
  requestContext.accountEpoch===(typeof accountEpoch==="undefined"?null:accountEpoch)&&
  requestContext.revision===(typeof revision==="undefined"?null:revision)&&
  (requestContext.requestSerial===null||requestContext.requestSerial===rosterRequestSerial)&&
  !blocked&&!changedSerial;
 if(!automatic)toggle("cloudRosterBox",true);
 const status=$("cloudRosterStatus");status.textContent="Clanmitglieder werden verglichen …";status.classList.remove("error");
 loadingSerial=requestContext.requestSerial;loadingStatus=automatic?$("autoRosterStatus"):status;
 if(loadingStatus){loadingStatus.textContent="Mitglieder aus Clash abrufen …";loadingStatus.setAttribute?.("data-cwl-loading","true");}
 if(!automatic)$("cloudRosterBox").scrollIntoView({behavior:"auto",block:"nearest"});
 stage="Clash-Daten abrufen";
 let {data,error:err}=await sb.functions.invoke("coc-clan-members",{body:{clanId:requestContext.clanId}});
 if(!isCurrentRequest())return;
 if(err && (err.name==="FunctionsFetchError" ||
    (err.name==="TypeError" && /type error|failed to fetch|load failed/i.test(err.message||"")))){
   // Read-only fallback for WebKit when the SDK cannot finish reading the
   // response. The server always checks this user's JWT and clan membership.
   const original=err;
   try{
     const {data:auth,error:authError}=await sb.auth.getSession();
     if(authError)throw authError;
     if(!auth?.session?.access_token)
       throw Error("Bitte erneut anmelden und den Clanvergleich wiederholen.");
     const res=await fetch(SUPABASE_URL+"/functions/v1/coc-clan-members",{
       method:"POST",cache:"no-store",
       headers:{
         "Authorization":"Bearer "+auth.session.access_token,
         "apikey":SUPABASE_PUBLISHABLE_KEY,
         "Content-Type":"application/json"
       },
       body:JSON.stringify({clanId})
     });
     const payload=await res.text();
     let json;
     try{json=JSON.parse(payload)}catch{
       throw Error("Die Clash-Antwort konnte nicht gelesen werden (HTTP "+res.status+").");
     }
     data=json;err=res.ok?null:{name:"FunctionsHttpError",message:json?.error||"HTTP "+res.status};
   }catch(fallbackError){
     console.warn("Safari-Clanvergleich: Alternativer Abruf fehlgeschlagen",{
       original:original?.name||"Transportfehler",
       fallback:fallbackError?.name||"Unbekannt"
     });
     throw Error("Die Clanmitglieder konnten nicht geladen werden. Bitte Safari neu öffnen und erneut versuchen. (Verbindung/Antwort)");
   }
 }
 stage="Serverantwort prüfen";
 if(!isCurrentRequest())return;
 if(err){
   let reason=err.message||"unknown_error";
   if(err.context?.json)try{const info=await err.context.json();reason=info?.error||reason}catch{}
   const descriptions={
     not_a_member:"Kein Zugriff auf diesen Clan. Bitte erneut anmelden und den Clan auswählen.",
     missing_server_configuration:"Die API-Verbindung ist noch nicht vollständig eingerichtet.",
     missing_linked_clan_tag:"Dieser Clan hat noch keinen hinterlegten Clan-Tag.",
     upstream_timeout:"Die Clash-API antwortet gerade zu langsam. Bitte erneut versuchen.",
     upstream_unreachable:"Die Clash-API ist derzeit nicht erreichbar.",
     unexpected_response:"Die Clash-API hat unerwartete Daten geliefert."
   };
   if(reason.startsWith("supercell_status_"))reason="Supercell meldet HTTP "+reason.split("_").pop()+". Bitte API-Verbindung prüfen.";
   throw Error(descriptions[reason]||reason+" (API-Anfrage fehlgeschlagen)");
 }
 if(!data?.ok)throw Error(data?.error||"Abruf fehlgeschlagen.");
 if(typeof refreshRosterEmergencyUI==="function"){rosterApiFailed=false;refreshRosterEmergencyUI();}
 text("cloudRosterStatus","Vergleich abgeschlossen. Bitte die Unterschiede prüfen.");
 stage="Mitglieder vergleichen";
 if(!Array.isArray(data.members))throw Error("Die Clan-Mitgliederliste wurde nicht vollständig übertragen.");
 const incoming=data.members.filter(m=>m&&typeof m==="object");
 if(loadingStatus)loadingStatus.textContent=incoming.length+" Spieler empfangen · Vorgaben und Änderungen vergleichen …";
 const rosterMap=new Map(incoming.filter(m=>/^#[0-9A-Z]+$/.test(normalizeTag(m.tag))).map(m=>[normalizeTag(m.tag),m]));
 // Reject empty, malformed or duplicate upstream rosters before any departure decision.
 // A partial API response must never mass-pause valid CWL members.
 if(!incoming.length||incoming.length!==data.members.length||rosterMap.size!==incoming.length)
   throw Error("Clash hat eine unvollständige Mitgliederliste geliefert. Es wurden keine Änderungen übernommen. Bitte erneut prüfen.");
 const existing=storage.getProfile().members;
 const initialImport=existing.length===0;
 const existingMap=new Map(existing.filter(m=>m.playerTag).map(m=>[normalizeTag(m.playerTag),m]));
 const added=[...rosterMap.values()].filter(m=>!existingMap.has(normalizeTag(m.tag)));
 const departed=existing.filter(m=>m.playerTag&&!rosterMap.has(normalizeTag(m.playerTag))&&m.cocSyncState!=="former"&&m.cocSyncState!=="kept");
 // A finished CWL is history, not an active line-up. The planning
 // engine can still calculate seven theoretical days from that old profile,
 // but they must NOT cause ten stale "keep/remove for Day 1–7" prompts.
 // Membership differences remain reviewable without changing played locks.
 // When the comparison is used without an initialized live bridge
 // (e.g. isolated imports/tests), retain the conservative old behavior:
 // never silently drop an active-player warning without phase evidence.
 const lifecycle=typeof live!=="undefined"?live.getLifecycle?.():null;
 const activeCwlPlanning=!lifecycle||lifecycle.mode==="planning";
 const planDays=activeCwlPlanning?storage.getPlannedLineups():[];
 const safeDays=Array.isArray(planDays)?planDays:[];
 const critical=departed.map(m=>({member:m,days:safeDays.filter(d=>Array.isArray(d?.lineup)&&d.lineup.includes(m.id)).map(d=>d.day)}))
   .filter(item=>item.days.length>0);
 const criticalTags=new Set(critical.map(item=>normalizeTag(item.member.playerTag)));
 const normalDeparted=departed.filter(m=>!criticalTags.has(normalizeTag(m.playerTag)));
 const tracked=existing.filter(m=>m.playerTag&&m.cocSyncState!=="former"&&m.cocSyncState!=="kept").length;
 const unusuallyManyDeparted=tracked>=10 && departed.length>=Math.max(5,Math.ceil(tracked*0.4));
 const updated=[...rosterMap.values()].filter(m=>{
   const current=existingMap.get(normalizeTag(m.tag));
   return current&&(["former","kept"].includes(current.cocSyncState)||current.name!==m.name||(m.townHallLevel!=null&&current.townHall!==m.townHallLevel));
 });
 if(!isCurrentRequest())return;
 if(typeof rosterSuccessAt!=="undefined")rosterSuccessAt.set(initialClan,Date.now());
 roster=incoming;rosterDiff={added,departed,updated,normalDeparted,critical,unusuallyManyDeparted,received:incoming.length,initialImport,request:requestContext};
 stage="Unterschiede anzeigen";
 const diff=$("cloudRosterDiff");diff.replaceChildren();
 function group(title,items){
  const head=document.createElement("p");head.textContent=title+" ("+items.length+")";head.style.fontWeight="bold";diff.append(head);
  for(const x of items.slice(0,50)){const line=document.createElement("p");line.textContent="• "+x.name+" "+(x.tag||x.playerTag||"");diff.append(line)}
 }
 group("NEU IM CLAN",added);
 group("NAMEN/RH GEÄNDERT",updated);
 group("NICHT MEHR IM CLAN · OHNE AUFSTELLUNG",normalDeparted);
 const warn=$("cloudDepartedWarnings");warn.replaceChildren();
 if(critical.length){
  const title=document.createElement("strong");
  title.textContent="⚠️ "+critical.length+" Spieler nicht mehr im Clan, aber noch in der CWL-Aufstellung";
  const description=document.createElement("p");
  description.textContent="Diese Spieler stehen in einer laufenden CWL-Aufstellung. Entscheide, ob sie weiterhin eingesetzt werden sollen. Gespielte Tage bleiben erhalten:";
  warn.append(title,description);
  for(const item of critical){
   const label=document.createElement("label");
   label.textContent=item.member.name+" · Tag "+item.days.join(", ");
   const select=document.createElement("select");
   select.className="cloud-missing-choice";select.dataset.playerId=item.member.id;
   select.add(new Option("Bitte auswählen",""));
   select.add(new Option("Weiterhin dabei","keep"));
   select.add(new Option("Aus der CWL-Planung nehmen","remove"));
   label.append(select);warn.append(label);
  }
 }
 toggle("cloudDepartedWarnings",critical.length>0);
 toggle("cloudRosterDiff",true);
 toggle("cloudApplyRoster",role!=="viewer"&&((added.length+updated.length+departed.length)>0||(typeof manualRosterPending==="function"&&manualRosterPending())));
 text("cloudRosterStatus",incoming.length+" Mitglieder geprüft · "+added.length+" neu · "+updated.length+" geändert · "+departed.length+" nicht mehr im Clan"+
   (unusuallyManyDeparted?" · ⚠️ Viele Abgänge – Clanbestand prüfen":
    critical.length?" · ⚠️ Laufende CWL-Aufstellungen prüfen":
    !activeCwlPlanning&&departed.length?" · Beendete CWL bleibt unverändert":""));
 if(automatic){
  if(critical.length||unusuallyManyDeparted){
   toggle("cloudRosterBox",true);
   text("autoRosterStatus",unusuallyManyDeparted?
     (activeCwlPlanning?"Ungewöhnlich viele Austritte erkannt. Bitte den Mitgliederabgleich manuell prüfen.":
       "Nach der CWL haben sich viele Mitglieder verändert. Bitte den Clanbestand prüfen; alte Aufstellungen bleiben erhalten."):
       "Laufende CWL-Aufstellung prüfen: "+critical.length+" Spieler sind nicht mehr im Clan.");
   storage.toast("⚠ Mitgliederabgleich: bitte manuell prüfen");
  }else{
   const changes=added.length+updated.length+normalDeparted.length;
   if(changes)await applyRoster();
   text("autoRosterStatus","Letzter Abgleich: "+new Date().toLocaleTimeString("de-AT",{hour:"2-digit",minute:"2-digit"})+
     (changes?" · "+changes+" Änderungen übernommen":" · aktuell"));
  }
 }
 }catch(err){
   if(!isCurrentRequest())return;
   if(typeof cloud!=="undefined"&&cloud.active&&cloud.hasApiClan?.()&&["Clash-Daten abrufen","Serverantwort prüfen","Mitglieder vergleichen"].includes(stage)){
     rosterApiFailed=true;
     refreshRosterEmergencyUI();
   }
   console.warn("Clanvergleich fehlgeschlagen",{
     stage,name:err?.name||"Fehler",message:String(err?.message||err).slice(0,200)
   });
   if(err instanceof TypeError || /^(type error|load failed)$/i.test(String(err?.message||"")))
     throw Error("Der Mitgliedervergleich konnte bei „"+stage+"“ nicht abgeschlossen werden. Bitte Seite neu laden und erneut versuchen.");
   throw err;
 }finally{
  if(loadingStatus&&(loadingSerial===null||loadingSerial===rosterRequestSerial))loadingStatus.removeAttribute?.("data-cwl-loading");
  if(automatic)rosterAutoBusy=false
 }
}
// Keep the last valid planning state with the player (identified by stable Clash tag).
// Cloud JSON/Realtime/backups already persist unknown member fields; no DB migration.
function rosterPlanningState(m){
 return {
  participating:!!m.participating,fixed:!!m.fixed,
  priority:Math.max(0,Math.min(5,Number(m.priority)||0)),
  rotationWeight:["preferred","balanced","less"].includes(m.rotationWeight)?m.rotationWeight:null,
  targetDays:Number.isInteger(Number(m.targetDays))&&Number(m.targetDays)>0?Number(m.targetDays):null,
  statuses:Array.from({length:7},(_,d)=>["auto","must","out"].includes(m.statuses?.[d])?m.statuses[d]:"auto"),
  note:typeof m.note==="string"?m.note:""
 };
}
function rememberRosterDeparture(m){
 const tag=normalizeTag(m.playerTag);
 if(!tag||m.cocBeforeDeparture?.tag===tag)return;
 const before=rosterPlanningState(m);
 m.cocBeforeDeparture={tag,before,automatic:{...before,statuses:[...before.statuses],participating:false},edited:{}};
}
function restoreRosterReturn(m){
 const snapshot=m.cocBeforeDeparture;
 if(!snapshot)return;
 delete m.cocBeforeDeparture;
 if(!snapshot.before||!snapshot.automatic||snapshot.tag!==normalizeTag(m.playerTag)||m.cocSyncState==="kept")return;
 // Imported/old backups can contain incomplete fields. Only restore normalized plan fields.
 const before=rosterPlanningState(snapshot.before),automatic=rosterPlanningState(snapshot.automatic);
 const now=rosterPlanningState(m);
 const edited=snapshot.edited||{};
 for(const field of ["participating","fixed","priority","rotationWeight","targetDays","note"]){
   if(edited[field]||!Object.prototype.hasOwnProperty.call(snapshot.automatic,field))continue;
   if(now[field]===automatic[field])m[field]=before[field];
 }
 const oldDays=before.statuses,autoDays=automatic.statuses;
 if(Array.isArray(oldDays)&&Array.isArray(autoDays)){
   m.statuses=now.statuses.map((value,d)=>
     !edited["statuses."+d]&&value===autoDays[d]?oldDays[d]:value);
 }
}
async function applyRoster(){
 if(!roster||!rosterDiff||!["owner","editor"].includes(role))return;
 const request=rosterDiff.request;
 const isValidContext=()=>!request||(
  request.clanId===clanId&&
  request.profileId===(storage.getProfile()?.id||null)&&
  request.accountEpoch===(typeof accountEpoch==="undefined"?null:accountEpoch)&&
  request.revision===(typeof revision==="undefined"?null:revision)&&
  (request.requestSerial===null||request.requestSerial===rosterRequestSerial)&&
  !blocked&&!changedSerial
 );
 const requireCurrentContext=()=>{
  if(!isValidContext())throw Error("Der gemeinsame Clanplan hat sich seit dem Vergleich geändert. Bitte Mitglieder erneut abgleichen.");
 };
 requireCurrentContext();
 await ensureSaved();
 requireCurrentContext();
 const currentRoster=roster;
 // The decisions live in the page's own box or, when the shell hosts the comparison, in the shell's box (element override).
 const shellBox=typeof elementOverrides!=="undefined"?elementOverrides.get("cloudDepartedWarnings"):null;
 const choices=shellBox?shellBox.querySelectorAll(".cloud-missing-choice"):document.querySelectorAll("#cloudDepartedWarnings .cloud-missing-choice");
 const decisions=new Map([...choices].map(select=>[select.dataset.playerId,select.value]));
 if(rosterDiff.critical.some(item=>!["keep","remove"].includes(decisions.get(item.member.id))))
  throw Error("Bitte für alle Spieler in einer Aufstellung entscheiden, bevor du den Abgleich übernimmst.");
 if(rosterDiff.unusuallyManyDeparted){
  const ok=await storage.confirmAction(
   "Clash meldet ungewöhnlich viele Austritte ("+rosterDiff.departed.length+"). Bitte kontrolliere die Liste. Wirklich auf dieser Grundlage abgleichen?",
   {title:"Viele Austritte bestätigen",confirmText:"Trotzdem übernehmen",danger:true});
  if(!ok)return;
 }
 const protectedIds=new Set(rosterDiff.critical.map(item=>item.member.id));
 const p=storage.getProfile(),members=p.members;
 if(p.cocManualEmergency?.pending){
  const ok=await storage.confirmAction(
   "Die Clash-Daten werden jetzt wieder übernommen. Manuelle Korrekturen an Namen/Rathaus können überschrieben werden. Willst du den geprüften API-Abgleich anwenden?",
   {title:"Zur automatischen Clanliste zurückkehren",confirmText:"API-Daten übernehmen"});
  if(!ok)return;
 }
 const map=new Map(members.filter(m=>m.playerTag).map(m=>[normalizeTag(m.playerTag),m]));
 requireCurrentContext();
 const remoteTags=new Set();
 for(const [i,r] of currentRoster.entries()){
  const tag=normalizeTag(r.tag);if(!tag)continue;remoteTags.add(tag);
  let m=map.get(tag);
  if(!m){
    m=storage.newMember(r.name);
    m.playerTag=tag;m.participating=false;m.fixed=false;m.priority=0;
    if(!rosterDiff.initialImport)m.cocSyncState="new"; // no NEW badges on first complete import
    members.push(m);map.set(tag,m);
  } else if(m.cocSyncState==="former"||m.cocSyncState==="kept") {
    restoreRosterReturn(m); // recover the pre-departure state unless explicitly edited
    delete m.cocSyncState; // rejoined the clan
  }
  m.name=r.name;
  m.cocOrder=i;
  if(Number.isInteger(r.townHallLevel)&&r.townHallLevel>=3&&r.townHallLevel<=20)m.townHall=r.townHallLevel;
 }
 for(const m of members){
  if(!m.playerTag||remoteTags.has(normalizeTag(m.playerTag)))continue;
  if(protectedIds.has(m.id)){
    if(decisions.get(m.id)==="keep"){
      delete m.cocBeforeDeparture; // explicit keep is a new decision, not a temporary auto-pause
      m.participating=true;
      m.cocSyncState="kept"; // expressly retain a missing member's eligibility
    }else if(decisions.get(m.id)==="remove"){
      rememberRosterDeparture(m);
      m.participating=false; // exclude from every unplayed day on the next calculation
      m.cocSyncState="former"; // preserve player details and already locked lineups
    }
    continue;
  }
  if(m.cocSyncState==="kept"||m.cocSyncState==="former")continue; // preserve deliberate changes during absence
  rememberRosterDeparture(m);
  m.cocSyncState="former";
  m.participating=false; // no planned lineups reference this person
 }
 if(p.cocManualEmergency?.pending)delete p.cocManualEmergency;
 rosterApiFailed=false;
 storage.rerender();
 await ensureSaved();
 if(typeof refreshRosterEmergencyUI==="function")refreshRosterEmergencyUI();
 msg("Mitgliederliste übernommen ✓");resetRoster();toggle("cloudRosterBox",false);
}
// Classify stored evidence, not guessed causes. Unknown fields, truncated
// member diffs and unrecorded legacy changes remain accessible.
function classifyAuditEvent(event){
 const d=event?.details;
 if(event?.event_type==="profile_created")return "planning";
 if(event?.event_type!=="profile_updated"||!d||typeof d!=="object"||Array.isArray(d))return "other";
 if(d.plan_geaendert===true||d.day_goals_geaendert===true)return "planning";
 const fields=Array.isArray(d.spieleraenderungen)?d.spieleraenderungen:[];
 const planFields=new Set(["hinzugefuegt","entfernt","fixed","participating","priority","targetDays","statuses","firstDay","outFromDay","rotationWeight","townHall","threeStar"]);
 if(fields.some(p=>Object.keys(p?.felder||{}).some(k=>planFields.has(k))))return "planning";
 if(Object.keys(d.config_differenzen||{}).some(k=>k==="slots"||k==="days"))return "planning";
 // Do not infer "only technical" from incomplete/truncated audit payloads.
 const sections=Array.isArray(d.bereiche)?d.bereiche:[];
 if(sections.length&&sections.every(x=>x==="updatedAt"||x==="cwlLive")&&
   !fields.length&&!Object.keys(d.config_differenzen||{}).length&&!d.weitere_spieler&&
   !d.config_geaendert&&!d.archiv_geaendert)return "technical";
 return "other";
}
// Separate, server-confirmed review metadata. A current lock is a snapshot,
// not a historical log of every lock/unlock. Never load proposed profile JSON.
function reviewAuditEntries(state,suggestions){
 const entries=[];
 const dateOk=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
 const seasonOk=v=>typeof v==="string"&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
 if(state?.locked===true&&state.cycle_id&&dateOk(state.locked_at)){
  entries.push({auditKey:"lock:"+state.cycle_id+":"+state.locked_at,actor_id:state.locked_by||null,created_at:state.locked_at,
   reviewLines:["Plan freigegeben",seasonOk(state.season)?"Saison "+state.season:"Saison nicht belegt","Letzte gespeicherte Freigabe; frühere Sperrwechsel sind hier nicht vollständig erfasst."]});
 }
 const decisions={accepted:"Vorschlag übernommen",rejected:"Vorschlag abgelehnt",withdrawn:"Vorschlag zurückgezogen",stale:"Vorschlag nicht mehr aktuell"};
 const seen=new Set();
 for(const s of Array.isArray(suggestions)?suggestions:[]){
  if(!s?.id||seen.has(s.id)||!dateOk(s.submitted_at))continue;
  seen.add(s.id);
  const sameCycle=!!state?.cycle_id&&s.cycle_id===state.cycle_id;
  const context=sameCycle&&seasonOk(state.season)?"Saison "+state.season:"Früherer oder nicht zugeordneter Planungszyklus";
  entries.push({auditKey:"proposal:"+s.id+":submitted",actor_id:s.author_id||null,created_at:s.submitted_at,
   reviewLines:["Vize-Vorschlag eingereicht",context,"Ein Vorschlag ist noch keine Änderung am gemeinsamen Plan."]});
  if(Object.prototype.hasOwnProperty.call(decisions,s.status)&&dateOk(s.decided_at)&&Date.parse(s.decided_at)>=Date.parse(s.submitted_at)){
   entries.push({auditKey:"proposal:"+s.id+":decision",actor_id:s.decided_by||null,created_at:s.decided_at,
    reviewLines:[decisions[s.status],context,s.status==="accepted"?"Die gespeicherten Planänderungen stehen separat im Verlauf.":"Keine Übernahme dieses Vorschlags in den gemeinsamen Plan."]});
  }
 }
 return entries;
}
// One read model for the audit history: the account page and the app shell render the same entries.
function auditModel(rows,people,actorId,review={entries:[]}){
 const all=[...rows,...(review.entries||[])];
 const aliases=new Map(people.map(x=>[x.user_id,x.display_name||"Clanmitglied"]));
 const planning=[],other=[];
 for(const e of all){
  const lines=e.reviewLines||describeRemoteEvent(e),kind=e.reviewLines?"planning":classifyAuditEvent(e);
  // Real server event ID, not revision (multiple records may share a revision).
  const key=e.auditKey||(e.id!=null?"event:"+String(e.id):null);
  const name=e.actor_id===actorId?"Du":e.actor_id?aliases.get(e.actor_id)||"Ehemaliges Clanmitglied":"System / nicht zugeordnet";
  const date=new Date(e.created_at);
  const item={key,time:Date.parse(e.created_at)||0,
   who:name+" · "+(Number.isFinite(date.getTime())?date.toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"}):"Zeitpunkt unbekannt"),
   preview:lines[0]+(lines.length>1?" · +"+(lines.length-1)+" weitere":""),lines};
  (kind==="planning"?planning:other).push(item);
 }
 planning.sort((a,b)=>b.time-a.time);
 return{empty:!all.length&&!review.unavailable,planning,other,unavailable:!!review.unavailable};
}
function renderAuditRows(root,rows,people,actorId,scope,review={entries:[]}){
 const sameScope=root.dataset.auditScope===scope;
 const opened=new Set(sameScope?[...root.querySelectorAll("details[data-audit-key][open]")].map(x=>x.dataset.auditKey):[]);
 root.dataset.auditScope=scope;
 root.replaceChildren();
 const model=auditModel(rows,people,actorId,review);
 if(model.empty){root.textContent="Noch keine gemeinsamen Änderungen.";return model}
 const build=e=>{
  const item=document.createElement("details");item.className="cloud-actor cloud-audit-item";
  if(e.key){item.dataset.auditKey=e.key;item.open=opened.has(e.key)}
  item.dataset.auditTime=String(e.time);
  const summary=document.createElement("summary");
  const who=document.createElement("strong");who.textContent=e.who;
  const preview=document.createElement("span");preview.textContent=e.preview;
  summary.append(who,preview);item.append(summary);
  const details=document.createElement("ul");details.className="cloud-audit-changes";
  for(const change of e.lines){const line=document.createElement("li");line.textContent=change;details.append(line)}
  item.append(details);return item;
 };
 if(model.planning.length)root.append(...model.planning.map(build));
 else{
  const note=document.createElement("p");note.className="statusline";note.textContent="In den zuletzt geladenen Einträgen sind keine konkreten Planänderungen belegt.";root.append(note);
 }
 if(model.other.length){
  const group=document.createElement("details");group.className="cloud-audit-other";group.dataset.auditKey="other";
  group.open=opened.has("other");
  const summary=document.createElement("summary");summary.textContent="Weitere Aktivitäten ("+model.other.length+")";
  group.append(summary,...model.other.map(build));root.append(group);
 }
 if(model.unavailable){
  const note=document.createElement("p");note.className="statusline";note.textContent="Freigaben oder Vorschlagsverlauf konnten nicht vollständig geladen werden.";root.append(note);
 }
 return model;
}
let auditRequestSerial=0;
async function audit(){
 if(!clanId||!user)return;
 const expected=clanId,expectedEpoch=accountEpoch,expectedActor=user.id,expectedRole=role,request=++auditRequestSerial;
 const notificationRequest=notificationContext();
 const mayReadSuggestions=["owner","editor"].includes(expectedRole);
 // Preserve existing viewer boundary; optional review queries must never
 // prevent the profile history or initial clan load from rendering.
 const optional=async run=>{try{return await run()}catch(error){return {data:null,error}}};
 const [{data:rows,error:err},{data:people,error:e2},stateResult,suggestionResult]=await Promise.all([
  sb.from("cwl_change_events").select("id,actor_id,event_type,details,revision,created_at")
   .eq("clan_id",expected).order("id",{ascending:false}).limit(150),
  sb.from("cwl_clan_memberships").select("user_id,display_name,role").eq("clan_id",expected),
  optional(()=>sb.from("cwl_plan_review_state").select("cycle_id,season,locked,locked_by,locked_at").eq("clan_id",expected).maybeSingle()),
  mayReadSuggestions?optional(()=>sb.from("cwl_plan_suggestions").select("id,cycle_id,author_id,status,submitted_at,decided_at,decided_by").eq("clan_id",expected).order("submitted_at",{ascending:false}).limit(40)):Promise.resolve({data:[],error:null})
 ]);
 if(expected!==clanId||expectedEpoch!==accountEpoch||expectedActor!==user?.id||expectedRole!==role||request!==auditRequestSerial)return;
 if(err||e2){if(notificationRequest?.epoch===notificationEpoch){notificationReviewStamp=null;notifications.reset()}throw err||e2}
 const entries=reviewAuditEntries(stateResult.error?null:stateResult.data,suggestionResult.error?[]:suggestionResult.data);
 accountAudit=renderAuditRows($("cloudAudit"),rows||[],people||[],expectedActor,JSON.stringify([expectedEpoch,expected,expectedActor,expectedRole]),
  {entries,unavailable:!!(stateResult.error||suggestionResult.error)});notifyAccount();
 if(notificationRequest?.epoch===notificationEpoch&&notificationReady){
  const complete=!stateResult.error&&!suggestionResult.error;
  const currentSuggestions=(suggestionResult.data||[]).filter(s=>s.cycle_id===stateResult.data?.cycle_id);
  notificationReviewStamp=complete?notificationReviewSignature(stateResult.data,currentSuggestions):null;
  notifications.accept({scope:notificationRequest,epoch:notificationRequest.epoch,events:rows||[],people:people||[],review:stateResult.data?.season===currentSeason()?stateResult.data:null,suggestions:currentSuggestions,complete,limited:(rows||[]).length>=150||(suggestionResult.data||[]).length>=40});
 }
}
function stopPresence(){
 if(presenceTimer!==null){clearInterval(presenceTimer);presenceTimer=null;}
 accountPresence="";text("cloudActiveMembers","");
}
async function refreshPresence(expected=clanId){
 if(!user||!expected||expected!==clanId)return;
 const expectedEpoch=accountEpoch,expectedActor=user.id;
 const since=new Date(Date.now()-120000).toISOString();
 const [{data:recent,error:presenceError},{data:people,error:membersError}]=await Promise.all([
  sb.from("cwl_clan_presence").select("user_id,seen_at").eq("clan_id",expected).gte("seen_at",since),
  sb.from("cwl_clan_memberships").select("user_id,display_name,role").eq("clan_id",expected)
 ]);
 if(presenceError)throw presenceError;if(membersError)throw membersError;
 if(expected!==clanId||expectedEpoch!==accountEpoch||expectedActor!==user?.id)return;
 const names=new Map((people||[]).map(x=>[x.user_id,x.display_name||({owner:"Besitzer",editor:"Vize",viewer:"Beobachter"}[x.role]||"Clanmitglied")]));
 const others=(recent||[]).filter(x=>x.user_id!==user.id);
 const count=(recent||[]).length;
 accountPresence=count?
  (others.length?"● Du und "+others.length+" weitere Person"+(others.length===1?"":"en")+" gerade im Planer · "+
    others.map(x=>names.get(x.user_id)||"Anderes Teammitglied").join(", "):
    "● Du bist gerade im Planer · sonst niemand online"):
    "○ Online-Status wird geprüft";
 text("cloudActiveMembers",accountPresence);notifyAccount();
}
async function heartbeat(expected=clanId){
 if(!user||!expected||expected!==clanId||document.hidden)return;
 const {error:err}=await sb.rpc("cwl_touch_presence",{p_clan:expected});
 if(err)throw err;
 await refreshPresence(expected);
 await loadAccessList(expected).catch(console.warn);
}
async function startPresence(){
 stopPresence();
 if(!clanId||!user)return;
 const current=clanId;
 await heartbeat(current).catch(console.warn);
 presenceTimer=setInterval(()=>{
  if(clanId===current)heartbeat(current).catch(console.warn);
 },45000);
}
function editingDialog(){
 if(document.querySelector(".modal.open,.inline-action-panel.open"))return true;
 const active=document.activeElement;
 // A completed mode selection retains DOM focus; it is not an unsaved draft.
 if(["strategicPilotMode","planMetricSelect","memberSearch","memberFilter","memberSort","memberMetricSelect","summarySearch","summaryFilter"].includes(active?.id))return false;
 return Boolean(active?.matches("input:not([readonly]),textarea,select,[contenteditable='true']")&&
  active.closest("#view-members,#view-plan,#view-summary"));
}
async function refreshCloud(){
 hideChangeToast();
 if(!clanId){msg("Noch kein Clan ausgewählt.");return}
 if(editingDialog()){msg("Bitte zuerst die offene Bearbeitung schließen, dann aktualisieren.",true);return}
 const prior=revision;
 const loaded=await loadCloudProfile();
 if(!loaded){msg("Aktualisierung abgebrochen, deine Änderungen bleiben bestehen.");return}
 remotePending=false;lastNotifiedRevision=Math.max(lastNotifiedRevision,Number(revision||0));
 await Promise.all([audit(),refreshPresence(),loadAccessList(clanId)]);
 const stamp=new Date().toLocaleTimeString("de-AT",{hour:"2-digit",minute:"2-digit"});
 const message=prior===revision?"✓ Alles aktuell · keine neuen Änderungen · "+stamp:
  "✓ Neueste Änderungen übernommen · "+stamp;
 text("cloudSyncFeedback",message);
 msg(message);
}
async function leaveSharedClan(){
 if(!clanId||role==="owner")throw Error("Nur Vize oder Beobachter können den Clan verlassen.");
 const name=clans.find(c=>c.id===clanId)?.name||"diesen Clan";
 if(!await storage.confirmAction("Möchtest du "+name+" verlassen? Der Clan und seine Daten bleiben für die anderen erhalten.",{title:"Clan verlassen",confirmText:"Clan verlassen",danger:true}))return;
 await ensureSaved();
 const id=clanId;
 const {error:err}=await sb.from("cwl_clan_memberships").delete().eq("clan_id",id).eq("user_id",user.id);
 if(err)throw err;
 await listClans(accountEpoch);
 msg("Du hast den gemeinsamen Clan verlassen.");
}
async function deleteOwnedClan(){
 if(!clanId||role!=="owner")throw Error("Nur der Besitzer darf seinen eigenen Clan löschen.");
 const name=clans.find(c=>c.id===clanId)?.name;
 if(!name)return;
 const answer=await storage.askAction({
  title:"Cloud-Clan löschen",
  message:"Alle gemeinsamen Profile, Zugänge, Einladungen und der Änderungsverlauf von „"+name+"“ gehen dauerhaft verloren. Zur Bestätigung den Clannamen genau eingeben.",
  inputLabel:"Clanname",inputValue:"",
  buttons:[{value:"confirm",text:"Weiter",primary:true},{value:"cancel",text:"Abbrechen"}]
 });
 if(answer.value!=="confirm")return;
 const typed=answer.input;
 if(typed!==name){if(typed!==null)msg("Löschen abgebrochen – Clanname stimmt nicht überein.");return}
 if(!await storage.confirmAction("Den gesamten gemeinsamen Clan „"+name+"“ und alle zugehörigen Daten endgültig löschen? Vorher ein JSON-Backup erstellen.",{title:"Clan endgültig löschen",confirmText:"Clan löschen",danger:true}))return;
 await ensureSaved();
 const id=clanId;
 const {error:err}=await sb.from("cwl_clans").delete().eq("id",id);
 if(err)throw err;
 await listClans(accountEpoch);
 msg("Eigener Cloud-Clan gelöscht. Andere Clans sind unverändert.");
}

async function logout(){
 // Sign-out must remain possible with an expired desktop session. Never
 // silently discard unsaved Cloud edits in order to clear local auth.
 try{
  await ensureSaved();
 }catch(err){
  if(changedSerial||blocked||saving){
   try{storage.saveJson()}catch(backupError){
    throw Error("Abmelden pausiert: Änderungen sind nicht gespeichert und das JSON-Backup konnte nicht erstellt werden.");
   }
   if(!await storage.confirmAction(
    "Änderungen sind noch nicht sicher in der Cloud gespeichert. Ein JSON-Backup wurde heruntergeladen. Trotzdem auf diesem Gerät abmelden?",
    {title:"Mit offenen Änderungen abmelden?",confirmText:"Abmelden",danger:true}
   ))return;
  }else{
   console.warn("Abmeldung ohne offene Änderungen:",err);
  }
 }
 const {error:err}=await sb.auth.signOut({scope:"local"});
 // Supabase can have cleared an expired token already. This is not a reason to
 // strand the user on a stale Cloud screen with no working log-out button.
 if(err&&!/auth.?session.?missing|session missing|no session/i.test(String(err.message||err)))
  throw err;
 await useSession(null);
 clearPasswordFields();
 close();
}
async function exportCloud(){if(!clanId)throw Error("Kein Cloud-Clan ausgewählt.");
 await ensureSaved();storage.saveJson();
}
async function importCloud(input=$("cloudImportFile")){
 if(!clanId||role==="viewer")throw Error("Kein Bearbeitungszugriff.");
 if(role==="editor"&&planIsLocked())throw Error("Plan freigegeben: Bitte einzelne Änderungen als Vorschlag einreichen.");
 const expected={clanId,epoch:accountEpoch,actor:user?.id,role,revision};
 const stable=()=>cloud.active&&clanId===expected.clanId&&accountEpoch===expected.epoch&&user?.id===expected.actor&&role===expected.role&&revision===expected.revision&&!(role==="editor"&&planIsLocked());
 const requireContext=()=>{if(!stable())throw Error("Clan, Berechtigung oder Planstand geändert. Bitte Datei erneut auswählen.")};
 const f=input?.files?.[0];if(!f)throw Error("Bitte eine JSON-Backup-Datei auswählen.");
 const b=JSON.parse(await f.text());requireContext();if(Number(b.dataVersion)!==9)throw Error("Nur Datenformat 9 ist unterstützt.");
 const p=b.kind==="cwl-profile"?b.profile:b.kind==="cwl-app-backup"?(b.app?.profiles?.find(x=>x.id===b.app?.activeProfileId)||b.app?.profiles?.[0]):null;
 if(!p||!Array.isArray(p.members)||!Array.isArray(p.locks)||!Array.isArray(p.archives))throw Error("Kein gültiges CWL-Profil in dieser Datei.");
 await ensureSaved();requireContext();
 if(!await storage.confirmAction("Dieses Backup ersetzt den aktuellen gemeinsamen Clanplan für alle Mitglieder.",{title:"Gemeinsamen Plan ersetzen?",confirmText:"Plan ersetzen",danger:true}))return false;
 requireContext();
 if(changedSerial||saving||blocked)throw Error("Es sind neue Änderungen offen. Bitte zuerst speichern und erneut prüfen.");
 hydrating=true;
 try{storage.switchToCloud(p)}finally{hydrating=false}
 cloud.onLocalChange();
 await writeCloud();
 await ensureSaved();
 if(clanId===expected.clanId&&accountEpoch===expected.epoch){input.value="";if(input===$("cloudImportFile"))close();return true}
 return false;
}
function bind(id,event,handler){$(id).addEventListener(event,async(e)=>{try{e.preventDefault();await handler(e)}catch(err){error(err)}})}
bind("planReviewToggle","click",togglePlanLock);
bind("planSubmitSuggestion","click",submitPlanSuggestion);
bind("membersSubmitSuggestion","click",submitPlanSuggestion);
// One permanent home for the existing approval controls. Closing the member
// disclosure never moves nodes back to the war or planning workspace.
function restorePlanReviewToPlan(){
 const host=$("membersReviewManageHost"),details=$("planReviewDisclosure");
 if(host)host.hidden=true;
 if(details)details.open=false;
 renderMembersReview();
}
function openPlanReviewInMembers(){
 const panel=$("planReviewPanel"),host=$("membersReviewManageHost"),details=$("planReviewDisclosure");
 const ownSuggestions=role==="editor"&&planSuggestions.some(x=>x.author_id===user?.id&&x.cycle_id===planReview?.cycle_id);
 if(!panel||!host||!details||!cloud.active||!(role==="owner"||ownSuggestions)||isConfirmedReviewPause())return;
 // The initial button is also the dismiss control: no orphan Schließen
 // button, duplicated heading, extra border or scroll jump.
 if(!host.hidden){restorePlanReviewToPlan();return}
 host.hidden=false;details.open=true;
 renderMembersReview();
}
bind("membersReviewOpenPlan","click",openPlanReviewInMembers);
document.addEventListener("click",event=>{
 if(event.target.closest?.(".navbtn[data-view]"))restorePlanReviewToPlan();
},true);
bind("planRefreshSuggestions","click",()=>loadPlanReview());
$("planReviewSuggestions").addEventListener("click",event=>{
 const button=event.target.closest("[data-plan-action][data-suggestion-id]");
 if(!button)return;
 button.disabled=true;
 decidePlanSuggestion(button.dataset.suggestionId,button.dataset.planAction)
   .catch(error).finally(()=>{button.disabled=false});
});
bind("cloudOpen","click",async()=>{open();if(clanId)await loadAccessList(clanId)});bind("cloudClose","click",close);
bind("cloudLogin","click",()=>sign("login"));bind("cloudSignup","click",()=>sign("signup"));
bind("cloudForgotPassword","click",showForgotPassword);
bind("cloudSendReset","click",sendPasswordReset);
bind("cloudBackToLogin","click",backToLogin);
bind("cloudChangePassword","click",completeRecovery);
bind("cloudLogout","click",logout);
const accountQuickMenu=$("accountQuickMenu"),accountQuickButton=$("accountQuickButton");
function closeAccountQuickMenu(){accountQuickMenu.hidden=true;accountQuickButton.setAttribute("aria-expanded","false")}
bind("accountQuickButton","click",()=>{
 const open=accountQuickMenu.hidden;
 accountQuickMenu.hidden=!open;
 accountQuickButton.setAttribute("aria-expanded",String(open));
});
bind("accountQuickManage","click",()=>{closeAccountQuickMenu();open()});
bind("accountQuickLogout","click",async()=>{closeAccountQuickMenu();await logout()});
document.addEventListener("pointerdown",e=>{
 if(!accountQuickMenu.hidden&&!accountQuickMenu.contains(e.target)&&
  !accountQuickButton.contains(e.target))closeAccountQuickMenu();
});
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&!accountQuickMenu.hidden)closeAccountQuickMenu();
});
// Serialize deliberate switches and fail closed when any loading step fails.
// A failed switch must not reveal a previous tenant's profile under the new label.
let clanSelectionBusy=false;
bind("cloudClanSelect","change",()=>switchClan($("cloudClanSelect").value));
async function switchClan(requested){
 const select=$("cloudClanSelect");
 if(clanSelectionBusy){select.value=clanId||"";return}
 const previous=clanId;
 if(requested&&!clans.some(c=>c.id===requested))throw Error("Dieser Clan ist nicht verfügbar.");
 if(requested===previous)return;
 select.value=requested;
 clanSelectionBusy=true;select.disabled=true;
 let loadingStarted=false;
 try{
  await ensureSaved();
  loadingStarted=true;
  await chooseClan();
 }catch(e){
  if(loadingStarted&&previous&&requested&&requested!==previous){
   window.CWLStartup?.fail?.("Clanwechsel nicht abgeschlossen. Bitte erneut laden.");
  }else{
   select.value=previous||"";
  }
  throw e;
 }finally{
  clanSelectionBusy=false;select.disabled=false;
 }
}
bind("cloudReload","click",refreshCloud);
bind("cloudChangeDismiss","click",hideChangeToast);
bind("cloudChangeDetails","click",showRemoteChangeDetails);
bind("cloudChangeReload","click",refreshCloud);
bind("saveBadge","click",()=>{
 if(!blocked&&!remotePending)return;
 showChangeToast("Ein neuer Cloud-Stand liegt vor. Prüfe die betroffenen Änderungen, bevor du neu lädst.",true);
 showRemoteChangeDetails().catch(error);
});
bind("cloudLeaveBtn","click",leaveSharedClan);
bind("cloudDeleteBtn","click",deleteOwnedClan);
bind("cloudCreateClan","click",createClan);bind("cloudSaveAlias","click",saveAlias);

bind("cloudJoin","click",joinInvite);bind("cloudMakeInvite","click",createInvite);
bind("inviteWelcomeClose","click",()=>closeInviteDialog(true));
bind("inviteWelcomeJoin","click",confirmInviteJoin);
function selectInviteAuth(mode){
 inviteAuthMode=mode;
 toggle("inviteWelcomeAuthChoices",false);toggle("inviteWelcomeAuthForm",true);
 text("inviteWelcomeAuthTitle",mode==="signup"?"Konto erstellen":"Anmelden");
 text("inviteWelcomeAuthSubmit",mode==="signup"?"Konto erstellen":"Anmelden");
 $("inviteWelcomePassword").setAttribute("autocomplete",mode==="signup"?"new-password":"current-password");
 $("inviteWelcomeEmail").focus({preventScroll:true});
}
bind("inviteWelcomeLoginChoice","click",()=>selectInviteAuth("login"));
bind("inviteWelcomeSignupChoice","click",()=>selectInviteAuth("signup"));
bind("inviteWelcomeAuthBack","click",()=>{
 toggle("inviteWelcomeAuthChoices",true);toggle("inviteWelcomeAuthForm",false);inviteFeedback("");
});
bind("inviteWelcomeAuthSubmit","click",submitInviteAuth);
$("inviteWelcomeName").addEventListener("input",()=>{
 const value=$("inviteWelcomeName").value.trim();
 $("cloudJoinName").value=value;
 saveInvite(INVITE_ALIAS_KEY,value);
});
$("inviteWelcome").addEventListener("click",e=>{
 if(e.target===$("inviteWelcome"))closeInviteDialog(true);
});
$("inviteWelcome").addEventListener("keydown",e=>{
 if(e.key==="Escape"){e.stopPropagation();closeInviteDialog(true)}
 if(e.key==="Enter"&&e.target.matches("#inviteWelcomeEmail,#inviteWelcomePassword")){
  e.preventDefault();submitInviteAuth().catch(err=>inviteFeedback(err?.message||String(err),true));
 }
});
function toggleInviteKind(){
 const box=$("cloudInviteReusableOptions");
 if(box)box.hidden=$("cloudInviteKind").value!=="reusable";
}
$("cloudInviteKind").addEventListener("change",toggleInviteKind);
toggleInviteKind();
bind("cloudCopyInvite","click",async()=>{
 if(!inviteLink)throw Error("Bitte zuerst eine Einladung erstellen.");
 await navigator.clipboard.writeText(inviteLink);
 storage.toast("✓ Einladungslink kopiert");
 
});
async function safeRosterRefresh(){
 try{await getRoster()}catch(err){
  const status=$("cloudRosterStatus");
  if(status){
   status.textContent=err instanceof TypeError?
     "Die Mitglieder konnten nicht geladen werden. Bitte die Seite neu laden und erneut versuchen.":
     (err?.message||"Die Mitglieder konnten nicht abgerufen werden. Bitte erneut versuchen.");
   status.classList.add("error");
  }
  throw err;
 }
}
bind("cloudFetchRoster","click",safeRosterRefresh);bind("cloudApplyRoster","click",applyRoster);
bind("cloudMembersSyncBtn","click",safeRosterRefresh);
bind("cloudEmergencyEnable","click",enableRosterEmergency);
function onAutoRosterChange(ev){
 // This control only resumes a legacy opt-out. No silent preference migration,
 // and no UI action can grant an observer permission to write roster changes.
 if(!clanId||!cloud.active||!cloud.hasApiClan?.()||!["owner","editor"].includes(role)||!ev.target.checked){
  syncAutoRosterSetting();return;
 }
 try{localStorage.setItem("cwl_auto_roster_"+clanId,"on")}catch{}
 syncAutoRosterSetting();
 if(!isAutoRosterEnabled()){text("autoRosterStatus","Einstellung konnte nicht gespeichert werden. Bitte erneut versuchen.");return}
 text("autoRosterStatus","Automatischer Abgleich wieder aktiviert.");
 autoRosterChecks.delete(clanId);maybeAutoRoster(true).catch(console.warn);
}
document.getElementById("settingsAutoRoster").addEventListener("change",onAutoRosterChange);
bind("cloudManualOne","click",()=>{ $("addMemberBtn").click(); });
bind("cloudManualMany","click",()=>{ $("multiAddBtn").click(); });
bind("cloudManualFile","click",()=>{ $("membersFile").click(); });
// Guest/manual controls are owned by the inline planner, independent of Cloud/Auth initialization.

$("memberList").addEventListener("click",event=>{
  if(!cloud.active||role==="viewer")return;
  const row=event.target.closest(".member[data-id]");if(!row)return;
  const member=storage.getProfile().members.find(m=>m.id===row.dataset.id);
  if(!member||member.cocSyncState!=="new")return;
  delete member.cocSyncState; row.classList.remove("member-new");
  row.querySelector(".cloud-roster-flag")?.remove();
  cloud.onLocalChange();
});
bind("cloudLoadSnapshots","click",()=>backups.list());
bind("cloudSnapshotSelect","change",()=>backups.buttons());
bind("cloudDownloadSnapshot","click",()=>backups.download());
bind("cloudRestoreSnapshot","click",()=>backups.restore());
bind("cloudExportProfile","click",()=>exportCloud());bind("cloudImportProfile","click",()=>importCloud());
// Only an intentional tap on the backdrop closes this dialog. A text selection
// started inside the panel must NEVER dismiss the window when released outside.
let cloudBackdropStart=null;
$("cloudOverlay").addEventListener("pointerdown",e=>{
  cloudBackdropStart=e.target===$("cloudOverlay")?
    {id:e.pointerId,x:e.clientX,y:e.clientY}:null;
});
$("cloudOverlay").addEventListener("pointerup",e=>{
  const start=cloudBackdropStart;cloudBackdropStart=null;
  if(!start||e.target!==$("cloudOverlay")||e.pointerId!==start.id)return;
  if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>7)return;
  if(window.getSelection?.()?.toString().trim())return;
  close();
});
$("cloudOverlay").addEventListener("pointercancel",()=>{cloudBackdropStart=null;});
$("cloudAuth").addEventListener("keydown",e=>{
  if(e.key!=="Enter"||!e.target.matches("#cloudEmail,#cloudPassword,#cloudAuthName")||
    e.isComposing)return;
  e.preventDefault();
  $("cloudLogin").click();
});
$("inviteWelcomeAuthForm").addEventListener("keydown",e=>{
  if(e.key!=="Enter"||!e.target.matches("input")||e.isComposing)return;
  e.preventDefault();$("inviteWelcomeAuthSubmit").click();
});
window.addEventListener("online",()=>{if(cloud.active&&blocked)msg("Wieder online. Bitte Cloud-Stand neu laden, bevor du weiterbearbeitest.",true)});

let pendingRelease=null;
function safeForReload(){
 return !changedSerial&&!saving&&!blocked&&!editingDialog()&&
   // Account administration is now a page, not a modal: protect unsaved form input.
   !document.getElementById("view-account")?.classList.contains("active")&&
   !document.querySelector(".cloud-overlay.open,.invite-welcome.open,#cwlNotificationDialog[open]")&&
   !document.activeElement?.matches("input,textarea,select,[contenteditable='true']");
}
function installPendingRelease(){
 if(!pendingRelease||!safeForReload()||document.hidden||!navigator.onLine)return false;
 const next=new URL(location.href);
 if(next.searchParams.get("appv")===pendingRelease)return false;
 next.searchParams.set("appv",pendingRelease);
 text("autoUpdateStatus","Neue Version erkannt · wird jetzt geladen …");
 location.replace(next.toString());
 return true;
}
async function checkForAppUpdate(){
 if(document.hidden||!navigator.onLine)return;
 if(pendingRelease){installPendingRelease();return}
 if(Date.now()-lastVersionCheck<9000)return;
 lastVersionCheck=Date.now();
 try{
  const response=await fetch("./cloud-version.json?check="+Date.now(),{cache:"no-store"});
  if(!response.ok)return;
  const payload=await response.json();
  const remote=typeof payload?.version==="string"?payload.version:null;
  const installed=$("appVersion")?.textContent?.trim()||"v1.4.2";
  if(!remote||!/^v[0-9]+\.[0-9]+\.[0-9]+(?:-(?:alpha|beta|rc)\.[0-9]+)?$/.test(remote)||
     remote===installed)return;
  pendingRelease=remote;appUpdatePending=true;
  if(!installPendingRelease())
    text("autoUpdateStatus","Update auf "+remote+" verfügbar · nach Bearbeitung automatisch laden");
 }catch(err){console.warn("Updateprüfung nicht erreichbar:",err)}
}
setInterval(()=>checkForAppUpdate().catch(console.warn),60000);
setInterval(()=>maybeAutoRoster().catch(console.warn),900000);
window.addEventListener("pageshow",()=>checkForAppUpdate().catch(console.warn));
document.addEventListener("visibilitychange",()=>{
 if(!document.hidden){
  checkForAppUpdate().catch(console.warn);
  maybeAutoRoster().catch(console.warn);
  heartbeat().catch(console.warn);
  checkRemoteChanges("foreground").catch(console.warn);
 }
});
document.addEventListener("focusout",()=>{
 if(!remotePending||blocked)return;
 const id=clanId,epoch=accountEpoch;
 setTimeout(()=>{if(id===clanId&&epoch===accountEpoch&&remotePending&&!editingDialog())checkRemoteChanges("editing-finished").catch(console.warn)},0);
});
window.addEventListener("focus",()=>{
 checkForAppUpdate().catch(console.warn);
 checkRemoteChanges("focus").catch(console.warn);
});
document.addEventListener("pointerdown",()=>checkForAppUpdate().catch(console.warn),{passive:true});
document.addEventListener("keydown",()=>checkForAppUpdate().catch(console.warn));
setTimeout(()=>checkForAppUpdate().catch(console.warn),0);

const linkCode=new URLSearchParams(location.search).get("invite");
if(linkCode&&isInviteCode(linkCode))saveInvite(INVITE_TOKEN_KEY,linkCode);
const resumedInvite=isInviteCode(linkCode)?linkCode:storedInvite(INVITE_TOKEN_KEY);
if(isInviteCode(resumedInvite)){
 $("cloudJoinCode").value=resumedInvite;
 const alias=storedInvite(INVITE_ALIAS_KEY);
 if(alias){$("cloudJoinName").value=alias;$("cloudAuthName").value=alias;$("inviteWelcomeName").value=alias}
}
sb.auth.onAuthStateChange((event,session)=>{
 if(event==="PASSWORD_RECOVERY"){
  queueMicrotask(beginRecovery);
  return;
 }
 if(event==="SIGNED_OUT"&&user)queueMicrotask(()=>useSession(null).catch(error));
 if(event==="SIGNED_IN"&&session?.user?.id!==user?.id&&!recoveryMode)
  queueMicrotask(()=>useSession(session).catch(error));
});
const {data:{session},error:sessionErr}=await sb.auth.getSession();
if(sessionErr){error(sessionErr);finishStartup()}
else if(recoveryMode){beginRecovery();finishStartup()}
else if(session)try{await useSession(session)}catch(e){error(e);finishStartup()}
else{
 showSignedIn();cloud.afterRender();
 try{if(!recoveryMode&&isInviteCode(resumedInvite))await showInviteDialog(resumedInvite)}
 finally{finishStartup()}
}
