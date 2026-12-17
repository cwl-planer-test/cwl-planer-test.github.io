import {sampleRaffle} from "./cwl-goldpass-core.mjs?v=1.74.0";
import {renderDrawReveal,redrawRaffleRead} from "./cwl-raffle-reveal.mjs?v=1.74.0";
import {ACTIVITY_PRESETS,raidForecast,activityPeriod,presetTargets,activityGoalPace,campaignPreview} from "./cwl-activity-campaign.mjs?v=1.74.0";
import {grindQualificationUnit,evaluateGrindQualification} from "./cwl-grind-qualification.mjs?v=1.74.0";
const metrics=[
 ["donations","Spenden",3500],["cwStars","Normale CW-Sterne",28],["cwAttacks","Normale CW-Angriffe",12],
 ["cwTriples","Normale CW-Dreier",8],["cwlStars","CWL-Sterne",15],["cwlAttacks","CWL-Angriffe",5],
 ["cwlTriples","CWL-Dreier",4],["discord","Discord vertreten",true],["voted","Abgestimmt / reagiert",true]
];
const raidMetrics=[["raidAttacks","Raid-Angriffe",5],["raidCompletedWeekends","Vollständige Raid-Wochenenden",1],["capitalGold","Hauptstadtgold",10000]];
// Fallback editable defaults for unavailable calendar-based suggestions.
const battleMetrics=[["rankedAttacks","Ranked-Angriffe",60],["rankedStars","Ranked-Sterne",120],["rankedTriples","Ranked-Dreier",20],
 ["legendAttacks","Legenden-Angriffe",60],["legendStars","Legenden-Sterne",120],
 ["homeAttacks","Multiplayer-Siege",100],["homeStars","Multiplayer-Sterne",200],["homeTriples","Multiplayer-Dreier",30]];
const gamesMetrics=[["clanGamesPoints","Clanspiele-Punkte",4000]];
const isBattle=k=>battleMetrics.some(([key])=>key===k);
const isGames=k=>gamesMetrics.some(([key])=>key===k);
const isNewSource=k=>isBattle(k)||isGames(k);
const names=Object.fromEntries([...metrics,...raidMetrics,...battleMetrics,...gamesMetrics].map(([key,label])=>[key,label]));
const isRaid=k=>raidMetrics.some(([key])=>key===k);
const personRule={metric:"onePerPerson",minimum:true};
const categoryLabels={donations:"Spenden",wars:"Normale Clankriege",raids:"Raid",ranked:"Ranked",home:"Multiplayer",games:"Clanspiele"};
// CWL metrics remain readable for existing receipts only, never offered as
// new Grind goals. Keep their labels to avoid changing older draws.
const isCwl=k=>typeof k==="string"&&k.startsWith("cwl");
const containsCwl=rules=>rules.some(r=>isCwl(r.metric));
const legacyRaid=k=>k==="raidAttacks"||k==="capitalGold";
const containsLegacyRaid=rules=>rules.some(r=>legacyRaid(r.metric));
const goalsOnly=rules=>rules.filter(r=>!["onePerPerson","qualificationPolicy"].includes(r.metric));
const policyOf=rules=>rules.find(r=>r.metric==="qualificationPolicy")?.minimum??null;
const categoryIds=rules=>[...new Set(goalsOnly(rules).map(r=>grindQualificationUnit(r.metric,policyOf(rules))).filter(Boolean))].sort();
const unitLabel=(rules,goal,legacy)=>policyOf(rules)?.unit==='goal'?goal:legacy;
function validateDraftRules(rules,previousRules=null){
 if(containsCwl(rules)&&JSON.stringify(rules)!==JSON.stringify(previousRules))throw Error("cwl_separate_raffle");
 if(containsLegacyRaid(rules)&&JSON.stringify(rules)!==JSON.stringify(previousRules))throw Error("legacy_raid_goal");
 const goals=goalsOnly(rules),policy=policyOf(rules);
 if(!goals.length||goals.some(r=>r.minimum!==true&&(!Number.isSafeInteger(r.minimum)||r.minimum<0)))throw Error("invalid_goals");
 if(policy)evaluateGrindQualification(goals,{}, {},policy);
}
// Official weighted rows contain one entry per participant; old receipts have
// no ticket field and retain their original one-ticket semantics.
const wheelRows=pool=>pool.map(p=>({...p,tickets:Object.hasOwn(p,"tickets")?p.tickets:1}));
const ticketTotal=rows=>rows.reduce((n,r)=>n+r.tickets,0);
const weightedPool=rows=>rows.some(r=>r.tickets!==1);
const n=(tag,text="",cls="")=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
const field=(label,input)=>{const e=n("label","","goldpass-field");e.append(n("span",label),input);return e};
const input=(type,value)=>{const e=n("input");e.type=type;if(type==="checkbox")e.checked=!!value;else e.value=String(value??"");return e};
const button=(text,action,disabled=false)=>{const e=n("button",text,"btn");e.type="button";e.disabled=disabled;e.onclick=action;return e};
const select=(options,value)=>{const e=n("select");for(const [v,t] of options){const o=n("option",t);o.value=v;e.append(o)}e.value=value;return e};
const todayVienna=()=>{const p=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vienna",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());return ["year","month","day"].map(k=>p.find(x=>x.type===k).value).join("-")};
const clone=x=>JSON.parse(JSON.stringify(x));
const viennaParts=value=>{
 const date=new Date(value);if(!Number.isFinite(date.getTime()))throw Error("invalid_activity_time");
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Vienna",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date).map(p=>[p.type,p.value]));
 return {date:parts.year+"-"+parts.month+"-"+parts.day,time:parts.hour+":"+parts.minute};
};
const validClock=x=>typeof x==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
function draftTiming(d){
 if(!Object.hasOwn(d,"startTime"))return {};
 if(!validClock(d.startTime)||!validClock(d.endTime))throw Error("invalid_activity_time");
 const startLocal=d.start+"T"+d.startTime,endLocal=d.end+"T"+d.endTime;
 if(startLocal>=endLocal)throw Error("invalid_activity_time");
 return {startLocal,endLocal};
}
const localLabel=x=>{const p=viennaParts(x);return p.date.split("-").reverse().join(".")+" · "+p.time+" Uhr"};

export function grindDrawStatus(current,{ended,dirty=false,now=Date.now()}){
 const deadline=Date.parse(current?.drawReadyAfter);
 if(dirty)return {kind:"dirty",title:"Änderungen noch nicht gespeichert",detail:"Speichere zuerst die Teilnahmeentscheidungen.",allowed:false};
 if(!ended)return {kind:"active",title:"Verlosung läuft noch",detail:"Die Ziehung ist erst nach Eventende und abschließendem Datenabgleich möglich.",allowed:false};
 if(Number.isFinite(deadline)&&now<deadline)return {kind:"grace",title:"Abschließender Datenabgleich",detail:"Die Nachlaufzeit endet um "+localLabel(current.drawReadyAfter)+". Erst danach kann die Ziehung freigegeben werden.",allowed:false};
 if(current.ready===true)return {kind:"ready",title:"Bereit zur Ziehung",detail:"Die Auswertung ist abgeschlossen. Du kannst den Gewinner jetzt offiziell ziehen.",allowed:true};
 if((current.unknown||0)>0||(current.pendingBonus||0)>0)return {kind:"review",title:"Teilnahmeberechtigung prüfen",detail:(current.unknown||0)+" Teilnehmer mit offenen Zielen"+(current.pendingBonus?" · "+current.pendingBonus+" offene Bonuswertungen":"")+". Fehlende Nachweise prüfen, bevor gezogen wird.",allowed:false};
 if(Array.isArray(current.pool)&&current.pool.length===0)return {kind:"empty",title:"Keine gültigen Lose",detail:"Niemand ist nach dem aktuellen Stand qualifiziert. Es kann kein Gewinner gezogen werden.",allowed:false};
 return {kind:"waiting",title:"Auswertung noch nicht freigegeben",detail:"Aktualisiere den Serverstand, um die Ziehungsbereitschaft zu prüfen.",allowed:false};
}
export function createActivityCampaignView({root,getContext,api,confirmDraw=async()=>false,confirmDelete=async()=>false,confirmWinnerReview=async()=>false,confirmHandover=async()=>false,confirmReplacement=async()=>false,confirmUnawarded=async()=>false,confirmEmpty=async()=>false,confirmConfirmedReview=async()=>false,deleteAvailable=false,handoverAvailable=false,today=todayVienna,raidAvailable=false,battleAvailable=false,homeAvailable=battleAvailable,rankedAvailable=battleAvailable,legendAvailable=battleAvailable,gamesAvailable=false,timedAvailable=false,clock=()=>new Date(),loadCapabilities=null,publicationApi=null,reportApi=null,confirmPublication=async()=>false,copyPublicLink=link=>navigator.clipboard.writeText(link),publicBase=()=>document.baseURI,autoRefresh=false,isActive=()=>true}){
 let scope=null,list=[],current=null,draft=null,message="",reading=false,busy=false,dirty=false,serial=0,wars="",animateNextDraw=false,testMode=false;
 let targetAdjustment=null;
 let coverageReview=null,publication=null,section="event",selectedPlayer=null,playerQuery="",finalizationTimer=null,lastReadAt=null;
 const context=()=>{const c=getContext();return c?.owner&&c?.clanId&&c?.clanTag?c:null};
 const key=c=>c?c.clanId+"|"+c.clanTag+"|"+String(c.session??""):null;
 let includeRaid=false,chosenPreset="active",qualificationMode="all",advancedQualification=false,advancedBonus=false;
 const battleReady=k=>k.startsWith('home')?homeAvailable:k.startsWith('legend')?legendAvailable:rankedAvailable;
 const stopFinalization=()=>{if(finalizationTimer!==null){root.ownerDocument.defaultView?.clearTimeout(finalizationTimer);finalizationTimer=null}};
 const reset=()=>{reading=false;root.removeAttribute("aria-busy");targetAdjustment=null;coverageReview=null;stopFinalization();section="event";selectedPlayer=null;playerQuery="";if(loadCapabilities){raidAvailable=false;battleAvailable=false;homeAvailable=false;rankedAvailable=false;legendAvailable=false;gamesAvailable=false;timedAvailable=false;deleteAvailable=false;handoverAvailable=false;}includeRaid=false;testMode=false;animateNextDraw=false;serial++;list=[];current=null;draft=null;publication=null;busy=false;dirty=false;message="";wars="";root.replaceChildren()};
 function adopt(result){targetAdjustment=null;coverageReview=null;if(current?.id!==result.id){section="event";selectedPlayer=null;playerQuery=""}chosenPreset="active";const policy=policyOf(result.rules);qualificationMode=policy&&(policy.requiredCategories.length||policy.minimumOptionalCategories!==categoryIds(result.rules).length)?"flex":"all";advancedQualification=!!policy?.requiredCategories.length;advancedBonus=!!policy?.bonus?.performance.length;includeRaid=result.rules.some(r=>r.metric==="raidCompletedWeekends");animateNextDraw=false;current=result;lastReadAt=clock().getTime();draft={id:result.id,title:result.title,start:result.start,end:result.end,rules:clone(result.rules),decisions:clone(result.decisions||{}),...(result.startAt&&result.endAt?{startTime:viennaParts(result.startAt).time,endTime:viennaParts(result.endAt).time}:{})};dirty=false;wars=""}
 function fresh(sandbox=false){targetAdjustment=null;coverageReview=null;section="event";selectedPlayer=null;playerQuery="";chosenPreset="active";qualificationMode="all";advancedQualification=false;advancedBonus=false;includeRaid=raidAvailable;testMode=sandbox;const next=timedAvailable?viennaParts(new Date(Math.ceil((clock().getTime()+5*60000)/1800000)*1800000)):null,start=next?.date??today();current=null;publication=null;draft={id:globalThis.crypto.randomUUID(),title:"Grind-Verlosung",start,end:new Date(Date.parse(start+"T00:00:00Z")+29*86400000).toISOString().slice(0,10),rules:[],decisions:{},...(next?{startTime:next.time,endTime:"20:00"}:{})};dirty=true;wars="";applyPreset("active");draft.rules.push({metric:"qualificationPolicy",minimum:{unit:"goal",requiredCategories:[],minimumOptionalCategories:1}});reconcilePolicy();render()}
 function presetOptions(){return {byEnd:!current||(current.raidCoverage?.byEnd??!!current.startAt),...(wars===""?{}:{normalWars:Number(wars)}),raidWeekends:includeRaid&&(raidAvailable||testMode),startTime:draft.startTime??null,endTime:draft.endTime??null};}
 function applyPreset(id){
  try{
   const opts=presetOptions();
   chosenPreset=id;
   const selected=goalsOnly(draft.rules).filter(x=>typeof x.minimum==="number"&&!isCwl(x.metric)&&!legacyRaid(x.metric)).map(x=>x.metric);
   if(includeRaid&&!selected.includes("raidCompletedWeekends"))selected.push("raidCompletedWeekends");
   if(!includeRaid)selected.splice(0,selected.length,...selected.filter(x=>x!=="raidCompletedWeekends"));
   const r=presetTargets(id,draft.start,draft.end,{...opts,selectedMetrics:draft.rules.length?selected:null});
   draft.rules=[...r.rules,...draft.rules.filter(x=>(isNewSource(x.metric)&&!Object.hasOwn(r.suggestions,x.metric))||x.metric==="onePerPerson"||x.metric==="qualificationPolicy"||x.minimum===true)];
   const policy=policyOf(draft.rules);
   if(policy?.bonus){const next={...policy,bonus:{...policy.bonus,performance:policy.bonus.performance.filter(x=>x.metric!=="raidCompletedWeekends"||Object.hasOwn(r.bonusSuggestions,x.metric)).map(x=>Object.hasOwn(r.bonusSuggestions,x.metric)?{...x,minimum:r.bonusSuggestions[x.metric]}:x)}};draft.rules=draft.rules.map(x=>x.metric==="qualificationPolicy"?{...x,minimum:next}:x);}
   reconcilePolicy();
   dirty=true;message="";
  }catch{message="Bitte gültigen Zeitraum und realistische CW-Anzahl wählen."}
 }
 async function request(args,apply){
  const c=context();if(!c||key(c)!==scope||busy||testMode)return;
  const focus=root.ownerDocument.activeElement;
  const restore=focus?.matches?.(".grind-owner-toolbar button:last-child,.grind-saved-picker,[data-grind-reload]") && root.contains(focus);
  reading=args.action==="list"||args.action==="read";
  const keep=reading && current && !dirty && (args.action==="list" || current.id===args.id);
  const redraw=()=>keep ? redrawRaffleRead(root,render) : render();
  const token=++serial;busy=true;message=({list:"Gespeicherte Verlosungen laden …",read:"Teilnehmer und Fortschritt abrufen …",coverage_review:"Aktivitätsnachweise prüfen …",confirmed_review:"Bestätigte Ergebnisse übernehmen …",save:"Regeln speichern …",create:"Verlosung anlegen …",draw:"Offizielle Ziehung läuft …",delete:"Verlosung wird gelöscht …",review_winner:"Gewinnfreigabe speichern …",confirm_handover:"Goldpass-Übergabe speichern …",replace_winner:"Ersatzgewinner ziehen …",close_unawarded:"Verlosung abschließen …",close_empty:"Verlosung abschließen …",discord:"Discord-Zuordnung speichern …"}[args.action]||"Serverstand abgleichen …");redraw();
  try{let r=await api({...args,context:c});if(token!==serial||key(context())!==scope)return;
   if(args.action==="discord"||args.action==="adjust_targets"){r=await api({action:"read",id:args.refreshId??args.id,context:c});if(token!==serial||key(context())!==scope)return}
   if(args.action==="list"&&loadCapabilities){
    let capability=null;try{capability=await loadCapabilities(c)}catch{}
    if(token!==serial||key(context())!==scope)return;
    raidAvailable=capability?.raidAvailable===true;
    battleAvailable=capability?.battleAvailable===true;
    homeAvailable=typeof capability?.homeAvailable==='boolean'?capability.homeAvailable:battleAvailable;
    rankedAvailable=typeof capability?.rankedAvailable==='boolean'?capability.rankedAvailable:battleAvailable;
    legendAvailable=typeof capability?.legendAvailable==='boolean'?capability.legendAvailable:battleAvailable;
    gamesAvailable=capability?.gamesAvailable===true;timedAvailable=capability?.timedAvailable===true;deleteAvailable=capability?.deleteAvailable===true;handoverAvailable=capability?.handoverAvailable===true;
   }
   apply(r);message=args.action==="adjust_targets"?"Zielanpassung gespeichert und bei freigegebenem Event veröffentlicht.":args.action==="confirmed_review"?"Abschlussprüfung gespeichert. Bitte den aktualisierten Lostopf kontrollieren.":args.action==="delete"?"Verlosung gelöscht.":args.action==="save"?"Änderungen gespeichert.":"";
   if(publicationApi&&["read","create","save","draw","discord","confirmed_review","adjust_targets"].includes(args.action)&&current?.id){
    publication=null;
    try{const state=await publicationApi({action:"status",id:current.id,context:c});if(token===serial&&key(context())===scope)publication=validPublication(state)}catch{}
   }
  }
  catch(e){if(token===serial&&key(context())===scope)message=/grind_adjustment_bonus_above_goal/.test(String(e?.message))?"Das Bonusziel muss über dem Grundziel bleiben.":/grind_adjustment_decrease_only|grind_adjustment_invalid/.test(String(e?.message))?"Nur niedrigere positive ganze Zielwerte sind zulässig.":/grind_adjustment_not_active/.test(String(e?.message))?"Das Event ist nicht mehr aktiv. Bitte neu laden.":/grind_adjustment_reason/.test(String(e?.message))?"Bitte eine öffentliche Begründung mit 10 bis 500 Zeichen eingeben.":/ambiguous_activity_time/.test(String(e?.message))?"Die Uhrzeit ist wegen der Zeitumstellung nicht eindeutig. Bitte eine andere Uhrzeit wählen.":/invalid_activity_time/.test(String(e?.message))?"Bitte einen gültigen Beginn in der Zukunft und ein späteres Ende wählen.":/activity_started_rules_locked/.test(String(e?.message))?"Das Event hat bereits begonnen. Zeitraum und Ziele sind fixiert. Bitte neu laden.":/raid_capture_not_ready/.test(String(e?.message))?"Raid-Erfassung derzeit nicht verfügbar. Bitte Kampagnen aktualisieren.":/activity_empty_not_ready/.test(String(e?.message))?"Abschluss nicht möglich: Bitte offene Nachweise und den Lostopf prüfen.":/winner_replacement_pool_not_empty/.test(String(e?.message))?"Es gibt noch gültige Lose für eine Nachziehung.":/winner_replacement_pool_empty/.test(String(e?.message))?"Keine weiteren gültigen Lose vorhanden.":/activity_already_drawn/.test(String(e?.message))?"Offiziell gezogene Verlosungen bleiben erhalten.":/revision|evidence_changed/.test(String(e?.message))?"Stand verändert. Bitte neu laden.":"Aktion nicht bestätigt. Bitte Serverstand prüfen."}
  finally{if(token===serial&&key(context())===scope){
   reading=false;busy=false;redraw();
   if(restore && root.ownerDocument.activeElement===root.ownerDocument.body)
    root.querySelector(focus.matches("select")?".grind-saved-picker":focus.matches("[data-grind-reload]")?"[data-grind-reload]":".grind-owner-toolbar button:last-child")?.focus({preventScroll:true});
  }}
 }
 function validPublication(state){
  if(typeof state?.published!=="boolean")return null;
  if(state.published&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(state.publicId))return null;
  return state;
 }
 async function publicationAction(action){
  const c=context(),id=current?.id,oldSerial=serial;
  if(!publicationApi||!c||key(c)!==scope||!id||busy||dirty||testMode)return;
  if(action==="publish"||action==="withdraw"){
   let confirmed=false;try{confirmed=await confirmPublication(action,current)}catch{}
   if(!confirmed||oldSerial!==serial||current?.id!==id||key(context())!==scope||busy||dirty)return;
  }
  const token=++serial;busy=true;message="Eventlink abgleichen …";render();
  try{
   const state=validPublication(await publicationApi({action,id,context:c}));
   if(token!==serial||key(context())!==scope||current?.id!==id)return;
   if(!state)throw Error("invalid publication status");
   publication=state;message=action==="withdraw"?"Eventlink deaktiviert.":"";
  }catch{if(token===serial&&key(context())===scope){publication=null;message="Eventlink nicht bestätigt. Bitte Status erneut abrufen."}}
  finally{if(token===serial&&key(context())===scope){busy=false;render()}}
 }
 function renderReportInbox(){
  if(!reportApi||!current||testMode)return;
  const id=current.id,c=context(),panel=n("section","","goldpass-player"),body=n("div"),status=n("p","","statusline");let pending=false;
  const reload=button("Meldungen laden",()=>load("list"),false);
  async function load(action,report=null){if(pending||!c||key(context())!==scope||current?.id!==id||!panel.isConnected)return;pending=true;reload.disabled=true;status.textContent="Meldungen werden geladen …";try{const rows=await reportApi({action,id,report,context:c});if(!panel.isConnected||key(context())!==key(c)||current?.id!==id)return;if(!Array.isArray(rows)||rows.length>500)throw Error("invalid reports");body.replaceChildren();status.textContent=rows.filter(x=>!x.resolvedAt).length+" offene Meldungen · "+rows.length+" insgesamt";for(const x of rows){const item=n("section","","goldpass-player");item.append(n("strong",(x.playerName||"Kein Spieler")+" · "+({general:"Allgemein",donations:"Spenden",wars:"Clankriege",raid:"Raid",ranked:"Ranked / Legende",multiplayer:"Multiplayer",games:"Clanspiele",tickets:"Lose / Qualifikation",display:"Darstellung"}[x.area]||"Unbekannt")),n("small",localLabel(x.createdAt)+" · Datenstand "+localLabel(x.dataAsOf),"statusline"),n("p",x.description),button(x.resolvedAt?"Wieder öffnen":"Als erledigt markieren",()=>load(x.resolvedAt?"reopen":"resolve",x.id)));body.append(item)}}catch{if(panel.isConnected)status.textContent="Meldungen konnten nicht bestätigt werden."}finally{pending=false;reload.disabled=false}}
  panel.append(n("h3","Problemmeldungen"),n("small","Privat · Spielerwahl nicht verifiziert. Meldungen ändern keine Eventwerte.","statusline"),reload,status,body);root.append(panel);
 }
 function renderPublication(){
  if(!publicationApi||!current||testMode)return;
  const panel=n("section","","goldpass-player grind-owner-publication"),head=n("div","","goldpass-player-head");
  head.append(n("strong","Öffentlicher Eventlink"),n("span",publication===null?"Status unbekannt":publication.published?"Freigegeben":"Nicht veröffentlicht"));
  panel.append(head);
  const disabled=busy||dirty;
  if(!publication)panel.append(button("Linkstatus abrufen",()=>publicationAction("status"),disabled));
  else if(!publication.published)panel.append(n("p","Alle Personen mit dem Link können den Fortschritt aller Teilnehmer und das spätere Ergebnis ohne Anmeldung sehen.","statusline"),button("Event veröffentlichen",()=>publicationAction("publish"),disabled||containsCwl(current.rules)||containsLegacyRaid(current.rules)));
  else {
   const url=new URL("./grind.html",publicBase());url.hash="event="+publication.publicId;
   const link=url.href,readOnly=input("text",link);readOnly.readOnly=true;
   const open=n("a","Eventseite öffnen","btn");const ownerUrl=new URL(link);ownerUrl.searchParams.set("from","planner");open.href=ownerUrl.href;open.target="_blank";open.rel="noopener noreferrer";
   const copy=button("Link kopieren",async()=>{try{await copyPublicLink(link);if(readOnly.isConnected)copy.textContent="Kopiert"}catch{readOnly.select();copy.textContent="Link manuell kopieren"}},disabled);
   const actions=n("div","","actions grind-owner-link-actions");actions.append(copy,open,button("Fortschritt aktualisieren",()=>publicationAction("refresh"),disabled),button("Link deaktivieren",()=>publicationAction("withdraw"),disabled));
   panel.append(field("Teilbarer Link",readOnly),actions,n("p","Stand: "+(publication.refreshedAt?new Date(publication.refreshedAt).toLocaleString("de-AT",{timeZone:"Europe/Vienna"}):"unbekannt"),"statusline"));
  }
  if(dirty)panel.append(n("small","Änderungen zuerst speichern oder verwerfen.","statusline"));
  root.append(panel);
 }
 function listLoad(){return request({action:"list"},r=>{if(!Array.isArray(r))throw Error("bad list");list=r})}
 function read(id){if(!dirty)return request({action:"read",id},adopt)}
 function forecast(){
  const f=raidForecast(draft.start,draft.end,presetOptions());
  const goal=draft.rules.find(r=>r.metric==="raidCompletedWeekends");
  const bonus=policyOf(draft.rules)?.bonus?.performance?.find(r=>r.metric==="raidCompletedWeekends");
  const target=Math.max(goal?.minimum||0,bonus?.minimum||0);
  const invalid=!!goal&&(!f.full||target>f.full||!(goal.minimum>0));
  const dates=f.windows.filter(w=>w.full).map(w=>w.start.slice(8)+"."+w.start.slice(5,7)+".–"+localLabel(w.end+"T07:00Z"));
  return {...f,invalid,confirm:!!goal&&f.late&&target===f.full,
   text:"Maximal "+f.full+" Raid-Wochenenden"+(dates.length?" · "+dates.join(" · "):"")+
   (presetOptions().byEnd?" · Alle Angriffe des Wochenendes zählen, wenn das Raid-Ende nach Beginn und vor Ende des Events liegt.":" · Nur vollständig enthaltene Wochenenden.")+
   (f.late?" Später Start – für Nachzügler bleibt wenig Zeit.":"")+
   (invalid?" Ziel oder Bonus unerreichbar. Wert reduzieren oder Raid-Ziel entfernen.":"")};
 }
 function save(){if(!draft||busy||testMode)return;let timing;try{activityPeriod(draft.start,draft.end);timing=draftTiming(draft);if(!current&&!raidAvailable&&draft.rules.some(r=>isRaid(r.metric)))throw Error("raid_unavailable");if((!current||JSON.stringify(draft.rules)!==JSON.stringify(current.rules))&&draft.rules.some(r=>isBattle(r.metric)&&!battleReady(r.metric)||isGames(r.metric)&&!gamesAvailable))throw Error("activity_metric_not_available");validateDraftRules(draft.rules,current?.rules);
  const changed=!current||draft.start!==current.start||draft.end!==current.end||
   (current.startAt&&(draft.startTime!==viennaParts(current.startAt).time||draft.endTime!==viennaParts(current.endAt).time))||
   JSON.stringify(draft.rules)!==JSON.stringify(current.rules);
  if(changed&&!current?.started&&!current?.official){
   const f=forecast();
   if(f.invalid){message=f.text;render();return}
   if(f.confirm){
    if(!globalThis.confirm("Das laufende Wochenende ist nötig. Späte Teilnehmer könnten das Ziel verpassen. Trotzdem speichern?"))return;
    timing.decisions={...draft.decisions,confirmLateRaid:true};
   }
  }
 }catch(e){message=e?.message==="cwl_separate_raffle"?"CWL-Ziele gehören zur eigenen CWL-Verlosung. Entferne die bisherigen CWL-Ziele, bevor du die Regeln änderst.":e?.message==="legacy_raid_goal"?"Für neue Grind-Regeln zählen nur vollständig erledigte Raid-Wochenenden. Entferne die bisherigen Raid-Angriffe/Stadtgold-Ziele.":e?.message==="activity_metric_not_available"?"Diese Aktivitätsquelle ist noch nicht freigegeben. Bitte Kampagnen aktualisieren.":"Bitte Zeitraum, Ziele, Wahlkategorien und Bonusgrenzen prüfen.";render();return}
  return request({action:current?"save":"create",...clone(draft),...timing,revision:current?.revision},r=>{adopt(r);list=[{id:r.id,title:r.title,start:r.start,end:r.end},...list.filter(x=>x.id!==r.id)]})
 }
 async function removeCampaign(){
  if(!deleteAvailable||!current||current.official||current.closedAt||dirty||busy||testMode)return;
  const before=serial,old=current,c=context();let confirmed=false;
  try{confirmed=await confirmDelete(old)}catch{return}
  if(!confirmed||before!==serial||current!==old||key(c)!==key(context())||dirty||busy)return;
  return request({action:"delete",id:old.id,revision:old.revision},r=>{
   if(r?.deleted!==true||r.id!==old.id)throw Error("invalid_delete_result");
   list=list.filter(x=>x.id!==old.id);current=null;draft=null;publication=null;section="event";selectedPlayer=null;playerQuery="";dirty=false;
  });
 }
 async function reviewWinner(confirmedDiscord){
  const status=current?.winnerReview?.status;
  if(!current?.official||!(status==="pending"||status==="not_confirmed"&&confirmedDiscord)||dirty||busy||testMode)return;
  const before=serial,old=current,c=context();let confirmed=false;
  try{confirmed=await confirmWinnerReview(old,confirmedDiscord)}catch{return}
  if(!confirmed||before!==serial||current!==old||key(c)!==key(context())||dirty||busy)return;
  return request({action:"review_winner",id:old.id,revision:old.revision,discord:confirmedDiscord},adopt);
 }
 async function handover(){
  if(!handoverAvailable||!current?.official||current.winnerReview?.status!=="confirmed"||current.winnerReview.handedAt||dirty||busy||testMode)return;
  const before=serial,old=current,c=context();let confirmed=false;
  try{confirmed=await confirmHandover(old)}catch{return}
  if(!confirmed||before!==serial||current!==old||key(c)!==key(context())||dirty||busy)return;
  return request({action:"confirm_handover",id:old.id,revision:old.revision,confirmed:true},adopt);
 }
 async function replaceWinner(reason,close=false){
  if(!current?.official||!Array.isArray(current.replacementDraws)||current.winnerReview?.status!=="not_confirmed"||dirty||busy||testMode||!["unclaimed","declined","ineligible"].includes(reason))return;
  const before=serial,old=current,c=context(),receipt=old.replacementDraws.at(-1)||old.official;let confirmed=false;
  try{confirmed=await (close?confirmUnawarded(old,receipt,reason):confirmReplacement(old,receipt,reason))}catch{return}
  if(!confirmed||before!==serial||current!==old||key(c)!==key(context())||dirty||busy)return;
  return request({action:close?"close_unawarded":"replace_winner",id:old.id,revision:old.revision,title:reason},result=>{adopt(result);animateNextDraw=!close});
 }
 async function confirmedReview(){
  if(!current||current.official||current.closedAt||dirty||busy||testMode||!current.witness||!current.pool?.length||!coverageReview||coverageReview.witness!==current.witness||clock().getTime()<Date.parse(current.drawReadyAfter))return;
  const before=serial,old=current,c=context();let confirmed=false;
  try{confirmed=await confirmConfirmedReview(old)}catch{return}
  if(!confirmed||before!==serial||current!==old||key(c)!==key(context())||dirty||busy)return;
  return request({action:"confirmed_review",id:old.id,revision:old.revision,witness:old.witness,confirmed:true},adopt);
 }
 async function closeEmpty(){
  if(!current||current.official||current.closedAt||dirty||busy||testMode||!current.witness||!current.rows?.length)return;
  const before=serial,old=current,c=context();let confirmed=false;
  try{confirmed=await confirmEmpty(old)}catch{return}
  if(!confirmed||before!==serial||current!==old||key(c)!==key(context())||dirty||busy)return;
  return request({action:"close_empty",id:old.id,revision:old.revision,witness:old.witness},adopt);
 }
 async function draw(){
  if(testMode||!current?.ready||dirty||busy||current.official)return;
  const before=serial,old=current,c=context();
  let confirmed=false;try{confirmed=await confirmDraw(old)}catch{return}
  if(!confirmed||before!==serial||current!==old||key(c)!==key(context())||dirty||busy)return;
  return request({action:"draw",id:old.id,revision:old.revision,witness:old.witness},result=>{adopt(result);animateNextDraw=!!result.official});
 }
 function reconcilePolicy(){
  const p=policyOf(draft.rules);if(!p)return;
  const ids=categoryIds(draft.rules),required=p.requiredCategories.filter(k=>ids.includes(k));
  if(!ids.length){
   // A temporarily empty editor is invalid, but must retain the saved goal unit.
   if(p.unit==="goal")draft.rules=draft.rules.map(r=>r.metric==="qualificationPolicy"?{...r,minimum:{...p,requiredCategories:[],minimumOptionalCategories:0,...(p.bonus?{bonus:{...p.bonus,performance:[]}}:{})}}:r);
   else draft.rules=draft.rules.filter(r=>r.metric!=="qualificationPolicy");
   return;
  }
  const min=qualificationMode==="all"?ids.length:Math.max(required.length?0:1,Math.min(p.minimumOptionalCategories,ids.length-required.length));
  const next={...p,requiredCategories:qualificationMode==="all"?[]:required,minimumOptionalCategories:min};
  if(p.bonus)next.bonus={...p.bonus,performance:p.bonus.performance.filter(x=>{
   const base=draft.rules.find(r=>r.metric===x.metric);return base&&typeof base.minimum==="number"&&x.minimum>base.minimum;
  })};
  draft.rules=draft.rules.map(r=>r.metric==="qualificationPolicy"?{...r,minimum:next}:r);
 }
 function suggestions(){
  try{return presetTargets(chosenPreset,draft.start,draft.end,{...presetOptions(),raidWeekends:raidAvailable||testMode}).suggestions}catch{return {}}
 }
 function setPolicy(policy){
  draft.rules=draft.rules.filter(r=>r.metric!=="qualificationPolicy");
  if(policy)draft.rules.push({metric:"qualificationPolicy",minimum:policy});
  dirty=true;render();
 }
 function renderPolicy(started){
  const disabled=busy||started,stored=policyOf(draft.rules),ids=categoryIds(draft.rules);
  const policy=stored??{requiredCategories:[],minimumOptionalCategories:ids.length};
  const goalMode=policy.unit==="goal",word=(goal,legacy)=>goalMode?goal:legacy,unit=k=>grindQualificationUnit(k,policy),label=k=>(goalMode?names[k]:categoryLabels[k])||k;
  root.append(n("h3","Qualifikation"));
  const mode=select([["all",word("Alle Ziele erfüllen","Alle Kategorien erfüllen")],["flex",word("X von Y Zielen erfüllen","X von Y Kategorien erfüllen")]],qualificationMode);
  mode.disabled=disabled||!ids.length;
  mode.onchange=()=>{
   qualificationMode=mode.value;
   if(qualificationMode==="all")setPolicy(policy.bonus||policy.unit?{...(policy.unit?{unit:policy.unit}:{}),requiredCategories:[],minimumOptionalCategories:ids.length,...(policy.bonus?{bonus:policy.bonus}:{})}:null);
   else setPolicy({...policy,minimumOptionalCategories:Math.max(1,ids.length-1)});
  };
  root.append(field("Teilnahmeregel",mode));
  if(!ids.length)return;
  const patch=p=>setPolicy({...policy,...p});
  const required=policy.requiredCategories,optionalCount=ids.filter(id=>!required.includes(id)).length;
  if(qualificationMode==="flex"){
   const min=input("number",policy.minimumOptionalCategories);min.min=required.length?"0":"1";min.max=String(optionalCount);min.step="1";min.disabled=disabled;
   min.onchange=()=>patch({minimumOptionalCategories:min.value===""?-1:Number(min.value)});
   root.append(field(word("Benötigte Wahlziele","Benötigte Wahlkategorien"),min),n("p",required.length?required.length+word(" Pflichtziele + "," Pflichtkategorien + ")+policy.minimumOptionalCategories+" von "+optionalCount+word(" Wahlzielen."," Wahlkategorien."):policy.minimumOptionalCategories+" von "+ids.length+word(" Zielen erfüllen."," Kategorien erfüllen."),"statusline"));
   const advanced=n("details");advanced.open=advancedQualification;advanced.ontoggle=()=>{advancedQualification=advanced.open};
   advanced.append(n("summary",word("Einzelne Pflichtziele (optional)","Einzelne Pflichtkategorien (optional)")));
   for(const id of [...new Set([...ids,...required])]){
    const active=ids.includes(id);
    const ctl=select([["optional",word("Wahlziel","Wahlkategorie")],["required",word("Pflichtziel","Pflichtkategorie")]],required.includes(id)?"required":"optional");
    ctl.disabled=disabled;ctl.onchange=()=>{
     const next=ctl.value==="required"?[...new Set([...required,id])]:required.filter(x=>x!==id);
     patch({requiredCategories:next,minimumOptionalCategories:Math.max(next.length?0:1,Math.min(policy.minimumOptionalCategories,ids.filter(k=>!next.includes(k)).length))});
    };
    advanced.append(field(label(id)+(active?"":" (kein Ziel ausgewählt)"),ctl));
   }
   root.append(advanced);
  }else root.append(n("p","Alle "+ids.length+word(" gewählten Ziele erfüllen."," gewählten Kategorien erfüllen."),"statusline"));
  root.append(n("small",word("Jedes ausgewählte Ziel zählt einzeln, auch innerhalb desselben Aktivitätsbereichs.","Mehrere Ziele innerhalb einer Kategorie gehören zusammen. Bereits gespeicherte manuelle Pflichtregeln bleiben für alte Events gültig."),"statusline"));
  const enable=input("checkbox",!!policy.bonus);enable.disabled=disabled;
  enable.onchange=()=>{
   if(!enable.checked&&qualificationMode==="all"&&!policy.unit){setPolicy(null);return}
   patch({bonus:enable.checked?{baseTickets:4,cap:2,extraCategories:true,performance:[]}:null});
  };
  const bonusToggle=field("Bonuslose aktivieren",enable);bonusToggle.classList.add("grind-inline-checkbox");root.append(bonusToggle);
  const weightPresets={light:[4,1],balanced:[4,2],strong:[4,4]};
  const selectedWeight=!policy.bonus?"equal":Object.keys(weightPresets).find(k=>weightPresets[k][0]===policy.bonus.baseTickets&&weightPresets[k][1]===policy.bonus.cap)||"custom";
  const weight=select([["equal","Gleichberechtigt · keine Bonuslose"],["light","Leicht leistungsorientiert · +25 %"],["balanced","Leistungsorientiert · +50 %"],["strong","Stark leistungsorientiert · +100 %"],["custom","Individuell"]],selectedWeight);weight.disabled=disabled;
  weight.onchange=()=>{if(weight.value==="equal"){enable.checked=false;enable.onchange();return}if(weight.value==="custom"){if(!policy.bonus){enable.checked=true;enable.onchange()}else root.querySelector(".grind-custom-weights")?.setAttribute("open","");return}const [baseTickets,cap]=weightPresets[weight.value];patch({bonus:{...(policy.bonus||{extraCategories:true,performance:[]}),baseTickets,cap}})};
  root.append(field("Gewinngewichtung",weight));
  if(policy.bonus){
   const b=policy.bonus,update=x=>patch({bonus:{...b,...x}}),base=input("number",b.baseTickets),cap=input("number",b.cap),extra=input("checkbox",b.extraCategories);
   base.min="1";base.max="20";base.step="1";cap.min="1";cap.max=String(b.baseTickets);cap.step="1";
   for(const e of [base,cap,extra])e.disabled=disabled;
   base.onchange=()=>update({baseTickets:Number(base.value)});cap.onchange=()=>update({cap:Number(cap.value)});extra.onchange=()=>update({extraCategories:extra.checked});
   root.append(n("p",b.baseTickets+" Grundlose + bis zu "+b.cap+" Bonuslose. Maximal "+(b.baseTickets+b.cap)+" Lose entsprechen +"+(100*b.cap/b.baseTickets).toLocaleString("de-AT",{maximumFractionDigits:2})+" % Losgewicht gegenüber der Grundqualifikation.","statusline"),n("small","Die tatsächliche Gewinnchance hängt von allen Losen ab. Die Grundlose sind unabhängig von der Anzahl erfüllter Pflichtziele.","statusline"));
   const row=n("div","","goldpass-controls");row.append(field("Grundlose",base),field("Maximale Bonuslose",cap));const custom=n("details","","grind-custom-weights");custom.open=selectedWeight==="custom";custom.append(n("summary","Individuelle Losanzahl"),row);root.append(custom);
   if(qualificationMode==="flex"){const extraField=field(word("Bonus für zusätzliche Wahlziele","Bonus für zusätzliche Wahlkategorien"),extra);extraField.classList.add("grind-inline-checkbox");root.append(extraField);if(optionalCount<=policy.minimumOptionalCategories&&b.extraCategories)root.append(n("small","Alle Wahlziele werden für die Qualifikation benötigt. Zusätzliche Wahlziele können hier keine Bonuslose bringen.","statusline"));}
   else root.append(n("small","Bei allen Pflichtzielen sind Bonuslose durch höhere Leistungsziele möglich.","statusline"));
   const detail=n("details");detail.open=advancedBonus;detail.ontoggle=()=>{advancedBonus=detail.open};
   detail.append(n("summary","Höhere Leistungsziele (optional)"),n("p",word("Pro Ziel höchstens ein Bonuslos; nur qualifizierte Teilnehmer erhalten Lose.","Pro Kategorie höchstens ein Bonuslos; nur qualifizierte Teilnehmer erhalten Lose."),"statusline"));
   let ceilings={},bonusSuggestions={};
   try{
    const p=presetTargets(chosenPreset,draft.start,draft.end,{...presetOptions(),raidWeekends:true});
    ceilings={cwStars:p.assumptions.maximumStars,cwAttacks:p.assumptions.maximumAttacks,cwTriples:p.assumptions.maximumAttacks,raidCompletedWeekends:p.calendar.raid.full,...(p.calendar.clanGames.full>0?{clanGamesPoints:10000*p.calendar.clanGames.full}:{})};bonusSuggestions=p.bonusSuggestions;
   }catch{}
   const bonusIds=[...new Set([...ids,...b.performance.map(r=>unit(r.metric)).filter(Boolean)])];
   for(const id of bonusIds){
    const choices=goalsOnly(draft.rules).filter(r=>unit(r.metric)===id&&typeof r.minimum==="number"&&!legacyRaid(r.metric)&&(!Object.hasOwn(ceilings,r.metric)||r.minimum<ceilings[r.metric]));
    const previous=b.performance.find(r=>unit(r.metric)===id);
    const opts=[["","Kein Leistungsbonus"],...choices.map(r=>[r.metric,names[r.metric]])];
    if(previous&&!choices.some(r=>r.metric===previous.metric))opts.push([previous.metric,(names[previous.metric]||previous.metric)+" (Ziel prüfen)"]);
    if(!choices.length&&!previous)continue;
    const ctl=select(opts,previous?.metric||"");ctl.disabled=disabled;
    const setPerformance=r=>update({performance:[...b.performance.filter(x=>unit(x.metric)!==id),...(r?[r]:[])]});
    ctl.onchange=()=>{
     const r=choices.find(x=>x.metric===ctl.value);
     setPerformance(r?{metric:r.metric,minimum:Math.min(ceilings[r.metric]??Number.MAX_SAFE_INTEGER,Math.max(r.minimum+1,bonusSuggestions[r.metric]??(r.minimum+Math.max(1,Math.ceil(r.minimum*0.25)))))}:null);
    };
    const bonusRow=n("div","","grind-bonus-row");bonusRow.append(field("Leistungsbonus "+label(id),ctl));detail.append(bonusRow);
    if(previous){
     const threshold=input("number",previous.minimum);threshold.min=String((choices.find(x=>x.metric===previous.metric)?.minimum??0)+1);threshold.step="1";threshold.disabled=disabled;
     if(Object.hasOwn(ceilings,previous.metric))threshold.max=String(ceilings[previous.metric]);
     threshold.onchange=()=>setPerformance({...previous,minimum:Number(threshold.value)});
     bonusRow.append(field("Bonusziel "+(names[previous.metric]||previous.metric),threshold));
     if(Object.hasOwn(ceilings,previous.metric)&&previous.minimum>ceilings[previous.metric])detail.append(n("p","Bonusziel überschreitet die geschätzten Möglichkeiten im Zeitraum.","goldpass-estimate-warning"));
    }
   }
   root.append(detail);
  }
  try{validateDraftRules(draft.rules,current?.rules);
  if(!started&&forecast().invalid)root.append(n("p",forecast().text,"goldpass-estimate-warning"));
 }catch{root.append(n("p","Regeln noch nicht gültig. Prüfe die benötigten Kategorien, fehlende Ziele und Bonusgrenzen.","goldpass-estimate-warning"))}
 }
 function decision(tag,patch){draft.decisions[tag]={...(draft.decisions[tag]||{}),...patch};for(const k of Object.keys(draft.decisions[tag]))if(draft.decisions[tag][k]===undefined)delete draft.decisions[tag][k];dirty=true;render()}
 function renderTargetAdjustment(){
  if(!current?.startAt||!current?.endAt||containsCwl(current.rules)||containsLegacyRaid(current.rules)||testMode)return;
  const panel=n("section","","goldpass-player grind-target-adjustment");
  const eligible=goalsOnly(current.rules).filter(r=>Number.isSafeInteger(r.minimum)&&r.minimum>1);
  const bonus=(policyOf(current.rules)?.bonus?.performance||[]).filter(r=>Number.isSafeInteger(r.minimum)&&r.minimum>1);
  if(!eligible.length&&!bonus.length)return;
  if(targetAdjustment&&(targetAdjustment.id!==current.id||targetAdjustment.revision!==current.revision))targetAdjustment=null;
  panel.append(n("h3","Zielanpassung im laufenden Event"),n("p","Nur Zielwerte können gesenkt werden. Zeitraum, Teilnahmebedingungen und vorhandene Fortschritte bleiben unverändert.","statusline"));
  if(!targetAdjustment){
   panel.append(button("Eventziele anpassen",()=>{targetAdjustment={id:current.id,revision:current.revision,values:{},reason:"",preview:null};render()},busy||dirty));root.append(panel);return;
  }
  const state=targetAdjustment,controls=n("div","","goldpass-controls"),reason=n("textarea");
  const entries=[...eligible.map(r=>({...r,kind:"goal"})),...bonus.map(r=>({...r,kind:"bonus"}))];
  const pending=n("p","","statusline"),previewBtn=button("Auswirkungen prüfen",()=>preview(),true),applyBtn=button("Ziele verbindlich anpassen",()=>apply(),true);
  function changes(){return entries.flatMap(r=>{const key=r.kind+":"+r.metric,val=state.values[key];return val===undefined||val===""||Number(val)===r.minimum?[]:[{metric:r.metric,kind:r.kind,minimum:Number(val)}]})}
  function valid(){
   const edits=changes();if(!edits.length||state.reason.trim().length<10||state.reason.trim().length>500)return false;
   if(edits.some(e=>!Number.isSafeInteger(e.minimum)||e.minimum<1||e.minimum>=entries.find(r=>r.kind===e.kind&&r.metric===e.metric).minimum))return false;
   const lookup=(r,kind)=>edits.find(e=>e.kind===kind&&e.metric===r.metric)?.minimum??r.minimum;
   return (policyOf(current.rules)?.bonus?.performance||[]).every(b=>lookup(b,"bonus")>lookup(current.rules.find(r=>r.metric===b.metric),"goal"));
  }
  function update(invalidate=false){
   if(invalidate)state.preview=null;
   previewBtn.disabled=busy||dirty||!valid();applyBtn.disabled=busy||dirty||!valid()||!state.preview;
   pending.textContent=state.preview?"Aktueller Stand · "+state.preview.before.qualified+" → "+state.preview.after.qualified+" qualifiziert · "+state.preview.before.tickets+" → "+state.preview.after.tickets+" Lose. Bis zum Speichern können neue Aktivitätsdaten eintreffen.":"Vor dem Speichern ist eine Vorschau erforderlich.";
  }
  for(const r of entries){const key=r.kind+":"+r.metric,v=input("number",state.values[key]??r.minimum);v.min="1";v.max=String(r.minimum);v.step="1";v.disabled=busy||dirty;v.oninput=()=>{state.values[key]=v.value;update(true)};controls.append(field((names[r.metric]||r.metric)+(r.kind==="bonus"?" · Bonus":" · Ziel")+" (bisher "+r.minimum+")",v))}
  reason.value=state.reason;reason.maxLength=500;reason.rows=4;reason.disabled=busy||dirty;reason.oninput=()=>{state.reason=reason.value;update(true)};
  function preview(){if(!valid()||busy||dirty)return;request({action:"preview_targets",id:state.id,revision:state.revision,changes:changes(),reason:state.reason.trim()},r=>{if(r?.preview!==true||r.revision!==state.revision)throw Error("invalid_target_preview");state.preview=r})}
  function apply(){if(!valid()||busy||dirty||!state.preview)return;request({action:"adjust_targets",id:state.id,revision:state.revision,changes:changes(),reason:state.reason.trim()},adopt)}
  const actions=n("div","","actions");actions.append(previewBtn,applyBtn,button("Abbrechen",()=>{targetAdjustment=null;render()},busy));
  panel.append(controls,field("Öffentliche Begründung (Pflicht)",reason),pending,actions);update();root.append(panel);
 }
 function render(){
  stopFinalization();root.replaceChildren();
  root.setAttribute("aria-busy",String(busy));
  const toolbar=n("div","","actions grind-owner-toolbar");
  function fillToolbar(){
   toolbar.replaceChildren();toolbar.dataset.dirty=String(dirty);
   if(!testMode)toolbar.append(button("Neue Verlosung",()=>{if(!dirty)fresh();else{message="Bitte Entwurf zuerst speichern oder verwerfen.";render()}},busy),
    button("Testen",()=>{if(!dirty)fresh(true)},busy||dirty),
    button("Kampagnen aktualisieren",()=>{if(!dirty)listLoad()},busy||dirty));
   if(dirty){for(const b of toolbar.children)b.hidden=true;toolbar.append(button(testMode?"Test beenden":"Entwurf verwerfen",()=>{testMode=false;dirty=false;draft=null;current=null;publication=null;message="";listLoad()},busy))}
  }
  fillToolbar();root.append(toolbar);
  if(testMode)root.append(n("h3","Testmodus · nur Beispieldaten"),n("p","Zeitraum und Ziele ausprobieren. Keine Kampagne, kein Tracking und kein offizieller Gewinner werden gespeichert.","statusline"));
  if(list.length&&!testMode&&!dirty){
  const picker=select([["","Gespeicherte Verlosung wählen"],...list.map(x=>[x.id,x.title+" · "+x.start+" – "+x.end])],current?.id||"");
  picker.classList.add("grind-saved-picker");picker.disabled=busy;picker.onchange=()=>{if(picker.value)read(picker.value)};root.append(field("Verlosung",picker));}
  if(busy && !draft){
   const initial=n("p","Verlosungen werden geladen …","cwl-read-start");
   initial.setAttribute("role","status");root.append(initial);return;
  }
  if(message){const m=n("p",message,"statusline");m.setAttribute("role","status");if(busy){
   if(reading){
    toolbar.lastElementChild?.setAttribute("aria-busy","true");m.classList.add("cwl-read-caption");
   }else m.dataset.cwlLoading="true";
  }root.append(m)}
  if(!draft){if(message)return;root.append(n("p",list.length?"Wähle eine gespeicherte Verlosung oder erstelle eine neue.":"Noch keine Grind-Verlosung. Erstelle eine Verlosung oder probiere sie unverbindlich aus.","statusline"));return}
  const date=current?.today||today(),timed=Object.hasOwn(draft,'startTime'),started=!!current&&(current.startAt?current.started===true||clock().getTime()>=Date.parse(current.startAt):date>=draft.start),ended=!!current&&(current.endAt?current.ended===true||clock().getTime()>=Date.parse(current.endAt):date>draft.end),locked=!!current?.official;
  if(locked||current?.closedAt){renderPublication();renderReportInbox();}
  if(current?.closedAt){const panel=n("section","","grind-draw-status");panel.append(n("h3","Ohne Gewinner abgeschlossen"),n("p","Keine gültigen Lose vorhanden. Es wurde kein Gewinner gezogen.","statusline"),n("p","Abgeschlossen: "+localLabel(current.closedAt),"statusline"));root.append(panel);return;}
  if(locked){
   const initial=current.official,history=Array.isArray(current.replacementDraws)?current.replacementDraws:[],o=history.at(-1)||initial;
   const animate=animateNextDraw;animateNextDraw=false;
   const drawRows=wheelRows(o.pool),drawTotal=ticketTotal(drawRows),weighted=weightedPool(drawRows);
   const audit=n("details"),review=n("section","","goldpass-player grind-winner-review"),reviewState=current.winnerReview?.status;
   root.append(renderDrawReveal({winnerName:o.winner.name,winnerTag:o.winner.tag,animate,weighted,forfeited:reviewState==="unawarded",pendingReview:reviewState==="pending"||reviewState==="not_confirmed",
    rows:drawRows,ticket:o.ticket,subtitle:drawTotal+" gültige Lose · "+(history.length?"Nachziehung "+history.length:"Erste Ziehung"),onReveal:()=>{audit.hidden=false;review.hidden=false}}));
   audit.hidden=animate&&!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
   review.hidden=audit.hidden;
   if(["pending","confirmed","not_confirmed","unawarded"].includes(reviewState)){
    review.append(n("h3","Gewinnübergabe"),n("p",reviewState==="unawarded"?"Verlosung ohne Gewinnvergabe abgeschlossen.":o.winner.name+" · "+(reviewState==="confirmed"?"Discord bestätigt":reviewState==="not_confirmed"?"Discord noch nicht bestätigt · Übergabe offen":"Discord-Mitgliedschaft prüfen"),"statusline"));
    if(reviewState!=="confirmed"&&reviewState!=="unawarded"){const actions=n("div","","actions grind-winner-review-actions");actions.append(button("Discord bestätigen",()=>reviewWinner(true),busy));if(reviewState==="pending")actions.append(button("Noch nicht bestätigt",()=>reviewWinner(false),busy));review.append(actions,n("small",Array.isArray(current.replacementDraws)?"Die Gewinnübergabe bleibt offen, bis du den Spieler bestätigt hast oder bewusst einen Ersatz ziehst.":"Nur den gezogenen Spieler prüfen. Keine automatische Ersatzziehung.","statusline"))}
    if(reviewState==="confirmed"){
     if(current.winnerReview.handedAt)review.append(n("p","Goldpass übergeben · "+new Date(current.winnerReview.handedAt).toLocaleString("de-AT",{timeZone:"Europe/Vienna"}),"statusline"));
     else if(handoverAvailable)review.append(n("p","Discord ist bestätigt. Die tatsächliche Goldpass-Übergabe ist noch nicht erfasst.","statusline"),button("Goldpass übergeben",handover,busy||dirty));
     else review.append(n("p","Discord ist bestätigt. Die Übergabebestätigung ist auf diesem Server noch nicht verfügbar.","statusline"));
    }
    if(reviewState==="not_confirmed"&&Array.isArray(current.replacementDraws)){
     const remaining=o.pool.filter(p=>p.tag!==o.winner.tag&&!(o.winner.groupKey&&p.groupKey===o.winner.groupKey));
     {
      const reason=n("select");reason.setAttribute("aria-label","Grund für Nachziehung");
      for(const [value,label] of [["unclaimed","Gewinn nicht eingefordert"],["declined","Spieler verzichtet"],["ineligible","Teilnahmebedingung nicht erfüllt"]]){const opt=n("option",label);opt.value=value;reason.append(opt)}
      if(remaining.length)review.append(n("p","Falls die Gewinnübergabe nicht zustande kommt, kannst du aus "+ticketTotal(wheelRows(remaining))+" verbleibenden Losen einen Ersatz ziehen."),reason,button("Ersatz ziehen",()=>replaceWinner(reason.value),busy));
      else review.append(n("p","Keine weiteren gültigen Lose vorhanden. Du kannst die Verlosung ohne Gewinnvergabe abschließen.","statusline"),reason,button("Ohne Gewinnvergabe abschließen",()=>replaceWinner(reason.value,true),busy));
     }
    }
    root.append(review);
   }
   audit.append(n("summary","Gespeicherter Teilnehmer- und Zielstand"),
    n("p",(Number.isInteger(o.ticket)?"Losindex "+(o.ticket+1)+" von "+drawTotal+" · ":"")+"Prüfsumme: "+o.witness,"statusline"));
   if(initial.rules?.some(r=>r.metric==="onePerPerson"))audit.append(n("p",(weighted?"Lose ausschließlich vom ausgewählten qualifizierten Account. ":"Ein Los je zugeordneter Person. ")+"Gewinn-Account: qualifizierter Hauptaccount, sonst erster qualifizierter Spielertag. Keine Zusammenrechnung von Leistungen.","statusline"));
   for(const p of initial.rows)audit.append(n("p",p.name+" · "+p.status+" · "+p.checks.map(x=>names[x.metric]+": "+(x.value??x.status)).join(" / "),"statusline"));
   if(weighted)audit.append(n("p",drawRows.map(p=>p.name+": "+p.tickets+" Lose").join(" · "),"statusline"));
   root.append(button("Ziehung erneut ansehen",()=>{animateNextDraw=true;render()}),audit);if(history.length){const h=n("details");h.append(n("summary","Bisherige Ziehungen"));for(const [i,d] of [initial,...history].entries())h.append(n("p",(i?"Nachziehung "+i:"Erste Ziehung")+" · "+d.winner.name+" · "+(i<history.length||reviewState==="unawarded"?"Gewinn verfallen":"Aktuelle Ziehung"),"statusline"));root.append(h)}return;
  }
  // Keep the existing validated controls and callbacks, but render them in independent panels.
  const navigation=n("nav","","grind-owner-nav"),sections=[["event","Event"],["goals","Ziele"],["qualification","Qualifikation"],["players","Teilnehmer & Ziehung"]];
  navigation.setAttribute("aria-label","Grind-Verwaltung");root.append(navigation);
  const panels={};
  let activeStart=root.children.length;
  function collect(id){
   const p=n("section","","grind-owner-panel");p.dataset.grindPanel=id;
   while(root.children.length>activeStart)p.append(root.children[activeStart]);
   root.append(p);panels[id]=p;activeStart=root.children.length;
  }
  let periodEdited=false;
  function show(id,fromTap=false){if(fromTap&&periodEdited){section=id;render();return}section=id;for(const [k,p] of Object.entries(panels))p.hidden=k!==id;for(const b of navigation.children)b.setAttribute("aria-pressed",String(b.dataset.section===id));if(fromTap&&navigation.isConnected&&typeof navigation.getBoundingClientRect==="function"){const win=navigation.ownerDocument.defaultView;if(win?.matchMedia?.("(max-width: 700px)").matches){win.requestAnimationFrame(()=>{if(!navigation.isConnected)return;const header=navigation.ownerDocument.querySelector(".topbar"),top=header?.getBoundingClientRect().bottom??0,r=navigation.getBoundingClientRect();if(r.top<top+8||r.bottom>win.innerHeight-110)win.scrollBy({top:r.top-top-8,behavior:"instant"})})}}}
  for(const [id,title] of sections){const b=button(title,()=>show(id,true));b.dataset.section=id;navigation.append(b)}
  const settings=n("div","","goldpass-controls grind-owner-period");settings.dataset.timed=String(timed);
  // Native iOS/WebKit time pickers close when their input node is replaced.
  // Keep the entire period editor mounted during changes; refresh other
  // panels only when navigating or saving, never during the native picker.
  function periodChange(key,e){
   if(busy||started||e.disabled||!e.isConnected||draft[key]===e.value)return;
   draft[key]=e.value;periodEdited=true;
   if(!dirty){
    dirty=true;fillToolbar();
    root.querySelector(".grind-saved-picker")?.closest("label")?.remove();
    for(const b of root.querySelectorAll(".grind-owner-publication button,.grind-delete-campaign"))b.disabled=true;
   }
   const saveControl=root.querySelector(".grind-owner-save button");if(saveControl)saveControl.disabled=false;
   updatePeriodSummary();
  }
  const title=input("text",draft.title),start=input("date",draft.start),end=input("date",draft.end);
  title.maxLength=80;title.disabled=busy;title.onchange=()=>{draft.title=title.value;dirty=true;render()};
  for(const [key,e] of [["start",start],["end",end]]){e.disabled=busy||started;e.oninput=e.onchange=()=>periodChange(key,e)}
  const nameField=field("Name der Veranstaltung",title);nameField.classList.add("grind-period-name");settings.append(nameField);
  if(timed)settings.append(n("h4","Eventbeginn","grind-period-heading"));
  settings.append(field("Start",start));
  if(timed){const st=input("time",draft.startTime);st.step="60";st.disabled=busy||started;st.oninput=st.onchange=()=>periodChange("startTime",st);settings.append(field("Startzeit",st))}
  if(timed)settings.append(n("h4","Eventende","grind-period-heading"));
  settings.append(field(timed?"Ende":"Ende (einschließlich)",end));
  if(timed){const et=input("time",draft.endTime);et.step="60";et.disabled=busy||started;et.oninput=et.onchange=()=>periodChange("endTime",et);settings.append(field("Endzeit",et))}
  root.append(settings);
  const timeSummary=n(timed?"p":"small","","statusline"),daySummary=n("p","","statusline");
  const prediction=n("p","","statusline");
  function updatePeriodSummary(){
   try{const f=forecast();prediction.textContent=f.text;prediction.className=f.invalid||f.confirm?"goldpass-estimate-warning":"statusline"}catch{prediction.textContent=""}
   timeSummary.className="statusline";
   if(timed){
    try{draftTiming(draft);timeSummary.textContent=(current?.official?"Abgeschlossen":ended?"Beendet":started?"Aktiv":current?"Geplant":"Entwurf")+" · Österreichische Lokalzeit (Europe/Vienna). Die Endzeit ist die letzte Grenze, nicht das Ende des Kalendertags."}catch{timeSummary.textContent="Beginn und Ende müssen gültig sein; das Ende muss nach dem Start liegen.";timeSummary.className="goldpass-estimate-warning"}
   }else timeSummary.textContent=current?"Bestehendes Event: Beginn 00:00 Uhr, letzter Tag vollständig.":"Kalendertage ohne Uhrzeit. Exakte Zeiten sind derzeit nicht verfügbar.";
   try{const p=activityPeriod(draft.start,draft.end);daySummary.textContent=p.days+" Kalendertage · Zeitzone Europe/Vienna"}catch{daySummary.textContent="Ungültiger Zeitraum."}
  }
  updatePeriodSummary();root.append(timeSummary,daySummary);if(!started)root.append(prediction);
  if(started)root.append(n("p","Zeitraum und Grundstruktur sind seit Eventbeginn gesperrt. Laufende Zielsenkungen erfolgen separat unter Ziele.","statusline"));
  renderPublication();
  renderReportInbox();
  if(deleteAvailable&&current&&!locked&&!testMode){const remove=button(started&&!ended?"Verlosung abbrechen und löschen":"Verlosung löschen",removeCampaign,busy||dirty);remove.classList.add("grind-delete-campaign");root.append(remove)}
  collect("event");
  if(!started){
   root.append(n("h3","Zielvorlagen"),n("p","Wähle die Grind-Stufe und deine Ziele. Vorschläge passen sich dem Zeitraum an; eigene Werte bleiben erhalten, bis du eine Vorlage erneut anwendest. Die Spenden-Richtwerte orientieren sich an regelmäßig aktiven Spielern, nicht an inaktiven Accounts.","statusline"));
   const assumed=input("number",wars);assumed.min="0";assumed.step="1";assumed.placeholder="Automatische Schätzung";assumed.disabled=busy;
   root.append(field("Erwartete normale CWs (optional)",assumed));
   if(raidAvailable||testMode){
    const raidOption=input("checkbox",includeRaid);raidOption.disabled=busy;
    raidOption.onchange=()=>{includeRaid=raidOption.checked;refreshEstimate()};
    root.append(field("Raid-Wochenenden in Zielvorlagen einbeziehen",raidOption));
   }
   const presets=n("div","","goldpass-controls"),estimate=n("div","","goldpass-estimate");
   estimate.setAttribute("aria-live","polite");
   const options=ACTIVITY_PRESETS.map(p=>{
    const cell=n("div"),b=button(p.name,()=>{applyPreset(p.id);render()},busy),summary=n("p","","statusline");
    b.classList.add("goldpass-preset");b.setAttribute("aria-pressed","false");
    cell.append(b,n("p",p.description,"statusline"),summary);presets.append(cell);return {p,b,summary};
   });
   const ruleKey=rules=>JSON.stringify(goalsOnly(rules).map(r=>[r.metric,r.minimum]).sort((a,b)=>a[0].localeCompare(b[0])));
   function refreshEstimate(){
    estimate.replaceChildren();
    try{
     const opts=presetOptions();
     const selected=goalsOnly(draft.rules).filter(x=>typeof x.minimum==="number"&&!isCwl(x.metric)&&!legacyRaid(x.metric)).map(x=>x.metric);
     if(includeRaid&&!selected.includes("raidCompletedWeekends"))selected.push("raidCompletedWeekends");
     const scenarios=options.map(({p})=>{const s=presetTargets(p.id,draft.start,draft.end,{...opts,selectedMetrics:selected});return {...s,rules:[...s.rules,...draft.rules.filter(r=>isNewSource(r.metric)&&!Object.hasOwn(s.suggestions,r.metric))]}});
     const a=scenarios[0].assumptions,calendar=scenarios[0].calendar;
     estimate.append(n("p",a.normalWars+" normale CWs · maximal "+a.maximumStars+" Sterne · "+a.maximumAttacks+" Angriffe je Spieler.","statusline"),
      n("p",a.estimated?"Schätzung: 2 normale CWs/Woche, Tage 1–7 je Monat ausgenommen. Tatsächlicher Spielplan kann abweichen.":"Eigene CW-Anzahl. Tatsächliche Einsätze können abweichen.","statusline"));
     estimate.append(n("p",(presetOptions().byEnd?"Voraussichtlich im Zeitraum beendet: ":"Voraussichtlich vollständig im Zeitraum: ")+calendar.raid.full+" Raid-Wochenenden · "+calendar.ranked.full+" Ranked-Turniere (außer Legende I).","statusline"));
     estimate.append(n("small","Clanspiele: "+calendar.clanGames.full+" vollständige Runde(n) · "+calendar.clanGames.partial+" angebrochene · "+(calendar.clanGames.confirmed?"Dezember-Termin bestätigt (22.–28.12.2026).":"Termine außerhalb Dezember 2026 sind Schätzungen.")+" Ranked-Ziele sind zeitanteilige Vorschläge; das Angriffslimit hängt von der Liga ab.","statusline"));
     if(selected.includes("clanGamesPoints")&&calendar.clanGames.full===0)estimate.append(n("p","Keine vollständige Clanspielrunde im Zeitraum. Ein bereits manuell gewähltes Ziel bleibt erhalten; bitte Termin und Erreichbarkeit prüfen.","goldpass-estimate-warning"));
     if(a.boostedDays>0)estimate.append(n("small","Multiplayer: für Battle Options (9.–23.12.) werden die betroffenen Tage als Planungsannahme um 25 % höher angesetzt.","statusline"));
     for(const [i,{b,summary}] of options.entries()){
      const scenario=scenarios[i],same=ruleKey(scenario.rules)===ruleKey(draft.rules);
      b.disabled=busy;b.setAttribute("aria-pressed",String(same));
      const stars=scenario.rules.find(r=>r.metric==="cwStars")?.minimum;
      const raidGoal=scenario.rules.find(r=>r.metric==="raidCompletedWeekends");
      summary.textContent=scenario.rules.map(r=>r.metric==="donations"?r.minimum.toLocaleString("de-AT")+" Spenden":r.metric==="cwStars"?r.minimum+" CW-Sterne":r.metric==="raidCompletedWeekends"?r.minimum+" volle Raid-Wochenenden":r.minimum+" "+names[r.metric]).join(" · ")+(stars===undefined&&!a.normalWars?" · kein CW-Sternziel":"");
     }
     const caps={cwStars:a.maximumStars,cwAttacks:a.maximumAttacks,cwTriples:a.maximumAttacks,raidCompletedWeekends:calendar.raid.full};
     const warnings=draft.rules.filter(r=>Object.hasOwn(caps,r.metric)&&r.minimum>caps[r.metric]);
     if(warnings.length)estimate.append(n("p","⚠ "+warnings.map(r=>names[r.metric]+": "+r.minimum+" verlangt, maximal "+caps[r.metric]+" bei der angenommenen CW-Anzahl").join("; ")+". Prüfe die Ziele oder korrigiere die CW-Anzahl.","goldpass-estimate-warning"));
     if(!a.normalWars)estimate.append(n("p","Keine normalen CWs eingeplant. Die Vorlagen enthalten deshalb kein CW-Sternziel.","statusline"));
    }catch{
     for(const {b,summary} of options){b.disabled=true;b.setAttribute("aria-pressed","false");summary.textContent=""}
     estimate.append(n("p","Bitte gültigen Zeitraum und eine realistische ganze CW-Anzahl eingeben.","goldpass-estimate-warning"));
    }
   }
   assumed.oninput=()=>{wars=assumed.value;refreshEstimate()};
   root.append(presets,estimate);refreshEstimate();
  }else root.append(n("p","Der normale Zieleditor bleibt nach dem Start gesperrt. Teilnahmeentscheidungen bleiben bearbeitbar.","statusline"));
  if(started&&!ended&&!locked)renderTargetAdjustment();
  root.append(n("h3","Ziele"));
  const selectableMetrics=[...metrics.filter(([key])=>(!isCwl(key)&&key!=="voted"&&key!=="discord")||draft.rules.some(r=>r.metric===key)),...raidMetrics.filter(([key])=>draft.rules.some(r=>r.metric===key)||!legacyRaid(key)&&(raidAvailable||testMode)),
   ...battleMetrics.filter(([key])=>battleReady(key)||testMode||draft.rules.some(r=>r.metric===key)),
   ...gamesMetrics.filter(([key])=>gamesAvailable||testMode||draft.rules.some(r=>r.metric===key))];
  if(containsCwl(draft.rules))root.append(n("p","Bisherige CWL-Ziele bleiben unverändert gültig. CWL hat künftig ihre eigene Verlosung. Bei einer Änderung der Ziele müssen die CWL-Ziele entfernt werden.","statusline"));
  if(draft.rules.some(r=>isGames(r.metric)))root.append(n("p","Clanspiele: Erfassung über den beobachteten Games-Champion-Zähler. Echte Punkte können erst während der Spiele überprüft werden. Als Wahlziel empfehlen; fehlende Daten bleiben offen.","statusline"));
  if(containsLegacyRaid(draft.rules))root.append(n("p","Alte Raid-Angriffe/Stadtgold-Ziele bleiben für unveränderte Kampagnen erhalten. Neue Ziele nutzen nur vollständige Wochenenden.","statusline"));
  const suggested=suggestions();
  if(!started){try{const f=forecast();root.append(n("p",f.text,f.invalid||f.confirm?"goldpass-estimate-warning":"statusline"))}catch{}}
  for(const [metric,label,def] of selectableMetrics){
   const rule=draft.rules.find(r=>r.metric===metric),line=n("div","","goldpass-goal");
   const enabled=input("checkbox",!!rule);enabled.disabled=busy||started||(!rule&&metric==="raidCompletedWeekends"&&!suggested[metric])||isRaid(metric)&&!raidAvailable&&!testMode&&!rule||(!rule&&def!==true&&!Object.hasOwn(suggested,metric)&&!legacyRaid(metric)&&!isCwl(metric)&&!isNewSource(metric));
   enabled.onchange=()=>{draft.rules=draft.rules.filter(r=>r.metric!==metric);if(enabled.checked)draft.rules.push({metric,minimum:suggested[metric]??def});if(metric==="raidCompletedWeekends")includeRaid=enabled.checked;reconcilePolicy();dirty=true;render()};
   const toggle=n("label");toggle.append(enabled,n("span",label));line.append(toggle);
   if(rule&&def!==true){
    const val=input("number",rule.minimum);val.min="0";val.step="1";val.disabled=busy||started||isCwl(metric)||legacyRaid(metric);
    val.onchange=()=>{rule.minimum=val.value===""?NaN:Number(val.value);dirty=true;render()};
    val.setAttribute("aria-label","Mindestziel "+label);line.append(val);
   }
   if(!rule&&Object.hasOwn(suggested,metric))line.append(n("small","Vorschlag: "+suggested[metric].toLocaleString("de-AT"),"statusline"));
   root.append(line);
  }
  if(raidAvailable||testMode)root.append(n("p",presetOptions().byEnd?"Endet ein Raid im Event, zählen alle Angriffe dieses Wochenendes, auch vor Eventstart. Erst der bestätigte Endstand mit allen persönlich verfügbaren Angriffen zählt als volles Wochenende.":"Ein Raid-Wochenende zählt, wenn alle persönlich verfügbaren Angriffe genutzt wurden (5/5 oder 6/6). Stadtgold spielt keine Rolle.","statusline"));
  if(homeAvailable||rankedAvailable||legendAvailable||gamesAvailable||testMode)root.append(n("p","Ranked und Multiplayer skalieren mit der gewählten Grind-Stufe und Dauer. Clanspiele-Ziele skalieren je vollständiger Runde, nicht je Tag. Alle Vorschläge sind frei editierbar; Stufe erneut wählen, um sie bewusst anzuwenden. Multiplayer zählt nur Siege; fehlende Beobachtungen werden nicht als null ausgegeben.","statusline"));
  collect("goals");
  renderPolicy(started);
  const group=input("checkbox",draft.rules.some(r=>r.metric==="onePerPerson"));group.disabled=busy||started;
  group.onchange=()=>{draft.rules=draft.rules.filter(r=>r.metric!=="onePerPerson");if(group.checked)draft.rules.push(personRule);dirty=true;render()};
  const groupField=field(policyOf(draft.rules)?"Mehrfachaccounts als eine Person werten":"Nur ein Los pro Person",group);groupField.classList.add("grind-inline-checkbox");root.append(groupField,n("small","Verknüpfte Accounts: Nur ein qualifizierter Account zählt. Leistungen werden nicht addiert. Verknüpfung in der Clanverwaltung.","statusline"));
  const unavailable=[...(!raidAvailable?["Raid"]:[]),...(!rankedAvailable?["Ranked"]:[]),...(!legendAvailable&&draft.rules.some(r=>r.metric.startsWith("legend"))?["Legende"]:[]),...(!homeAvailable?["Multiplayer"]:[]),...(!gamesAvailable?["Clanspiele"]:[])];
  if(!testMode&&unavailable.length)root.append(n("p",unavailable.join(", ")+" folgen nach tatsächlicher API-/Tracking-Prüfung. Spenden und normale Clankriege nutzen die vorhandenen Beobachtungen.","statusline"));
  root.append(n("p","Gewinnübergabe: Nur der gezogene Spieler muss auf Discord sein. Keine Abstimmung nötig.","statusline"));
  collect("qualification");
  if(testMode){
   const rules=goalsOnly(draft.rules);
   const sample=[["#P02","Beispiel A",5200,42,18,10,18,7,4,true,true],["#P08","Beispiel B",4100,30,14,8,12,5,3,true,true],["#P09","Beispiel C",2500,24,12,6,9,4,2,true,false],["#P0Y","Beispiel D",800,9,5,2,6,3,1,false,true],["#P0P","Beispiel E",null,20,10,5,12,5,3,undefined,true]];
   try{
    if(!rules.length)throw Error("no_rules");
    const rows=sample.map(([tag,name,...values],i)=>({tag,name,evidence:{
     ...Object.fromEntries(metrics.slice(0,4).flatMap(([k],j)=>values[j]===null?[]:[[k,{value:values[j],coverage:"complete"}]])),
     ...Object.fromEntries(raidMetrics.map(([k],j)=>[k,{value:[[18,3,42000],[12,2,26000],[11,1,19000],[5,0,8000],[0,0,0]][i][j],coverage:"complete"}])),
     ...Object.fromEntries([...battleMetrics,...gamesMetrics].map(([k],j)=>[k,{value:[[80,180,30,80,170,160,360,55,4000],[65,135,22,55,115,110,220,35,3500],[45,90,12,40,80,80,160,20,2000],[20,35,4,12,20,30,50,5,500],[0,0,0,0,0,0,0,0,0]][i][j],coverage:"complete"}]))
    },marks:{discord:values[7],voted:values[8]}}));
    const preview=campaignPreview({...draft,rules,qualificationPolicy:policyOf(draft.rules)},rows,draft.end);
    root.append(n("h3","Beispiel-Fortschritt"),n("p",preview.qualified+" qualifiziert · "+preview.unknown+" offen"+(Number.isSafeInteger(preview.totalTickets)?" · "+preview.totalTickets+" Lose":"")+" · fiktive, feste Werte, getrennte Personen","statusline"));
    const pool=preview.rows.filter(x=>x.status==="qualified").map(x=>({tag:x.tag,name:x.name,tickets:x.tickets??1}));
    for(const p of preview.rows){
     const row=n("div","","goldpass-player"),head=n("div","","goldpass-player-head");
     head.append(n("strong",p.name),n("span",({qualified:"Qualifiziert",unknown:"Offen",unmet:"Nicht erfüllt",excluded:"Ausgeschlossen"})[p.status]));row.append(head);
     if(p.categories)row.append(n("p",p.optionalMet+"/"+p.minimumOptionalCategories+unitLabel(draft.rules," Wahlziele · "," Wahlkategorien · ")+p.baseTickets+" Grundlose + "+p.bonusTickets+" Bonuslose","statusline"));
     row.append(n("p",p.results.map(x=>names[x.metric]+": "+(x.value===null?"–":typeof x.value==="boolean"?(x.value?"Ja":"Nein"):x.value+" / "+x.minimum)).join(" · "),"statusline"));root.append(row);
    }
    const result=n("div");
    root.append(button("Testziehung starten",()=>{if(!testMode||key(context())!==scope||!pool.length)return;
     try{const pick=sampleRaffle({rows:pool,total:ticketTotal(pool)}),winner=pool.find(p=>p.tag===pick.winnerTag);result.replaceChildren(renderDrawReveal({winnerName:winner.name,winnerTag:winner.tag,rows:pool,ticket:pick.ticket,weighted:weightedPool(pool),test:true,animate:true,subtitle:"Beispieldaten · nicht gespeichert"}))}catch{result.textContent="Testziehung nicht verfügbar."}
    },!pool.length),result);
   }catch{root.append(n("p","Bitte einen gültigen Zeitraum und mindestens ein gültiges Ziel wählen.","statusline"))}
   collect("players");show(section);return;
  }
  const saveBtn=button(current?"Änderungen speichern":"Verlosung anlegen",save,busy||!dirty);const savebar=n("div","","grind-owner-save");saveBtn.classList.add("primary");savebar.append(saveBtn);root.append(savebar);activeStart=root.children.length;
  if(!current){navigation.lastElementChild.disabled=true;show(section==="players"?"event":section);return;}
  const drawStatus=grindDrawStatus(current,{ended,dirty,now:clock().getTime()}),drawPanel=n("section","","grind-draw-status");
  drawPanel.dataset.drawState=drawStatus.kind;
  drawPanel.append(n("h3",drawStatus.title),n("p",drawStatus.detail,"statusline"));
  if(current.endAt)drawPanel.append(n("p","Eventende: "+localLabel(current.endAt),"statusline"));
  if(current.drawReadyAfter)drawPanel.append(n("p","Frühestmögliche Ziehung: "+localLabel(current.drawReadyAfter),"statusline"));
  drawPanel.append(n("p",(current.qualified||0)+" qualifiziert · "+ticketTotal(wheelRows(current.pool||[]))+" gültige Lose","statusline"));
  const drawButton=button("Gewinner offiziell ziehen",draw,busy||!drawStatus.allowed);drawButton.classList.add("primary");drawPanel.append(drawButton);
  if(drawStatus.kind==="empty"&&current.rows?.length&&current.witness)drawPanel.append(button("Ohne Gewinner abschließen",closeEmpty,busy||dirty));
  const reload=button("Fortschritt neu laden",()=>read(current.id),busy||dirty);
  reload.dataset.grindReload="";
  root.append(drawPanel,n("h3","Fortschritt"),n("p",current.qualified+(current.onePerPerson?" qualifizierte Personen":" qualifiziert")+" · "+current.unknown+" Accounts noch nicht eindeutig · "+(current.rows||[]).length+" beobachtete Teilnehmer","statusline"),
   reload);
  if(ended&&current.startAt&&current.witness&&(current.unknown>0||current.pendingBonus>0)){
   const diag=n("section","","grind-draw-status");
   diag.append(n("h3","Offene Nachweise"),n("p","Prüft die vorhandenen Beobachtungen. Keine automatische Änderung der Qualifikation.","statusline"));
   diag.append(button(coverageReview?"Nachweise erneut prüfen":"Offene Nachweise prüfen",()=>{
    if(!current||dirty||busy)return;
    const id=current.id,witness=current.witness,revision=current.revision;
    request({action:"coverage_review",id,witness},r=>{
     if(r?.id!==id||r?.witness!==witness||r?.revision!==revision||r?.diagnosticOnly!==true||!Array.isArray(r.rows))throw Error("activity_evidence_changed");
     coverageReview=r;
    });
   },busy||dirty));
   if(coverageReview?.id===current.id&&coverageReview.witness===current.witness&&coverageReview.revision===current.revision&&!dirty){
    const labels={invalid_or_unfinished:"Zeitraum nicht auswertbar",missing_baseline:"Anfangsnachweis fehlt",missing_closing_sample:"Abschlussstand fehlt",missing_counter:"Spendenwert fehlt",membership_change:"Clanwechsel oder Austritt",counter_reset:"Zähler-Reset",observation_gap:"Abfragelücke",possible_season_boundary:"Möglicher Saison-Reset",inconsistent_lower_bound:"Widersprüchliche Spendenwerte",bounded_observations:"Spendenbereich ermittelt (vorläufig)",no_polls:"Keine Kampflog-Abfragen",no_usable_polls:"Keine verwertbaren Kampflog-Abfragen",missing_closing_poll:"Abschlussabfrage fehlt",log_window_gap:"Kampflog-Zeitlücke",battle_conflict:"Widersprüchliche Angriffe",membership_unresolved:"Clan-Zugehörigkeit ungeklärt",observed_log_chain:"Kampflog-Kette ohne erkennbare Lücke (vorläufig)"};
    const counts=new Map();
    for(const p of coverageReview.rows){for(const [source,d] of [["Spenden",p.donations],["Kampflog",p.battle]])if(d){const label=source+": "+(labels[d.reason]||"Nachweis ungeklärt");counts.set(label,(counts.get(label)||0)+1)}if(!p.donations&&!p.battle)counts.set("Andere Ziele / Bonuswertung",(counts.get("Andere Ziele / Bonuswertung")||0)+1)}
    diag.append(n("p",coverageReview.rows.length+" Accounts geprüft · keine Teilnahmeentscheidung geändert","statusline"));
    for(const [label,count] of [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"de-AT")))diag.append(n("p",count+" × "+label,"statusline"));
    const details=n("details");details.append(n("summary","Betroffene Spieler ("+coverageReview.rows.length+")"));
    for(const p of coverageReview.rows){
     const parts=[];
     if(p.donations){const d=p.donations;parts.push("Spenden: "+(labels[d.reason]||"Offen")+(Number.isSafeInteger(d.candidateUpperBound)?" · "+d.lowerBound+"–"+d.candidateUpperBound+" (vorläufig)":""))}
     if(p.battle){const d=p.battle;parts.push("Kampflog: "+(labels[d.reason]||"Offen"))}
     details.append(n("p",p.name+" · "+(parts.join(" · ")||"Andere Ziele / Bonuswertung"),"statusline"));
    }
    diag.append(details);
    if(current.pool?.length&&current.drawReadyAfter&&clock().getTime()>=Date.parse(current.drawReadyAfter)){
     diag.append(n("p","Nur wenn du die offenen Nachweise geprüft hast: Unbelegte Teilnahmen werden ausgeschlossen; nachgewiesene Grund- und Bonuslose bleiben erhalten. Keine Ziehung.","statusline"),button("Nur belegte Lose übernehmen",confirmedReview,busy||dirty));
    }
   }
   root.append(diag);
  }
  const trackingInfo=n("details","","grind-owner-tracking-info");trackingInfo.append(n("summary","Wie werden Aktivitäten gewertet?"),n("p","Belegte Untergrenzen, nicht lückenlose Aktivität. Nur eindeutig im Zeitraum belegte Spenden werden angerechnet; frühere Zuwächse bleiben bei einem Zählerreset erhalten. CWs zählen nach gespeichertem Kriegsstart; nur abgeschlossene Kriege. Discord-Mitgliedschaft erst beim Gewinn prüfen; keine Abstimmung für neue Events.","statusline"));root.append(trackingInfo);
  if(Number.isSafeInteger(current.totalTickets))root.append(n("p",current.totalTickets+" bestätigte Lose"+(current.pendingBonus?" · "+current.pendingBonus+" Bonuswertungen noch offen":""),"statusline"));
  if(current.raidCoverage){
   const c=current.raidCoverage;
   root.append(n("p",c.verifiedWeekends+" belegte Raid-Wochenenden"+(c.conflictingStarts?" · widersprüchliche Daten: "+c.conflictingStarts:"")+(c.boundaryStarts?" · angebrochene Zeiträume: "+c.boundaryStarts:"")+". Fehlende Wochenenden bleiben offen.","statusline"));
  }
  if(Array.isArray(current.pool)&&current.pool.length){
   const testResult=n("div"),test=button("Testziehung starten",()=>{
    if(dirty||busy||key(context())!==scope)return;
    try{const rows=wheelRows(current.pool),pick=sampleRaffle({rows,total:ticketTotal(rows)}),winner=rows.find(p=>p.tag===pick.winnerTag);
     testResult.replaceChildren(renderDrawReveal({winnerName:winner.name,winnerTag:winner.tag,rows,ticket:pick.ticket,weighted:weightedPool(rows),test:true,animate:true,subtitle:"Unverbindlich · nicht gespeichert"}));
    }catch{testResult.replaceChildren(n("p","Testziehung nicht verfügbar.","statusline"))}
   },busy||dirty);
   root.append(test,n("p","Testziehung aus dem aktuellen qualifizierten Los-Pool. Kein offizieller Gewinner.","statusline"),testResult);
  }
  const rows=current.rows||[],picker=n("div","","grind-owner-player-picker"),search=input("search",playerQuery),playerList=n("div","","grind-owner-player-list");
  search.placeholder="Spieler suchen …";search.setAttribute("aria-label","Teilnehmer suchen");
  if(rows.length===1&&!selectedPlayer)selectedPlayer=rows[0].tag;
  if(selectedPlayer&&!rows.some(p=>p.tag===selectedPlayer))selectedPlayer=null;
  function fillPlayers(){
   playerList.replaceChildren();
   const q=search.value.trim().toLocaleLowerCase("de-AT");
   const matched=rows.filter(p=>p.name.toLocaleLowerCase("de-AT").includes(q)||p.tag.toLowerCase().includes(q));
   for(const p of matched){const b=button(p.name+" · "+({qualified:"Qualifiziert",unknown:"Offen",unmet:"Nicht erfüllt",excluded:"Ausgeschlossen"}[p.status]||p.status),()=>{selectedPlayer=p.tag;section="players";render()});b.setAttribute("aria-pressed",String(selectedPlayer===p.tag));playerList.append(b)}
   if(!matched.length)playerList.append(n("p","Keine Teilnehmer gefunden.","statusline"));
  }
  search.oninput=()=>{playerQuery=search.value;fillPlayers()};fillPlayers();
  picker.append(search,playerList);root.append(picker);
  if(!selectedPlayer&&rows.length)root.append(n("p","Wähle einen Teilnehmer für Details oder Ausnahmen.","statusline"));
  for(const p of rows.filter(p=>p.tag===selectedPlayer)){
   const card=n("article","","goldpass-player"),head=n("div","","goldpass-player-head");
   head.append(n("strong",p.name),n("span",({qualified:"Qualifiziert",unknown:"Offen / nicht belegt",unmet:"Nicht erfüllt",excluded:"Ausgeschlossen"})[p.status]||p.status));
   card.append(head,n("small",p.tag,"statusline"));
   if(current.onePerPerson&&p.groupKey){
    const groupName=(current.rows||[]).find(x=>x.tag===p.groupKey)?.name||p.groupKey;
    const representative=(current.pool||[]).find(x=>x.groupKey===p.groupKey);
    const description=p.groupKey!==p.tag?"Zweitaccount von "+groupName:"Eigenständiger oder Hauptaccount";
    card.append(n("p",description+(p.status==="qualified"&&representative?(representative.tag===p.tag?" · "+(representative.tickets??1)+" "+((representative.tickets??1)===1?"Los":"Lose")+" für diese Person":" · Los bereits über "+representative.name):""),"statusline"));
   }
   if(p.qualification){
    const q=p.qualification;
    card.append(n("p",q.optionalMet+"/"+q.minimumOptionalCategories+unitLabel(draft.rules," Wahlziele · "," Wahlkategorien · ")+q.baseTickets+" Grundlose + "+q.bonusTickets+" Bonuslose"+(q.bonusPending?" · Bonus noch offen":""),"statusline"));
   }
   for(const check of p.checks||[]){
    const numeric=typeof check.minimum==="number";
    card.append(n("p",names[check.metric]+": "+(numeric?(check.value??"–")+" / "+check.minimum:({met:"Ja",unmet:"Nein",unknown:"Unbekannt"})[check.status])+(numeric?" · "+(check.status==="met"?"Ziel belegt":"Ziel noch nicht belegt"):""),"statusline"));
    if(check.metric==="donations"){
     const ambiguous=p.evidence?.donations?.ambiguousIntervals;
     if(Number.isSafeInteger(ambiguous)&&ambiguous>0)card.append(n("small",ambiguous+" "+(ambiguous===1?"Spendenintervall konnte":"Spendenintervalle konnten")+" nicht eindeutig dem Zeitraum zugeordnet werden und "+(ambiguous===1?"wurde":"wurden")+" nicht angerechnet.","statusline"));
    }
    if(numeric&&!isRaid(check.metric)&&!isGames(check.metric)){const r=draft.rules.find(x=>x.metric===check.metric);if(r)try{const pace=activityGoalPace(r,draft,date);card.append(n("small","Orientierung: "+Math.round(pace.perWeek)+"/Woche · bis heute etwa "+pace.expected,"statusline"))}catch{}}
   }
   const d=draft.decisions[p.tag]||{},discord=select([["","Unbekannt"],["yes","Ja"],["no","Nein"]],p.discord===true?"yes":p.discord===false?"no":"");
   discord.disabled=busy||dirty;discord.onchange=()=>request({action:"discord",player:p.tag,discord:discord.value===""?null:discord.value==="yes",refreshId:current.id},adopt);
   const voted=select([["","Unbekannt"],["yes","Ja"],["no","Nein"]],d.voted===true?"yes":d.voted===false?"no":"");
   voted.disabled=busy;voted.onchange=()=>decision(p.tag,{voted:voted.value===""?undefined:voted.value==="yes"});
   const excluded=input("checkbox",d.excluded===true),organizer=input("checkbox",d.organizer===true);
   excluded.disabled=organizer.disabled=busy;excluded.onchange=()=>decision(p.tag,{excluded:excluded.checked});organizer.onchange=()=>decision(p.tag,{organizer:organizer.checked});
   const opts=n("div","","goldpass-options");if(draft.rules.some(r=>r.metric==="discord"))opts.append(field("Discord (dauerhaft)",discord));if(draft.rules.some(r=>r.metric==="voted"))opts.append(field("Abgestimmt (diese Verlosung)",voted));opts.append(field("Ausschließen",excluded),field("Veranstalter",organizer));opts.classList.add("grind-participation-actions");opts.setAttribute("role","group");opts.setAttribute("aria-label","Teilnahme bearbeiten");card.append(opts);
   if(ended&&(p.status==="unknown"||d.resolution)){
    const resolution=select([["","Noch offen"],["qualify","Nach Prüfung zulassen"],["exclude","Nach Prüfung ausschließen"]],d.resolution||"");
    const note=input("text",d.note||"");note.maxLength=240;resolution.disabled=note.disabled=busy;
    const commit=()=>decision(p.tag,{resolution:resolution.value||undefined,note:note.value||undefined});
    resolution.onchange=commit;note.onchange=commit;
    card.append(field("Manuelle Klärung bei fehlenden Daten",resolution),field("Begründung (erforderlich)",note));
   }
   if(ended&&(p.qualification?.bonusPending||d.bonusConfirmedOnly)){
    const review=input("checkbox",d.bonusConfirmedOnly===true),note=input("text",d.note||"");review.disabled=note.disabled=busy;note.maxLength=240;
    review.onchange=()=>decision(p.tag,{bonusConfirmedOnly:review.checked?true:undefined});
    note.onchange=()=>decision(p.tag,{note:note.value||undefined});
    card.append(field("Nur bestätigte Bonuslose nach Prüfung übernehmen",review),field("Begründung Bonusprüfung",note));
   }
   root.append(card);
  }

  collect("players");show(section);
  // Only refresh a read-only, visible, unchanged saved campaign. Never trigger a draw.
  if(autoRefresh&&current.drawReadyAfter&&!locked&&!dirty&&!busy&&isActive()){
   const win=root.ownerDocument.defaultView,deadline=Date.parse(current.drawReadyAfter),end=Date.parse(current.endAt),now=clock().getTime();
   const boundary=[end,deadline].filter(t=>Number.isFinite(t)&&lastReadAt!==null&&t>lastReadAt).sort((a,b)=>a-b)[0];
   const next=Number.isFinite(boundary)?Math.max(500,boundary-now+500):NaN;
   const refresh=()=>{
    finalizationTimer=null;
    if(!isActive()||!root.isConnected||key(context())!==scope||!current?.id||dirty||busy||current.official)return;
    if(clock().getTime()<boundary){finalizationTimer=win.setTimeout(refresh,Math.min(2147483647,boundary-clock().getTime()+500));return;}
    const focused=root.ownerDocument.activeElement;
    if(root.ownerDocument.hidden||(focused&&root.contains(focused)&&focused.matches("input,textarea,select"))||root.ownerDocument.querySelector("dialog[open]")){
     finalizationTimer=win.setTimeout(refresh,10000);return;
    }
    read(current.id);
   };
   if(win&&Number.isFinite(next)&&drawStatus.kind!=="ready")finalizationTimer=win.setTimeout(refresh,Math.min(next,2147483647));
  }
 }
 return {open(){const c=context();if(!c){reset();scope=null;return false}if(scope!==key(c)){reset();scope=key(c)}if(current&&!dirty)redrawRaffleRead(root,render);else render();if(!dirty)listLoad();return true},
 accessChanged(c){if(key(c)!==scope){reset();scope=null;return false}return true}};
}
