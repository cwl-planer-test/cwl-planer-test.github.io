// TEST-Labor (#494). Wird ausschließlich vom Staging-Build (scripts/staging/build.cjs) ausgeliefert.
// Nie im Quell-Root, nie im LIVE-Build. Sichtbar nur für Testadmins (serverseitig geprüft).
const ORIGIN="https://cwl-planer-test.github.io";
if(location.origin!==ORIGIN)throw Error("TEST-Labor nur auf der Testseite");
const SETS=[
 ["import","Importbelege","ClashPerk-/Excel-Importe, importierte Kriege und Belege"],
 ["stats","Statistik/API","Beobachtete Kriege, Raid/Ranked, Mitgliedschaft, Spenden, Collector-Status"],
 ["plan","Planung","Cloud-Profil/Plan, Sperren, Archive, Vorschläge, Strategie-Ergebnisse"],
 ["grind","Grind/Event","Kampagnen, Marken, Verlosungen, Grind-Beobachtungen"],
 ["management","Clanverwaltung","Regeln, Entscheidungen, Missed-Bewertungen"]];
const el=(tag,attrs={},...kids)=>{const e=document.createElement(tag);
 for(const[k,v]of Object.entries(attrs)){if(v==null)continue;if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v)}
 for(const c of kids.flat())if(c!=null)e.append(c.nodeType?c:document.createTextNode(String(c)));return e};
const fmt=t=>t?new Date(t).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"}):"nie";
let sb,panel,state={sets:new Set(),clans:[],selected:null,preview:null,busy:false,msg:"",stand:null};
const css=`#cwl-lab-panel{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#0b0f14;color:#e8edf2;font:15px/1.45 system-ui;padding:max(12px,env(safe-area-inset-top)) 14px 40px}
#cwl-lab-panel .lab-wrap{max-width:760px;margin:0 auto}
#cwl-lab-panel h2{margin:.2em 0 .1em;font-size:20px}#cwl-lab-panel h3{margin:1.6em 0 .4em;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#9fb3c8}
#cwl-lab-panel .lab-banner{background:#7f1d1d;color:#fff;border-radius:8px;padding:8px 10px;font-weight:700}
#cwl-lab-panel .lab-meta{color:#9fb3c8;font-size:13px;margin:.4em 0}
#cwl-lab-panel button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid #3b4a5c;background:#17212c;color:inherit;font:inherit}
#cwl-lab-panel button.danger{background:#7f1d1d;border-color:#b91c1c}#cwl-lab-panel button[disabled]{opacity:.45}
#cwl-lab-panel input[type=text]{min-height:44px;width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #3b4a5c;background:#101820;color:inherit;padding:0 10px;font:inherit}
#cwl-lab-panel label{display:flex;gap:10px;align-items:flex-start;padding:8px 0}
#cwl-lab-panel table{width:100%;border-collapse:collapse;font-size:13px}#cwl-lab-panel td{padding:3px 4px;border-bottom:1px solid #1f2b38}
#cwl-lab-panel .row{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}#cwl-lab-panel .msg{margin:10px 0;padding:8px 10px;border-radius:8px;background:#14301f}
#cwl-lab-panel .msg.err{background:#3a1515}
#cwl-lab-panel .lab-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}#cwl-lab-panel .lab-tabs button.on{background:#25405c;border-color:#5b8fc7;font-weight:700}
#cwl-lab-panel .lab-source{margin:8px 0;padding:10px 12px;border-radius:10px;background:#101820;border:1px solid #2a3a4c}
#cwl-lab-panel details{margin:10px 0}#cwl-lab-panel summary{min-height:36px;cursor:pointer;color:#9fb3c8}#cwl-lab-panel .lab-danger summary{color:#f3a3a3}
#cwl-lab-panel .row h2{flex:1;margin:0}`;
async function rpc(name,args){const {data,error}=await sb.rpc(name,args);if(error)throw Error(error.message);return data}
async function run(fn){if(state.busy)return;state.busy=true;try{await fn();state.msg=state.msg||""}catch(e){state.msg="Fehler: "+e.message;state.err=true}finally{state.busy=false;render()}}
async function reload(){state.clans=await rpc("cwl_lab_list_clans");
 const practice=state.clans.filter(c=>c.kind==="practice");
 if(!practice.find(c=>c.id===state.selected))state.selected=practice[0]?.id||null;
 state.snaps=state.selected?await rpc("cwl_lab_snapshots",{p_clan:state.selected}):[];
 state.sync=state.selected?await rpc("cwl_lab_sync_status",{p_clan:state.selected}):{};
 const sc=state.clans.find(c=>c.kind==="sim");state.simState=sc?await rpc("cwl_lab_sim_state",{p_clan:sc.id}):null}
const sel=()=>state.clans.find(c=>c.id===state.selected&&c.kind==="practice");
const simClan=()=>state.clans.find(c=>c.kind==="sim");
const isPractice=()=>state.who?.scope==="practice";
const WAR={notInWar:"kein Krieg",preparation:"Vorbereitung",inWar:"läuft",warEnded:"beendet"};
const SRC={synthetic:"erfunden",recorded:"aufgezeichnet",live:"live"};
const TABS=[["praxis","Echter Clan"],["sim","Simulation"],["daten","Zurücksetzen & Wiederherstellen"]];
function tabs(root){
 const bar=el("div",{class:"lab-tabs",role:"tablist"});
 for(const[id,l]of TABS){if(id!=="praxis"&&id!=="sim"&&!isPractice())continue;if(id==="praxis"&&!isPractice())continue;
  bar.append(el("button",{role:"tab","aria-selected":state.tab===id?"true":"false",class:state.tab===id?"on":"",onclick:()=>{state.tab=id;state.msg="";render()}},l))}
 root.append(bar)}
function sourceCard(root,c){
 const sc=simClan();
 const txt=state.tab==="sim"?(sc?`Simulation – erfundene Daten im Simulationsclan „${sc.name}“. Nichts davon stammt aus Clash.`:"Simulation – erfundene Daten. Zum Speichern in der App zuerst einen Simulationsclan anlegen.")
  :c?`Echter Clan „${c.name}“ (${c.tag}) – Daten aus der Clash-API und aus deinen Importen.`:"Noch kein echter Clan verbunden.";
 root.append(el("div",{class:"lab-source"},el("small",{},"Aktive Datenquelle"),el("br"),txt))}
function render(){
 if(!panel)return;const c=sel();const root=el("div",{class:"lab-wrap"});
 if(!state.tab)state.tab=isPractice()?"praxis":"sim";
 root.append(el("div",{class:"lab-banner"},"TEST-LABOR · nur Testprojekt · keine Produktivdaten"),
  el("div",{class:"row"},el("h2",{},"TEST-Labor"),el("button",{onclick:()=>{panel.remove();panel=null}},"Schließen")),
  el("details",{class:"lab-meta"},el("summary",{},"Technische Angaben"),`Projekt pstthfgrkoklqstyftnx · Schema ${state.who?.schemaVersion||"?"} · App ${(state.stand?.app||"?").slice(0,8)}`));
 tabs(root);sourceCard(root,c);
 if(state.msg)root.append(el("div",{class:"msg"+(state.err?" err":""),role:"status"},state.msg));
 if(state.tab==="sim")root.append(simSection());
 else if(isPractice()&&state.tab==="praxis")praxisTab(root,c);
 else if(isPractice()&&state.tab==="daten")datenTab(root,c);
 panel.replaceChildren(root);
}
function praxisTab(root,c){
 const list=state.clans.filter(k=>k.kind==="practice");
 root.append(el("h3",{},"1 · Clan verbinden"));
 if(!list.length)root.append(el("p",{},"Noch kein Clan verbunden. Trage den echten Clan-Tag ein, der Clan erscheint danach im normalen Clanwechsel der App."));
 for(const k of list)root.append(el("label",{},el("input",{type:"radio",name:"labclan",checked:k.id===state.selected?"":null,
   onchange:()=>run(async()=>{state.selected=k.id;state.preview=null;state.msg="";await reload()})}),
  el("span",{},el("b",{},k.name)," ",k.tag,el("br"),el("small",{class:"lab-meta"},`Zuletzt zurückgesetzt: ${fmt(k.lastResetAt)} · Gesicherte Stände: ${k.snapshots}`))));
 const name=el("input",{type:"text",placeholder:"Clanname (z. B. Hauptclan)",maxlength:"40","aria-label":"Clanname"}),tag=el("input",{type:"text",placeholder:"Echter Clan-Tag, z. B. #2PP",autocapitalize:"characters","aria-label":"Clan-Tag"});
 root.append(el("details",{open:list.length?null:""},el("summary",{},"Weiteren Clan verbinden"),name,tag,el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{
  await rpc("cwl_lab_create_practice_clan",{p_name:name.value,p_tag:tag.value});state.msg="Clan verbunden. Du findest ihn im normalen Clanwechsel.";state.err=false;await reload()})},"Verbinden"))));
 if(!c)return;
 const st=state.sync||{};
 root.append(el("h3",{},"2 · Daten von Clash abrufen"),
  el("p",{class:"lab-meta"},"Es wird nur gelesen. Abrufbar: Mitglieder und der laufende Krieg. Noch nicht abrufbar: CWL-Gruppe, Raid, Ranked und Kriegslog."),
  el("p",{class:"lab-meta"},st.runs?`Zuletzt erfolgreich: ${fmt(st.lastOkAt)}${st.summary?` · ${st.summary.members??"?"} Mitglieder · Krieg: ${WAR[st.summary.currentWar]||st.summary.currentWar||"unbekannt"}`:""}${st.lastError?` · Letzter Fehler: ${st.lastError}`:""}`:"Noch nicht abgerufen."),
  el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{
   const {data,error}=await sb.functions.invoke("coc-lab-sync",{body:{clanId:c.id}});
   if(error&&!data)throw Error(error.message);
   if(data&&data.ok===false)throw Error(data.error);
   state.msg=`Sync erfolgreich: ${data.summary.members} Mitglieder, Krieg: ${WAR[data.summary.currentWar]||data.summary.currentWar}`;state.err=false;await reload()})},"Jetzt synchronisieren")),
  el("h3",{},"3 · Originaldateien importieren"),el("p",{class:"lab-meta"},"In der App unter Mehr → Sicherung & Import. Importierte und abgerufene Daten werden im Clan quellenbewusst zusammengeführt."),
  el("h3",{},"4 · Ergebnis prüfen"),el("p",{class:"lab-meta"},"Statistik, Planung und Mitglieder in der App ansehen. Zum Wiederholen: Reiter „Zurücksetzen & Wiederherstellen“."),
  el("details",{},el("summary",{},"Test-Rollen (erweitert)"),el("p",{class:"lab-meta"},"Ordne die Testidentitäten diesem Clan zu und melde dich danach regulär als vize oder beobachter an. Kennwörter werden hier nie angezeigt."),
   ...["vize","beobachter"].map(login=>el("div",{class:"row"},el("b",{},login),
    ...[["editor","Editor"],["viewer","Beobachter"],["none","entfernen"]].filter(([r])=>login==="vize"?r!=="viewer":r!=="editor").map(([r,l])=>el("button",{onclick:()=>run(async()=>{
     await rpc("cwl_lab_set_member",{p_clan:c.id,p_login:login,p_role:r});state.msg=`${login}: ${l}`;state.err=false;await reload()})},l))))))}
function datenTab(root,c){
 if(!c){root.append(el("p",{},"Zuerst im Reiter „Echter Clan“ einen Clan verbinden."));return}
 root.append(el("h3",{},`Zurücksetzen: ${c.name}`),el("p",{class:"lab-meta"},"Wähle, was gelöscht werden soll. Konten, Mitgliedschaften und Einladungen bleiben. Vor dem Löschen siehst du eine Vorschau und kannst einen Stand sichern."));
 for(const[id,label,desc]of SETS)root.append(el("label",{},el("input",{type:"checkbox","data-set":id,checked:state.sets.has(id)?"":null,onchange:e=>{e.target.checked?state.sets.add(id):state.sets.delete(id);state.preview=null;render()}}),el("span",{},el("b",{},label),el("br"),el("small",{class:"lab-meta"},desc))));
 root.append(el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{
  const sets=[...panel.querySelectorAll("[data-set]:checked")].map(x=>x.dataset.set);
  if(!sets.length)throw Error("Bitte mindestens einen Bereich wählen");
  state.preview=await rpc("cwl_lab_reset_preview",{p_clan:c.id,p_datasets:sets});state.previewSets=sets;state.msg=""})},"Vorschau")));
 if(state.preview){const p=state.preview;
  const t=el("table");for(const r of p.tables)t.append(el("tr",{},el("td",{},r.table),el("td",{},String(r.rows))));
  const confirm=el("input",{type:"text",placeholder:"Zur Bestätigung Clannamen eintippen",autocomplete:"off"});
  const snap=el("input",{type:"checkbox",checked:""});
  root.append(el("div",{class:"lab-meta"},`${p.rows} Zeilen würden gelöscht. ${p.keeps}.`),t,confirm,
   el("label",{},snap,"Vorher einen Stand sichern (empfohlen, ermöglicht Wiederherstellung)"),
   el("div",{class:"row"},el("button",{class:"danger",onclick:()=>run(async()=>{
    const r=await rpc("cwl_lab_reset_apply",{p_clan:c.id,p_datasets:state.previewSets,p_digest:p.digest,p_confirm_name:confirm.value,p_snapshot:snap.checked});
    state.preview=null;state.msg=`Zurückgesetzt: ${r.removedRows} Zeilen entfernt, danach verifiziert leer.`;state.err=false;await reload()})},"Endgültig zurücksetzen")));
 }
 root.append(el("h3",{},"Gesicherte Stände"));
 if(!state.snaps.length)root.append(el("p",{class:"lab-meta"},"Noch keine gesicherten Stände."));
 for(const s of state.snaps){const conf=el("input",{type:"text",placeholder:"Clannamen zur Wiederherstellung eintippen"});
  root.append(el("div",{},el("b",{},s.label)," · ",s.rows," Zeilen · ",s.datasets.join(", ")),conf,
   el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{const r=await rpc("cwl_lab_restore",{p_clan:c.id,p_snapshot:s.id,p_confirm_name:conf.value});
    const bad=Array.isArray(r.mismatches)?r.mismatches:[];state.msg=bad.length?`Wiederhergestellt: ${r.restoredRows} Zeilen, aber ${bad.length} Tabelle(n) weichen vom Snapshot ab: ${bad.map(m=>`${m.table} (${m.found} statt ${m.expected})`).join(", ")}.`:`Wiederhergestellt: ${r.restoredRows} Zeilen, Zeilenzahlen mit dem Snapshot verglichen.`;state.err=bad.length>0;await reload()})},"Wiederherstellen")))}
 const del=el("input",{type:"text",placeholder:"Clannamen zum Entfernen eintippen"});
 root.append(el("details",{class:"lab-danger"},el("summary",{},"Gefährlicher Bereich"),el("p",{class:"lab-meta"},"Entfernt den verbundenen Clan samt aller Daten dauerhaft aus dem Test."),del,el("div",{class:"row"},el("button",{class:"danger",onclick:()=>run(async()=>{
  await rpc("cwl_lab_delete_practice_clan",{p_clan:c.id,p_confirm_name:del.value});state.msg="Clan entfernt.";state.err=false;await reload()})},"Clan samt Daten entfernen"))))}
let sim=null,simMod=null;
function simSection(){
 const box=el("div",{}),sc=simClan();box.append(el("h3",{},"Simulation"),
  el("p",{class:"lab-meta"},"Hier läuft ein erfundenes Spielgeschehen Schritt für Schritt durch dieselbe Verarbeitung wie echte Clash-Daten. Es wird nie mit echten Clandaten vermischt. Ohne Haken unten bleibt alles nur in dieser Anzeige."));
 if(!sc){box.append(el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{await rpc("cwl_lab_sim_create_clan",{p_name:"Labor"});state.msg="Simulationsclan angelegt.";state.err=false;await reload()})},"Simulationsclan anlegen (damit Ergebnisse in der App sichtbar werden)")))}
 else box.append(el("label",{},el("input",{type:"checkbox",id:"cwl-lab-simwrite",checked:state.simWrite?"":null,onchange:e=>{state.simWrite=e.target.checked}}),
  el("span",{},`Ergebnisse in der App sichtbar machen (Simulationsclan „${sc.name}“) · gespeicherte Zeilen: ${state.simState?.rows??0}`)));
 const ld=async()=>{simMod||=await import("./cwl-lab-sim.mjs");return simMod};
 const pick=el("select",{"aria-label":"Szenario",style:"min-height:44px;width:100%;border-radius:10px;background:#101820;color:inherit;border:1px solid #3b4a5c;padding:0 8px"});
 for(const[k,l]of(state.simList||[]))pick.append(el("option",{value:k,selected:k===state.simName?"":null},l));
 pick.addEventListener("change",()=>{state.simName=pick.value;state.simDesc=simMod.SCENARIOS[pick.value].description;sim=null;state.simLog=[];render()});
 const seed=el("input",{type:"text",inputmode:"numeric",value:String(state.simSeed??""),placeholder:"Startwert (leer = Standard)","aria-label":"Startwert für Zufall"});
 seed.addEventListener("change",()=>{state.simSeed=seed.value;sim=null;state.simLog=[]});
 const startIn=el("input",{type:"number",min:"1",max:"50",value:String(state.simStart??1),"aria-label":"Mit Schritt beginnen"});startIn.addEventListener("change",()=>{state.simStart=Math.max(1,Math.min(50,Number(startIn.value)||1));sim=null;state.simLog=[]});
 const OKW=/^(saved|already_final)$/;   // Rückgaben der regulären Speicherfunktion, die „sauber gespeichert“ bedeuten; alles andere ist eine fachliche Ablehnung
 const writeOf=async r=>{
  if(!(state.simWrite&&sc))return{};
  try{
   if(r.snapshot){const x=await rpc("cwl_lab_sim_record",{p_clan:sc.id,p_war:r.snapshot.war,p_attacks:r.snapshot.attacks,p_missed:r.snapshot.missed});r.written=String(x);if(!OKW.test(String(x)))return{rejected:String(x)};
    if(r.archive){const a=await rpc("cwl_lab_sim_cwl_archive",{p_clan:sc.id,p_season:r.archive.season,p_day:r.archive.day,p_group:r.archive.group,p_lineup:r.archive.lineup});r.written+=` · Gruppe und Aufstellung Tag ${a.day} archiviert`}
    return{}}
   if(r.evidence){const x=await rpc("cwl_lab_sim_roster",{p_clan:sc.id,p_at:r.at,p_members:r.evidence});r.written=`${x.observed} Mitglieder gespeichert (Zeitpunkt ${r.at.slice(0,10)})`}
   if(r.seasons){const x=await rpc("cwl_lab_sim_raid",{p_clan:sc.id,p_seasons:r.seasons});r.written=`${x.inserted??0} neu, ${x.duplicates??0} schon vorhanden`+(x.skipped?` (${x.skipped})`:"")}
  }catch(e){return{error:e.message}}
  return{};
 };
 const step=async all=>{const m=await ld();if(!sim)sim=m.createSim(state.simName,{seed:state.simSeed!==""&&state.simSeed!=null?Number(state.simSeed):undefined,own:sc?.tag});
  state.simLog=state.simLog||[];const fresh=!state.simLog.length;
  // „Mitten im Ablauf starten“: frühere Schritte zuerst in einem Zug schreiben; Grenze = Szenariolänge
  const want=Math.max(1,Number(state.simStart||1)),first=Math.min(want,sim.total);let skip=fresh?first-1:0;
  if(fresh&&want>sim.total){state.simStart=first;state.msg=`Dieses Szenario hat nur ${sim.total} Schritte; Start bei Schritt ${first}.`;state.err=false}
  for(;;){
   const r=sim.step();if(!r)break;const n=state.simLog.length+1,w=await writeOf(r);
   if(w.error||(skip>0&&w.rejected)){
    const why=w.error?`Fehler: ${w.error}`:`abgelehnt: ${w.rejected}`;state.err=true;
    if(skip>0){sim=null;state.simLog=[];state.msg=`Vorlauf unvollständig bei Schritt ${n} („${r.label}“, ${why}). Es wurde nichts weitergeführt. Für einen sauberen Neuaufbau zuerst „Gespeicherte Simulationsdaten löschen“, dann neu starten.`}
    else{sim.restore({name:state.simName,index:state.simLog.length});state.msg=`Schritt ${n} („${r.label}“) konnte nicht gespeichert werden (${why}). Der Ablauf bleibt vor diesem Schritt stehen; „Schritt“ wiederholt ihn.`}
    break}
   if(w.rejected)r.written="abgelehnt: "+w.rejected;
   state.simLog.push(r);if(skip>0){skip--;continue}if(!all)break}
  if(sc)state.simState=await rpc("cwl_lab_sim_state",{p_clan:sc.id});render()};
 box.append(pick,el("p",{class:"lab-meta"},state.simDesc||""),el("details",{},el("summary",{},"Erweitert"),el("p",{class:"lab-meta"},"Der Startwert legt fest, wie die erfundenen Zahlen zufällig ausfallen. Gleicher Startwert = gleicher Ablauf."),seed,el("p",{class:"lab-meta"},"Mitten im Ablauf starten: Nummer des ersten sichtbaren Schritts (1 = von Anfang an). Frühere Schritte werden vorher in einem Zug geschrieben, danach geht es Schritt für Schritt weiter."),startIn),
  el("div",{class:"row"},el("button",{onclick:()=>run(()=>step(false))},"Schritt"),el("button",{onclick:()=>run(()=>step(true))},"Alle Schritte"),
   el("button",{onclick:()=>{sim=null;state.simLog=[];render()}},"Neu starten"),
   sc?el("button",{class:"danger",onclick:()=>run(async()=>{const r=await rpc("cwl_lab_sim_reset",{p_clan:sc.id});state.msg=`Simulationsdaten gelöscht: ${r.removedRows} Zeilen.`;state.err=false;await reload()})},"Gespeicherte Simulationsdaten löschen"):null));
 const text=r=>r.throws?"abgewiesen: "+r.throws:r.error?"Fehler "+r.error.kind+(r.error.retry?" (wiederholbar)":""):
  r.members!=null?r.members+" Mitglieder"+(r.unknownDonations?`, ${r.unknownDonations} Spenden unbekannt`:""):
  r.observations!=null?`${r.observations} Raid-Beleg(e)`+(r.issues.length?" · "+r.issues.join(", "):""):
  r.records!=null?`${r.records} Kampfeinträge`+(r.ambiguous?`, ${r.ambiguous} mehrdeutig`:"")+(r.rejected?`, ${r.rejected} verworfen`:""):
  r.status?`Ranked ${r.status}${r.choose?" ("+r.choose+")":""}${r.attackStatus&&r.attackStatus!=="observed"?" · "+r.attackStatus:""}`:
  r.snapshot===null?"kein Stand (noch nicht lesbar)":(r.finalized?"final":"laufend")+(r.missedPlayers!=null?`, ${r.missedPlayers} mit verpasstem Angriff`:"");
 const t=el("table");for(const r of state.simLog||[])t.append(el("tr",{},el("td",{},r.label),el("td",{},text(r)+(r.written?" → "+r.written:"")),el("td",{},SRC[r.source]||r.source)));
 box.append(t);return box}
async function initSim(){try{const m=await import("./cwl-lab-sim.mjs");simMod=m;state.simList=Object.entries(m.SCENARIOS).map(([k,v])=>[k,v.title]);
 state.simName=state.simName||state.simList[0][0];state.simDesc=m.SCENARIOS[state.simName].description}catch{}}
async function open(){
 if(panel)return;panel=el("div",{id:"cwl-lab-panel",role:"dialog","aria-label":"TEST-Labor"});document.body.append(panel);panel.append(el("p",{class:"lab-meta"},"TEST-Labor wird geladen …"));
 await initSim();await run(async()=>{state.who=await rpc("cwl_lab_whoami");try{state.stand=await (await fetch("./stand.json",{cache:"no-store"})).json()}catch{}await reload()})}
function mount(){
 const grid=document.querySelector('#view-more [data-more-action="help"]');if(!grid||document.getElementById("cwl-lab-tile"))return;
 const tile=el("button",{type:"button",class:"more-tile",id:"cwl-lab-tile",onclick:open},el("span",{class:"more-tile-symbol","aria-hidden":"true"},"🧪"),
  el("span",{},el("strong",{},"TEST-Labor"),el("small",{},"Echter Clan, Simulation, Zurücksetzen (nur Test)")),el("span",{"aria-hidden":"true"},"›"));
 grid.before(tile)}
async function init(){
 document.head.append(el("style",{},css));
 for(let i=0;i<100&&!window.__cwlStagingSb;i++)await new Promise(r=>setTimeout(r,200));
 sb=window.__cwlStagingSb;if(!sb)return;
 const check=async()=>{try{const {data:{session}}=await sb.auth.getSession();if(!session)return;
  const w=await rpc("cwl_lab_whoami");if(w?.admin){mount();new MutationObserver(mount).observe(document.body,{childList:true,subtree:true})}}catch{}};
 await check();sb.auth.onAuthStateChange((e)=>{if(e==="SIGNED_IN")check()})}
init();
