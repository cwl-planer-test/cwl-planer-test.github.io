const labels={donations:"Spenden",cwStars:"CW-Sterne",cwAttacks:"CW-Angriffe",cwTriples:"CW-Dreier",raidCompletedWeekends:"Raid-Wochenenden",rankedAttacks:"Ranked-Angriffe",rankedStars:"Ranked-Sterne",rankedTriples:"Ranked-Dreier",legendAttacks:"Legenden-Angriffe",legendStars:"Legenden-Sterne",homeAttacks:"Multiplayer-Siege",homeStars:"Multiplayer-Sterne",homeTriples:"Multiplayer-Dreier",clanGamesPoints:"Clanspiele-Punkte",discord:"Discord",voted:"Abgestimmt"};
const sources={donations:"Spenden",wars:"Clankriege",raid:"Raid",battle:"Ranked / Multiplayer",games:"Clanspiele"};
const statusLabels={qualified:"Qualifiziert",unknown:"Ziele noch offen",unmet:"Nicht erfüllt",excluded:"Nicht teilnahmeberechtigt"};
const fmt=x=>typeof x==="number"?x.toLocaleString("de-AT"):typeof x==="boolean"?x?"Ja":"Nein":"–";
const timestamp=x=>typeof x==="string"&&Number.isFinite(Date.parse(x))?new Date(x).toLocaleString("de-AT",{timeZone:"Europe/Vienna",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"Noch kein belegter Stand";
const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
export function eventIdFromLocation(location){return eventIdFromHash(location?.hash)||eventIdFromHash(location?.search?.replace(/^\?/,""));}
export function eventIdFromHash(hash){const id=new URLSearchParams(String(hash||"").replace(/^#/,"")).get("event");return uuid(id)?id:null}
const playerId=x=>typeof x==="string"&&/^[0-9a-f]{24}$/.test(x),safeCount=x=>Number.isSafeInteger(x)&&x>=0;
export function validatePublicSnapshot(x){
 if(x?.schemaVersion!==1||typeof x.title!=="string"||!Array.isArray(x.participants)||x.participants.length>1000||!safeCount(x.totalTickets)||!Array.isArray(x.rules)||!Number.isFinite(Date.parse(x.refreshedAt)))throw Error("invalid_snapshot");
 if(x.startAt!=null||x.endAt!=null){if(typeof x.startAt!=="string"||typeof x.endAt!=="string"||!Number.isFinite(Date.parse(x.startAt))||!Number.isFinite(Date.parse(x.endAt))||Date.parse(x.startAt)>=Date.parse(x.endAt))throw Error("invalid_event_time")}
 if(new Set(x.participants.map(p=>p.id)).size!==x.participants.length||x.participants.some(p=>!playerId(p.id)||typeof p.name!=="string"||(p.away!=null&&typeof p.away!=="boolean")||(p.awayLong!=null&&typeof p.awayLong!=="boolean")||(p.organizer!=null&&typeof p.organizer!=="boolean")||(p.organizer===true&&(p.status!=="excluded"||p.tickets!==0))||!Object.hasOwn(statusLabels,p.status)||!safeCount(p.tickets)||!Array.isArray(p.checks)||p.checks.some(c=>!Object.hasOwn(labels,c.metric)||!(safeCount(c.minimum)||c.minimum===true)||!(safeCount(c.value)||typeof c.value==="boolean"||c.value===null)||!["met","unmet","unknown"].includes(c.status))))throw Error("invalid_participants");
 const tags=x.participants.map(p=>p.playerTag).filter(t=>t!=null);
 if(tags.some(t=>typeof t!=="string"||!/^#[0289PYLQGRJCUV]{3,15}$/.test(t))||new Set(tags).size!==tags.length)throw Error("invalid_player_tags");
 if(x.participants.reduce((n,p)=>n+p.tickets,0)!==x.totalTickets)throw Error("invalid_tickets");
 if(x.ruleChanges!=null){
  if(!Array.isArray(x.ruleChanges)||x.ruleChanges.some(h=>!h||!Number.isSafeInteger(h.revision)||!Number.isFinite(Date.parse(h.at))||typeof h.reason!=="string"||h.reason.length<10||h.reason.length>500||!Array.isArray(h.changes)||h.changes.length<1||h.changes.length>24||h.changes.some(c=>!c||!Object.hasOwn(labels,c.metric)||!["goal","bonus"].includes(c.kind)||!safeCount(c.before)||!safeCount(c.after)||c.after<1||c.after>=c.before)))throw Error("invalid_rule_changes");
 }
 if(x.prizeStatus!=null&&(!x.official||!['pending','confirmed','unawarded'].includes(x.prizeStatus)))throw Error('invalid_prize_status');
 if(x.official){
  const o=x.official;
  if(!Array.isArray(o.pool)||!safeCount(o.ticket)||o.ticket>=x.totalTickets||!playerId(o.winnerId)||!x.participants.some(p=>p.id===o.winnerId)||o.pool.some(p=>!playerId(p.id)||!safeCount(p.tickets)||p.tickets===0)||o.pool.reduce((n,p)=>n+p.tickets,0)!==x.totalTickets)throw Error("invalid_official");
  const poolIds=new Set(o.pool.map(p=>p.id));
  if(poolIds.size!==o.pool.length||o.pool.some(p=>!x.participants.some(q=>q.id===p.id&&q.tickets===p.tickets)))throw Error('invalid_official_pool');
  let offset=o.ticket;const winner=o.pool.find(p=>{if(offset<p.tickets)return true;offset-=p.tickets;return false});
  if(winner?.id!==o.winnerId)throw Error("invalid_winner");
 }
 if(x.prizeHandedAt!=null&&(!x.official||x.prizeStatus!=='confirmed'||typeof x.prizeHandedAt!=='string'||!Number.isFinite(Date.parse(x.prizeHandedAt))))throw Error("invalid_prize_handover");
 if(x.replacementDraws!=null){
  if(!x.official||!x.prizeStatus||!Array.isArray(x.replacementDraws)||x.replacementDraws.length>=x.official.pool.length)throw Error("invalid_replacement_history");
  let previous=x.official;
  for(const round of x.replacementDraws){
   const expected=previous.pool.filter(e=>e.id!==previous.winnerId);
   if(!round||!Array.isArray(round.pool)||!expected.length||round.pool.length!==expected.length||round.pool.some((e,i)=>!e||e.id!==expected[i].id||e.tickets!==expected[i].tickets)||!safeCount(round.ticket)||!Number.isFinite(Date.parse(round.drawnAt)))throw Error("invalid_replacement_pool");
   let offset=round.ticket;const winner=round.pool.find(e=>{if(offset<e.tickets)return true;offset-=e.tickets;return false});
   if(!winner||winner.id!==round.winnerId)throw Error("invalid_replacement_winner");
   previous=round;
  }
 }
 if(x.prizeHandedAt!=null&&Number.isFinite(Date.parse((x.replacementDraws?.at(-1)||x.official)?.drawnAt))&&Date.parse(x.prizeHandedAt)<Date.parse((x.replacementDraws?.at(-1)||x.official).drawnAt))throw Error("invalid_prize_handover");
 if(x.prizeStatus==="unawarded"&&(x.replacementDraws?.at(-1)||x.official).pool.length!==1)throw Error("invalid_unawarded_pool");
 if(x.closedAt!=null&&(!Number.isFinite(Date.parse(x.closedAt))||x.official||x.totalTickets!==0||x.participants.some(p=>p.status==="unknown"||p.status==="qualified")))throw Error("invalid_empty_closure");
 // Legacy public projections used the last six hex digits of the event ref.
 const participants=x.participants.map(p=>{
  const name=p.name.trim();
  return !name || name===p.playerTag || name==="Spieler "+p.id.slice(-6)
   ? {...p,name:"Name nicht erfasst"} : p;
 });
 return participants.some((p,i)=>p!==x.participants[i]) ? {...x,participants} : x;
}
export function mountGrindPublic({root,read,win=window,refreshMs=60000}){
 const doc=root.ownerDocument,n=(tag,text="",cls="")=>{const el=doc.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el};
 const button=(label,fn)=>{const b=n("button",label);b.type="button";b.onclick=fn;return b};
 let id=null,snapshot=null,chosen=null,query="",pending=false,failed=false,unavailable=false,generation=0,controller=null,timer=null,destroyed=false,sourceOpen=false;
 const storageKey=()=> "cwl-grind-player:"+id;
 const loadChoice=()=>{try{return win.localStorage.getItem(storageKey())}catch{return null}};
 const remember=ref=>{chosen=ref;try{if(ref)win.localStorage.setItem(storageKey(),ref);else win.localStorage.removeItem(storageKey())}catch{}};
 const schedule=()=>{win.clearTimeout(timer);if(!destroyed&&id&&!doc.hidden&&!unavailable)timer=win.setTimeout(refresh,refreshMs)};
 function render(){
  const focused=doc.activeElement?.id==="grind-search";
  const detail=root.querySelector(".mine details");if(detail)sourceOpen=detail.open;
  root.replaceChildren();root.setAttribute("aria-busy",String(pending));
  const mast=n("header","","mast");mast.append(n("span","GOLDPASS / GRIND","brand"),n("h1",snapshot?.title||"Dein Grind. Deine Chance."));
  if(snapshot)mast.append(n("p",snapshot.start+" – "+snapshot.end+" · Eventstand "+timestamp(snapshot.refreshedAt),"muted"));
  root.append(mast);
  const info=n("p",pending?"Eventstand wird geladen …":!id?"Öffne den vollständigen Eventlink aus deinem Clan.":unavailable?"Dieser Eventlink ist nicht verfügbar oder wurde deaktiviert.":failed?"Aktualisierung fehlgeschlagen. "+(snapshot?"Der angezeigte Stand ist möglicherweise veraltet.":"Bitte erneut versuchen."):"Automatisch aktualisiert · keine Anmeldung erforderlich.","status muted");info.setAttribute("role","status");root.append(info);
  if(!snapshot){if(id&&!pending&&!unavailable)root.append(button("Erneut versuchen",refresh));return}
  if(failed||Date.now()-Date.parse(snapshot.refreshedAt)>15*60000&&!snapshot.official)root.append(n("p","Fortschrittsstand möglicherweise veraltet. Einzelne Quellen können später aktualisiert werden.","notice"));
  if(snapshot.closedAt)root.append(n("h2","Ohne Gewinner abgeschlossen"),n("p","Keine gültigen Lose vorhanden. Es wurde kein Gewinner gezogen."));
  if(snapshot.official){
   const o=snapshot.replacementDraws?.at(-1)||snapshot.official,winner=snapshot.participants.find(p=>p.id===o.winnerId),result=n("section","","winner");
   result.append(n("small","OFFIZIELLES ERGEBNIS"),n("strong",snapshot.prizeStatus==="unawarded"?"Ohne Gewinnvergabe abgeschlossen":winner.name),n("p",(snapshot.prizeStatus==="unawarded"?"Letzte Ziehung: "+winner.name:snapshot.prizeStatus==="pending"?"Gezogener Spieler":"Gewinner")+" · Los "+(o.ticket+1)+" von "+o.pool.reduce((n,p)=>n+p.tickets,0)),n("small","Gespeichert am "+timestamp(o.drawnAt)));root.append(result);
  }
  const summary=n("section","","summary");for(const [title,value] of [["Teilnehmer",snapshot.participants.length],["Qualifiziert",snapshot.participants.filter(p=>p.status==="qualified").length],["Gültige Lose",snapshot.totalTickets]]){const s=n("div","","stat");s.append(n("small",title),n("strong",fmt(value)));summary.append(s)}root.append(summary);
  const layout=n("div","","layout"),mine=n("section","","mine"),all=n("section");
  const mh=n("div","","section-head");mh.append(n("h2","Mein Fortschritt"));if(chosen)mh.append(button("Auswahl ändern",()=>{remember(null);render();doc.getElementById("grind-search")?.focus()}));mine.append(mh);
  const picked=snapshot.participants.find(p=>p.id===chosen);
  if(picked)mine.append(card(picked,true));else mine.append(n("p","Wähle deinen Namen in der Teilnehmerliste. Deine Auswahl bleibt auf diesem Gerät gespeichert.","empty"));
  const ah=n("div","","section-head");ah.append(n("h2","Alle Teilnehmer"),button("Aktualisieren",refresh));all.append(ah);
  const search=n("input");search.type="search";search.id="grind-search";search.placeholder="Spieler suchen …";search.setAttribute("aria-label","Spieler suchen");search.value=query;
  const list=n("div","","people");
  function renderList(){list.replaceChildren();const term=query.trim().toLocaleLowerCase("de-AT");const people=snapshot.participants.filter(p=>p.name.toLocaleLowerCase("de-AT").includes(term));for(const p of people)list.append(card(p,false));if(!people.length)list.append(n("p","Keine passenden Teilnehmer.","empty"))}
  search.oninput=()=>{query=search.value;renderList()};all.append(search,list);renderList();
  layout.append(mine,all);root.append(layout,n("p","Fortschritt basiert auf beobachteten Aktivitäten. Fehlende Daten sind nicht automatisch null. Clankriege und Raids werden erst nach Abschluss gewertet; Quellen können unterschiedlich aktuell sein.","footer"));
  if(focused)search.focus();
 }
 function card(p,full){
  const card=n("article","","card"),head=n("div","","card-head"),who=n("div");who.append(n("h3",p.name),n("small",statusLabels[p.status],p.status==="qualified"?"qualified":"muted"));
  head.append(who,n("span",fmt(p.tickets)+" Lose","ticket"));card.append(head);
  const q=p.qualification;if(q&&safeCount(q.optionalMet)&&safeCount(q.minimumOptionalCategories))card.append(n("small",q.optionalMet+"/"+q.minimumOptionalCategories+(snapshot.qualificationPolicy?.unit==="goal"?" Wahlziele · ":" Wahlkategorien · ")+fmt(q.baseTickets)+" Basis + "+fmt(q.bonusTickets)+" Bonus"+(q.bonusPending?" · Bonus offen":"")));
  for(const c of p.checks){const goal=n("div","","goal"+(c.status==="met"?" met":"")),gh=n("div","","goal-head");gh.append(n("span",labels[c.metric]),n("strong",c.minimum===true?(c.status==="met"?"Erfüllt":c.status==="unmet"?"Nein":"Offen"):fmt(c.value)+" / "+fmt(c.minimum)));goal.append(gh);
   if(typeof c.minimum==="number"){const track=n("div","","track"),fill=n("span");fill.style.width=(c.minimum===0?c.status==="met"?100:0:Math.min(100,(typeof c.value==="number"?c.value:0)/c.minimum*100))+"%";track.setAttribute("aria-hidden","true");track.append(fill);goal.append(track)}
   if(full&&c.status==="unknown")goal.append(n("small",c.value===null?"Noch keine belegten Daten":"Ziel noch nicht belegt"));card.append(goal);
  }
  if(full){const detail=n("details"),list=n("div","","source-list");detail.open=sourceOpen;detail.append(n("summary","Datenaktualität"));for(const [k,label] of Object.entries(sources)){const s=p.sources?.[k],line=n("div");line.append(n("span",label),n("span",timestamp(s?.lastObservedAt)+(s?.quality==="partial"?" · teilweise":s?.kind==="ended_raid_evidence"&&s.lastObservedAt?" · Endstand":"")));list.append(line)}detail.append(list);card.append(detail)}
  else {const b=button(p.id===chosen?"Meine Auswahl":"Als meinen Spieler wählen",()=>{remember(p.id);render();if(win.innerWidth<950)root.querySelector(".mine")?.scrollIntoView?.({block:"start",behavior:"auto"})});b.className="pick";b.setAttribute("aria-pressed",String(p.id===chosen));card.append(b)}
  return card;
 }
 async function refresh(){
  if(!id||pending||destroyed)return;
  const current=generation;pending=true;const wasFailed=failed;failed=false;controller=new AbortController();
  // Keep the existing DOM during background fetches; avoid focus/scroll jumps.
  if(!snapshot)render();else root.setAttribute("aria-busy","true");
  let changed=false;
  try{const x=await read(id,controller.signal);if(current!==generation||destroyed)return;
   if(x===null){snapshot=null;unavailable=true;changed=true;return}
   const next=validatePublicSnapshot(x);changed=!snapshot||JSON.stringify(next)!==JSON.stringify(snapshot);snapshot=next;unavailable=false;
   if(chosen&&!snapshot.participants.some(p=>p.id===chosen))remember(null);
  }catch{if(current===generation&&!destroyed)failed=true}
  finally{if(current===generation&&!destroyed){pending=false;if(changed||failed||wasFailed||!snapshot)render();else root.setAttribute("aria-busy","false");schedule()}}
 }
 function route(){generation++;controller?.abort();win.clearTimeout(timer);id=eventIdFromHash(win.location.hash);snapshot=null;pending=false;failed=false;unavailable=false;query="";chosen=id?loadChoice():null;sourceOpen=false;root.replaceChildren();render();if(id)refresh()}
 function visibility(){if(doc.hidden)win.clearTimeout(timer);else if(id&&!unavailable)refresh()}
 win.addEventListener("hashchange",route);doc.addEventListener("visibilitychange",visibility);route();
 return {refresh,destroy(){destroyed=true;generation++;controller?.abort();win.clearTimeout(timer);win.removeEventListener("hashchange",route);doc.removeEventListener("visibilitychange",visibility)}};
}
