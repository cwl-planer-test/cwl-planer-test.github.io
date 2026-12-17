import {renderDrawReveal,redrawRaffleRead} from "./cwl-raffle-reveal.mjs?v=1.74.0";
import {DEFAULT_RAFFLE_RULES,RAFFLE_PRESETS,starThresholds,raffleTicketBreakdown,collectRaffleEvidence,rafflePreview,sampleRaffle,rafflePresetKey} from "./cwl-goldpass-core.mjs?v=1.74.0";
const pct=new Intl.NumberFormat("de-AT",{style:"percent",maximumFractionDigits:2});
const month=new Intl.DateTimeFormat("de-AT",{month:"long",year:"numeric",timeZone:"UTC"});
const el=(tag,text="",className="")=>{const n=document.createElement(tag);if(text)n.textContent=text;if(className)n.className=className;return n};
const field=(label,control)=>{const n=el("label","","goldpass-field");control.setAttribute("aria-label",label);n.append(el("span",label),control);return n};
const option=(value,label)=>{const n=el("option",label);n.value=value;return n};
function numberInput(value,max){const n=el("input");n.type="number";n.min="0";n.max=String(max);n.step="1";n.value=String(value);return n}
const validSeason=s=>/^20\d{2}-(0[1-9]|1[0-2])$/.test(String(s||""));
const reasons={organizer:"Veranstalter ausgeschlossen",manual_exclusion:"Manuell ausgeschlossen",discord_unconfirmed:"Discord nicht bestätigt",minimum_not_met:"Mindestleistung nicht erreicht",missed_attack:"Angriff vergessen",no_tickets:"Keine Lose nach aktueller Regel"};
const formulaText=(r,warCount)=>{
 const {high,perfect}=starThresholds(warCount);
 const parts=[[r.base,"einmalig je Teilnehmer"],[r.perAttack,"je durchgeführtem Angriff"],[r.one,"je 1★-Angriff"],[r.two,"je 2★-Angriff"],[r.three,"je 3★-Angriff"],[r.perStar,"je Gesamtstern"],[r.highBonus,"ab "+high+" Gesamtsternen"],[r.perfectBonus,"ab "+perfect+" Gesamtsternen"]].filter(([n])=>n>0);
 return parts.length?"Lose: "+parts.map(([n,label])=>n+" "+label).join(" + ")+".":"Keine Lose nach dieser Regel.";
};
const breakdownText=(p,r,warCount)=>p.tickets>0?ticketText(p.tickets)+" = "+raffleTicketBreakdown(p,r,warCount).map(([label,n])=>ticketText(n)+" "+(breakdownLabels[label]||label)).join(" + "):"0 Lose";
const breakdownLabels={"Startlose":"einmalige Grundchance","Angriffe":"für Angriffe","1★":"für 1★-Angriffe","2★":"für 2★-Angriffe","3★":"für Dreier","Gesamtsterne":"für Gesamtsterne"};
const ticketText=n=>n===1?"1 Los":n+" Lose";
const presetDescriptions={
 fair:"1 Los je Angriff + 3 Zusatzlose je Dreier. Teilnahmebedingungen siehe unten.",
 balanced:"1 Los je Angriff, 1 je Dreier und zwei mögliche Sternenboni. Keine Mindestleistung.",
 performance:"1 Los je Angriff, 2 je Dreier und zwei mögliche Sternenboni. Keine Mindestleistung.",
 participation:"2 Lose je Angriff, 1 je Dreier. Keine Mindestleistung.",
 october:"Mindestens 4 Dreier, 1 Los je Dreier und bestätigte Discord-Mitgliedschaft. Veranstalter separat ausschließen."
};
const metricsText=r=>r.appearances+" Einsätze · "+r.attacks+" AG · "+r.stars+"★ · "+r.three+" Dreier · "+r.tickets+" Lose"+(r.missed?" · "+r.missed+" vergessen":"")+(r.unknown?" · "+r.unknown+" offen":"");
export function raffleSeasons(profile,tag){
 const map=new Map();
 for(const a of [...(profile?.archives||[])].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0))){
  const s=a?.cwlLive;
  if(!s||a.sourceSeason!==s.season||map.has(s.season))continue;
  const e=collectRaffleEvidence({...s,warCount:s.warCount??([5,7].includes(a.days)?a.days:null)},tag);
  if(e)map.set(e.season,e);
 }
 const current=collectRaffleEvidence(profile?.cwlLive,tag);
 if(current){
  const prior=map.get(current.season);
  if(!prior||current.ended>=prior.ended)map.set(current.season,current);
 }
 return [...map.values()].sort((a,b)=>b.season.localeCompare(a.season));
}
// Compact, local-only participant navigation. Never filter the actual raffle pool.
function playerPager(state){
 const tools=el('div','','goldpass-list-toolbar'),search=el('input'),filter=el('select'),rows=el('div','','goldpass-rows goldpass-compact-grid'),nav=el('nav','','goldpass-list-pager'),info=el('span','','statusline');
 search.type='search';search.placeholder='Spieler suchen …';search.setAttribute('aria-label','Spieler suchen');search.value=state.query;
 for(const [v,label] of [['all','Alle Spieler'],['eligible','Mit Losen'],['excluded','Ohne Lose']])filter.append(option(v,label));filter.value=state.filter;filter.setAttribute('aria-label','Teilnehmer filtern');
 const prev=el('button','Zurück','btn small'),next=el('button','Weiter','btn small');prev.type=next.type='button';nav.setAttribute('aria-label','Teilnehmerseiten');info.setAttribute('aria-live','polite');
 nav.append(prev,info,next);tools.append(search,filter);let entries=[];const pageSize=8;
 function paint(){const term=state.query.trim().toLocaleLowerCase('de-AT'),matched=entries.filter(({r})=>(state.filter==='all'||(state.filter==='eligible'?r.tickets>0:r.tickets===0))&&(r.name.toLocaleLowerCase('de-AT').includes(term)||String(r.tag).toLocaleLowerCase('de-AT').includes(term)));const pages=Math.max(1,Math.ceil(matched.length/pageSize));state.page=Math.max(0,Math.min(state.page,pages-1));const visible=new Set(matched.slice(state.page*pageSize,(state.page+1)*pageSize).map(x=>x.wrap));for(const {wrap} of entries)wrap.hidden=!visible.has(wrap);info.textContent=matched.length?'Seite '+(state.page+1)+' von '+pages+' · '+matched.length+' Spieler':'Keine passenden Spieler';prev.disabled=state.page===0;next.disabled=state.page+1>=pages;}
 search.oninput=()=>{state.query=search.value;state.page=0;paint()};filter.onchange=()=>{state.filter=filter.value;state.page=0;paint()};prev.onclick=()=>{state.page--;paint()};next.onclick=()=>{state.page++;paint()};
 return {tools,rows,nav,set(nextEntries){entries=nextEntries;paint()}};
}
export function createGoldpassPreview({root,getProfile,getContext,api=null,listSeasons=null,confirmDraw=async()=>false}){
 let scope=null,season="",rules={...RAFFLE_PRESETS.fair},eligibility=Object.create(null),seasons=[];
 const listState={query:'',filter:'all',page:0};
 let server=null,serverSeasons=[],organizerConfirmed=false,dirty=false,reading=false,busy=false,serial=0,message="",animateNextDraw=false,customOpen=false;
 const allowed=()=>{const c=getContext();return c?.owner&&c?.clanId&&c?.clanTag?c:null};
 const scopeOf=c=>c?c.clanId+"|"+c.clanTag+"|"+String(c.session??""):null;
 const matches=(token,target,context)=>token===serial&&season===target&&scope===scopeOf(context)&&scope===scopeOf(allowed());
 const resetDraft=()=>{Object.assign(listState,{query:'',filter:'all',page:0});animateNextDraw=false;customOpen=false;rules={...RAFFLE_PRESETS.fair};eligibility=Object.create(null);server=null;organizerConfirmed=false;dirty=false;message=""};
 const reset=()=>{reading=false;root.removeAttribute("aria-busy");serial++;busy=false;season="";serverSeasons=[];seasons=[];resetDraft();root.replaceChildren()};
 function rebuildSeasons(){
  const c=allowed();if(!c)return;
  const map=new Map(raffleSeasons(getProfile(),c.clanTag).map(e=>[e.season,e]));
  for(const s of serverSeasons)if(validSeason(s)&&!map.has(s))map.set(s,{season:s,warCount:null,ended:0,players:[],complete:false});
  seasons=[...map.values()].sort((a,b)=>b.season.localeCompare(a.season));
  if(!seasons.some(x=>x.season===season)){season=seasons[0]?.season||"";resetDraft()}
 }
 function adopt(result){
  if(!result||!Number.isSafeInteger(result.revision)||result.revision<0||!result.rules||!result.eligibility||
     (!result.official&&(!result.evidence||!result.preview||typeof result.witness!=="string")))throw Error("invalid_server_response");
  server=result;rules={...(result.revision===0&&!result.official?RAFFLE_PRESETS.fair:result.rules)};customOpen=false;eligibility=Object.assign(Object.create(null),result.eligibility);
  organizerConfirmed=result.organizerConfirmed===true;dirty=false;
 }
 function failure(error){
  const s=String(error?.message||"");
  if(/revision|evidence_changed|40001/i.test(s))return "Der gespeicherte Stand hat sich geändert. Bitte neu laden und die Regeln erneut prüfen.";
  if(/incomplete/i.test(s))return "Die CWL-Ergebnisse sind serverseitig noch nicht vollständig bestätigt.";
  if(/no_tickets/i.test(s))return "Keine gültigen Lose vorhanden.";
  if(/organizer/i.test(s))return "Bitte den Veranstalter prüfen und die Bestätigung speichern.";
  if(/already_drawn/i.test(s))return "Für diese Saison existiert bereits eine Ziehung. Bitte neu laden.";
  return "Serverstand konnte nicht geladen oder gespeichert werden. Es wurde keine neue Ziehung bestätigt. Bitte neu laden.";
 }
 async function loadServer({includeList=false}={}){
  const c=allowed();if(!api||!c||scope!==scopeOf(c)||busy)return;
  const restore=root.querySelector(".goldpass-controls button")===root.ownerDocument.activeElement;
  const keptSeason=server && !dirty ? season : null;
  const redraw=()=>keptSeason===season ? redrawRaffleRead(root,render) : render();
  reading=true;
  const token=++serial;busy=true;message="Verlosungen werden geladen …";redraw();
  try{
   if(includeList&&listSeasons){
    const incoming=await listSeasons(c);
    if(token!==serial||scope!==scopeOf(allowed()))return;
    if(Array.isArray(incoming))serverSeasons=incoming.filter(validSeason);
    rebuildSeasons();
   }

   const target=season;
   if(!target){message="Noch keine CWL-Saison vorhanden.";return}
   const result=await api({context:c,season:target,action:"read"});
   if(!matches(token,target,c))return;
   adopt(result);message="";
  }catch(error){if(token===serial&&scope===scopeOf(allowed())){server=null;message=failure(error)}}
  finally{if(token===serial&&scope===scopeOf(allowed())){
   reading=false;busy=false;redraw();
   if(restore && root.ownerDocument.activeElement===root.ownerDocument.body)
    root.querySelector(".goldpass-controls button")?.focus({preventScroll:true});
  }}
 }
 async function run(action){
  const c=allowed(),target=season;
  if(!api||!c||!server||busy||scope!==scopeOf(c)||server.official)return;
  if(action==="draw"){
   if(dirty||server.revision<1||!organizerConfirmed||server.evidence?.complete!==true||
      !server.preview?.total||!server.witness)return;
   const before=serial,revision=server.revision,witness=server.witness;
   let ok=false;try{ok=await confirmDraw({season:target,total:server.preview.total,participants:server.preview.rows.filter(r=>r.tickets>0).length})}catch{return}
   if(!ok||!matches(before,target,c)||dirty||busy||server?.revision!==revision||server?.witness!==witness)return;
  }
  const token=++serial;busy=true;message=action==="draw"?"Offizielle Ziehung läuft …":"Regeln werden gespeichert …";render();
  try{
   const request={context:c,season:target,action,expectedRevision:server.revision};
   if(action==="save")Object.assign(request,{rules:{...rules},eligibility:{...eligibility},organizerConfirmed});
   else request.expectedWitness=server.witness;
   const result=await api(request);
   if(!matches(token,target,c))return;
   adopt(result);animateNextDraw=action==="draw"&&!!result.official;message=action==="draw"?"Offizielles Ergebnis gespeichert.":"Regeln gespeichert.";
  }catch(error){if(matches(token,target,c)){message=failure(error);server=null}}
  finally{if(matches(token,target,c)){busy=false;render()}}
 }
 function refresh(){const c=allowed();if(!c||scope!==scopeOf(c)){reset();return}
  // A background data update must not interrupt a recorded reveal.
  if(root.querySelector("[data-raffle-animation]:not([hidden])"))return;
  rebuildSeasons();if(server&&!dirty)redrawRaffleRead(root,render);else render()}
 function renderOfficial(result){
  const o=result.official,animate=animateNextDraw,details=el("div");animateNextDraw=false;
  root.append(renderDrawReveal({winnerName:o.winnerName,winnerTag:o.winnerTag,animate,weighted:true,
   rows:o.preview.rows,ticket:o.ticket,subtitle:new Date(o.drawnAt).toLocaleString("de-AT")+" · Einmalig gespeichert",
   onReveal:()=>{details.hidden=false}}),details);
  details.hidden=animate&&!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  details.append(el("h3","Angewandte Regeln"),el("p",formulaText(o.rules,o.evidence.warCount),"statusline"),
    el("p","Mindestleistung: "+({none:"keine",triples:"Dreier",stars:"Gesamtsterne",attacks:"Angriffe"}[o.rules.minimumType])+
    (o.rules.minimumType==="none"?"":" · "+o.rules.minimum)+(o.rules.requireDiscord?" · Discord bestätigt erforderlich":"")+(o.rules.excludeMissed?" · Fehlangriff: Ausschluss, außer ausdrücklich erlaubt":""),"statusline"),
    el("h3","Teilnehmer zum Ziehungszeitpunkt"),el("p",o.preview.total+" Lose · "+o.preview.rows.filter(r=>r.tickets>0).length+" zugelassen","statusline"));
  const pager=playerPager(listState),entries=[];details.append(pager.tools,pager.rows,pager.nav);
  for(const r of o.preview.rows){
   const wrap=el("article","","goldpass-player goldpass-compact-player"),head=el("div","","goldpass-player-head");
   head.append(el("strong",r.name+(r.tag===o.winnerTag?" · Gewinner": "")),el("strong",pct.format(Number(r.probability)),"goldpass-chance"));
   const detail=el('details');detail.dataset.player=r.tag;detail.append(el('summary','Losdetails'),el('small',r.tag,'statusline'),el('p',breakdownText(r,o.rules,o.evidence.warCount),'statusline'));
   wrap.append(head,el('p',metricsText(r),'statusline'),el('p',reasons[r.reason]||r.reason||'Teilnahmeberechtigt'+(r.decision?.missedException&&r.missed?' · Fehlangriff-Ausnahme':''),'statusline'),detail);pager.rows.append(wrap);entries.push({r,wrap});
  }pager.set(entries);
  const audit=el("details"),summary=el("summary","Ziehungsnachweis");
  audit.append(summary,el("p","Regelversion "+o.version+" · Losindex "+(Number(o.ticket)+1)+" von "+o.preview.total+" · "+o.evidence.ended+" bestätigte Runden","statusline"),
   el("p","Prüfsumme: "+o.witness,"goldpass-witness statusline"));details.append(audit);
 }
 function render(){
  root.replaceChildren();
  root.setAttribute("aria-busy",String(busy));
  if(reading && !server){
   const status=el("p","Verlosungen werden geladen …","cwl-read-start");status.setAttribute("role","status");root.append(status);return;
  }
  if(!seasons.length){
   const info=el("p",busy?(message||"Serverstand wird geladen …"):message||"Noch keine belegten CWL-Daten dieses Clans gespeichert.","season-empty");
   info.setAttribute("role","status");if(busy)info.dataset.cwlLoading="true";root.append(info);
   if(api&&!busy){const retry=el("button","Serverstand laden","btn small");retry.type="button";retry.onclick=()=>loadServer({includeList:true});root.append(retry)}
   return;
  }
  const select=el("select");
  for(const s of seasons)select.append(option(s.season,month.format(new Date(s.season+"-01T00:00:00Z"))));
  select.value=season;select.disabled=busy;
  select.onchange=()=>{
   if(busy)return;
   if(dirty&&api){select.value=season;message="Bitte zuerst speichern oder den ungespeicherten Entwurf über Neu laden verwerfen.";render();return}
   season=select.value;resetDraft();render();if(api)loadServer();
  };
  const local=seasons.find(s=>s.season===season);
  if(!local)return;
  const top=el("div","","goldpass-controls");top.append(field("CWL-Saison",select));
  const refreshButton=el("button",dirty?"Neu laden (Entwurf verwerfen)":"Gespeicherte Daten aktualisieren","btn small");
  refreshButton.type="button";refreshButton.disabled=busy;
  refreshButton.onclick=()=>{if(api){if(dirty)resetDraft();loadServer({includeList:true})}else refresh()};
  if(reading)refreshButton.setAttribute("aria-busy","true");
  top.append(refreshButton);root.append(top);
  if(message){const msg=el("p",message,"statusline");msg.setAttribute("role","status");if(reading)msg.classList.add("cwl-read-caption");else if(busy)msg.dataset.cwlLoading="true";root.append(msg)}
  if(server?.official){renderOfficial(server);return}
  // Final server data is authoritative; partial local live evidence is just a
  // provisional preview and never enables a draw.
  const verified=server?.evidence;
  const e=verified?.complete===true||verified&&verified.ended>=local.ended&&local.players.every(p=>!p.unknown)?verified:local;
  const status=el("p","","statusline");
  status.textContent=e.ended+" / "+(e.warCount??"unbekannt")+" Runden vollständig auswertbar · "+e.players.length+" belegte Teilnehmer. "+
    (verified?.complete?"Serverseitig vollständig bestätigt.":e.complete?"Gespeicherte Rundendaten strukturell vollständig, Serverbestätigung noch offen.":"Vorläufig: Fehlende oder laufende Runden können die Chancen verändern.")+
    (api?(verified?.complete?"":" Keine offizielle Ziehung möglich."):" Keine offizielle Ziehung möglich.");
  root.append(status);
  const setup=el("div","","goldpass-setup-grid"),weightsPanel=el("section","","goldpass-setup-panel"),conditionsPanel=el("section","","goldpass-setup-panel");
  const settings=el("div","","goldpass-controls goldpass-weight-grid"),commonWeights=el("div","","goldpass-controls goldpass-weight-grid"),advanced=el("details","","goldpass-advanced");
  const preset=el("select");
  for(const [key,label] of [["fair","Fair · empfohlen"],["balanced","Ausgewogen (bisher)"],["performance","Leistung stärker gewichten (bisher)"],["participation","Teilnahme stärker gewichten (bisher)"],["october","Oktober-Regel (historisch)"],["custom","Eigene / bisherige Regeln"]])preset.append(option(key,label));
  preset.value=rafflePresetKey(rules);preset.disabled=busy;
  const presetHint=el("p","","statusline");
  const recommended=el("button","Empfohlene Regel verwenden","btn small");recommended.type="button";recommended.disabled=busy;
  recommended.onclick=()=>{rules={...RAFFLE_PRESETS.fair,minimumType:rules.minimumType,minimum:rules.minimum,requireDiscord:rules.requireDiscord,excludeMissed:rules.excludeMissed??true};dirty=true;customOpen=false;render()};
  weightsPanel.append(el("h3","Los-System"),field("Vorlage",preset),presetHint,recommended,commonWeights,advanced);
  setup.append(weightsPanel,conditionsPanel);root.append(setup);
  preset.onchange=()=>{
   if(preset.value==="custom"){customOpen=true;advanced.open=true;return}
   const p=RAFFLE_PRESETS[preset.value];if(!p)return;
   // Explicit selection replaces the complete rule set, never player
   // decisions, stored results or anything on the server before Save.
   rules={...p};customOpen=false;dirty=true;render()
  };
  const minType=el("select");
  for(const [v,label] of [["none","Keine Mindestleistung"],["triples","Dreisterneangriffe"],["stars","Gesamtsterne"],["attacks","Durchgeführte Angriffe"]])minType.append(option(v,label));
  minType.value=rules.minimumType;minType.disabled=busy;
  const min=numberInput(rules.minimum,rules.minimumType==="stars"?21:7);min.disabled=busy||rules.minimumType==="none";
  const minimumField=field("Mindestanzahl",min);minimumField.hidden=rules.minimumType==="none";
  const participation=el("div","","goldpass-controls goldpass-condition-grid"),conditionChecks=el("div","","goldpass-options goldpass-condition-checks");
  participation.append(field("Mindestleistung",minType),minimumField);
  const weightInputs={};
  const thresholds=starThresholds(e.warCount);
  for(const [key,label] of [["perAttack","Lose je Angriff"],["three","Bonus je 3★-Angriff"],["highBonus","Bonus ab "+thresholds.high+"★"],["perfectBonus","Bonus ab "+thresholds.perfect+"★"],["base","Startlose je Teilnehmer (einmalig)"],["one","Bonus je 1★-Angriff"],["two","Bonus je 2★-Angriff"],["perStar","Bonus je Gesamtstern"]]){
   const input=numberInput(rules[key]||0,100);input.disabled=busy;weightInputs[key]=input;(["perAttack","three"].includes(key)?commonWeights:settings).append(field(label,input));
  }
  const discord=el("input");discord.type="checkbox";discord.checked=rules.requireDiscord;discord.disabled=busy;
  // Discord is a common participation condition, not an advanced weight.
  advanced.append(el("summary","Weitere Losregeln"),settings);
  advanced.open=customOpen;
  advanced.ontoggle=()=>{if(root.contains(advanced))customOpen=advanced.open};
  const excludeMissed=el("input");excludeMissed.type="checkbox";excludeMissed.checked=rules.excludeMissed===true;excludeMissed.disabled=busy;
  excludeMissed.onchange=()=>{rules.excludeMissed=excludeMissed.checked;dirty=true;update()};
  conditionChecks.append(field("Bei vergessenem Angriff ausschließen",excludeMissed),field("Discord-Bestätigung erforderlich",discord));
  conditionsPanel.append(el("h3","Teilnahmebedingungen"),participation,conditionChecks,el("p","Nur bestätigte Fehlangriffe zählen. Ausnahmen sind pro Spieler einstellbar.","statusline"));
  const formula=el("p","","statusline"),summary=el("p","","statusline"),pager=playerPager(listState),rows=pager.rows;
  summary.setAttribute("role","status");
  const testButton=el("button","Testziehung starten","btn"),testResult=el("div");
  testButton.type="button";testButton.disabled=true;
  const testHint=el("p","Unverbindliche Vorschau, auch mit ungespeicherten Regeln. Es wird nichts gespeichert.","statusline");
  const participantPanel=el('section','','goldpass-participant-panel');participantPanel.append(el('h3','Teilnehmer & Gewinnchancen'),summary,pager.tools,rows,pager.nav);
  const testPanel=el('div','','goldpass-test-panel');testPanel.append(testButton,testHint,testResult);
  weightsPanel.append(formula);root.append(testPanel,participantPanel);
  let currentPreview=null;
  testButton.onclick=()=>{
   if(!currentPreview?.total||busy||scope!==scopeOf(allowed()))return;
   try{const draw=sampleRaffle(currentPreview);const winner=currentPreview.rows.find(x=>x.tag===draw.winnerTag);
    testResult.replaceChildren(renderDrawReveal({winnerName:winner.name,winnerTag:winner.tag,rows:currentPreview.rows,ticket:draw.ticket,test:true,weighted:true,animate:true,subtitle:"Unverbindlich · nicht gespeichert"}));
   }catch{testResult.replaceChildren(el("p","Testziehung nicht verfügbar. Bitte erneut versuchen.","statusline"))}
  };
  const rowNodes=new Map();
  let saveButton,drawButton,organizer,saveStatus;
  if(api){
   const controls=el("div","","goldpass-actions");
   organizer=el("input");organizer.type="checkbox";organizer.checked=organizerConfirmed;organizer.disabled=busy;
   organizer.onchange=()=>{organizerConfirmed=organizer.checked;dirty=true;update()};
   controls.append(field("Veranstalter geprüft und gegebenenfalls ausgeschlossen",organizer));
   saveStatus=el("p","","statusline");controls.append(saveStatus);
   const actions=el("div","","actions");saveButton=el("button","Regeln speichern","btn");drawButton=el("button","Offiziell ziehen","btn primary");
   for(const b of [saveButton,drawButton])b.type="button";
   saveButton.onclick=()=>run("save");drawButton.onclick=()=>run("draw");
   actions.append(saveButton,drawButton);controls.append(actions);root.insertBefore(controls,participantPanel);
  }
  function updateButtons(p){
   if(!api)return;
   saveButton.disabled=busy||!server||!p||(!dirty&&server.revision!==0);
   drawButton.disabled=busy||!server||!p||dirty||server.revision<1||!organizerConfirmed||
    server.evidence?.complete!==true||!server.preview?.total||!server.witness;
   saveStatus.textContent=busy?"Bitte warten …":!server?"Nur lokale Vorschau · Serverstand zuerst laden.":
    dirty?"Ungespeicherte Änderungen":server.revision===0?"Noch keine Regeln gespeichert.":
    !organizerConfirmed?"Veranstalter prüfen und Bestätigung speichern.":!server.evidence.complete?"Regeln gespeichert · vollständige CWL-Ergebnisse ausstehend.":
    !server.preview.total?"Regeln gespeichert · keine gültigen Lose.":"Regeln gespeichert · offizielle Ziehung kann bewusst gestartet werden.";
  }
  function update(){
   refreshButton.textContent=dirty?"Neu laden (Entwurf verwerfen)":"Gespeicherte Daten aktualisieren";
   let p;currentPreview=null;testButton.disabled=true;testResult.replaceChildren();
   try{p=rafflePreview(e,rules,eligibility)}catch{summary.textContent="Bitte gültige ganze Zahlen eingeben.";rows.hidden=true;updateButtons(null);return}
   if(server?.revision>0&&server?.evidence?.complete&&!dirty)p=server.preview;
   rows.hidden=false;formula.textContent=formulaText(rules,e.warCount);preset.value=rafflePresetKey(rules);presetHint.textContent=(rules.base===0&&rules.perAttack===1&&rules.three===3&&["one","two","perStar","highBonus","perfectBonus"].every(k=>!rules[k])?presetDescriptions.fair:null)||presetDescriptions[preset.value]||"Eigene oder früher gespeicherte Regeln. Eine Vorlage ersetzt die Regeln erst, wenn du sie auswählst und speicherst.";currentPreview=p;testButton.disabled=busy||!p.total;
   recommended.hidden=rules.base===0&&rules.perAttack===1&&rules.three===3&&["one","two","perStar","highBonus","perfectBonus"].every(k=>!rules[k]);
   summary.textContent=p.rows.filter(r=>r.eligible).length+" zugelassen · "+p.total+" Lose insgesamt"+(p.total?"":" · Keine Gewinnchance");
   for(const r of p.rows){
    let node=rowNodes.get(r.tag);
    if(!node){
     const wrap=el("article","","goldpass-player goldpass-compact-player"),head=el("div","","goldpass-player-head"),title=el("strong",r.name),chance=el("strong","","goldpass-chance"),metrics=el("p","","statusline"),reason=el("p","","statusline"),breakdown=el("p","","statusline");
     head.append(title,chance);wrap.append(head,metrics,reason);
     const primary=el('div','','goldpass-options goldpass-direct-options'),options=el("div","","goldpass-options"),checks={};
     for(const [key,label] of [["organizer","Veranstalter"],["excluded","Ausschließen"],["discord","Discord bestätigt"],["override","Mindestleistung ausnahmsweise erfüllt"],["missedException","Trotz vergessenem Angriff zulassen"]]){
      const input=el("input");input.type="checkbox";input.checked=r.decision?.[key]===true;
      input.onchange=()=>{eligibility[r.tag]={...(eligibility[r.tag]||{}),[key]:input.checked};dirty=true;if(key==="organizer"){organizerConfirmed=false;if(organizer)organizer.checked=false}update()};
      checks[key]=input;(['organizer','excluded'].includes(key)?primary:options).append(field(label,input));
     }
     const edit=el("details");edit.dataset.player=r.tag;edit.append(el("summary","Losdetails & Ausnahmen"),el('small',r.tag,'statusline'),breakdown,options);wrap.append(primary,edit);rows.append(wrap);node={wrap,chance,metrics,reason,breakdown,checks};rowNodes.set(r.tag,node);
    }
    node.chance.textContent=pct.format(Number(r.probability));node.metrics.textContent=metricsText(r);
    node.breakdown.textContent=breakdownText(r,rules,e.warCount);
    node.reason.textContent=reasons[r.reason]||r.reason||("Teilnahmeberechtigt (Vorschau)"+(r.decision?.missedException&&r.missed?" · Fehlangriff-Ausnahme":""));
    for(const input of Object.values(node.checks))input.disabled=busy;
    node.checks.discord.disabled=busy||!rules.requireDiscord;
    node.checks.discord.closest('label').hidden=!rules.requireDiscord;
    node.checks.override.disabled=busy||rules.minimumType==="none";node.checks.override.closest('label').hidden=rules.minimumType==='none';
    node.checks.missedException.disabled=busy||rules.excludeMissed!==true||!(r.missed>0);
    node.checks.missedException.closest("label").hidden=!(r.missed>0);
   }
   const activeTags=new Set(p.rows.map(r=>r.tag));for(const [tag,node] of rowNodes)if(!activeTags.has(tag)){node.wrap.remove();rowNodes.delete(tag)}
   pager.set(p.rows.map(r=>({r,wrap:rowNodes.get(r.tag).wrap})));updateButtons(p);
  }
  minType.onchange=()=>{rules={...rules,minimumType:minType.value,minimum:0};dirty=true;render()};
  min.oninput=()=>{rules.minimum=min.value===""?NaN:Number(min.value);dirty=true;update()};
  for(const [key,input] of Object.entries(weightInputs))input.oninput=()=>{rules[key]=input.value===""?NaN:Number(input.value);dirty=true;update()};
  discord.onchange=()=>{rules.requireDiscord=discord.checked;dirty=true;update()};
  update();
 }
 return {open(){
  const c=allowed();if(!c){reset();scope=null;return false}
  const next=scopeOf(c);if(scope!==next){reset();scope=next}
  if(root.querySelector("[data-raffle-animation]:not([hidden])"))return true;
  refresh();if(api&&!dirty&&!busy)loadServer({includeList:true});return true;
 },accessChanged(c){if(!c||scope!==scopeOf(c)){reset();scope=null;return false}return true},refresh};
}
