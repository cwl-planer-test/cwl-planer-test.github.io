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
let sb,panel,embedded=false,state={sets:new Set(),clans:[],selected:null,preview:null,busy:false,msg:"",stand:null};
const css=`#cwl-lab-panel{position:fixed;inset:0;z-index:2147483000;overflow:auto;padding:max(12px,env(safe-area-inset-top)) 14px 40px}
.cwl-lab{--lab-bg:var(--pl-bg,#0b0f14);--lab-panel:var(--pl-panel,#101820);--lab-raised:var(--pl-raised,#17212c);--lab-line:var(--pl-line,#2a3a4c);--lab-line2:var(--pl-line-strong,#3b4a5c);--lab-text:var(--pl-text,#e8edf2);--lab-muted:var(--pl-muted,#9fb3c8);--lab-accent:var(--pl-gold,#5b8fc7);--lab-bad:var(--pl-bad,#7f1d1d);--lab-good:var(--pl-good,#14301f);color:var(--lab-text);font:15px/1.45 system-ui;box-sizing:border-box}
#cwl-lab-panel.cwl-lab{background:var(--lab-bg)}
.cwl-lab *{box-sizing:border-box}
.cwl-lab .lab-wrap{max-width:760px;margin:0 auto}
.cwl-lab h2{margin:.2em 0 .1em;font-size:20px}.cwl-lab h3{margin:1.6em 0 .4em;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:var(--lab-muted)}
.cwl-lab .lab-banner{background:var(--lab-bad);color:#fff;border-radius:8px;padding:8px 10px;font-weight:700}
.cwl-lab .lab-meta{color:var(--lab-muted);font-size:13px;margin:.4em 0}
.cwl-lab button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--lab-line2);background:var(--lab-raised);color:inherit;font:inherit}
.cwl-lab button.primary{background:#25405c;border-color:var(--lab-accent);font-weight:700}
.cwl-lab button.danger{background:#3a1515;border-color:#b91c1c;color:#ffd0d0}.cwl-lab button[disabled]{opacity:.45}
.cwl-lab a{color:var(--lab-accent);min-height:44px;display:inline-flex;align-items:center}.cwl-lab textarea{width:100%;min-width:0}
.cwl-lab input[type=email],.cwl-lab input[type=text]{min-height:44px;width:100%;border-radius:10px;border:1px solid var(--lab-line2);background:var(--lab-panel);color:inherit;padding:0 10px;font:inherit}
.cwl-lab label{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;padding:8px 0;min-width:0}
.cwl-lab input[type=file]{min-width:0;max-width:100%;width:100%;font:inherit}
.cwl-lab table{width:100%;border-collapse:collapse;font-size:13px}.cwl-lab td{padding:3px 4px;border-bottom:1px solid var(--lab-line)}
.cwl-lab .row{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.cwl-lab .msg{margin:10px 0;padding:8px 10px;border-radius:8px;background:var(--lab-good)}
.cwl-lab .msg.err{background:#3a1515}
.cwl-lab .lab-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}.cwl-lab .lab-tabs button.on{background:#25405c;border-color:var(--lab-accent);font-weight:700}
.cwl-lab .lab-source{margin:8px 0;padding:10px 12px;border-radius:10px;background:var(--lab-panel);border:1px solid var(--lab-line)}
.cwl-lab details{margin:10px 0}.cwl-lab summary{min-height:36px;cursor:pointer;color:var(--lab-muted)}.cwl-lab .lab-danger summary{color:#f3a3a3}
.cwl-lab .row h2{flex:1;margin:0}
.cwl-lab .lab-status{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:10px 0}
.cwl-lab .lab-status>div,.cwl-lab .lab-scn{padding:10px 12px;border-radius:10px;background:var(--lab-panel);border:1px solid var(--lab-line)}
.cwl-lab .lab-scn{margin:8px 0}.cwl-lab .lab-scn b{display:block}.cwl-lab .lab-scn .lab-see{margin:.3em 0;color:var(--lab-text)}
.cwl-lab .lab-chip{display:inline-block;font-size:12px;padding:1px 8px;border-radius:99px;border:1px solid var(--lab-line2);color:var(--lab-muted);margin-left:6px}
.cwl-lab .lab-progress{height:6px;border-radius:99px;background:var(--lab-line);overflow:hidden;margin:6px 0}.cwl-lab .lab-progress i{display:block;height:100%;background:var(--lab-accent)}
.cwl-lab textarea{width:100%;min-height:140px;border-radius:10px;border:1px solid var(--lab-line2);background:var(--lab-panel);color:inherit;font:12px/1.4 ui-monospace,monospace;padding:8px}`;
async function rpc(name,args){const {data,error}=await sb.rpc(name,args);if(error)throw Error(error.message);return data}
async function run(fn){if(state.busy)return;state.busy=true;try{await fn();state.msg=state.msg||""}catch(e){state.msg="Fehler: "+e.message;state.err=true}finally{state.busy=false;render()}}
async function reload(){state.clans=await rpc("cwl_lab_list_clans");
 const practice=state.clans.filter(c=>c.kind==="practice");
 if(!practice.find(c=>c.id===state.selected))state.selected=practice[0]?.id||null;
 state.snaps=state.selected?await rpc("cwl_lab_snapshots",{p_clan:state.selected}):[];
 state.sync=state.selected?await rpc("cwl_lab_sync_status",{p_clan:state.selected}):{};
 const sc=state.clans.find(c=>c.kind==="sim");state.simState=sc?await rpc("cwl_lab_sim_state",{p_clan:sc.id}):null;
 // LIVE-Spiegel: fehlt die Einrichtung (Migration 0013), sagt der Reiter das.
 if(state.who?.scope==="practice")try{state.mirrors=await rpc("cwl_lab_mirror_status")}catch{state.mirrors=null}
 state.feed={};
 if(state.who?.scope==="practice")for(const id of[...(state.mirrors||[]).map(m=>m.clanId),state.selected].filter(Boolean))try{state.feed[id]=await rpc("cwl_lab_feed_status",{p_clan:id})}catch{}}
// Clash-Daten beim Benutzen (cwl-lab-feed.mjs): Zustand, Schalter und kontrolliertes Zurücksetzen je Clan.
function feedCard(id,name){
 const f=state.feed?.[id];if(!f)return null;
 const act=(label,cls,fn)=>el("button",{class:cls,"data-feed":label,onclick:()=>run(async()=>{await fn();await reload()})},label);
 return el("div",{"data-feed-card":id},
  el("p",{class:"lab-see"},f.paused?"Clash-Abruf ausgeschaltet.":f.activeUntil?`Holt neue Clash-Daten bis ${fmt(f.activeUntil)}. Jede Benutzung verlängert auf 72 Stunden.`:"Pausiert. Sobald du den Clan öffnest, werden wieder Daten geholt."),
  el("p",{class:"lab-meta"},`Letzter vollständiger Abruf: ${fmt(f.lastOkAt)}${f.lastError?` · Letzter Fehler: ${f.lastError}`:""}`),
  el("div",{class:"row"},f.paused?act("Abruf einschalten","primary",async()=>{await rpc("cwl_lab_feed_switch",{p_clan:id,p_on:true});state.msg="Clash-Abruf eingeschaltet.";state.err=false})
   :act("Abruf ausschalten","",async()=>{await rpc("cwl_lab_feed_switch",{p_clan:id,p_on:false});state.msg="Clash-Abruf ausgeschaltet. Vorhandene Daten bleiben.";state.err=false}),
   act("Gesammeltes entfernen","danger",async()=>{
    if(!confirm(`In „${name}“ alles entfernen, was die Testseite seit dem Start selbst aus Clash geholt hat? Kopierte Daten, Importe und Planung bleiben. Ein kopierter Krieg, der hier weitergelaufen ist, behält seinen neuen Stand. Der Abruf ist danach ausgeschaltet.`))return;
    const r=await rpc("cwl_lab_feed_reset",{p_clan:id,p_confirm_name:name});state.msg=`${r.removed} gesammelte Einträge entfernt. Der Abruf ist ausgeschaltet.`;state.err=false})))}
const sel=()=>state.clans.find(c=>c.id===state.selected&&c.kind==="practice");
const simClan=()=>state.clans.find(c=>c.kind==="sim");
const isPractice=()=>state.who?.scope==="practice";
const WAR={notInWar:"kein Krieg",preparation:"Vorbereitung",inWar:"läuft",warEnded:"beendet"};
const SRC={synthetic:"erfunden",recorded:"aufgezeichnet",live:"live"};
const HINTS={
 "cw-lifecycle":{writes:true,see:"Statistik → Kriege: 1 Krieg mit 18 Angriffen und 2 verpassten Angriffen (erst nach Kriegsende)."},
 "late-and-repeat":{writes:true,see:"Statistik → Kriege: 1 Krieg, final, kein Duplikat durch die Wiederholung."},
 "cwl-7-days":{writes:true,see:"Statistik → Kriege: 7 CWL-Tage (6 beendet, Tag 7 läuft), 98 Angriffe, 1 verpasster Angriff."},
 "cwl-complete":{writes:true,quick:true,see:"CWL-Archiv: Gruppe mit 8 Clans und 7 Tagen; Goldpass: 15 Spieler, 104 Angriffe. Die Ziehung geht erst nach dem Ende von Tag 7 (und nur im Simulationsclan)."},
 "cwl-mid":{writes:true,quick:true,see:"Planer des Simulationsclans: 20 Mitglieder (15 im Krieg, 5 Reserve), Tag 1–3 gesperrt, Tag 4 läuft, Restplanung für Tag 5–7 mit nachrückender Reserve."},
 "roster-join-leave":{writes:true,see:"Mitglieder: Beitritt, Austritt und Rückkehr; fehlende Spenden bleiben leer statt 0."},
 "raid-weekend":{writes:true,see:"Grind/Kampagnen: SIM-Raid-Test, 6 von 6 Angriffen, nur einmal erfasst."},
 "api-errors":{writes:false,see:"Nur Anzeige im Labor: Fehlerklassen. Es wird nichts gespeichert."},
 "partial-roster":{writes:false,see:"Nur Anzeige im Labor: Der unvollständige Stand wird abgewiesen."},
 "ranked-weeks":{writes:false,see:"Nur Anzeige im Labor. Der Schreibweg ist lokal gegen die Datenbank getestet, im Browser noch nicht angebunden."},
 "grind-battlelog":{writes:false,see:"Nur Anzeige im Labor. Der Schreibweg ist lokal gegen die Datenbank getestet, im Browser noch nicht angebunden."}};
// Abnahme-Checkliste für die praktische Prüfung (nur Hinweise, was anzusehen ist; Ergebnis tickst du selbst ab).
const ACCEPT=[
 ["clan","Echter Praxisclan verbunden und synchronisiert","Reiter „Echter Clan“ → Jetzt synchronisieren; Mitglieder erscheinen im Clanwechsel."],
 ["import","Originalexport importiert","Mehr → Sicherung & Import; Übersicht vor dem Speichern, Rückmeldung danach."],
 ["stats","Statistik und Krieg stimmen","Statistik: Kriege, Angriffe, Verpasste gegen dein Spiel geprüft."],
 ["cwl","Komplette CWL im Simulationsclan","Szenario „Komplette CWL“ aufbauen; CWL-Archiv zeigt 8 Clans, 7 Tage."],
 ["goldpass","Goldpass-Testziehung (nur Simulationsclan)","Erst nach Tag 7 möglich; Losanzahl nachvollziehbar; Ergebnis bleibt unveränderlich."],
 ["roles","Rollen vize und beobachter","Reiter „Echter Clan“ → Test-Rollen; Beobachter sieht nur erlaubte Funktionen."],
 ["reset","Zurücksetzen und Wiederherstellen","Reiter „Zurücksetzen & Wiederherstellen“: Vorschau, Namensbestätigung, Stand wiederherstellen."],
 ["phone","iPhone Safari und Installation als App","Bedienbarkeit, Schriftgrößen, Tastatur, Abstände (echtes Gerät)."],
 ["parity","Alle bisherigen Funktionen wie in der Live-App","Gegen Live v1.74.0 stichprobenartig vergleichen (Planung, Rotation, Statistik, Clanverwaltung, Goldpass)."]];
const acceptKey=()=>"cwl-lab-accept-v1:"+((state.stand?.app||"unbekannt").slice(0,8));
const acceptLoad=()=>{try{return JSON.parse(localStorage.getItem(acceptKey())||"{}")}catch{return{}}};
const acceptSave=o=>{try{localStorage.setItem(acceptKey(),JSON.stringify(o))}catch{}};
function overview(root){
 const sc=simClan(),pc=state.clans.filter(c=>c.kind==="practice"),c=sel(),st=state.sync||{};
 root.append(el("p",{class:"lab-meta"},"Hier prüfst du die Testseite: Daten abrufen oder erfinden, ansehen, zurücksetzen. Alles bleibt im Testprojekt."),
  el("div",{class:"lab-status"},
   el("div",{},el("b",{},"Echter Praxisclan"),el("br"),c?`${c.name} (${c.tag})`:"nicht verbunden",el("br"),
    el("small",{class:"lab-meta"},c?(st.runs?`Letzter Abruf: ${fmt(st.lastOkAt)}`:"Noch nicht abgerufen"):(isPractice()?"Reiter „Echter Clan“":"für dieses Konto nicht vorgesehen"))),
   el("div",{},el("b",{},"Simulationsclan"),el("br"),sc?`${sc.name} (${sc.tag})`:"noch keiner",el("br"),
    el("small",{class:"lab-meta"},sc?`${state.simState?.rows??0} gespeicherte Zeilen`:""),
    sc?null:el("div",{class:"row"},el("button",{class:"primary",onclick:()=>run(async()=>{await rpc("cwl_lab_sim_create_clan",{p_name:"Labor"});state.msg="Simulationsclan angelegt.";state.err=false;await reload()})},"Simulationsclan anlegen")))));
 root.append(el("h3",{},"Szenarien"),el("p",{class:"lab-meta"},"„Aufbauen“ ersetzt die Simulationsdaten durch das Szenario. Danach siehst du das Ergebnis in der App."));
 const card=(k,l)=>{const h=HINTS[k]||{writes:false,see:""};
  return el("div",{class:"lab-scn","data-scn":k},el("b",{},l,el("span",{class:"lab-chip"},h.writes?"in der App sichtbar":"nur Anzeige")),
   el("p",{class:"lab-see"},h.see?"Danach ansehen: "+h.see:""),
   el("div",{class:"row"},h.writes?el("button",{class:h.quick?"primary":"",disabled:sc?null:"",onclick:()=>run(()=>buildScenario(k))},"Aufbauen"):null,
    el("button",{onclick:()=>{state.simName=k;state.simDesc=simMod?.SCENARIOS[k]?.description||"";sim=null;state.simLog=[];state.tab="sim";state.msg="";render()}},"Schrittweise")))};
 const all=state.simList||[],vis=all.filter(([k])=>HINTS[k]?.writes).sort((a,b)=>(HINTS[b[0]].quick?1:0)-(HINTS[a[0]].quick?1:0)),rest=all.filter(([k])=>!HINTS[k]?.writes);
 for(const[k,l]of vis)root.append(card(k,l));
 if(rest.length)root.append(el("details",{},el("summary",{},`Weitere Prüfszenarien (${rest.length}, nur Anzeige im Labor)`),...rest.map(([k,l])=>card(k,l))));
 const acc=acceptLoad(),done=ACCEPT.filter(([id])=>acc[id]).length;
 root.append(el("h3",{},"Abnahme-Checkliste"),el("p",{class:"lab-meta"},`${done} von ${ACCEPT.length} geprüft · gilt für den Stand ${(state.stand?.app||"?").slice(0,8)}`),
  el("div",{class:"lab-progress"},el("i",{style:`width:${Math.round(100*done/ACCEPT.length)}%`})));
 for(const[id,label,hint]of ACCEPT)root.append(el("label",{},el("input",{type:"checkbox","data-accept":id,checked:acc[id]?"":null,onchange:e=>{const o=acceptLoad();if(e.target.checked)o[id]=new Date().toISOString();else delete o[id];acceptSave(o);render()}}),
  el("span",{},el("b",{},label),el("br"),el("small",{class:"lab-meta"},hint))));
 const area=el("textarea",{readonly:"","aria-label":"Abnahmeprotokoll",hidden:state.protocol?null:""},state.protocol||"");
 root.append(el("div",{class:"row"},el("button",{onclick:async()=>{const o=acceptLoad();
  state.protocol=`Abnahme TEST-Labor · Stand ${state.stand?.app||"unbekannt"} · ${new Date().toLocaleString("de-DE")}\n`+ACCEPT.map(([id,l])=>`${o[id]?"[x]":"[ ]"} ${l}`).join("\n");
  try{await navigator.clipboard.writeText(state.protocol);state.msg="Protokoll in die Zwischenablage kopiert.";state.err=false}catch{state.msg="Protokoll unten markieren und kopieren.";state.err=false}render()}},"Protokoll kopieren")),area)}
async function buildScenario(name){
 const sc=simClan();if(!sc)throw Error("Zuerst einen Simulationsclan anlegen");
 await ld();state.simName=name;state.simDesc=simMod.SCENARIOS[name].description;state.simWrite=true;sim=null;state.simLog=[];state.simStart=1;
 await rpc("cwl_lab_sim_reset",{p_clan:sc.id});
 await rpc("cwl_lab_sim_profile",{p_clan:sc.id,p_profile:null});   // Planerprofil des Simulationsclans mit zurücksetzen, damit kein Rest eines früheren Szenarios stehen bleibt
 await step(true);
 if(!state.err){const bad=(state.simLog||[]).filter(r=>r.written&&/^abgelehnt/.test(r.written));
  state.msg=bad.length?`Szenario unvollständig: ${bad.length} Schritt(e) abgelehnt.`:`Szenario „${simMod.SCENARIOS[name].title}“ aufgebaut (${state.simLog.length} Schritte, ${state.simState?.rows??0} gespeicherte Zeilen).`;state.err=bad.length>0}
 state.tab="sim";
 // Die offene App hat noch den alten Plan des Simulationsclans und würde sonst einen Konflikt melden: neu laden,
 // die Erfolgsmeldung erscheint danach im Labor.
 const app=window.CWLCloud;
 if(!state.err&&app?.active&&app.getActiveClanId?.()===sc.id){
  try{sessionStorage.setItem("cwl_lab_built",state.msg)}catch{}
  state.msg="Szenario gespeichert, die App lädt neu …";setTimeout(()=>location.reload(),50)}}
// Fertige LIVE-Abfrage: E-Mail und (optional) Clan-Tags nur im Browser einsetzen. Ohne Tags: alle eigenen Clans.
export function buildMirrorQuery(sql,mail,tags){
 const q=v=>"'"+String(v).trim().replaceAll("'","''")+"'";
 const list=String(tags||"").split(/[\s,;]+/).filter(Boolean).map(t=>"#"+t.replace(/^#+/,"").toUpperCase());
 const rows=(list.length?list:["*"]).map(t=>`(${q(t)}, ${q(mail)})`).join(", "),slot="values ('#DEIN_CLANTAG', 'DEINE_LOGIN_EMAIL')";
 if(!sql.includes(slot))throw Error("Die Abfrage hat ein unerwartetes Format.");
 return sql.replace(slot,()=>"values "+rows)}
// Pakete je Tabelle mit höchstens rund 800 kB: ein Upload am Stück überlastet die kleine Testdatenbank.
export function mirrorParts(rows,max=800000){const parts=[];let part=[],size=0;
 for(const row of rows){const n=new TextEncoder().encode(JSON.stringify(row)).length+1;
  if(part.length&&(size+n>max||part.length>=2000)){parts.push(part);part=[];size=0}part.push(row);size+=n}
 if(part.length)parts.push(part);return parts}
async function previewMirror(text){
 state.mirrorPreview=state.mirrorUpload=null;const payload=parseMirrorFile(text);
 const clans=payload.clans||[],jobs=clans.flatMap((c,n)=>Object.entries(c.tables||{}).flatMap(([table,rows])=>mirrorParts(rows).map((p,i)=>[n,table,i,p])));
 const upload=await rpc("cwl_lab_mirror_upload_begin",{p_header:{...payload,clans:clans.map(c=>({...c,tables:{}}))}});
 let done=0;for(const[n,table,i,rows]of jobs){
  await rpc("cwl_lab_mirror_upload_part",{p_upload:upload,p_clan:n,p_table:table,p_part:i,p_rows:rows});
  state.msg=`Datei wird hochgeladen … ${Math.round(100*++done/jobs.length)} %`;state.err=false;render()}
 state.mirrorPreview=await rpc("cwl_lab_mirror_upload_preview",{p_upload:upload});state.mirrorUpload=upload;state.mirrorPayload=payload;state.mirrorDiscard=false;state.msg="";state.err=false}
function copyMirrorQuery(){
 const mail=(state.mirrorMail||"").trim(),fail=m=>{state.msg=m;state.err=true;render()};
 if(!/^[^\s@]+@[^\s@]+$/.test(mail))return fail("Bitte die E-Mail eintragen, mit der du dich in der LIVE-App anmeldest.");
 if(!state.mirrorSql)return fail("Die Abfrage wird noch geladen. Bitte gleich noch einmal tippen.");
 const query=buildMirrorQuery(state.mirrorSql,mail,state.mirrorTags);
 const manual=()=>{state.mirrorQuery=query;fail("Kopieren ging nicht. Bitte die Abfrage unten markieren und kopieren.")};
 try{navigator.clipboard.writeText(query).then(()=>{state.mirrorQuery=null;state.msg="Abfrage kopiert. Weiter mit Schritt 2.";state.err=false;render()},manual)}catch{manual()}}
// LIVE-Spiegel: Ergebnis aus scripts/staging/mirror/live-export.sql (JSON oder CSV aus dem SQL-Editor).
export function parseMirrorFile(text){
 let t=String(text).replace(/^\uFEFF/,"").trim();
 // Die Abfrage liefert das Dokument in Teilen: eine Zeile je Teil (CSV) oder ein Eintrag je Teil (JSON).
 if(/^"?mirror"?\r?\n/.test(t))t=t.split(/\r?\n/).slice(1).filter(Boolean).map(l=>l.startsWith('"')?l.slice(1,-1).replaceAll('""','"'):l).join("");
 const bad="Die Datei ist nicht vollständig oder kein lesbares JSON/CSV. Bitte alle Ergebniszeilen exportieren (Limit „No limit“).";
 let v;try{v=JSON.parse(t);if(Array.isArray(v))v=v.every(r=>typeof r?.mirror==="string")?v.map(r=>r.mirror).join(""):v[0]?.mirror;if(typeof v==="string")v=JSON.parse(v)}catch{throw Error(bad)}
 if(v?.format!=="cwl-live-mirror")throw Error("Das ist keine Spiegel-Datei. Sie entsteht durch die Lese-Abfrage live-export.sql.");
 return v}
const AREAS=[["Kader & Plan",["cwl_cloud_profiles","cwl_profile_snapshots","cwl_plan_review_state","cwl_plan_suggestions","cwl_strategic_assignments","cwl_strategic_manual_requests"]],
 ["Kriege",["cwl_stat_wars"]],["Angriffe",["cwl_stat_attacks"]],["Verpasste",["cwl_stat_missed"]],["CWL-Archiv",["cwl_group_archives","cwl_own_lineup_archives"]],
 ["Mitgliedschaft & Spenden",["cwl_clan_member_tenure","cwl_clan_absence_observations","cwl_clan_donation_observations"]],
 ["Ranked",["cwl_ranked_tournament_facts","cwl_ranked_player_status"]],["Kampagnen & Goldpass",["cwl_activity_campaigns","cwl_goldpass_raffles","cwl_activity_member_marks","cwl_activity_account_links"]],
 ["Grind-Beobachtungen",["cwl_grind_"]],["Verwaltung & Verlauf",["cwl_clan_management_rules","cwl_clan_review_decisions","cwl_clan_cw_missed_decisions","cwl_missed_owner_decisions","cwl_change_events","cwl_stat_collector_status"]]];
const areaRows=tables=>AREAS.map(([label,keys])=>[label,Object.entries(tables).reduce((n,[k,v])=>n+(keys.some(x=>k.split(".")[1].startsWith(x))?v:0),0)]).filter(x=>x[1]);
// Sammelprotokolle, die die Abfrage nicht mitnimmt: LIVE-Gesamtzahl aus der Datei minus enthaltene Zeilen.
const omittedRows=tag=>{const c=state.mirrorPayload?.clans?.find(c=>String(c.tag).toUpperCase()===tag);
 return Object.entries(c?.sourceRows||{}).reduce((n,[k,v])=>n+Math.max(0,v-(c.tables?.[k]?.length||0)),0)};
function mirrorTab(root){
 root.append(el("h3",{},"LIVE-Stand als private Kopie"),el("p",{},"Kopiert deinen Live-Clan einmalig in einen privaten Testclan. Danach holt die Testseite neue Daten selbst aus Clash, solange du sie benutzt. Nichts gelangt zurück zu Live."));
 if(state.mirrors===null){root.append(el("p",{class:"lab-meta"},"Der Spiegel ist in der Test-Datenbank noch nicht eingerichtet (Migration 0013)."));return}
 if(state.mirrorSql===undefined){state.mirrorSql=null;fetch("./live-export.sql",{cache:"no-store"}).then(r=>r.ok?r.text():Promise.reject(Error())).then(t=>{state.mirrorSql=t}).catch(()=>{state.mirrorSql=undefined})}
 root.append(el("div",{class:"lab-scn"},el("b",{},"1 · Abfrage kopieren"),
  el("label",{},el("span",{},"Deine E-Mail in der LIVE-App"),el("input",{type:"email","data-mirror":"mail",autocomplete:"email",value:state.mirrorMail||"",oninput:e=>{state.mirrorMail=e.target.value}})),
  el("details",{},el("summary",{},"Nur bestimmte Clans (sonst alle deine)"),el("input",{type:"text","data-mirror":"tags","aria-label":"Clan-Tags, durch Komma getrennt",placeholder:"#TAG1, #TAG2",value:state.mirrorTags||"",oninput:e=>{state.mirrorTags=e.target.value}})),
  el("div",{class:"row"},el("button",{class:"primary","data-mirror":"copy",onclick:copyMirrorQuery},"Abfrage kopieren"),el("a",{href:"./live-export.sql",download:"live-export.sql"},"als Datei")),
  el("p",{class:"lab-meta"},"Deine E-Mail bleibt in diesem Browser. Die Abfrage liest nur und ändert in LIVE nichts."),
  state.mirrorQuery?el("textarea",{readonly:"",rows:"5","aria-label":"LIVE-Abfrage","data-mirror":"query"},state.mirrorQuery):null),
  el("div",{class:"lab-scn"},el("b",{},"2 · In LIVE ausführen"),
  el("p",{class:"lab-see"},"SQL-Editor öffnen, das Projekt deiner LIVE-App wählen, einfügen, „Run“. Beim Ergebnis „Export“, dann „Copy as JSON“."),
  el("div",{class:"row"},el("a",{href:"https://supabase.com/dashboard/project/_/sql/new",target:"_blank",rel:"noopener noreferrer","data-mirror":"editor"},"SQL-Editor öffnen"))),
  el("div",{class:"lab-scn"},el("b",{},"3 · Hier laden"),
  el("div",{class:"row"},el("button",{class:"primary","data-mirror":"paste",onclick:()=>run(async()=>{let text;
   try{text=await navigator.clipboard.readText()}catch{throw Error("Die Zwischenablage ließ sich nicht lesen. Bitte erneut tippen und „Einfügen“ erlauben, oder die Datei wählen.")}
   await previewMirror(text)})},"Aus der Zwischenablage laden")),
  el("label",{},el("span",{},"Oder gespeicherte Datei (JSON, CSV)"),el("input",{type:"file",accept:".json,.csv,application/json,text/csv","data-mirror":"file",onchange:e=>{const f=e.target.files?.[0];if(!f)return;
  run(async()=>{await previewMirror(await f.text())})}}))));
 const p=state.mirrorPreview;
 if(p){const blocked=p.clans.some(c=>c.unknown.length),changed=p.clans.some(c=>c.existing?.changed);
  root.append(el("p",{class:"lab-meta"},`Live-Stand vom ${fmt(p.sourceCreatedAt)}`));
  for(const c of p.clans)root.append(el("div",{class:"lab-scn"},el("b",{},`${c.name} (${c.tag})`),
   el("table",{},...areaRows(c.tables).map(([l,n])=>el("tr",{},el("td",{},l),el("td",{},n.toLocaleString("de-DE"))))),
   omittedRows(c.tag)?el("p",{class:"lab-meta","data-mirror":"omitted"},`${omittedRows(c.tag).toLocaleString("de-DE")} Zeilen Sammelprotokolle bleiben in LIVE. Anzeige und Wertung sind dieselben. Nur für die Prüfung „Datenabdeckung“ eines jetzt noch laufenden Events nach dessen Ende neu spiegeln.`):null,
   c.existing?el("p",{class:"lab-meta"},`Ersetzt den Spiegel mit Live-Stand vom ${fmt(c.existing.sourceCreatedAt)}${c.existing.changed?". Dort wurden in TEST Daten geändert.":"."}`):null,
   c.unknown.length?el("p",{class:"msg err"},"Diese Datei enthält Daten, die TEST noch nicht kennt: "+c.unknown.join(", ")):null));
  if(changed)root.append(el("label",{},el("input",{type:"checkbox","data-mirror":"discard",checked:state.mirrorDiscard?"":null,onchange:e=>{state.mirrorDiscard=e.target.checked;render()}}),el("span",{},"Meine Änderungen im bisherigen Spiegel verwerfen")));
  root.append(el("div",{class:"row"},el("button",{class:"primary","data-mirror":"apply",disabled:blocked||changed&&!state.mirrorDiscard?"":null,onclick:()=>run(async()=>{
   const r=await rpc("cwl_lab_mirror_upload_apply",{p_upload:state.mirrorUpload,p_confirm:"SPIEGELN",p_discard_changes:!!state.mirrorDiscard});
   state.mirrorPreview=state.mirrorPayload=null;
   state.msg=`Spiegel geladen (${r.clans.map(c=>c.rows.toLocaleString("de-DE")+" Zeilen").join(", ")}). Nach dem Neuladen steht er im Clanwechsel.`;state.err=false;await reload()})},"Spiegel laden")));}
 root.append(el("h3",{},"Vorhandene Spiegel"));
 if(!state.mirrors?.length)root.append(el("p",{class:"lab-meta"},"Noch keiner."));
 for(const m of state.mirrors||[])root.append(el("div",{class:"lab-scn"},el("b",{},m.name,m.changed?el("span",{class:"lab-chip"},"in TEST geändert"):null),
  el("p",{class:"lab-meta"},`Live-Stand vom ${fmt(m.sourceCreatedAt)}, geladen am ${fmt(m.importedAt)}`),feedCard(m.clanId,m.name),
  el("div",{class:"row"},el("button",{class:"danger",onclick:()=>{if(!confirm(`„${m.name}“ aus TEST entfernen?`))return;run(async()=>{await rpc("cwl_lab_mirror_delete",{p_clan:m.clanId,p_confirm_name:m.name});state.msg="Spiegel entfernt.";state.err=false;await reload()})}},"Entfernen"))));
 if(state.mirrors?.length)root.append(el("div",{class:"row"},el("button",{onclick:()=>location.reload()},"Seite neu laden")))}
const TABS=[["start","Übersicht"],["spiegel","LIVE-Spiegel"],["praxis","Echter Clan"],["sim","Simulation"],["daten","Zurücksetzen & Wiederherstellen"]];
function tabs(root){
 const bar=el("div",{class:"lab-tabs",role:"tablist"});
 for(const[id,l]of TABS){if((id==="praxis"||id==="spiegel")&&!isPractice())continue;if(id==="daten"&&!isPractice())continue;
  bar.append(el("button",{role:"tab","aria-selected":state.tab===id?"true":"false",class:state.tab===id?"on":"",onclick:()=>{state.tab=id;state.msg="";render()}},l))}
 root.append(bar)}
function sourceCard(root,c){
 const sc=simClan();
 const txt=state.tab==="sim"?(sc?`Simulation – erfundene Daten im Simulationsclan „${sc.name}“. Nichts davon stammt aus Clash.`:"Simulation – erfundene Daten. Zum Speichern in der App zuerst einen Simulationsclan anlegen.")
  :c?`Echter Clan „${c.name}“ (${c.tag}) – Daten aus der Clash-API und aus deinen Importen.`:"Noch kein echter Clan verbunden.";
 root.append(el("div",{class:"lab-source"},el("small",{},"Aktive Datenquelle"),el("br"),txt))}
function render(){
 if(!panel)return;const c=sel();const root=el("div",{class:"lab-wrap"});
 if(!state.tab)state.tab="start";
 root.append(el("div",{class:"lab-banner"},"TEST-LABOR · nur Testprojekt · keine Produktivdaten"),
  ...embedded?[]:[el("div",{class:"row"},el("h2",{},"TEST-Labor"),el("button",{onclick:()=>{panel.remove();panel=null}},"Schließen"))],   // eingebettet: Titel liefert die Oberfläche
  el("details",{class:"lab-meta"},el("summary",{},"Technische Angaben"),`Projekt pstthfgrkoklqstyftnx · Schema ${state.who?.schemaVersion||"?"} · App ${(state.stand?.app||"?").slice(0,8)}`));
 tabs(root);if(state.tab!=="start"&&state.tab!=="spiegel")sourceCard(root,c);
 if(state.msg)root.append(el("div",{class:"msg"+(state.err?" err":""),role:"status"},state.msg));
 if(state.tab==="start")overview(root);
 else if(state.tab==="sim")root.append(simSection());
 else if(isPractice()&&state.tab==="spiegel")mirrorTab(root);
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
 root.append(el("h3",{},"2 · Daten von Clash abrufen"),feedCard(c.id,c.name)||"",
  el("p",{class:"lab-meta"},"Beim Benutzen kommen Mitglieder, laufender Krieg, CWL und Ranked von selbst. Der Knopf prüft nur die Verbindung zu Clash."),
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
 const ld=async()=>{simMod||=await import("./cwl-lab-sim.mjs");return simMod};
 const OKW=/^(saved|already_final)$/;   // Rückgaben der regulären Speicherfunktion, die „sauber gespeichert“ bedeuten; alles andere ist eine fachliche Ablehnung
 const writeOf=async r=>{const sc=simClan();
  if(!(state.simWrite&&sc))return{};
  try{
   if(r.snapshot){const x=await rpc("cwl_lab_sim_record",{p_clan:sc.id,p_war:r.snapshot.war,p_attacks:r.snapshot.attacks,p_missed:r.snapshot.missed});r.written=String(x);if(!OKW.test(String(x)))return{rejected:String(x)};
    if(r.archive){const a=await rpc("cwl_lab_sim_cwl_archive",{p_clan:sc.id,p_season:r.archive.season,p_day:r.archive.day,p_group:r.archive.group,p_lineup:r.archive.lineup});r.written+=` · Gruppe und Aufstellung Tag ${a.day} archiviert`}
    if(r.profile){const pr=await rpc("cwl_lab_sim_profile",{p_clan:sc.id,p_profile:r.profile});r.written+=` · Planerprofil (${pr.members} Mitglieder)`}
    return{}}
   if(r.evidence){const x=await rpc("cwl_lab_sim_roster",{p_clan:sc.id,p_at:r.at,p_members:r.evidence});r.written=`${x.observed} Mitglieder gespeichert (Zeitpunkt ${r.at.slice(0,10)})`}
   if(r.seasons){const x=await rpc("cwl_lab_sim_raid",{p_clan:sc.id,p_seasons:r.seasons});r.written=`${x.inserted??0} neu, ${x.duplicates??0} schon vorhanden`+(x.skipped?` (${x.skipped})`:"")}
  }catch(e){return{error:e.message}}
  return{};
 };
 const step=async all=>{const sc=simClan();const m=await ld();if(!sim)sim=m.createSim(state.simName,{seed:state.simSeed!==""&&state.simSeed!=null?Number(state.simSeed):undefined,own:sc?.tag});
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
function simSection(){
 const box=el("div",{}),sc=simClan();box.append(el("h3",{},"Simulation"),
  el("p",{class:"lab-meta"},"Hier läuft ein erfundenes Spielgeschehen Schritt für Schritt durch dieselbe Verarbeitung wie echte Clash-Daten. Es wird nie mit echten Clandaten vermischt. Ohne Haken unten bleibt alles nur in dieser Anzeige."));
 if(!sc){box.append(el("div",{class:"row"},el("button",{onclick:()=>run(async()=>{await rpc("cwl_lab_sim_create_clan",{p_name:"Labor"});state.msg="Simulationsclan angelegt.";state.err=false;await reload()})},"Simulationsclan anlegen (damit Ergebnisse in der App sichtbar werden)")))}
 else box.append(el("label",{},el("input",{type:"checkbox",id:"cwl-lab-simwrite",checked:state.simWrite?"":null,onchange:e=>{state.simWrite=e.target.checked}}),
  el("span",{},`Ergebnisse in der App sichtbar machen (Simulationsclan „${sc.name}“) · gespeicherte Zeilen: ${state.simState?.rows??0}`)));
 const pick=el("select",{"aria-label":"Szenario",style:"min-height:44px;width:100%;border-radius:10px;background:#101820;color:inherit;border:1px solid #3b4a5c;padding:0 8px"});
 for(const[k,l]of(state.simList||[]))pick.append(el("option",{value:k,selected:k===state.simName?"":null},l));
 pick.addEventListener("change",()=>{state.simName=pick.value;state.simDesc=simMod.SCENARIOS[pick.value].description;sim=null;state.simLog=[];render()});
 const seed=el("input",{type:"text",inputmode:"numeric",value:String(state.simSeed??""),placeholder:"Startwert (leer = Standard)","aria-label":"Startwert für Zufall"});
 seed.addEventListener("change",()=>{state.simSeed=seed.value;sim=null;state.simLog=[]});
 const startIn=el("input",{type:"number",min:"1",max:"50",value:String(state.simStart??1),"aria-label":"Mit Schritt beginnen"});startIn.addEventListener("change",()=>{state.simStart=Math.max(1,Math.min(50,Number(startIn.value)||1));sim=null;state.simLog=[]});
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
async function loadAll(){
 await initSim();await run(async()=>{state.who=await rpc("cwl_lab_whoami");try{state.stand=await (await fetch("./stand.json",{cache:"no-store"})).json()}catch{}await reload()
 try{const built=sessionStorage.getItem("cwl_lab_built");if(built){sessionStorage.removeItem("cwl_lab_built");state.msg=built;state.err=false;state.tab="sim"}}catch{}})}
async function open(){
 if(panel)return;embedded=false;panel=el("div",{id:"cwl-lab-panel",class:"cwl-lab",role:"dialog","aria-label":"TEST-Labor"});document.body.append(panel);panel.append(el("p",{class:"lab-meta"},"TEST-Labor wird geladen …"));
 await loadAll()}
/** Einbindung in die neue Oberfläche (Erweiterungspunkt „Mehr“): rendert nur in den übergebenen Container und räumt beim Verlassen auf. */
export function mountTestLab(container,ctx={}){
 if(panel&&!embedded){panel.remove();panel=null}
 embedded=true;panel=container;state.ctx=ctx;container.classList.add("cwl-lab");
 container.replaceChildren(el("p",{class:"lab-meta"},sb?"TEST-Labor wird geladen …":"Keine Verbindung zur Test-Datenbank."));
 if(sb)loadAll();
 return()=>{if(panel===container){panel=null;embedded=false}container.classList.remove("cwl-lab");container.replaceChildren()}}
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
  const w=await rpc("cwl_lab_whoami");if(!w?.admin)return;
  const def={id:"test-lab",label:"TEST-Labor",group:"more",badge:"TEST",mount:(c,ctx)=>mountTestLab(c,ctx)},reg=window.CWLShellExtensions;
  if(reg&&typeof reg.register==="function"){if(!registered){registered=true;reg.register(def)}}
  else if(Array.isArray(window.CWLShellExtensionQueue)){if(!registered){registered=true;window.CWLShellExtensionQueue.push(def)}}   // Oberfläche kündigt sich früh über die Warteschlange an
  else{
   // Die neue Oberfläche kann noch laden: Sie liest die Warteschlange beim Start. Bis dahin (und ohne sie) gilt die eigene Kachel.
   if(!registered){registered=true;(window.CWLShellExtensionQueue=window.CWLShellExtensionQueue||[]).push(def)}
   mount();new MutationObserver(mount).observe(document.body,{childList:true,subtree:true})}}catch{}};
 await check();sb.auth.onAuthStateChange((e)=>{if(e==="SIGNED_IN")check()})}
let registered=false;
init();
