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
#cwl-lab-panel .msg.err{background:#3a1515}`;
async function rpc(name,args){const {data,error}=await sb.rpc(name,args);if(error)throw Error(error.message);return data}
async function run(fn){if(state.busy)return;state.busy=true;try{await fn();state.msg=state.msg||""}catch(e){state.msg="Fehler: "+e.message;state.err=true}finally{state.busy=false;render()}}
async function reload(){state.clans=await rpc("cwl_lab_list_clans");
 if(!state.clans.find(c=>c.id===state.selected))state.selected=state.clans[0]?.id||null;
 state.snaps=state.selected?await rpc("cwl_lab_snapshots",{p_clan:state.selected}):[];
 state.sync=state.selected?await rpc("cwl_lab_sync_status",{p_clan:state.selected}):{}}
const sel=()=>state.clans.find(c=>c.id===state.selected);
function render(){
 if(!panel)return;const c=sel();const root=el("div",{class:"lab-wrap"});
 root.append(el("div",{class:"lab-banner"},"TEST-LABOR · nur Testprojekt · keine Produktivdaten"),
  el("h2",{},"TEST-Labor"),
  el("div",{class:"lab-meta"},`Projekt pstthfgrkoklqstyftnx · Schema ${state.who?.schemaVersion||"?"} · App ${(state.stand?.app||"?").slice(0,8)} · Datengrundlage: Original-Importe des Nutzers (privat), keine API-Synchronisierung aktiv`),
  el("button",{onclick:()=>{panel.remove();panel=null}},"Schließen"));
 if(state.msg)root.append(el("div",{class:"msg"+(state.err?" err":"")},state.msg));
 root.append(el("h3",{},"Private Praxisclans"));
 if(!state.clans.length)root.append(el("p",{},"Noch kein Praxisclan. Legen Sie unten einen mit dem echten Clan-Tag an."));
 for(const k of state.clans)root.append(el("label",{},el("input",{type:"radio",name:"labclan",checked:k.id===state.selected?"":null,
   onchange:()=>run(async()=>{state.selected=k.id;state.preview=null;state.msg="";await reload()})}),
  el("span",{},el("b",{},k.name)," ",k.tag,el("br"),el("small",{class:"lab-meta"},`letzter Reset: ${fmt(k.lastResetAt)} · Snapshots: ${k.snapshots} · Rollen: ${k.members.map(m=>m.email.split("@")[0]+"="+m.role).join(", ")||"nur Owner"}`))));
 const name=el("input",{type:"text",placeholder:"Clanname (z. B. Hauptclan)",maxlength:"40"}),tag=el("input",{type:"text",placeholder:"Echter Clan-Tag, z. B. #2PP",autocapitalize:"characters"});
 root.append(el("h3",{},"Praxisclan anlegen"),name,tag,el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{
  await rpc("cwl_lab_create_practice_clan",{p_name:name.value,p_tag:tag.value});state.msg="Praxisclan angelegt. Wählen Sie ihn oben im normalen Clanwechsel.";state.err=false;await reload()})},"Anlegen")));
 if(c){
  root.append(simSection());
  const st=state.sync||{};
  root.append(el("h3",{},`Echte Clash-API (nur lesend): ${c.name}`),
   el("p",{class:"lab-meta"},`Quelle „live“ nur hier, nie mit simulierten Daten gemischt. Unterstützt: Mitglieder, laufender Krieg. Nicht unterstützt: CWL-Gruppe, Raid, Ranked, Kriegslog. Letzter Erfolg: ${fmt(st.lastOkAt)} · Läufe: ${st.runs||0}${st.lastError?" · Fehler: "+st.lastError:""}`),
   st.summary?el("p",{class:"lab-meta"},`Letztes Ergebnis: ${st.summary.members??"?"} Mitglieder, Krieg: ${st.summary.currentWar??"?"}${st.summary.war?" ("+st.summary.war.result+")":""}`):null,
   el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{
    const {data,error}=await sb.functions.invoke("coc-lab-sync",{body:{clanId:c.id}});
    if(error&&!data)throw Error(error.message);
    if(data&&data.ok===false)throw Error(data.error);
    state.msg=`Sync erfolgreich: ${data.summary.members} Mitglieder, Krieg: ${data.summary.currentWar}`;state.err=false;await reload()})},"Jetzt synchronisieren")));
  root.append(el("h3",{},`Zurücksetzen: ${c.name}`),el("p",{class:"lab-meta"},"Betrifft nur die gewählten Datensätze dieses Clans. Konten, Mitgliedschaften und Einladungen bleiben."));
  for(const[id,label,desc]of SETS)root.append(el("label",{},el("input",{type:"checkbox","data-set":id,checked:state.sets.has(id)?"":null,onchange:e=>{e.target.checked?state.sets.add(id):state.sets.delete(id);state.preview=null;render()}}),el("span",{},el("b",{},label),el("br"),el("small",{class:"lab-meta"},desc))));
  root.append(el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{
   const sets=[...panel.querySelectorAll("[data-set]:checked")].map(x=>x.dataset.set);
   if(!sets.length)throw Error("Bitte mindestens einen Datensatz wählen");
   state.preview=await rpc("cwl_lab_reset_preview",{p_clan:c.id,p_datasets:sets});state.previewSets=sets;state.msg=""})},"Vorschau")));
  if(state.preview){const p=state.preview;
   const t=el("table");for(const r of p.tables)t.append(el("tr",{},el("td",{},r.table),el("td",{},String(r.rows))));
   const confirm=el("input",{type:"text",placeholder:"Zur Bestätigung Clannamen eintippen",autocomplete:"off"});
   const snap=el("input",{type:"checkbox",checked:""});
   root.append(el("div",{class:"lab-meta"},`${p.rows} Zeilen würden gelöscht. ${p.keeps}.`),t,confirm,
    el("label",{},snap,"Vorher Snapshot sichern (empfohlen, ermöglicht Wiederherstellung)"),
    el("div",{class:"row"},el("button",{class:"danger",onclick:()=>run(async()=>{
     const r=await rpc("cwl_lab_reset_apply",{p_clan:c.id,p_datasets:state.previewSets,p_digest:p.digest,p_confirm_name:confirm.value,p_snapshot:snap.checked});
     state.preview=null;state.msg=`Zurückgesetzt: ${r.removedRows} Zeilen entfernt, danach verifiziert leer.`;state.err=false;await reload()})},"Endgültig zurücksetzen")));
  }
  root.append(el("h3",{},"Snapshots"));
  if(!state.snaps.length)root.append(el("p",{class:"lab-meta"},"Keine Snapshots."));
  for(const s of state.snaps){const conf=el("input",{type:"text",placeholder:"Clannamen zur Wiederherstellung eintippen"});
   root.append(el("div",{},el("b",{},s.label)," · ",s.rows," Zeilen · ",s.datasets.join(", ")),conf,
    el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{const r=await rpc("cwl_lab_restore",{p_clan:c.id,p_snapshot:s.id,p_confirm_name:conf.value});
     state.msg=`Wiederhergestellt: ${r.restoredRows} Zeilen.`;state.err=false;await reload()})},"Wiederherstellen")))}
  root.append(el("h3",{},"Rollenprüfung (echte getrennte Anmeldung)"),el("p",{class:"lab-meta"},"Ordnen Sie die synthetischen Testidentitäten diesem Clan zu, melden Sie sich dann regulär als vize/beobachter an. Kennwörter werden hier nie angezeigt."));
  for(const login of["vize","beobachter"])root.append(el("div",{class:"row"},el("b",{},login),
   ...[["editor","Editor"],["viewer","Beobachter"],["none","entfernen"]].filter(([r])=>login==="vize"?r!=="viewer":r!=="editor").map(([r,l])=>el("button",{onclick:()=>run(async()=>{
    await rpc("cwl_lab_set_member",{p_clan:c.id,p_login:login,p_role:r});state.msg=`${login}: ${l}`;state.err=false;await reload()})},l))));
  const del=el("input",{type:"text",placeholder:"Clannamen zum Entfernen des Praxisclans eintippen"});
  root.append(el("h3",{},"Praxisclan entfernen"),del,el("div",{class:"row"},el("button",{class:"danger",onclick:()=>run(async()=>{
   await rpc("cwl_lab_delete_practice_clan",{p_clan:c.id,p_confirm_name:del.value});state.msg="Praxisclan entfernt.";state.err=false;await reload()})},"Praxisclan samt Daten entfernen")));
 }
 panel.replaceChildren(root);
}
let sim=null,simMod=null;
function simSection(){
 const box=el("div",{});box.append(el("h3",{},"Simulation (nur Anzeige, schreibt nichts)"),
  el("p",{class:"lab-meta"},"Quelle: synthetisch. Die Antworten laufen durch die echte Collector-Logik; nichts davon wird als echter Wert gespeichert oder mit der Clash-API vermischt."));
 const ld=async()=>{simMod||=await import("./cwl-lab-sim.mjs");return simMod};
 const pick=el("select",{"aria-label":"Szenario",style:"min-height:44px;width:100%;border-radius:10px;background:#101820;color:inherit;border:1px solid #3b4a5c;padding:0 8px"});
 for(const[k,l]of(state.simList||[]))pick.append(el("option",{value:k,selected:k===state.simName?"":null},l));
 pick.addEventListener("change",()=>{state.simName=pick.value;state.simDesc=simMod.SCENARIOS[pick.value].description;sim=null;state.simLog=[];render()});
 const seed=el("input",{type:"text",inputmode:"numeric",value:String(state.simSeed??""),placeholder:"Seed (optional)"});
 seed.addEventListener("change",()=>{state.simSeed=seed.value;sim=null;state.simLog=[]});
 const step=async all=>{const m=await ld();if(!sim)sim=m.createSim(state.simName,{seed:state.simSeed!==""&&state.simSeed!=null?Number(state.simSeed):undefined});
  state.simLog=state.simLog||[];for(let r;(r=sim.step());){state.simLog.push(r);if(!all)break}render()};
 box.append(pick,el("p",{class:"lab-meta"},state.simDesc||""),seed,
  el("div",{class:"row"},el("button",{onclick:()=>step(false)},"Schritt"),el("button",{onclick:()=>step(true)},"Alle Schritte"),
   el("button",{onclick:()=>{sim=null;state.simLog=[];render()}},"Zurücksetzen")));
 const t=el("table");for(const r of state.simLog||[])t.append(el("tr",{},el("td",{},r.label),
  el("td",{},r.throws?"abgewiesen: "+r.throws:r.error?"Fehler "+r.error.kind+(r.error.retry?" (wiederholbar)":""):r.members!=null?r.members+" Mitglieder":r.snapshot===null?"kein Stand (noch nicht lesbar)":(r.finalized?"final":"laufend")+(r.missedPlayers!=null?`, ${r.missedPlayers} mit verpasstem Angriff`:"")),el("td",{},r.source)));
 box.append(t);return box}
async function initSim(){try{const m=await import("./cwl-lab-sim.mjs");simMod=m;state.simList=Object.entries(m.SCENARIOS).map(([k,v])=>[k,v.title]);
 state.simName=state.simName||state.simList[0][0];state.simDesc=m.SCENARIOS[state.simName].description}catch{}}
async function open(){
 if(panel)return;panel=el("div",{id:"cwl-lab-panel",role:"dialog","aria-label":"TEST-Labor"});document.body.append(panel);panel.append(el("p",{class:"lab-meta"},"TEST-Labor wird geladen …"));
 await initSim();await run(async()=>{state.who=await rpc("cwl_lab_whoami");try{state.stand=await (await fetch("./stand.json",{cache:"no-store"})).json()}catch{}await reload()})}
function mount(){
 const grid=document.querySelector('#view-more [data-more-action="help"]');if(!grid||document.getElementById("cwl-lab-tile"))return;
 const tile=el("button",{type:"button",class:"more-tile",id:"cwl-lab-tile",onclick:open},el("span",{class:"more-tile-symbol","aria-hidden":"true"},"🧪"),
  el("span",{},el("strong",{},"TEST-Labor"),el("small",{},"Praxisclans, Reset und Rollenprüfung (nur Test)")),el("span",{"aria-hidden":"true"},"›"));
 grid.before(tile)}
async function init(){
 document.head.append(el("style",{},css));
 for(let i=0;i<100&&!window.__cwlStagingSb;i++)await new Promise(r=>setTimeout(r,200));
 sb=window.__cwlStagingSb;if(!sb)return;
 const check=async()=>{try{const {data:{session}}=await sb.auth.getSession();if(!session)return;
  const w=await rpc("cwl_lab_whoami");if(w?.admin){mount();new MutationObserver(mount).observe(document.body,{childList:true,subtree:true})}}catch{}};
 await check();sb.auth.onAuthStateChange((e)=>{if(e==="SIGNED_IN")check()})}
init();
