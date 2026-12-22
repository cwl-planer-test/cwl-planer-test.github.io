import { reconcileCwl, sanitizeSnapshot, tagOf, safeBadgeUrl, cwlAttackRows, reviewPreparationLineup, formatClashSwapText, compareConsecutiveCwlLineups, cwlAttackReminder, cwlMissedRotationReview, recordedCwlAttackResults } from "./cwl-live-core.mjs?v=1.74.0";
import { evaluateEightStarGoals, findReadOnlyMedalSwap } from "./cwl-medal-goals.mjs?v=1.27.0";
import { previewVerifiedCwlPause } from "./cwl-verified-pause.mjs?v=1.27.0";
import { assessCwlLifecycle, preservedCwlRound, normalWarPreparationWindow, hasPriorNormalWar, normalWarAboveRecap } from "./cwl-season-lifecycle.mjs?v=1.31.2";
import { renderRecapHtml, postseasonRecapModel } from "./cwl-season-view.mjs?v=1.74.0";

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statusLabel={preparation:"Vorbereitung",inWar:"Krieg läuft",warEnded:"Beendet"};
// Keep user-facing errors actionable while logging the original API reason for diagnosis.
export function cwlErrorMessage(reason) {
  const messages={
    war_details_unavailable:"CWL-Kriegsdetails gerade nicht verfügbar. Dein Plan bleibt gespeichert.",
    upstream_timeout:"CWL-Abruf dauert gerade zu lange. Bitte später erneut versuchen.",
    missing_server_configuration:"Die CWL-Verbindung ist noch nicht vollständig eingerichtet.",
    missing_linked_clan_tag:"Für den CWL-Abruf fehlt der Clan-Tag.",
    not_a_member:"Du hast keinen Zugriff auf die CWL-Daten dieses Clans.",
    supercell_status_403:"Clash gibt die CWL-Daten derzeit nicht frei. Dein Plan bleibt gespeichert.",
    supercell_status_429:"Clash verarbeitet gerade zu viele Anfragen. Bitte später erneut versuchen.",
    supercell_status_500:"Die Clash-API meldet einen Serverfehler. Dein Plan bleibt erhalten.",
    supercell_status_520:"Die Verbindung zum Clash-API-Server ist gerade gestört. Dein Plan bleibt erhalten.",
    supercell_status_525:"Die sichere Verbindung zum Clash-API-Server schlägt derzeit fehl. Dein Plan bleibt erhalten."
  };
  return messages[reason]||"CWL-Daten gerade nicht verfügbar. Dein gespeicherter Plan bleibt erhalten.";
}
const badgeArt=side=>{
  const src=safeBadgeUrl(side?.badgeUrl);
  return src
    ?"<img class='cwl-live-badge' src='"+esc(src)+"' alt='Clanwappen "+esc(side?.name||"Clan")+"' loading='lazy' decoding='async' referrerpolicy='no-referrer'>"
    :"<span class='cwl-live-badge-placeholder' aria-hidden='true'>🛡️</span>";
};
const scoreText=value=>Number.isInteger(value)?String(value):"–";
const pctText=value=>typeof value==="number"?value.toLocaleString("de-AT",{maximumFractionDigits:2})+" %":"–";
const stateDate=s=>{
  const m=/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(?:\.\d+)?Z$/.exec(String(s||""));
  if(!m)return "";
  const d=new Date(m[1]+"-"+m[2]+"-"+m[3]+"T"+m[4]+":"+m[5]+":"+m[6]+"Z");
  return Number.isFinite(d.getTime())?d.toLocaleString("de-AT",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
};
// A reminder receipt is local to this browser; it never changes a Clash attack.
function cwlReminderAckKey(ctx,season,note){
 if(!ctx?.clanId||!/^\d{4}-\d{2}$/.test(String(season||""))||
    !note?.warTag||!Number.isInteger(note.day)||!Array.isArray(note.players))return null;
 const tags=note.players.map(p=>tagOf(p.tag)).filter(Boolean).sort();
 if(!tags.length)return null;
 return "cwl_planer_reminder_v1:"+[String(ctx.clanId),season,String(note.day),
  note.warTag,tags.join(",")].map(encodeURIComponent).join(":");
}
function readCwlReminderAck(key,now=Date.now()){
 if(!key)return null;
 try{
  const time=Number(localStorage.getItem(key));
  return Number.isFinite(time)&&time>0&&time<=now&&now-time<=7*86400000?time:null;
 }catch{return null}
}
function writeCwlReminderAck(key,time=Date.now()){
 if(!key)return false;
 try{localStorage.setItem(key,String(time));return true}catch{return false}
}
function clearCwlReminderAck(key){
 if(!key)return;
 try{localStorage.removeItem(key)}catch{}
}
export function townHallCounts(members) {
  const counts=new Map();
  for (const m of members||[]) {
    const level=m.townHallLevel;
    const key=level?"RH "+level:"RH ?";
    counts.set(key,(counts.get(key)||0)+1);
  }
  return [...counts].sort((a,b)=>(parseInt(b[0].slice(3))||0)-(parseInt(a[0].slice(3))||0))
    .map(([label,count])=>({label,count}));
}
function townHallSummary(members) {
  return townHallCounts(members).map(({label,count})=>"<span class='cwl-live-th'>"+esc(label)+" <b>×"+count+"</b></span>").join("");
}
// One pure description of the day workspace (tabs, counters, hints). The legacy
// DOM adapter below and the app shell both render from it, so their texts cannot drift.
export function liveWorkspaceModel({fresh,complete,missing,attacks,enemyAttacks,slots,phase="inWar",pendingCount=0,hasSwapLines=false}={}){
  const prep=phase==="preparation",ended=phase==="warEnded";
  const defaultView=prep?"plan":ended?"own":"open";
  const count=Number.isInteger(missing)&&missing>=0?missing:pendingCount;
  const tabs=(prep?[["plan","Aufstellung"],["own","In Clash"],["enemy","Gegner"]]:
    ended?[["own","Unser Team"],["enemy","Gegner"],["plan","Aufstellung"]]:
    [["open",complete?"Offen · "+count:"Offen · ?"],["own","Unser Team"],["enemy","Gegner"],["plan","Aufstellung"]]).map(([key,label])=>({key,label}));
  const counts=prep?null:[
    {label:"Unsere Angriffe",value:String(attacks??"–")+"/"+String(slots||"–")},
    {label:"Gegner",value:String(enemyAttacks??"–")+"/"+String(slots||"–")}];
  const source=fresh?"Stand aus Clash.":"Gespeicherter Stand – bitte vor Entscheidungen aktualisieren.";
  const noteFor=key=>{
    if(!tabs.some(t=>t.key===key))key=defaultView;
    if(prep&&key==="plan"&&!hasSwapLines)return fresh?"Aufstellung und Clash-Abgleich.":"Gespeicherter Stand – bitte aktualisieren.";
    return prep?(key==="plan"?(fresh?"Clash-Abgleich: Rot markierte Spieler ersetzen · Ersatz durch Antippen anzeigen.":"Gespeicherter Stand – vor Wechseln bitte aktualisieren."):(fresh?"Vorläufige Aufstellung in Clash.":"Gespeicherte vorläufige Aufstellung.")):
      ended?(key==="plan"?"Geplante bzw. fixierte Aufstellung dieses Tages.":(fresh?"Krieg beendet · Ergebnisse aus Clash.":"Krieg beendet laut gespeichertem Stand.")):
      key==="open"?(complete?(fresh?"Noch offene Angriffe. ":"Zuletzt offene Angriffe. "):"Aufstellung unvollständig – Anzahl offener Angriffe nicht sicher. ")+source:
      key==="plan"?"Aufstellung und vorhandene Planaktionen. Keine Änderung der Clash-Aufstellung durch diese Ansicht.":source;
  };
  const emptyOpen=complete&&fresh?"Alle erfassten Spieler haben angegriffen.":complete?"Im gespeicherten Stand sind keine offenen Angriffe verzeichnet.":"Keine vollständigen Angaben zu offenen Angriffen verfügbar.";
  return {phase,defaultView,tabs,counts,noteFor,emptyOpen,pendingCount};
}
// Plain data (no functions) for consumers outside this module: every hint text of every tab.
const plainWorkspace=ws=>{const {noteFor,...rest}=ws;return {...rest,notes:Object.fromEntries(ws.tabs.map(t=>[t.key,noteFor(t.key)]))}};
// Read-only presentation adapter for available CWL rounds. Phase-specific navigation
// reuses the existing review, roster, attack and plan actions, including all write guards.
export function mountLiveAttackWorkspace(section,dayCard,{fresh,complete,missing,attacks,enemyAttacks,slots,phase="inWar",preferred,onChange=()=>{}}={}){
  const grid=section.querySelector(".cwl-live-team-grid");
  const own=grid?.querySelector(".cwl-live-team-own"),enemy=grid?.querySelector(".cwl-live-team-enemy");
  if(!own||!enemy)return null;
  const doc=section.ownerDocument;
  const prep=phase==="preparation",ended=phase==="warEnded";
  const defaultView=prep?"plan":ended?"own":"open";
  const ownRows=[...own.querySelectorAll(".cwl-live-attack")];
  const pendingRows=ownRows.filter(row=>row.classList.contains("pending"));
  const review=section.querySelector(".cwl-prep-review");
  const model=liveWorkspaceModel({fresh,complete,missing,attacks,enemyAttacks,slots,phase,
    pendingCount:pendingRows.length,hasSwapLines:!!review?.querySelector(".cwl-prep-swap-lines")});
  const nav=doc.createElement("div");nav.className="cwl-attack-workspace-nav";nav.setAttribute("role","group");nav.setAttribute("aria-label","Kriegstag-Ansicht");
  const counts=doc.createElement("div");counts.className="cwl-attack-workspace-counts";
  const addCount=(label,value)=>{const span=doc.createElement("span"),strong=doc.createElement("strong");strong.textContent=value;span.append(label+" ",strong);counts.append(span)};
  if(model.counts)for(const c of model.counts)addCount(c.label,c.value);
  else counts.hidden=true;
  const note=doc.createElement("p");note.className="cwl-attack-workspace-note";note.setAttribute("role","status");
  const empty=doc.createElement("p");empty.className="cwl-attack-workspace-empty cwl-live-attack-empty";empty.hidden=true;
  const buttons=new Map();
  nav.dataset.phase=phase;
  for(const {key,label} of model.tabs){
    const b=doc.createElement("button");b.type="button";b.dataset.attackView=key;b.textContent=label;
    b.setAttribute("aria-pressed","false");
    b.addEventListener("click",()=>select(key));nav.append(b);buttons.set(key,b);
  }
  grid.before(counts,nav,note,empty);
  section.classList.add("cwl-live-workspace");
  own.open=true;enemy.open=true;
  function select(key){
    if(!buttons.has(key))key=defaultView;
    const showPlan=key==="plan";
    dayCard.dataset.attackWorkspace=showPlan?"plan":key;
    if(prep)dayCard.dataset.prepView=key;else delete dayCard.dataset.prepView;
    for(const [id,b] of buttons)b.setAttribute("aria-pressed",String(key===id));
    grid.hidden=showPlan;own.hidden=key==="enemy";enemy.hidden=key!=="enemy";
    // The verified swap summary remains visible regardless of the team tab.
    if(prep&&review)review.hidden=false;
    if(prep)for(const chip of dayCard.querySelectorAll(".lineup .player-chip"))
      chip.classList.toggle("cwl-plan-candidate-hidden",chip.classList.contains("cwl-plan-chip-enter"));
    for(const row of ownRows)row.hidden=key==="open"&&!row.classList.contains("pending");
    empty.hidden=key!=="open"||pendingRows.length!==0;
    empty.textContent=model.emptyOpen;
    note.textContent=model.noteFor(key);
    onChange(key);
  }
  select(preferred??defaultView);
  return {select};
}

// Native disclosures remain intact outside the live plan; inside the dedicated
// settings area they are direct sections, with no second click required.
function syncLivePlanningDisclosures(view,active){
 for(const details of [view.querySelector(":scope > #planStrategicPilot")]){
  if(!details)continue;
  if(active){if(details.dataset.liveFlat===undefined)details.dataset.liveFlat=String(details.open);details.open=true}
  else if(details.dataset.liveFlat!==undefined){details.open=details.dataset.liveFlat==="true";delete details.dataset.liveFlat}
 }
}
// Keep current-war tasks separate from configuration without changing any
// persisted planning input, role guard, or existing action handler.
export function syncLivePlanWorkspace(view,active,scope=""){
 if(!view)return;
 let nav=view.querySelector("#livePlanWorkspaceNav");
 if(!active){
  delete view.dataset.livePlanView;delete view.dataset.livePlanScope;
  if(nav)nav.hidden=true;
  syncLivePlanningDisclosures(view,false);
  return;
 }
 const doc=view.ownerDocument;
 if(!nav){
  nav=doc.createElement("div");nav.id="livePlanWorkspaceNav";nav.className="live-plan-workspace-nav";
  nav.setAttribute("role","group");nav.setAttribute("aria-label","CWL-Arbeitsbereich");
  for(const [key,label] of [["days","Kriegstage"],["settings","Planungsmodus"]]){
   const button=doc.createElement("button");button.type="button";button.className="btn small";
   button.dataset.livePlanView=key;button.textContent=label;
   button.addEventListener("click",()=>{
    if(!view.dataset.livePlanScope)return;
    view.dataset.livePlanView=key;
    syncLivePlanningDisclosures(view,true);
    for(const b of nav.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.livePlanView===key));
   });
   nav.append(button);
  }
  view.querySelector("#planOverview")?.before(nav);
 }
 if(view.dataset.livePlanScope!==scope){view.dataset.livePlanScope=scope;view.dataset.livePlanView="days"}
 nav.hidden=false;
 syncLivePlanningDisclosures(view,true);
 for(const b of nav.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.livePlanView===view.dataset.livePlanView));
}

export function createCwlLive({sb,context,storage,notify,onStatus,onSnapshot,onInitialSettled,onPhaseApplied,ensureCloudSaved,applyVerifiedPause}) {
  let activeClan=null,interval=null,current=null,requestId=0,fetching=false,offlineReason="",confirmedNoCwl=false,lastSuccessfulAt=0;
  let staleRoundDays=new Set(),lastSuccessfulProfile=null,pendingProfileRefresh=null; // A saved fallback is never a fresh API observation.
  let lastKnownGroup=null; // Last validated group from THIS linked clan only.
  let normalWarPriority=false,normalWarPriorityScope="";
  const FRESH_WINDOW_MS=10*60*1000; // A recent browser fetch; upstream may still cache preparation data.
  const expandedDays=new Set(),expandedOpponentDays=new Set(),expandedMissReviews=new Set();
  const attackViews=new Map();let attackViewScope="";
  let ownerDecisions=[],decisionScope="",decisionBusy=false,decisionError="";
  let selectedMissReviewKey="";
  const decisionKey=(season,warKey,playerTag)=>
    [season,String(warKey||""),tagOf(playerTag)].join("|");
  // Only this clan's server-authorized audit rows are shown; cache never
  // authorizes writes and is reset across clan/profile/session changes.
  function decisionIndex(season,clan){
    const result=new Map();
    if(decisionScope!==clan+"|"+season)return result;
    for(const row of ownerDecisions){
      const key=decisionKey(row.season,row.war_key,row.player_tag);
      if(!result.has(key))result.set(key,row);
    }
    return result;
  }
  async function loadOwnerDecisions(expectedClan,season){
    if(typeof sb.from!=="function"||!expectedClan||!/^\d{4}-\d{2}$/.test(season))return;
    const scope=expectedClan+"|"+season;
    const {data,error}=await sb.from("cwl_missed_owner_decisions")
      .select("id,season,war_key,day,target_day,player_tag,decision,note,actor_id,created_at")
      .eq("clan_id",expectedClan).eq("season",season)
      .order("id",{ascending:false}).limit(350);
    if(context().clanId!==expectedClan||!context().active)return;
    if(error){decisionError="Entscheidungsverlauf derzeit nicht verfügbar";throw error}
    ownerDecisions=Array.isArray(data)?data:[];
    decisionScope=scope;decisionError="";
    render();
  }
  async function makeOwnerDecision(review,decision){
    const ctx=context(),source=effective();
    if(decisionBusy||ctx.role!=="owner"||!ctx.active||!ctx.clanId||!navigator.onLine||
       !source||source.season!==ctx.profile?.cwlLive?.season||
       !["excused","later","review_pause"].includes(decision))return;
    const fresh=activeClan===ctx.clanId&&lastSuccessfulProfile===ctx.profile&&
      current?.season===source.season&&lastSuccessfulAt>0&&
      Date.now()-lastSuccessfulAt<=FRESH_WINDOW_MS&&!offlineReason&&!fetching&&
      !staleRoundDays.has(review.day);
    if(!fresh){notify("Bitte zuerst die CWL-Daten aktualisieren.");return}
    const currentReview=cwlMissedRotationReview(source,ctx.profile,
      storage.getPlannedLineups?.()||[],{
        planningOk:storage.getPlanningState?.()?.ok===true,
        staleDays:[...staleRoundDays]
      }).find(row=>row.day===review.day&&row.warTag===review.warTag&&
        row.tag===review.tag);
    if(!currentReview){notify("Missed-Nachweis geändert. Bitte CWL-Daten neu laden.");return}
    const labels={excused:"Entschuldigung akzeptieren",later:"Später prüfen",
      review_pause:"Pause prüfen"};
    const details=decision==="review_pause"?
      "Nur die Empfehlung dokumentieren. Kein Spieler wird pausiert, keine Tagesregel verändert und kein Clash-Wechsel ausgeführt.":
      decision==="excused"?"Die Entschuldigung wird dokumentiert. Der belegte Missed-Angriff bleibt in der Statistik erhalten.":
      "Die Prüfung wird für später vorgemerkt. Bisherige Aufstellungen bleiben bestehen.";
    const response=await storage.askAction({
      title:labels[decision],message:"Tag "+review.day+" · "+review.name+" ("+review.tag+")\n"+
        details+"\n\nEntscheidung für alle berechtigten Clanmitglieder im Verlauf sichtbar.",
      inputLabel:"Begründung / Notiz (optional, max. 300 Zeichen)",
      inputValue:"",
      buttons:[{value:"confirm",text:"Verbindlich dokumentieren",primary:true},
        {value:"cancel",text:"Abbrechen"}]
    });
    if(response?.value!=="confirm")return;
    const note=String(response.input||"").trim();
    if(note.length>300){notify("Notiz darf höchstens 300 Zeichen enthalten.");return}
    decisionBusy=true;
    const ownerClan=ctx.clanId,ownerProfile=ctx.profile,season=source.season;
    try{
      await ensureCloudSaved?.();
      const latest=context(),now=Date.now();
      if(latest.role!=="owner"||!latest.active||latest.clanId!==ownerClan||
         latest.profile!==ownerProfile||current?.season!==season||
         lastSuccessfulProfile!==ownerProfile||
         now-lastSuccessfulAt>FRESH_WINDOW_MS||!navigator.onLine||
         staleRoundDays.has(review.day))
        throw Error("Clan, Rolle oder Datenstand verändert. Bitte erneut prüfen.");
      const round=effective()?.rounds?.find(x=>x.day===review.day);
      const confirmed=cwlAttackReminder(round,now);
      if(confirmed?.kind!=="confirmed"||confirmed.warTag!==review.warTag||
         !confirmed.players.some(p=>p.tag===review.tag))
        throw Error("Missed-Ereignis nicht mehr eindeutig bestätigt.");
      const {error}=await sb.from("cwl_missed_owner_decisions").insert({
        clan_id:ownerClan,season,war_key:"cwl:"+review.warTag,
        day:review.day,player_tag:review.tag,decision,note
      });
      if(error)throw error;
      await loadOwnerDecisions(ownerClan,season);
      notify("✓ Owner-Entscheidung für den Clan dokumentiert. Keine Planänderung.");
    }catch(err){
      console.warn("CWL decision rejected:",String(err?.message||err));
      notify("Entscheidung nicht gespeichert. Bitte Collector-Nachweis, Berechtigung und Cloud-Stand prüfen.");
    }finally{decisionBusy=false;render()}
  }

  // An owner may *apply* one conservatively reviewed preparation-day pause.
  // This mutates neither local members nor the solver. The Cloud bridge runs
  // a single verified transactional RPC with optimistic revision control.
  async function makeOwnerPause(review,targetDay){
    const start=context(),info=effective();
    const key=decisionKey(info?.season,"cwl:"+review.warTag,review.tag);
    const approval=decisionIndex(info?.season,start.clanId).get(key);
    const fresh=start.active&&start.role==="owner"&&start.clanId===activeClan&&
      lastSuccessfulProfile===start.profile&&lastSuccessfulAt>0&&
      Date.now()-lastSuccessfulAt<=FRESH_WINDOW_MS&&!fetching&&!offlineReason&&
      !staleRoundDays.has(review.day)&&!staleRoundDays.has(targetDay)&&
      current?.season===info?.season&&navigator.onLine;
    if(decisionBusy||!fresh||approval?.decision!=="review_pause"||
       typeof applyVerifiedPause!=="function"){
      notify("Pause nicht freigegeben oder Datenstand veraltet. Bitte CWL erneut prüfen.");
      return;
    }
    const planPreview=()=>{
      const ctx=context(),snap=effective();
      if(!snap||ctx.clanId!==start.clanId||ctx.role!=="owner")return {ok:false,reason:"Clan oder Rolle geändert."};
      const latest=cwlMissedRotationReview(snap,ctx.profile,
        storage.getPlannedLineups?.()||[],{
          planningOk:storage.getPlanningState?.()?.ok===true,
          staleDays:[...staleRoundDays]
        }).find(row=>row.tag===review.tag&&row.warTag===review.warTag&&row.day===review.day);
      return previewVerifiedCwlPause({
        profile:ctx.profile,snapshot:snap,review:latest,targetDay,
        dayPlans:storage.getPlannedLineups?.()||[],staleDays:[...staleRoundDays],
        planningFn:window.CWLPlanningCore?.planCwl,
        medalFn:evaluateEightStarGoals
      });
    };
    const preview=planPreview();
    if(!preview.ok){notify("Pausierung nicht möglich: "+preview.reason);return}
    const details=preview.changed.map(d=>
      "Tag "+d.day+": "+(d.out.length?"raus "+d.out.join(", "):"–")+
      (d.incoming.length?" · rein "+d.incoming.join(", "):"")
    ).join("\n");
    const changedTotals=preview.impact.countsChanged;
    const totalSummary=changedTotals.length?
      changedTotals.map(r=>r.name+": "+r.before+" → "+r.after).join("\n"):
      "Gesamte Einsatzzahlen bleiben gleich (nur Tagesverteilung ändert sich).";
    const spread=preview.impact.rotationSpread;
    const spreadSummary=spread.before===null?"":(
      "\nRotationsspanne: "+spread.before+" → "+spread.after+
      " Einsätze (nur teilnehmende Nicht-Fixspieler; keine Fairnessgarantie).");
    const answer=await storage.askAction({
      title:"Tagespause verbindlich übernehmen",
      message:"CWL Tag "+review.day+": bestätigter Miss von "+review.name+
        " ("+review.tag+").\n\n"+
        "Es wird NUR Tag "+targetDay+" im Plan auf RAUS gesetzt. Der Solver "+
        "berechnet die anderen noch offenen Aufstellungen neu:\n"+details+
        "\n\nEinsätze gesamt im Solver (vorher → nachher): "+totalSummary+spreadSummary+
        "\n\nFixe Clash-Aufstellungen bleiben unangetastet. "+
        "Die Umstellung der Vorbereitung MUSST du zusätzlich direkt in Clash durchführen."+
        (preview.medalUnknown?"\n8★-Daten teilweise unvollständig – keine Bonusgarantie.":"")+
        "\nEs entsteht ein gemeinsamer, unveränderlicher Audit-Eintrag.",
      inputLabel:"Begründung (optional, max. 300 Zeichen)",
      inputValue:"",
      buttons:[{value:"confirm",text:"Tag "+targetDay+" verbindlich auf RAUS",primary:true},
        {value:"cancel",text:"Abbrechen"}]
    });
    if(answer?.value!=="confirm")return;
    const note=String(answer.input||"").trim();
    if(note.length>300){notify("Notiz darf höchstens 300 Zeichen enthalten.");return}
    decisionBusy=true;
    try{
      const last=context();
      if(last.role!=="owner"||!last.active||last.clanId!==start.clanId||
         last.profile!==start.profile||activeClan!==start.clanId||
         Date.now()-lastSuccessfulAt>FRESH_WINDOW_MS||fetching||offlineReason)
        throw Error("Cloud-/Clash-Daten haben sich geändert.");
      const latest=planPreview();
      if(!latest.ok||JSON.stringify(latest.changed)!==JSON.stringify(preview.changed)||
         JSON.stringify(latest.draft.members)!==JSON.stringify(preview.draft.members))
        throw Error("Die Planung hat sich seit der Vorschau geändert.");
      const result=await applyVerifiedPause({preview:latest,note});
      if(result?.switched)return;
      if(!result?.saved)throw Error("Übernahme nicht bestätigt.");
      notify("✓ Tag "+targetDay+" im gemeinsamen Plan auf RAUS gesetzt. Bitte Clash-Aufstellung ebenfalls ändern.");
      await refreshNow(true);
    }catch(e){
      console.warn("CWL pause not applied:",String(e?.message||e));
      notify("Pause nicht bestätigt: "+String(e?.message||e).slice(0,160)+
        " Bitte den gemeinsamen Plan überprüfen.");
    }finally{decisionBusy=false;render()}
  }

  const getLifecycle=()=>{
    const ctx=context();
    if(!ctx.active||!ctx.clanId||!ctx.hasClanTag)
      return {mode:"idle",snapshot:null,verifiedSeven:false};
    return assessCwlLifecycle({
      profile:ctx.profile,
      liveSnapshot:current?.active&&activeClan===ctx.clanId?current:null,
      groupState:current?.groupState||"",
      confirmedNoCwl:confirmedNoCwl&&activeClan===ctx.clanId,
      clanTag:ctx.clanTag,now:Date.now()
    });
  };
  // What the Plan shows after a CWL or in a confirmed CWL pause, as plain data (legacy DOM and app shell both draw from it).
  const monthLabel=season=>{
    const m=/^(20\d\d)-(0[1-9]|1[0-2])$/.exec(season||"");
    return m?new Date(Date.UTC(+m[1],+m[2]-1,1)).toLocaleDateString("de-AT",{month:"long",year:"numeric",timeZone:"UTC"}):"Letzte Liga";
  };
  function postseasonModel(){
    const ctx=context(),lc=getLifecycle();
    const transition=ctx.active&&lc.mode==="transition";
    const postseason=ctx.active&&(lc.mode==="postseason"||transition);
    const between=ctx.active&&lc.mode==="idle"&&confirmedNoCwl;
    if(between&&!postseason)return {kind:"between",scope:ctx.clanId+"|between",summary:"CWL-Pause",title:"Gerade keine CWL",
      text:"Der nächste CWL-Plan startet automatisch, sobald Clash die neue Liga meldet. Ein laufender Clankrieg wird hier separat angezeigt."};
    if(!postseason)return null;
    const season=lc.season||lc.oldSeason||lc.snapshot?.season;
    const group=lastKnownGroup?.season===season&&lastKnownGroup.clanTag===lc.snapshot?.clanTag?lastKnownGroup:null;
    const battleOngoing=!!normalWarAboveRecap(current?.currentWar,normalWarPriority);
    const recap=postseasonRecapModel(ctx.profile,lc.snapshot,group,{...lc,mode:"postseason",season,savedDays:lc.savedDays??0});
    return {kind:"postseason",scope:ctx.clanId+"|"+season,season,warMode:battleOngoing?"battle":"preparation",battleOngoing,
      summary:"Letzte CWL · "+monthLabel(season),
      transition:transition?"Eine neue CWL wurde erkannt. Der vorherige Saisonstand bleibt erhalten, bis der neue Plan sicher übernommen ist.":"",
      recap,tabKey:{mode:lc.mode,season,warCount:lc.warCount,verifiedAll:lc.verifiedAll,verifiedSeven:lc.verifiedSeven,
        savedDays:lc.savedDays,rounds:lc.snapshot?.rounds,group:group||null}};
  }
  // Keep the chosen CWL tab stable across live refreshes and re-renders.
  // A new clan/season resets the disclosure only once, not every API poll.
  const postseasonTabByScope=new Map();
  function renderPostseason(){
    const view=document.getElementById("view-plan"),
      host=document.getElementById("planCwlPostseason"),
      body=document.getElementById("planCwlPostseasonContent"),
      summary=document.getElementById("planCwlPostseasonSummary");
    if(!view||!host||!body||!summary)return false;
    const ctx=context(),model=getLifecycle(),pm=postseasonModel();
    const postseason=pm?.kind==="postseason",between=pm?.kind==="between";
    view.classList.toggle("plan-postseason-mode",!!postseason);
    view.classList.toggle("plan-between-cwl-mode",!!between);
    // Transition may already carry a new CWL. Keep its warnings visible.
    view.classList.toggle("plan-confirmed-pause",!!(ctx.active && ctx.hasClanTag &&
      ctx.clanId===activeClan && (model.mode==="postseason" || between)));
    host.hidden=!postseason&&!between;
    // Outside a running/finished normal CW, the latest CWL recap is the
    // only meaningful Plan-page content. Never let it collapse to an empty
    // page; show its full contents as the main view instead.
    // The approval strip needs the final verified phase classes, not the
    // earlier onStatus callback (which may run before awaited API work).
    try{onPhaseApplied?.()}catch(err){console.warn("CWL approval phase:",String(err?.message||err))}
    if(!postseason&&!between){
      host.dataset.renderKey="";host.dataset.scope="";host.dataset.warMode="";
      host.open=true;body.replaceChildren();return false;
    }
    if(between){
      summary.hidden=true;
      host.open=true;
      const scope=pm.scope;
      if(host.dataset.scope!==scope){
        host.dataset.scope=scope;host.open=true;host.dataset.renderKey="";
      }
      summary.textContent=pm.summary;
      if(host.dataset.renderKey!==scope){
        body.innerHTML='<div class="plan-postseason-results">'+
          '<h3>'+pm.title+'</h3>'+
          '<p class="plan-postseason-hint">'+pm.text+'</p></div>';
        host.dataset.renderKey=scope;
      }
      return true;
    }
    const scope=pm.scope,battleOngoing=pm.battleOngoing,warMode=pm.warMode;
    summary.hidden=!battleOngoing;
    if(host.dataset.scope!==scope){
      host.dataset.scope=scope;
      host.open=!battleOngoing;
      host.dataset.warMode=warMode;
      host.dataset.renderKey="";
    }else if(host.dataset.warMode!==warMode){
      // Collapse only on the transition into battle day. A user opening it
      // during battle keeps it open through all ordinary auto-refreshes.
      host.open=!battleOngoing;
      host.dataset.warMode=warMode;
    }
    // An earlier manual collapse must not survive after the normal CW
    // disappears. Otherwise the entire Plan page could look empty.
    if(!battleOngoing)host.open=true;
    summary.textContent=pm.summary;
    const tab=postseasonTabByScope.get(scope)||"rounds";
    const key=ctx.clanId+"|"+JSON.stringify({...pm.tabKey,tab});
    if(host.dataset.renderKey!==key){
      const priorFocus=body.contains(document.activeElement)?
        document.activeElement.closest("[data-postseason-tab]")?.dataset.postseasonTab:null;
      body.innerHTML=(pm.transition?'<p class="plan-postseason-hint">'+pm.transition+'</p>':'')+
        renderRecapHtml(pm.recap,tab);
      if(priorFocus)body.querySelector('[data-postseason-tab="'+priorFocus+'"]')
        ?.focus({preventScroll:true});
      host.dataset.renderKey=key;
    }
    return true;
  }
  // One delegated handler; no duplicated handlers or lost selected tabs.
  const postHost=document.getElementById("planCwlPostseason");
  postHost?.addEventListener("click",event=>{
    const button=event.target.closest?.("[data-postseason-tab]");
    if(!button||!postHost.contains(button))return;
    const scope=postHost.dataset.scope;
    const tab=button.dataset.postseasonTab;
    if(!scope||!["rounds","group","players"].includes(tab))return;
    postseasonTabByScope.set(scope,tab);
    postHost.dataset.renderKey="";
    renderPostseason();
    postHost.querySelector('[data-postseason-tab="'+tab+'"]')
      ?.focus({preventScroll:true});
  });
  postHost?.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
    const target=event.target.closest?.("[data-postseason-tab]");
    if(!target)return;
    const order=["rounds","group","players"];
    let index=order.indexOf(target.dataset.postseasonTab);
    if(index<0)return;
    index=event.key==="Home"?0:event.key==="End"?2:
      (index+(event.key==="ArrowRight"?1:2))%3;
    const next=postHost.querySelector('[data-postseason-tab="'+order[index]+'"]');
    if(next){event.preventDefault();next.click();next.focus({preventScroll:true})}
  });

  const effective=()=>{
    const ctx=context();
    if (!ctx.active || !ctx.clanId || !ctx.hasClanTag)return null;
    if (current && activeClan===ctx.clanId && current.active && ctx.profile?.cwlLiveIgnoredSeason!==current.season)return sanitizeSnapshot(current);
    if (confirmedNoCwl)return null;
    const prior=ctx.profile?.cwlLive;
    if (!prior?.season||ctx.profile?.cwlLiveIgnoredSeason===prior.season)return null;
    const month=Number(prior.season.slice(0,4))*12+Number(prior.season.slice(5,7));
    const now=new Date(),diff=now.getFullYear()*12+now.getMonth()+1-month;
    return diff>=0&&diff<=1?prior:null;
  };
  // The live Clash roster occupies the original grid. Swaps never modify
  // the solver plan; the optional candidate view is a floating popover and
  // never pushes the next row of player cards down.
  const openedOutgoing=new Set();
  let activeSwap=null;
  function closeSwapPopover({preserve=false}={}){
    if(!activeSwap)return;
    const {key,anchor,popup,doc,win,onOutside,onEscape,onScroll,onResize}=activeSwap;
    if(preserve)openedOutgoing.add(key);else openedOutgoing.delete(key);
    anchor.setAttribute("aria-expanded","false");
    anchor.removeAttribute("aria-controls");
    doc.removeEventListener("pointerdown",onOutside,true);
    doc.removeEventListener("keydown",onEscape,true);
    win?.removeEventListener("scroll",onScroll,true);
    win?.removeEventListener("resize",onResize);
    popup.remove();
    activeSwap=null;
  }
  function positionSwapPopover(anchor,popup){
    const doc=anchor.ownerDocument,win=doc.defaultView;
    if(!win||!anchor.isConnected){closeSwapPopover();return}
    const rect=anchor.getBoundingClientRect();
    const width=Math.min(Math.max(164,rect.width),win.innerWidth-16);
    const left=Math.max(8,Math.min(rect.left,win.innerWidth-width-8));
    popup.style.width=width+"px";
    popup.style.left=left+"px";
    const safeBottom=win.innerHeight-90; // keep the mobile bottom navigation free
    const topbarBottom=doc.querySelector(".topbar")?.getBoundingClientRect().bottom||0;
    const safeTop=Math.max(8,topbarBottom+6);
    const below=Math.max(0,safeBottom-rect.bottom-8);
    const above=Math.max(0,rect.top-safeTop-8);
    const preferredHeight=Math.min(360,popup.scrollHeight||300);
    const openAbove=below<Math.min(preferredHeight,165)&&above>below;
    const available=openAbove?above:below;
    const maximum=Math.max(80,Math.min(360,available));
    popup.style.maxHeight=maximum+"px";
    const height=Math.min(popup.scrollHeight,maximum);
    const desired=openAbove?rect.top-height-8:rect.bottom+8;
    popup.style.top=Math.max(safeTop,Math.min(desired,Math.max(safeTop,safeBottom-height)))+"px";
  }
  // What the Clash comparison changes in the planned lineup (pure): who is already in Clash, who must leave (with a
  // replacement list) and who is only a candidate. The legacy chips and the shell both render from this.
  function swapPopoverModel(review,profile){
    const known=[...(profile?.members||[]),...(profile?.archivedMembers||[])];
    const toAdd=review?.toAdd||[];
    return {heading:"In Clash aufnehmen",
      cards:toAdd.map(candidate=>{
        const tag=tagOf(candidate.tag),km=known.find(m=>tagOf(m.playerTag)===tag);
        return {tag,name:km?.name||candidate.name||tag,rh:"RH "+(km?.townHall||candidate.townHallLevel||"?"),label:"↑ In Clash aufnehmen"};
      }),
      hint:toAdd.length===1?
        "Geplanter Ersatz laut Aufstellung. Wechsel direkt in Clash durchführen.":
        "Geplante Einwechselspieler. Keine fest zugewiesenen 1:1-Tauschpaare."};
  }
  function clashLineupModel(review,verified,round,profile){
    if(!verified||!["match","changes"].includes(review?.status))return null;
    const incoming=new Set((review.toAdd||[]).map(m=>tagOf(m.tag)));
    const outgoing=new Set((review.toRemove||[]).map(m=>tagOf(m.tag)));
    const known=[...(profile?.members||[]),...(profile?.archivedMembers||[])];
    const visible=[];
    for(const member of round?.clan?.members||[]){
      const tag=tagOf(member.tag);
      if(outgoing.has(tag)){
        const km=known.find(m=>tagOf(m.playerTag)===tag);
        const name=km?.name||member.name||tag;
        visible.push({kind:"exit",tag,name,rh:"RH "+(km?.townHall??member.townHallLevel??"?"),
          label:"↓ Raus · Ersatz anzeigen",aria:(member.name||tag)+" aus Clash nehmen. Einwechselspieler anzeigen"});
      }else if(!incoming.has(tag))visible.push({kind:"present",tag,label:"✓ Bereits in Clash"});
    }
    return {visible,enter:[...incoming],enterLabel:"↑ In Clash einsetzen",swap:swapPopoverModel(review,profile)};
  }
  function showSwapPopover(anchor,dayCard,review,profile){
    const tag=tagOf(anchor.dataset.playerTag),key=dayCard.id+"|"+tag;
    if(activeSwap?.key===key){closeSwapPopover();return}
    closeSwapPopover();
    const swap=swapPopoverModel(review,profile);
    const doc=anchor.ownerDocument,win=doc.defaultView;
    const popup=doc.createElement("div");
    popup.className="cwl-swap-popover";
    popup.id="cwl-swap-"+dayCard.id+"-"+tag.replace(/[^a-zA-Z0-9]/g,"");
    popup.setAttribute("role","dialog");
    popup.setAttribute("aria-label","Geplante Einwechselspieler");
    const header=doc.createElement("div");
    header.className="cwl-swap-popover-header";
    const heading=doc.createElement("strong");
    heading.textContent=swap.heading;
    const close=doc.createElement("button");
    close.type="button";close.className="cwl-swap-popover-close";
    close.textContent="×";close.setAttribute("aria-label","Wechselanzeige schließen");
    close.onclick=()=>closeSwapPopover();
    header.append(heading,close);popup.append(header);
    const cards=doc.createElement("div");
    cards.className="cwl-swap-popover-cards";
    const known=[...(profile?.members||[]),...(profile?.archivedMembers||[])];
    for(const candidate of review.toAdd||[]){
      const tag=tagOf(candidate.tag);
      const knownMember=known.find(m=>tagOf(m.playerTag)===tag);
      const member=knownMember||{name:candidate.name||tag,playerTag:tag,townHall:candidate.townHallLevel};
      const card=storage.createPlanPlayerChip?.(member)||doc.createElement("div");
      if(!card.classList.contains("player-chip")){
        card.className="player-chip";
        card.textContent=member.name||tag;
        const rh=doc.createElement("span");rh.className="player-meta";rh.textContent="RH "+(member.townHall||"?");
        card.append(rh);
      }
      card.classList.add("cwl-plan-incoming");
      const status=doc.createElement("span");
      status.className="cwl-plan-state";status.textContent=swap.cards.find(c=>c.tag===tag)?.label||"↑ In Clash aufnehmen";
      card.append(status);cards.append(card);
    }
    popup.append(cards);
    const hint=doc.createElement("p");
    hint.className="cwl-swap-popover-note";
    hint.textContent=swap.hint;
    popup.append(hint);
    doc.body.append(popup);
    const onOutside=e=>{if(!popup.contains(e.target)&&!anchor.contains(e.target))closeSwapPopover()};
    const onEscape=e=>{if(e.key==="Escape"){e.preventDefault();closeSwapPopover();anchor.focus()}};
    const onScroll=e=>{if(!popup.contains(e.target))positionSwapPopover(anchor,popup)};
    const onResize=()=>positionSwapPopover(anchor,popup);
    activeSwap={key,anchor,popup,doc,win,onOutside,onEscape,onScroll,onResize};
    openedOutgoing.add(key);
    anchor.setAttribute("aria-expanded","true");
    anchor.setAttribute("aria-controls",popup.id);
    positionSwapPopover(anchor,popup);
    doc.addEventListener("pointerdown",onOutside,true);
    doc.addEventListener("keydown",onEscape,true);
    win?.addEventListener("scroll",onScroll,true);
    win?.addEventListener("resize",onResize);
  }
  function annotatePlannedLineup(dayCard,review,verified,round,profile){
    const lineup=dayCard.querySelector(".lineup");
    if(!lineup)return;
    lineup.querySelectorAll(".cwl-plan-state,.cwl-plan-actual-exit").forEach(el=>el.remove());
    const chips=[...lineup.querySelectorAll(".player-chip[data-player-tag]")];
    chips.forEach((chip,i)=>{
      if(!chip.dataset.planOrder)chip.dataset.planOrder=String(i+1);
      chip.classList.remove("cwl-plan-chip-enter","cwl-plan-chip-present","cwl-plan-candidate-hidden");
    });
    chips.sort((a,b)=>Number(a.dataset.planOrder)-Number(b.dataset.planOrder))
      .forEach(chip=>lineup.append(chip));
    const model=clashLineupModel(review,verified,round,profile);
    if(!model)return;
    const incoming=new Set(model.enter);
    const planned=new Map(chips.map(chip=>[tagOf(chip.dataset.playerTag),chip]));
    const known=[...(profile?.members||[]),...(profile?.archivedMembers||[])];
    const exits=[];
    for(const entry of model.visible){
      const tag=entry.tag,member=(round?.clan?.members||[]).find(m=>tagOf(m.tag)===tag);
      let chip=planned.get(tag);
      if(entry.kind==="present"&&chip){
        chip.classList.add("cwl-plan-chip-present");
        const status=document.createElement("span");
        status.className="cwl-plan-state";
        status.textContent=entry.label;
        chip.append(status);
      }else if(entry.kind==="exit"){
        const knownMember=known.find(m=>tagOf(m.playerTag)===tag)||
          {name:member.name||tag,playerTag:tag,townHall:member.townHallLevel};
        const base=storage.createPlanPlayerChip?.(knownMember);
        chip=document.createElement("button");
        chip.type="button";
        chip.className=(base?.className||"player-chip")+" cwl-plan-actual-exit";
        chip.dataset.playerTag=tag;
        if(base)chip.innerHTML=base.innerHTML;
        else{
          const name=document.createElement("b");name.textContent=member.name||tag;
          const rh=document.createElement("span");rh.className="player-meta";
          rh.textContent="RH "+(member.townHallLevel??"?");
          chip.append(name,rh);
        }
        chip.setAttribute("aria-expanded","false");
        chip.setAttribute("aria-label",entry.aria);
        const state=document.createElement("span");state.className="cwl-plan-state";
        state.textContent=entry.label;
        chip.append(state);
        chip.onclick=()=>showSwapPopover(chip,dayCard,review,profile);
        exits.push(chip);
      }
      if(chip)lineup.append(chip);
    }
    for(const chip of chips)
      if(incoming.has(tagOf(chip.dataset.playerTag))){
        chip.classList.add("cwl-plan-chip-enter");
        // Legacy/non-workspace hosts retain the actual roster; the flat
        // workspace explicitly unhides incoming players when selecting a tab.
        chip.classList.add("cwl-plan-candidate-hidden");
        const status=document.createElement("span");status.className="cwl-plan-state";status.textContent=model.enterLabel;chip.append(status);
      }
    for(const chip of exits){
      const key=dayCard.id+"|"+tagOf(chip.dataset.playerTag);
      if(openedOutgoing.has(key)){showSwapPopover(chip,dayCard,review,profile);break}
    }
  }
  // Pure description of one CWL day card. The legacy DOM (paintDay) and the app
  // shell render from the same model; nothing here touches the document.
  function dayModel(round,profile,{fresh=false,checkedAt=0,previousRound=null,previousFresh=false}={}){
    const completionBlocked=!!(fresh&&round?.available===true&&["preparation","inWar"].includes(round.state));
    if(!round?.available)return {available:false,day:round?.day??null,completionBlocked,
      text:"Noch nicht von Clash freigegeben"};
    const own=round.clan?.members||[],enemy=round.opponent?.members||[];
    const attacks=own.reduce((sum,m)=>sum+(m.attacks?.length||0),0);
    const enemyAttacks=enemy.reduce((sum,m)=>sum+(m.attacks?.length||0),0);
    const missing=own.filter(m=>!m.attacks?.length).length;
    const enemyMissing=enemy.filter(m=>!m.attacks?.length).length;
    const attackRows=cwlAttackRows(round);
    const opponentAttackRows=cwlAttackRows(round,"opponent");
    const rosterRow=m=>({kind:"roster",rh:"RH"+String(m.townHallLevel??"?"),name:m.name||"Unbekannt",tag:tagOf(m.tag)});
    const rosterReady=list=>Array.isArray(list)&&Number.isInteger(round.teamSize)&&round.teamSize>0&&
      list.length===round.teamSize&&list.every(m=>/^#[0289PYLQGRJCUV]{3,15}$/.test(tagOf(m?.tag)))&&
      new Set(list.map(m=>tagOf(m.tag))).size===round.teamSize;
    const planning=storage.getPlanningState?.();
    const dayPlan=storage.getPlannedLineups?.().find(dp=>dp.day===round.day);
    const review=reviewPreparationLineup(profile,dayPlan,round,{planningOk:planning?.ok!==false});
    const assignmentPending=planning?.assignmentPending===true;
    const reviewFresh=fresh&&round.state==="preparation"&&!assignmentPending;
    const usableReview=reviewFresh&&["match","changes"].includes(review?.status);
    const completedSwaps=reviewFresh&&review?.status==="match"&&previousFresh
      ?compareConsecutiveCwlLineups(previousRound,round):null;
    let reviewModel=null;
    if(review){
      if(assignmentPending)reviewModel={kind:"pending",text:"Neue intelligente Aufstellung ausstehend. Die vorläufige Standardaufstellung ist keine Wechselanweisung. Tatsächliches Team unter In Clash."};
      else if(!reviewFresh)reviewModel={kind:"stale",text:"Clash-Abgleich derzeit nicht aktuell. Die geplante Aufstellung bleibt sichtbar; bitte vor einem Wechsel CWL-Daten aktualisieren."};
      else if(review.status==="unavailable")reviewModel={kind:"unavailable",text:review.reason};
      else{
        const names=list=>list.map(m=>m.name||tagOf(m.tag));
        const copyable=review.status==="changes"||completedSwaps?.status==="changes";
        reviewModel={kind:review.status,
          heading:review.status==="match"?"✓ Aufstellung stimmt mit Clash überein":
            "Wechsel nötig · "+review.toRemove.length+" raus, "+review.toAdd.length+" rein",
          out:review.status==="changes"?names(review.toRemove):[],
          in:review.status==="changes"?names(review.toAdd):[],
          stamp:new Date(checkedAt).toLocaleTimeString("de-AT",{hour:"2-digit",minute:"2-digit"}),
          completed:review.status==="match"&&completedSwaps?.status==="changes"?
            {text:"Seit Tag "+(round.day-1)+": "+completedSwaps.toRemove.length+" raus · "+
              completedSwaps.toAdd.length+" rein (bereits in Clash)"}:null,
          copyLabel:copyable?(review.status==="changes"?"Aufstellungswechsel kopieren":"Wechseltext kopieren"):null};
      }
    }
    const actualReady=rosterReady(own);
    const attackRow=({player,attack,target})=>{
      const didAttack=!!attack;
      const stars=didAttack?attack.stars:null;
      return {kind:"attack",attacked:didAttack,stars,
        starIcons:didAttack?"★".repeat(stars)+"☆".repeat(3-stars):"☆☆☆",
        starsLabel:didAttack?stars+" von 3 Sternen":"Noch nicht angegriffen",
        percent:didAttack?pctText(attack.destructionPercentage):"–",
        player:{rh:"RH"+String(player.townHallLevel??"?"),name:player.name},
        target:didAttack?{rh:"RH"+String(target?.townHallLevel??"?"),name:target?.name||"Ziel unbekannt"}:null,
        pendingText:didAttack?"":(round.state==="warEnded"?"Kein Angriff erfasst":"Angriff offen")};
    };
    const preparing=round.state==="preparation";
    const plannedSlots=round.teamSize||Math.max(own.length,enemy.length);
    const sideSummary=(side,list,count)=>{
      if(preparing)return rosterReady(list)?list.length+" Spieler · vorläufig":"Aufstellung unvollständig";
      return count+"/"+plannedSlots+" Angriffe · "+scoreText(side?.stars)+" ★"+
        (!rosterReady(list)?" · Teilstand":"");
    };
    const team=(title,list,rows,summary,emptyRoster,emptyAttack,ready)=>preparing
      ?{title,summary,rows:ready?list.map(rosterRow):[],empty:ready?null:emptyRoster}
      :{title,summary,rows:rows.map(attackRow),empty:rows.length?null:emptyAttack};
    const ownScore=preparing?"–":scoreText(round.clan?.stars),enemyScore=preparing?"–":scoreText(round.opponent?.stars);
    const destruction=!preparing&&round.clan?.destructionPercentage!==null&&round.clan?.destructionPercentage!==undefined&&
      round.opponent?.destructionPercentage!==null&&round.opponent?.destructionPercentage!==undefined
      ?{own:pctText(round.clan.destructionPercentage),enemy:pctText(round.opponent.destructionPercentage)}:null;
    const side=(s,label)=>({label,name:s?.name||"Unbekannt",badge:safeBadgeUrl(s?.badgeUrl)||null,badgeAlt:"Clanwappen "+(s?.name||"Clan")});
    const model={available:true,day:round.day,state:round.state,warTag:round.warTag||null,completionBlocked,
      title:"⚔️ CWL · Tag "+round.day,
      stateLabel:statusLabel[round.state]||round.state,stateOk:round.state==="warEnded",
      scoreboard:{aria:"Kriegssterne "+(round.clan?.name||"Clan")+" "+ownScore+" zu "+enemyScore+" "+(round.opponent?.name||"Gegner"),
        own:side(round.clan,"Wir"),enemy:side(round.opponent,"Gegner"),ownScore,enemyScore,
        caption:preparing?"Vorbereitung":"★ Kriegssterne",destruction},
      enemyHalls:townHallCounts(enemy),
      review:reviewModel,
      statusLine:(round.startTime?"Start "+stateDate(round.startTime)+" · ":"")+
        (round.state==="preparation"?(fresh?
          "Aufstellung vorläufig · Wechsel in Clash bis Kriegsbeginn möglich":
          "Clash-Aufstellung gespeichert · vor Wechseln bitte aktualisieren"):
          "Aufstellung fix · Angriffsstand "+(fresh?"aus Clash":"gespeichert")+
          (round.state==="warEnded"?" · Krieg beendet":"")),
      teams:{
        own:team("Unser Team",own,attackRows,sideSummary(round.clan,own,attacks),
          "Eigene Aufstellung noch nicht vollständig verfügbar.","Noch keine eigenen Spieler-/Angriffsdaten verfügbar.",actualReady),
        enemy:team("Gegnerteam",enemy,opponentAttackRows,sideSummary(round.opponent,enemy,enemyAttacks),
          "Gegnerische Aufstellung noch nicht vollständig verfügbar.","Noch keine gegnerischen Spieler-/Angriffsdaten verfügbar.",rosterReady(enemy))},
      workspace:["preparation","inWar","warEnded"].includes(round.state)?plainWorkspace(liveWorkspaceModel({fresh,complete:actualReady,missing,attacks,enemyAttacks,
        slots:plannedSlots,phase:round.state,pendingCount:attackRows.filter(r=>!r.attack).length,
        hasSwapLines:reviewModel?.kind==="changes"})):null,
      lineup:{review,usable:usableReview},
      clash:clashLineupModel(review,usableReview,round,profile),
      counts:{missing,attacks,enemyAttacks,slots:plannedSlots,complete:actualReady}};
    return model;
  }
  // Same action as the legacy button; the guard decides, the caller only reports.
  function copyLiveSwaps(day){
    const ctx=context(),now=Date.now(),activeSnapshot=current?.active&&activeClan===ctx.clanId&&
      current.season===ctx.profile?.cwlLive?.season&&lastSuccessfulProfile===ctx.profile&&
      now-lastSuccessfulAt<=FRESH_WINDOW_MS&&!offlineReason&&!staleRoundDays.has(day);
    if(!activeSnapshot){notify("Bitte zuerst CWL-Daten aktualisieren – keine Wechsel aus einem gespeicherten Stand übernehmen.");return {ok:false,reason:"not_fresh"};}
    const currentRound=current.rounds?.find(r=>r.day===day);
    const dp=storage.getPlannedLineups?.().find(p=>p.day===day);
    const latest=reviewPreparationLineup(ctx.profile,dp,currentRound,{planningOk:storage.getPlanningState?.()?.ok!==false});
    if(!latest||latest.status==="unavailable"){notify("Abgleich derzeit nicht eindeutig. Bitte CWL-Daten aktualisieren.");return {ok:false,reason:"unclear"};}
    let changes=latest;
    if(latest.status==="match"){
      const prior=current.rounds?.find(r=>r.day===day-1);
      if(staleRoundDays.has(day-1)||!prior){
        notify("Die vorherige Clash-Aufstellung ist nicht aktuell genug für den Wechseltext.");
        return {ok:false,reason:"prior_stale"};
      }
      changes=compareConsecutiveCwlLineups(prior,currentRound);
    }
    const message=changes?.status==="changes"?formatClashSwapText(day,changes):null;
    if(!message){notify("Die durchgeführten Wechsel sind nicht eindeutig nachvollziehbar.");return {ok:false,reason:"unclear_swaps"};}
    storage.copyText?.(message,"Clash-Wechseltext kopiert");
    return {ok:true};
  }
  function paintDay(model,round,dayCard,profile,opts){
    const focusedAttackView=dayCard.contains(document.activeElement)?document.activeElement?.dataset?.attackView:null;
    delete dayCard.dataset.attackWorkspace;delete dayCard.dataset.prepView;delete dayCard.dataset.cwlCompletionBlocked;
    if(model.completionBlocked)dayCard.dataset.cwlCompletionBlocked="true";
    const wasOpen=expandedDays.has(round?.day)||!!dayCard.querySelector(".cwl-live-details[open]");
    const wasOpponentOpen=expandedOpponentDays.has(round?.day)||!!dayCard.querySelector(".cwl-opponent-details[open]");
    dayCard.querySelector(".cwl-live-day")?.remove();
    annotatePlannedLineup(dayCard,null,false);
    const section=document.createElement("section");
    section.className="cwl-live-day";
    if(!model.available){
      section.innerHTML="<span class='cwl-live-label'>⚔️ CWL-Gegner</span> <span class='statusline'>"+esc(model.text)+"</span>";
      dayCard.querySelector(".day-head")?.after(section);
      return;
    }
    const {fresh=false}=opts||{};
    annotatePlannedLineup(dayCard,model.lineup.review,model.lineup.usable,round,profile);
    const rosterLine=m=>"<li class='cwl-roster-member'><span class='cwl-live-rh'>"+esc(m.rh)+
      "</span><span class='cwl-roster-name'>"+esc(m.name)+"</span><span class='cwl-roster-tag'>"+esc(m.tag)+"</span></li>";
    const attackLine=r=>"<div class='cwl-live-attack"+(r.attacked?"":" pending")+"'>"+
      "<div class='cwl-live-attack-result'>"+
      "<span class='cwl-live-stars"+(r.attacked?"":" no-attack")+"' aria-label='"+esc(r.starsLabel)+"'>"+r.starIcons+"</span>"+
      "<span class='cwl-live-percent"+(r.attacked?"":" no-attack")+"'>"+esc(r.percent)+"</span></div>"+
      "<div class='cwl-live-fight'><div class='cwl-live-player'>"+
      "<span class='cwl-live-rh'>"+esc(r.player.rh)+"</span><b>"+esc(r.player.name)+"</b></div>"+
      (r.attacked?"<div class='cwl-live-target'><span class='cwl-live-vs'>vs</span>"+
        "<span class='cwl-live-rh'>"+esc(r.target.rh)+"</span><span>"+esc(r.target.name)+"</span></div>"
        :"<div class='cwl-live-attack-pending'>"+esc(r.pendingText)+"</div>")+
      "</div></div>";
    const teamBody=t=>t.rows.length?(t.rows[0].kind==="roster"?
      "<ol class='cwl-roster-list'>"+t.rows.map(rosterLine).join("")+"</ol>":t.rows.map(attackLine).join("")):
      "<p class='cwl-live-attack-empty'>"+esc(t.empty)+"</p>";
    const rv=model.review;
    const reviewHtml=!rv?"":["pending","stale","unavailable"].includes(rv.kind)
      ?"<div class='cwl-prep-review'><span class='statusline'>"+esc(rv.text)+"</span></div>"
      :"<div class='cwl-prep-review'><div class='cwl-prep-heading'><b>"+esc(rv.heading)+"</b></div>"+
        (rv.kind==="changes"?"<div class='cwl-prep-swap-lines'>"+
          "<span class='cwl-prep-out'>↓ Raus: "+esc(rv.out.join(", "))+"</span>"+
          "<span class='cwl-prep-in'>↑ Rein: "+esc(rv.in.join(", "))+"</span></div>":"")+
        "<div class='statusline cwl-prep-meta'>Stand "+esc(rv.stamp)+"</div>"+
        (rv.completed?"<div class='statusline cwl-prep-completed'>"+esc(rv.completed.text)+"</div>":"")+
        (rv.copyLabel?"<div class='cwl-prep-actions'><button type='button' class='btn small cwl-copy-live-swaps'>"+
          esc(rv.copyLabel)+"</button></div>":"")+"</div>";
    const sb=model.scoreboard;
    const badge=s=>s.badge
      ?"<img class='cwl-live-badge' src='"+esc(s.badge)+"' alt='"+esc(s.badgeAlt)+"' loading='lazy' decoding='async' referrerpolicy='no-referrer'>"
      :"<span class='cwl-live-badge-placeholder' aria-hidden='true'>🛡️</span>";
    const sideHtml=s=>"<div class='cwl-live-side'>"+badge(s)+"<span class='cwl-live-side-label'>"+s.label+
      "</span><b class='cwl-live-clan-name'>"+esc(s.name)+"</b></div>";
    section.innerHTML="<div class='cwl-live-header'><span class='cwl-live-label'>"+model.title+
      "</span><span class='badge "+(model.stateOk?"ok":"warn")+"'>"+esc(model.stateLabel)+"</span></div>"+
      "<div class='cwl-live-scoreboard' role='group' aria-label='"+esc(sb.aria)+"'>"+
      sideHtml(sb.own)+
      "<div class='cwl-live-score-middle'><div class='cwl-live-score' aria-hidden='true'>"+
      "<span>"+sb.ownScore+"</span><span class='cwl-live-score-colon'>:</span><span>"+sb.enemyScore+"</span></div>"+
      "<div class='cwl-live-score-caption'>"+sb.caption+"</div></div>"+
      sideHtml(sb.enemy)+"</div>"+
      (sb.destruction?"<div class='cwl-live-score-detail'>Zerstörung: "+esc(sb.destruction.own)+" : "+esc(sb.destruction.enemy)+"</div>":"")+
      "<div class='cwl-live-ths' aria-label='Rathausverteilung der gegnerischen Aufstellung'><strong>Gegner-Aufstellung</strong> "+
      model.enemyHalls.map(({label,count})=>"<span class='cwl-live-th'>"+esc(label)+" <b>×"+count+"</b></span>").join("")+"</div>"+
      reviewHtml+
      "<div class='statusline'>"+esc(model.statusLine)+"</div>"+
      "<div class='cwl-live-team-grid' role='group' aria-label='Eigene und gegnerische CWL-Aufstellungen'>"+
      "<details class='cwl-live-team-details cwl-live-details cwl-live-team-own'"+(wasOpen?" open":"")+"><summary>"+
      "<span class='cwl-team-summary-title'>"+model.teams.own.title+"</span>"+
      "<span class='cwl-live-attack-count'>"+esc(model.teams.own.summary)+"</span></summary>"+
      teamBody(model.teams.own)+"</details>"+
      "<details class='cwl-live-team-details cwl-opponent-details cwl-live-team-enemy'"+(wasOpponentOpen?" open":"")+"><summary>"+
      "<span class='cwl-team-summary-title'>"+model.teams.enemy.title+"</span>"+
      "<span class='cwl-live-attack-count'>"+esc(model.teams.enemy.summary)+"</span></summary>"+
      teamBody(model.teams.enemy)+"</details></div>";
    section.querySelector(".cwl-copy-live-swaps")?.addEventListener("click",()=>{copyLiveSwaps(round.day)});
    const flatWorkspace=!!model.workspace&&dayCard.closest("#view-plan")?.dataset.dayWorkspace==="v1";
    if(flatWorkspace){
      const key=String(round.warTag||round.day)+"|"+round.state;
      const c=model.counts;
      mountLiveAttackWorkspace(section,dayCard,{fresh,complete:c.complete,missing:c.missing,attacks:c.attacks,enemyAttacks:c.enemyAttacks,slots:c.slots,phase:round.state,preferred:attackViews.get(key),onChange:view=>attackViews.set(key,view)});
    }else section.querySelector(".cwl-live-details")?.addEventListener("toggle",event=>{
      if(event.target.open)expandedDays.add(round.day);
      else expandedDays.delete(round.day);
    });
    if(!flatWorkspace)section.querySelector(".cwl-opponent-details")?.addEventListener("toggle",event=>{
      if(event.target.open)expandedOpponentDays.add(round.day);
      else expandedOpponentDays.delete(round.day);
    });
    section.querySelectorAll("img.cwl-live-badge").forEach(img=>{
      img.addEventListener("error",()=>{
        const fallback=document.createElement("span");
        fallback.className="cwl-live-badge-placeholder";
        fallback.setAttribute("aria-hidden","true");fallback.textContent="🛡️";
        img.replaceWith(fallback);
      },{once:true});
    });
    dayCard.querySelector(".day-head")?.after(section);
    if(flatWorkspace&&focusedAttackView)section.querySelectorAll("[data-attack-view]").forEach(b=>{if(b.dataset.attackView===focusedAttackView)b.focus({preventScroll:true})});
  }
  function renderDay(round,dayCard,profile,opts={}){
    paintDay(dayModel(round,profile,opts),round,dayCard,profile,opts);
  }
  // ---- Overview of the running CWL: notices, missed-attack review, owner decisions. One model, two views. ----
  const DECISION_NAMES={excused:"Entschuldigung akzeptiert",later:"Später prüfen",
    review_pause:"Pauseprüfung vorgemerkt",applied_pause:"Tagespause im Plan übernommen"};
  const stampOf=value=>value?new Date(value).toLocaleString("de-AT",
    {day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
  function overviewBase(){
    const ctx=context(),info=effective();
    if(!ctx.active||!ctx.clanId||!ctx.hasClanTag||!info)return null;
    const fresh=isFresh(ctx,info);
    // Alert only from a fresh API snapshot, not an older cached league.
    // No auto-pause, no schedule mutation, no pretended push notifications.
    const verifiedNotices=fresh?info.rounds
      .filter(r=>!staleRoundDays.has(r.day))
      .map(r=>cwlAttackReminder(r))
      .filter(a=>a&&(a.kind==="open"||a.kind==="confirmed")):[];
    // A newer miss or a live last-hour warning must NOT hide older confirmed
    // incidents. Keep one compact day-selected review, rather than card stacks.
    const attention=[...verifiedNotices].sort((a,b)=>
      Number(b.kind==="open")-Number(a.kind==="open")||b.day-a.day)[0]||null;
    const confirmedMisses=verifiedNotices
      .filter(a=>a.kind==="confirmed"&&a.day<ctx.profile.config.days)
      .sort((a,b)=>b.day-a.day);
    const selectedConfirmed=confirmedMisses.find(a=>
      selectedMissReviewKey===info.season+"|"+a.day)||confirmedMisses[0]||null;
    // A stale source never establishes a forgotten attack.
    const staleAttention=!attention?info.rounds
      .map(r=>cwlAttackReminder(r)).filter(Boolean)
      .find(a=>a.kind==="open"&&(!fresh||staleRoundDays.has(a.day))):null;
    const attentionKey=attention?.kind==="open"?cwlReminderAckKey(ctx,info.season,attention):null;
    const acknowledgedAt=readCwlReminderAck(attentionKey);
    // A confirmed miss starts a review, NEVER a change to the plan.
    const reviewKey=selectedConfirmed?
      [ctx.clanId,info.season,selectedConfirmed.warTag,selectedConfirmed.day].join("|"):null;
    const reviewRows=reviewKey?cwlMissedRotationReview(info,ctx.profile,
      storage.getPlannedLineups?.()||[],{
        planningOk:storage.getPlanningState?.()?.ok===true,
        staleDays:[...staleRoundDays]
      }).filter(x=>x.day===selectedConfirmed.day&&x.warTag===selectedConfirmed.warTag):[];
    return {ctx,info,fresh,attention,confirmedMisses,selectedConfirmed,staleAttention,attentionKey,acknowledgedAt,reviewKey,reviewRows};
  }
  function overviewModel(b){
    const {ctx,info,fresh}=b;
    const ended=info.rounds.filter(r=>r.state==="warEnded").length;
    const detailsWarning=current?.detailsStatus==="unavailable"
      ?" · ⚠ Kriegsdetails derzeit nicht abrufbar"
      :current?.detailsStatus==="partial"
        ?" · ⚠ Einige Kriegsdetails fehlen noch":"";
    const total=info.warCount===5?5:7;
    let attention=null;
    if(b.attention){
      const a=b.attention,ack=!!b.acknowledgedAt,open=a.kind==="open";
      const names=a.players.slice(0,8).map(p=>p.name).join(", ")+
        (a.players.length>8?" und "+(a.players.length-8)+" weitere":"");
      attention={kind:a.kind,acknowledged:ack,key:b.attentionKey,
        headline:open?(ack?
          "Tag "+a.day+": Erinnerung auf diesem Gerät quittiert · "+stampOf(b.acknowledgedAt):
          "Tag "+a.day+": "+a.players.length+" Angriffe noch offen · "+a.minutesLeft+" Min. bis Kriegsende"):
          "Tag "+a.day+": "+a.players.length+(a.players.length===1?" Angriff":" Angriffe")+" nach Kriegsende nicht erfolgt",
        names:!ack||!open?names:null,
        note:(open?(ack?
          "Nur eine lokale Markierung; der Angriff ist damit nicht ausgeführt. Neue offene Spieler werden erneut angezeigt.":
          "Bitte in Clash prüfen und gegebenenfalls erinnern. Ein Angriff ist bis zum Ende noch möglich."):
          (a.day>=ctx.profile.config.days?
           "Diese CWL hat keine weiteren Kriegstage; kein späterer Einsatz kann geändert werden.":
           "Vor der nächsten Kriegsaufstellung bewusst entscheiden, ob diese Spieler wieder eingeplant werden."))+
          " Nur Hinweis, kein automatischer Wechsel. Stand aus Clash; bitte vor Entscheidungen aktualisieren.",
        action:open&&ctx.role!=="viewer"?{kind:ack?"reset":"ack",
          label:ack?"Erinnerung erneut anzeigen":"Im Spiel erinnert · hier quittieren"}:null};
    }else if(b.staleAttention){
      const checkedAt=lastSuccessfulAt&&activeClan===ctx.clanId?stampOf(lastSuccessfulAt):"nicht bekannt";
      attention={kind:"stale",acknowledged:false,key:null,
        headline:"Tag "+b.staleAttention.day+": mögliche offene Angriffe – Datenstand unklar",names:null,
        note:"Letzter Live-Abgleich: "+checkedAt+
          ". Ein Angriff könnte bereits erfolgt sein. Bitte zuerst CWL-Daten aktualisieren; keine Missed- oder Erinnerungsbestätigung aus gespeicherten Angaben.",
        action:null};
    }
    let review=null;
    if(b.reviewKey){
      const decisionMap=decisionIndex(info.season,ctx.clanId);
      const rows=b.reviewRows.map(x=>{
        const checkDays=x.reviewable.map(v=>"Tag "+v.day+" ("+v.stage+")").join(", ");
        const blocked=x.protectedDays.map(v=>"Tag "+v.day+" ("+v.reason+")").join(", ");
        const constraints=[
          x.isFixed?"Fixspieler":"",
          x.targetDays?"Einsatzziel "+x.targetDays:"",
          x.mustDays.length?"MUSS an Tag "+x.mustDays.join(", "):""
        ].filter(Boolean).join(" · ");
        const decision=decisionMap.get(decisionKey(info.season,"cwl:"+x.warTag,x.tag));
        const history=decisionScope===ctx.clanId+"|"+info.season?
          ownerDecisions.filter(e=>decisionKey(e.season,e.war_key,e.player_tag)===
            decisionKey(info.season,"cwl:"+x.warTag,x.tag)):[];
        const candidateDays=decision?.decision==="review_pause"&&ctx.role==="owner"&&
          !decisionBusy&&typeof applyVerifiedPause==="function"?
          x.reviewable.filter(v=>info.rounds.some(r=>r.day===v.day&&
            r.state==="preparation"&&!staleRoundDays.has(v.day))).map(v=>v.day):[];
        return {tag:x.tag,name:x.name,
          message:x.unknownMember?"Nicht eindeutig im aktuellen Plan zugeordnet – keine Pausenempfehlung.":
            checkDays?"Nur mögliche Planprüfung: "+checkDays+". Clash-Aufstellung vor Wechsel prüfen.":
            "Kein eindeutig änderbarer künftiger Einsatz im aktuellen Plan.",
          protectedDays:blocked||null,constraints:constraints||null,
          decision:decision?.decision?"Letzte Owner-Entscheidung: "+(DECISION_NAMES[decision.decision]||"Geprüft")+
            " · "+stampOf(decision.created_at)+(decision.target_day?" · Tag "+decision.target_day:"")+
            (decision.note?" · "+decision.note:""):null,
          history:history.length>1?{summary:"Alle "+history.length+" Owner-Entscheidungen",
            items:history.map(e=>(stampOf(e.created_at)||"–")+" · "+(DECISION_NAMES[e.decision]||"Prüfung")+
              (e.target_day?" · Tag "+e.target_day:"")+(e.note?" · "+e.note:""))}:null,
          actions:ctx.role==="owner"&&!decisionBusy&&!x.unknownMember?[
            {action:"excused",label:"Entschuldigen"},{action:"later",label:"Später"},
            {action:"review_pause",label:"Pause prüfen"}]:[],
          apply:candidateDays.map(day=>({day,label:"Tag "+day+": Pause im Plan übernehmen"}))};
      });
      review={key:b.reviewKey,open:expandedMissReviews.has(b.reviewKey),day:b.selectedConfirmed.day,
        dayChoices:b.confirmedMisses.length>1?b.confirmedMisses.map(i=>({day:i.day,pressed:i.day===b.selectedConfirmed.day})):null,
        summary:"Tag "+b.selectedConfirmed.day+": künftige Einsätze prüfen (nur Vorschau)",
        intro:"Bestätigter fehlender Angriff. Ob ein Spieler später pausiert, entscheidet die Clanführung "+
          "nach Prüfung von Fix/MUSS, Einsatzziel, 8★-Bonus und Clash-Aufstellungen. "+
          "Eine Pause für einen eindeutig prüfbaren Vorbereitungstag ist nur mit erneutem "+
          "Clash-Abgleich, vorheriger Owner-Entscheidung und ausdrücklicher Bestätigung möglich. "+
          "Der Wechsel in Clash selbst bleibt manuell.",
        empty:"Prüfung aus Plan und Spieler-Tags derzeit nicht eindeutig möglich. Keine automatische Empfehlung.",
        rows};
    }
    const currentRounds=info.rounds.filter(r=>r.available&&fresh&&!staleRoundDays.has(r.day)&&r.day>=1&&r.day<=ctx.profile.config.days);
    const jumps=[["inWar","Aktueller Krieg"],["preparation","Vorbereitung"]].map(([phase,label])=>{
      const rounds=currentRounds.filter(r=>r.state===phase);
      return {phase,label:rounds.length===1?label+" · Tag "+rounds[0].day:label,day:rounds.length===1?rounds[0].day:null,visible:rounds.length===1};
    });
    return {title:"CWL "+info.season+" · Live",
      status:ended+" Kriege beendet · "+info.rounds.slice(0,total).filter(r=>r.available).length+"/"+total+
        " Gegner verfügbar"+(offlineReason?" · ⚠ "+offlineReason:"")+detailsWarning,
      attention,review,jumps};
  }
  function paintOverview(node,ov){
    let attentionHtml="";
    if(ov.attention){
      const a=ov.attention;
      attentionHtml=a.kind==="stale"?
        "<div class='cwl-attack-attention' data-kind='stale'><strong>"+esc(a.headline)+"</strong><small>"+esc(a.note)+"</small></div>":
        "<div class='cwl-attack-attention' data-kind='"+a.kind+"'"+(a.acknowledged?" data-acknowledged='true'":"")+">"+
        "<strong>"+esc(a.headline)+"</strong>"+(a.names?"<span>"+esc(a.names)+"</span>":"")+
        "<small>"+esc(a.note)+"</small>"+
        (a.action?"<div class='cwl-attack-actions'><button class='btn small "+
          (a.action.kind==="reset"?"cwl-attention-reset":"cwl-attention-ack")+"' type='button'>"+esc(a.action.label)+"</button></div>":"")+
        "</div>";
    }
    let reviewHtml="";
    if(ov.review){
      const r=ov.review;
      const list=r.rows.length?r.rows.map(x=>
        "<li class='cwl-miss-review-row'><b>"+esc(x.name)+" <span class='cwl-miss-review-tag'>"+esc(x.tag)+"</span></b>"+
        "<div>"+esc(x.message)+"</div>"+
        (x.protectedDays?"<small>Geschützt: "+esc(x.protectedDays)+"</small>":"")+
        (x.constraints?"<small>Regeln beachten: "+esc(x.constraints)+"</small>":"")+
        (x.decision?"<small class='cwl-miss-decision-state'>"+esc(x.decision)+"</small>":"")+
        (x.history?"<details class='cwl-miss-audit-history'><summary>"+esc(x.history.summary)+"</summary><ul>"+
          x.history.items.map(t=>"<li>"+esc(t)+"</li>").join("")+"</ul></details>":"")+
        (x.actions.length?"<div class='cwl-miss-decision-actions'>"+x.actions.map(b=>
          "<button class='btn small cwl-miss-owner-action' data-action='"+b.action+"' data-tag='"+esc(x.tag)+"' type='button'>"+esc(b.label)+"</button>").join("")+"</div>":"")+
        (x.apply.length?"<div class='cwl-miss-apply-actions'>"+x.apply.map(b=>
          "<button type='button' class='btn small cwl-miss-apply' data-day='"+b.day+"' data-tag='"+esc(x.tag)+"'>"+esc(b.label)+"</button>").join("")+"</div>":"")+
        "</li>").join(""):"<li>"+esc(r.empty)+"</li>";
      const dayPicker=r.dayChoices?
        "<div class='cwl-miss-decision-actions cwl-miss-day-choices' role='group' aria-label='Bestätigten CWL-Tag auswählen'>"+
        r.dayChoices.map(c=>"<button type='button' class='btn small cwl-miss-day-select' data-day='"+c.day+
          "' aria-pressed='"+(c.pressed?"true":"false")+"'>Tag "+c.day+"</button>").join("")+"</div>":"";
      reviewHtml=dayPicker+"<details class='cwl-miss-review'"+(r.open?" open":"")+">"+
        "<summary>"+esc(r.summary)+"</summary><p>"+esc(r.intro)+"</p><ul>"+list+"</ul></details>";
    }
    node.innerHTML="<strong>"+esc(ov.title)+"</strong> <span class='statusline'>"+esc(ov.status)+"</span>"+attentionHtml+reviewHtml;
    node.querySelector(".cwl-attention-ack")?.addEventListener("click",()=>{ackAttention(ov.attention.key)});
    node.querySelector(".cwl-attention-reset")?.addEventListener("click",()=>{resetAttention(ov.attention.key)});
    node.querySelectorAll(".cwl-miss-day-select").forEach(button=>{
      button.addEventListener("click",()=>{
        const day=Number(button.dataset.day);
        if(!selectMissDay(day).ok)return;
        node.querySelector(".cwl-miss-day-select[data-day='"+day+"']")?.focus({preventScroll:true});
      });
    });
    node.querySelector(".cwl-miss-review")?.addEventListener("toggle",event=>{setMissReviewOpen(event.target.open)});
    node.querySelectorAll(".cwl-miss-owner-action").forEach(button=>{
      button.addEventListener("click",()=>{decideMissed(button.dataset.tag,button.dataset.action)});
    });
    node.querySelectorAll(".cwl-miss-apply").forEach(button=>{
      button.addEventListener("click",()=>{pauseMissed(button.dataset.tag,Number(button.dataset.day))});
    });
  }
  // The actions of the overview: same functions for the legacy buttons and the app shell.
  function ackAttention(expectedKey){
    const b=overviewBase(),active=context(),latest=effective(),attention=b?.attention;
    const ready=!!attention&&attention.kind==="open"&&active.active&&active.role!=="viewer"&&active.clanId===b.ctx.clanId&&
      activeClan===active.clanId&&lastSuccessfulProfile===active.profile&&
      lastSuccessfulAt>0&&Date.now()-lastSuccessfulAt<=FRESH_WINDOW_MS&&
      !offlineReason&&!staleRoundDays.has(attention.day)&&!fetching&&
      latest?.season===b.info.season;
    const currentRound=ready?latest?.rounds?.find(r=>r.day===attention.day):null;
    const latestNote=ready?cwlAttackReminder(currentRound):null;
    if(!ready||!expectedKey||cwlReminderAckKey(active,b.info.season,latestNote)!==expectedKey){
      notify("Angriffsstand geändert oder nicht aktuell. Bitte CWL-Daten aktualisieren.");
      render();return {ok:false,reason:"stale"};
    }
    if(!writeCwlReminderAck(expectedKey)){
      notify("Lokale Quittierung konnte nicht gespeichert werden.");return {ok:false,reason:"storage"};
    }
    render();return {ok:true};
  }
  function resetAttention(expectedKey){
    const b=overviewBase();
    if(!b||!expectedKey)return {ok:false,reason:"stale"};
    clearCwlReminderAck(expectedKey);render();return {ok:true};
  }
  function selectMissDay(day){
    const b=overviewBase(),notice=b?.confirmedMisses.find(a=>a.day===day);
    if(!notice)return {ok:false,reason:"unavailable"};
    selectedMissReviewKey=b.info.season+"|"+day;
    expandedMissReviews.add([b.ctx.clanId,b.info.season,notice.warTag,day].join("|"));
    render();return {ok:true};
  }
  function setMissReviewOpen(open){
    const b=overviewBase();
    if(!b?.reviewKey)return {ok:false,reason:"unavailable"};
    if(open)expandedMissReviews.add(b.reviewKey);
    else expandedMissReviews.delete(b.reviewKey);
    emitLive();
    return {ok:true};
  }
  async function decideMissed(tag,action){
    const row=overviewBase()?.reviewRows.find(x=>x.tag===tagOf(tag));
    if(!row)return {ok:false,reason:"unavailable"};
    try{await makeOwnerDecision(row,action);return {ok:true}}
    catch(err){
      console.warn("CWL owner action:",err);
      notify("Entscheidung konnte nicht geöffnet werden.");return {ok:false,reason:"failed"};
    }
  }
  async function pauseMissed(tag,day){
    const row=overviewBase()?.reviewRows.find(x=>x.tag===tagOf(tag));
    if(!row||!Number.isInteger(day))return {ok:false,reason:"unavailable"};
    try{await makeOwnerPause(row,day);return {ok:true}}
    catch(err){
      console.warn("CWL pause:",String(err));
      notify("Pause konnte nicht geöffnet werden.");return {ok:false,reason:"failed"};
    }
  }
  const liveListeners=new Set();
  const emitLive=()=>{for(const fn of [...liveListeners])try{fn()}catch(e){console.warn("Live-CWL-Abo:",String(e?.message||e))}};
  function render(){
    try{renderLegacy()}finally{emitLive()}
  }
  function renderLegacy() {
    // Re-rendering after an API refresh must not discard a user's open swap.
    closeSwapPopover({preserve:true});
    const ctx=context(),view=document.getElementById("view-plan");
    const postMode=renderPostseason();
    const old=document.getElementById("cwlLiveOverview");
    const button=document.getElementById("cwlLiveRefresh"),currentDayButton=document.getElementById("cwlCurrentDayBtn"),prepDayButton=document.getElementById("cwlPrepDayBtn");
    const clearAttackWorkspaces=()=>{view?.querySelectorAll("[data-attack-workspace],[data-prep-view],[data-cwl-completion-blocked]").forEach(card=>{delete card.dataset.attackWorkspace;delete card.dataset.prepView;delete card.dataset.cwlCompletionBlocked;});for(const jump of [currentDayButton,prepDayButton])if(jump){jump.hidden=true;jump.onclick=null;}};
    if(!ctx.active || !ctx.clanId || !ctx.hasClanTag || !view){
      syncLivePlanWorkspace(view,false);
      clearAttackWorkspaces();attackViews.clear();attackViewScope="";old?.remove();button?.remove();
      document.querySelectorAll(".cwl-live-day").forEach(n=>n.remove());
      document.querySelectorAll(".day-card .lineup").forEach(lineup=>{
        lineup.querySelectorAll(".cwl-plan-state,.cwl-plan-outgoing").forEach(node=>node.remove());
        lineup.querySelectorAll(".player-chip").forEach(node=>node.classList.remove(
          "cwl-plan-chip-enter","cwl-plan-chip-present"));
      });return;
    }
    let refresh=button;
    if (!refresh) {
      refresh=document.createElement("button");
      refresh.type="button";refresh.id="cwlLiveRefresh";refresh.className="btn small";
      refresh.onclick=()=>refreshNow(true);
      view.querySelector(".plan-actions")?.append(refresh);
    }
    refresh.textContent=fetching?"CWL wird geladen …":"↻ CWL-Daten";
    refresh.disabled=fetching;
    if(fetching)refresh.setAttribute("data-cwl-loading","true");else refresh.removeAttribute("data-cwl-loading");
    const info=effective();
    let node=old;
    if(!node){
      node=document.createElement("section");node.id="cwlLiveOverview";node.className="cwl-live-overview";
      view.querySelector(".plan-overview")?.append(node);
    }
    if(postMode){
      syncLivePlanWorkspace(view,false);
      clearAttackWorkspaces();attackViews.clear();attackViewScope="";node.hidden=true;node.textContent="";
      document.querySelectorAll(".cwl-live-day").forEach(n=>n.remove());
      return;
    }
    if(!info){
      syncLivePlanWorkspace(view,false);
      clearAttackWorkspaces();node.hidden=!offlineReason;
      node.textContent=offlineReason||"";
      document.querySelectorAll(".cwl-live-day").forEach(n=>n.remove());
      document.querySelectorAll(".day-card .lineup").forEach(lineup=>{
        lineup.querySelectorAll(".cwl-plan-state,.cwl-plan-outgoing").forEach(node=>node.remove());
        lineup.querySelectorAll(".player-chip").forEach(node=>node.classList.remove(
          "cwl-plan-chip-enter","cwl-plan-chip-present"));
      });
      return;
    }
    node.hidden=false;
    syncLivePlanWorkspace(view,info.rounds.some(r=>r.available===true&&["preparation","inWar"].includes(r.state)),ctx.clanId+"|"+info.season);
    const fresh=isFresh(ctx,info);
    const ov=overviewModel(overviewBase());
    paintOverview(node,ov);
    const scope=ctx.clanId+"|"+info.season;
    if(scope!==attackViewScope){attackViews.clear();attackViewScope=scope}
    for(const [jump,phase] of [[currentDayButton,"inWar"],[prepDayButton,"preparation"]]){
      if(!jump)continue;
      const entry=ov.jumps.find(j=>j.phase===phase);
      jump.hidden=!entry.visible;
      jump.textContent=entry.label;
      jump.onclick=entry.visible?()=>{
        const selector='#mobileDayTabs button[data-day="'+(entry.day-1)+'"]';
        const tab=document.querySelector(selector);
        if(tab){tab.click();document.querySelector(selector)?.focus({preventScroll:true});document.getElementById("mobileDaySwitcher")?.scrollIntoView({block:"start",behavior:"auto"});}
      }:null;
    }
    const byDay=new Map(info.rounds.map(r=>[r.day,r]));

    for (let i=0;i<ctx.profile.config.days;i++){
      const dayCard=document.getElementById("day-card-"+i);
      if(dayCard)renderDay(byDay.get(i+1),dayCard,ctx.profile,dayOptions(i,fresh,byDay));
    }
  }
  const isFresh=(ctx,info)=>!!(current?.active&&activeClan===ctx.clanId&&
    current.season===info.season&&lastSuccessfulProfile===ctx.profile&&lastSuccessfulAt>0&&
    Date.now()-lastSuccessfulAt<=FRESH_WINDOW_MS&&!offlineReason);
  const dayOptions=(i,fresh,byDay)=>({fresh:fresh&&!staleRoundDays.has(i+1),checkedAt:lastSuccessfulAt,
    previousRound:byDay.get(i),previousFresh:fresh&&!staleRoundDays.has(i)});
  // What the CWL workspace shows right now, without touching the document.
  // The legacy DOM (render) and the app shell both read this decision.
  function workspaceModel(){
    const ctx=context();
    const base={fetching,offlineReason:offlineReason||"",days:{}};
    if(!ctx.active||!ctx.clanId||!ctx.hasClanTag)return {...base,mode:"off"};
    const lc=getLifecycle();
    if(lc.mode==="postseason"||lc.mode==="transition"||(lc.mode==="idle"&&confirmedNoCwl)){
      const {tabKey,...rest}=postseasonModel()||{};
      return {...base,mode:lc.mode==="idle"?"between":"postseason",recap:rest.kind?rest:null};
    }
    const info=effective();
    if(!info)return {...base,mode:"empty"};
    const fresh=isFresh(ctx,info);
    const byDay=new Map(info.rounds.map(r=>[r.day,r]));
    const days={};
    for(let i=0;i<ctx.profile.config.days;i++)
      days[i+1]=dayModel(byDay.get(i+1),ctx.profile,dayOptions(i,fresh,byDay));
    return {...base,mode:"live",season:info.season,fresh,days,overview:overviewModel(overviewBase()),
      active:info.rounds.some(r=>r.available===true&&["preparation","inWar"].includes(r.state))};
  }
  async function refreshNow(manual=false) {
    const ctx=context();
    if(!ctx.active||!ctx.clanId||!ctx.hasClanTag||!navigator.onLine||fetching)return;
    // A manual first refresh must establish its own clan session, too.
    // Never carry fresh-state flags or round snapshots over from another clan.
    if(activeClan!==ctx.clanId){
      activeClan=ctx.clanId;current=null;lastSuccessfulAt=0;lastSuccessfulProfile=null;staleRoundDays.clear();
      normalWarPriority=false;normalWarPriorityScope="";
    }
    const req=++requestId,id=ctx.clanId,profileAtRequest=ctx.profile,roleAtRequest=ctx.role;
    const stillCurrent=()=>{
      const now=context();
      return req===requestId&&id===now.clanId&&now.active&&now.hasClanTag&&
        profileAtRequest===now.profile&&roleAtRequest===now.role;
    };
    fetching=true;render();
    try {
      const {data,error}=await sb.functions.invoke("coc-cwl-status",{body:{clanId:id}});
      if(error||!data?.ok) {
        let msg=data?.error||error?.message||"API nicht erreichbar";
        if(error?.context?.json)try{msg=(await error.context.json())?.error||msg}catch{}
        throw new Error(msg);
      }
      if(!stillCurrent())return;
      // Official new season is the only trigger for a fresh Cloud plan.
      // Preserve a partial previous season (6/7 stays 6/7) in the existing
      // archive before requesting the owner's Cloud cycle transition.
      let previous=ctx.profile?.cwlLive;
      if(data.active&&previous?.season&&data.season>previous.season&&
         previous.clanTag===ctx.clanTag&&
         ctx.role==="owner"&&ctx.canApply&&typeof ensureCloudSaved==="function"){
        if(storage.archivePriorCwlForRollover?.(previous.season)){
          await ensureCloudSaved();
          if(!stillCurrent())return;
          if(await storage.autoAdvanceCwl?.(previous.season,data.season)){
            notify("Neue CWL erkannt · die vorherige Saison ist gespeichert.");
            previous=ctx.profile?.cwlLive;
          }
        }
      }
      // A temporary failure to fetch individual wars must not wipe previously
      // confirmed, same-season information saved by another clan leader.
      const nextStaleDays=new Set();
      if(data.active && data.detailsStatus && data.detailsStatus!=="complete" &&
         previous?.season===data.season && previous?.clanTag===data.clanTag &&
         Array.isArray(previous.rounds) && Array.isArray(data.rounds)){
        data.rounds=data.rounds.map((round,i)=>{
          if(round?.available)return round;
          if(previous.rounds[i]?.available){
            nextStaleDays.add(i+1);
            return previous.rounds[i];
          }
          return round;
        });
      }
      if(data.active&&previous?.season===data.season&&
         previous?.clanTag===data.clanTag){
        const preserved=preservedCwlRound(previous,data);
        data.rounds=preserved.rounds;
      }
      staleRoundDays=nextStaleDays;
      if(data.active&&data.group?.season===data.season&&
         data.group.clanTag===data.clanTag)lastKnownGroup=data.group;
      if(!data.active&&!data.pending&&previous?.season&&
         previous.clanTag===ctx.clanTag&&
         !lastKnownGroup&&typeof sb.from==="function"){
        // Existing cloud group archive is tenant-RLS protected; do not
        // silently lose standings on a new device after leaguegroup closes.
        const {data:savedGroup,error:groupError}=await sb.from("cwl_group_archives")
          .select("group_json").eq("clan_id",id).eq("season",previous.season)
          .maybeSingle();
        if(!stillCurrent())return;
        const archive=savedGroup?.group_json;
        if(!groupError&&archive?.season===previous.season&&
           archive.clanTag===ctx.clanTag&&Array.isArray(archive.rounds)&&
           Array.isArray(archive.clans))lastKnownGroup=archive;
      }
      current=data;lastSuccessfulAt=Date.now();lastSuccessfulProfile=ctx.profile;offlineReason=data.pending?
        "CWL-Gruppendaten noch nicht vollständig verfügbar. Bitte später erneut prüfen.":"";confirmedNoCwl=!data.active&&!data.pending;
      const priorityWindow=normalWarPreparationWindow(getLifecycle(),data.currentWar,ctx.clanTag);
      const scope=priorityWindow?id+"|"+priorityWindow.season+"|"+priorityWindow.before:"";
      if(scope!==normalWarPriorityScope){normalWarPriority=false;normalWarPriorityScope=scope}
      if(priorityWindow&&!normalWarPriority&&typeof sb.from==="function"){
        // Existing tenant-RLS history: no additional endpoint, no browser-only counter.
        try{
          const {data:rows,error:historyError}=await sb.from("cwl_stat_wars")
            .select("war_key,war_type,source,source_clash_tag,started_at")
            .eq("clan_id",id).eq("source_clash_tag",priorityWindow.clanTag)
            .eq("war_type","normal").eq("source","api")
            .gte("started_at",priorityWindow.after).lt("started_at",priorityWindow.before)
            .order("started_at",{ascending:false}).limit(1);
          if(!stillCurrent())return;
          if(!historyError&&hasPriorNormalWar(priorityWindow,rows))normalWarPriority=true;
        }catch(e){if(!stillCurrent())return;console.warn("CW history priority:",String(e?.message||e))}
      }
      // Live war placement and page panels must update on EVERY successful
      // API state, including new preparation rounds with incomplete group
      // details. Recording finalized statistics remains separately gated.
      try{onStatus?.(data,{priorNormalWar:normalWarPriority})}catch(e){console.warn(
       "Live-CW-Anzeige:",String(e?.message||e))}
      // Optional statistics sink only; a failed stats save must never break planning.
      if(onSnapshot && !data.pending && (!data.active || data.detailsStatus==="complete" || data.detailsStatus==="partial"))
        Promise.resolve().then(()=>stillCurrent()?onSnapshot(data):undefined)
          .catch(e=>console.warn("Statistik-Abgleich:",String(e?.message||e)));
      if(data.active && ctx.role!=="viewer" && context().canApply) {
        const result=reconcileCwl(storage.getProfile(),data,name=>storage.newMember(name));
        if(result.changed) {
          storage.rerender();
          if(result.lockedDays.length)
            notify("✓ CWL-Tag "+result.lockedDays.join(", ")+" automatisch mit tatsächlicher Aufstellung abgeschlossen");
        }
      }
      if(ctx.role==="owner"&&ctx.canApply&&
         getLifecycle().canAutoArchive&&
         storage.archiveConfirmedCwl?.(getLifecycle().season))
        Promise.resolve(ensureCloudSaved?.()).catch(e=>console.warn(
         "CWL auto archive save:",String(e?.message||e)));
      if(data.active&&data.season&&typeof sb.from==="function")
        await loadOwnerDecisions(id,data.season).catch(e=>console.warn(
          "CWL owner decisions unavailable:",String(e?.message||e)));
      if(manual && data.pending)notify("Die CWL-Auslosung ist noch nicht vollständig verfügbar. Dein Plan bleibt erhalten.");
      else if(manual && !data.active)notify(getLifecycle().mode==="postseason"?
       "✓ CWL beendet. Gespeicherte Ergebnisse sind im Plan-Rückblick sichtbar; fehlende Finalnachweise bleiben offen.":
       "Derzeit keine aktive CWL. Normale Clankriege erscheinen im Plan.");
    }catch(err){
      if(!stillCurrent())return;
      offlineReason=cwlErrorMessage(String(err?.message||""));
      if(manual)notify("⚠ "+offlineReason);
      console.warn("CWL status:",String(err?.message||err));
    }finally{
      if(req===requestId){
        fetching=false;render();storage.refreshSummary?.();
        // First observed success OR failure: reveal the current saved Cloud
        // state rather than leaving the cold-start shield up indefinitely.
        try{onInitialSettled?.(id)}catch(e){console.warn("Cloud start view:",e)}
        const queued=pendingProfileRefresh;pendingProfileRefresh=null;
        if(queued&&context().clanId===queued.clanId&&context().profile===queued.profile&&context().role===queued.role&&lastSuccessfulProfile!==queued.profile)void refreshNow();
      }
    }
  }
  function refreshAfterProfileChange(){
    const ctx=context();
    if(!ctx.active||!ctx.clanId||!ctx.hasClanTag||!navigator.onLine||lastSuccessfulProfile===ctx.profile)return;
    if(fetching){pendingProfileRefresh={clanId:ctx.clanId,profile:ctx.profile,role:ctx.role};return}
    void refreshNow();
  }
  // Last direct CWL fetch of the current clan in this browser; null = none attempted or another clan.
  function getFetchStatus(){
    const id=context().clanId;
    return id&&activeClan===id&&(lastSuccessfulAt||offlineReason)?{at:lastSuccessfulAt||null,error:offlineReason||null}:null;
  }
  function stop(){
    pendingProfileRefresh=null;requestId++;if(interval!==null){clearInterval(interval);interval=null}
    activeClan=null;current=null;fetching=false;offlineReason="";confirmedNoCwl=false;lastSuccessfulAt=0;lastSuccessfulProfile=null;lastKnownGroup=null;
    normalWarPriority=false;normalWarPriorityScope="";
    closeSwapPopover();openedOutgoing.clear();
    expandedDays.clear();expandedOpponentDays.clear();expandedMissReviews.clear();staleRoundDays.clear();attackViews.clear();attackViewScope="";
    ownerDecisions=[];decisionScope="";decisionBusy=false;decisionError="";
    selectedMissReviewKey="";
    render();
  }
  function start(){
    stop();const ctx=context();
    if(!ctx.active||!ctx.clanId||!ctx.hasClanTag)return;
    activeClan=ctx.clanId;
    refreshNow();
    interval=setInterval(()=>{if(!document.hidden&&navigator.onLine)refreshNow()},300000);
  }
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden&&context().active)refreshNow();
  });
  const observedAttackResults=()=>{
    // Read-only. Both in-war evidence and ended results belong to this clan.
    const ctx=context(),snapshot=effective();
    return ctx.active&&ctx.clanId&&snapshot?.rounds?
      recordedCwlAttackResults(snapshot):{};
  };
  return {start,stop,render,refresh:()=>refreshNow(true),refreshAfterProfileChange,workspaceModel,copyLiveSwaps,commands:{ackAttention,resetAttention,selectMissDay,setMissReviewOpen,decideMissed,pauseMissed},subscribe:fn=>{liveListeners.add(fn);return ()=>liveListeners.delete(fn)},
   getLifecycle,
   getFetchStatus,
   // A saved snapshot or a failed API call is not evidence that signup is open
   // or that the old league has ended. Provide only a fresh phase observation.
   getStrategicPhase:({allowStale=false}={})=>{
     const ctx=context(),model=getLifecycle(),now=Date.now();
     if(!ctx.active||!ctx.clanId||!ctx.hasClanTag||activeClan!==ctx.clanId)return null;
     if(lastSuccessfulProfile!==ctx.profile||!current?.ok||!lastSuccessfulAt||
       now-lastSuccessfulAt>FRESH_WINDOW_MS||offlineReason||current.pending){
       // Display-only fallback: a clan-scoped saved active round is enough
       // to keep settings visible, never to calculate or save a plan.
       const snapshot=model.snapshot;
       if(allowStale&&model.mode==="planning"&&snapshot?.clanTag===ctx.clanTag&&snapshot.season===model.season&&
         snapshot.rounds?.some(r=>r.available===true&&["preparation","inWar"].includes(r.state)))
         return {phase:"daily",season:model.season,observedAt:lastSuccessfulAt||null,stale:true};
       return null;
     }
     if(model.mode==="planning"&&model.reason==="league_active"&&current.active&&
        current.clanTag===ctx.clanTag&&model.season===current.season)
       return {phase:"daily",season:model.season,observedAt:lastSuccessfulAt};
     if((model.mode==="idle"||model.mode==="postseason")&&
       (confirmedNoCwl||current.active&&current.groupState==="ended"&&current.clanTag===ctx.clanTag)){
       const previousSeason=model.mode==="postseason"?model.season:null;
       if(previousSeason&&model.snapshot?.clanTag!==ctx.clanTag)return null;
       if(ctx.profile?.locks?.some(l=>l?.locked)&&!previousSeason)return null;
       return {phase:"roster",season:null,previousSeason,observedAt:lastSuccessfulAt};
     }
     return null;
   },
   getPostseasonSnapshot:()=>getLifecycle().mode==="postseason"?getLifecycle().snapshot:null,
   getPlayedAttackResults:()=>{
    // Backward-compatible completed-war contract for legacy statistics/viewers.
    // Live operational progress calls getObservedCwlAttackResults instead.
    const completed={};
    for(const [day,entries] of Object.entries(observedAttackResults())){
      const ended={};
      for(const [tag,result] of Object.entries(entries)){
        if(result.state!=="warEnded")continue;
        ended[tag]=result.missed?{missed:true}:
          {stars:result.stars,percent:result.percent,missed:false};
      }
      if(Object.keys(ended).length)completed[day]=ended;
    }
    return completed;
  },getObservedCwlAttackResults:observedAttackResults,getMedalOverview:()=>{
    const ctx=context(),info=effective();
    if(!info?.season||!ctx.active||!ctx.clanId)return null;
    // effective() already returned a validated snapshot; re-sanitizing
    // sanitized data as raw API payload incorrectly produced null.
    const clean={...info,rounds:[...(info.rounds||[])]};
    if(staleRoundDays.size)clean.rounds=clean.rounds.map(round=>
      staleRoundDays.has(round.day)?{day:round.day,available:false}:round);
    const assessment=evaluateEightStarGoals({
      snapshot:clean,profile:ctx.profile,dayPlans:storage.getPlannedLineups?.()||[]
    });
    const fresh=!!(current?.active&&activeClan===ctx.clanId&&
      current.season===info.season&&lastSuccessfulProfile===ctx.profile&&
      lastSuccessfulAt>0&&Date.now()-lastSuccessfulAt<=FRESH_WINDOW_MS&&
      !offlineReason&&!staleRoundDays.size&&current.detailsStatus==="complete");
    const suggestion=assessment?.hasResults&&fresh?
      findReadOnlyMedalSwap({
        assessment,profile:ctx.profile,snapshot:clean,dayPlans:storage.getPlannedLineups?.()||[]
      }):null;
    return {assessment,fresh,suggestion,partial:!!(current?.detailsStatus&&
      current.detailsStatus!=="complete")||!!staleRoundDays.size};
  },getGroupSnapshot:()=>{
    const ctx=context();
    const group=current?.active&&activeClan===ctx.clanId?current.group:lastKnownGroup;
    if(!ctx.active||activeClan!==ctx.clanId||
       !group?.season||
       ctx.profile?.cwlLiveIgnoredSeason===group.season||
       group.clanTag!==ctx.clanTag)return null;
    return group;
  },getSnapshot:()=>{
    if(!current?.active||activeClan!==context().clanId)return null;
    const clean=sanitizeSnapshot(current);
    if(clean&&staleRoundDays.size)clean.rounds=clean.rounds.map(r=>
      staleRoundDays.has(r.day)?{day:r.day,available:false}:r);
    return clean;
  }};
}
