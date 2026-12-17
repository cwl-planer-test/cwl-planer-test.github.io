// One entry in existing Plan. No storage, network, profile mutation or apply.
export function createStrategicPilotView({anchor,getContext,load,setMode,publish,showMember}){
 const doc=anchor.ownerDocument,el=(tag,text="")=>{const n=doc.createElement(tag);n.textContent=text;return n};
 const root=el("details");root.id="planStrategicPilot";root.hidden=true;root.className="strategic-pilot";root.style.cssText="border-block:1px solid var(--line);margin:10px 0;padding:0 4px;min-width:0;overflow-wrap:anywhere";
 const summary=el("summary","Intelligenter Planer · Beta");summary.style.cssText="min-height:44px;padding:10px 0;font-weight:750";
 const inner=el("div"),subtitle=el("p"),label=el("label","Leistungsmodus"),mode=el("select"),modeNote=el("small");modeNote.className="statusline";subtitle.className="statusline";mode.id="strategicPilotMode";label.htmlFor=mode.id;
 const settingsStatus=el("p");settingsStatus.className="statusline";settingsStatus.setAttribute("role","status");settingsStatus.hidden=true;
 const autoStatus=el("p");autoStatus.className="strategic-auto-status";autoStatus.setAttribute("role","status");
 const autoButton=el("button");autoButton.type="button";autoButton.className="btn";autoButton.style.cssText="min-height:44px";autoButton.id="strategicAutoToggle";
 const controls=el("div");controls.className="strategic-roster-controls";controls.style.cssText="max-width:480px;min-width:0;display:grid;gap:6px";
 const draftFields=el("div"),format=el("select"),days=el("select"),formatLabel=el("label","CWL-Format"),daysLabel=el("label","Angenommene Kriegstage");
 format.id="strategicDraftFormat";days.id="strategicDraftDays";formatLabel.htmlFor=format.id;daysLabel.htmlFor=days.id;
 for(const n of [15,30]){const o=el("option",n+" gegen "+n);o.value=String(n);format.append(o)}
 for(const n of [5,7]){const o=el("option",n+" Tage");o.value=String(n);days.append(o)}
 const participation=el("details"),ps=el("summary","Teilnahme erfassen (optional)"),counts=el("p"),search=el("input"),answersHost=el("div");
 ps.style.cssText="min-height:44px;padding:10px 0;font-weight:650";
 search.type="search";search.name="cwl_participation_filter_query";search.autocomplete="off";search.setAttribute("data-1p-ignore","");search.setAttribute("data-lpignore","true");search.placeholder="Spieler suchen";search.setAttribute("aria-label","Teilnehmer suchen");search.style.cssText="appearance:none;-webkit-appearance:none;width:100%;min-height:44px;max-width:100%;color:var(--text);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px";
 counts.setAttribute("role","status");
 participation.append(ps,el("p","Übertrage bekannte Antworten aus eurer Abstimmung. Nicht beantwortete Spieler bleiben offen. Nur für diesen Entwurf."),counts,search,answersHost);
 draftFields.className="strategic-roster-fields";answersHost.className="strategic-participation-answers";draftFields.style.cssText="display:grid;gap:6px";const field=(label,control)=>{const group=el("div");group.className="strategic-field";group.append(label,control);return group};
 draftFields.append(field(formatLabel,format),field(daysLabel,days),participation);
 for(const [v,t] of [["balanced","Ausgewogen"],["performance","Leistung"],["development","Förderung"]]){const o=el("option",t);o.value=v;mode.append(o)}
 mode.style.cssText="appearance:none;-webkit-appearance:none;display:block;min-height:44px;width:100%;color:var(--text);background-color:var(--card);background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);background-position:calc(100% - 17px) 50%,calc(100% - 12px) 50%;background-size:5px 5px;background-repeat:no-repeat;border:1px solid var(--line);border-radius:10px;padding:8px 28px 8px 10px";
 format.style.cssText=mode.style.cssText;days.style.cssText=mode.style.cssText;
 const button=el("button","Vorschau berechnen");button.type="button";button.className="btn";button.style.cssText="min-height:44px;margin:10px 0";
 const status=el("p"),results=el("div"),details=el("details"),ds=el("summary","Spielerdetails"),rows=el("div");
 status.id="strategicPilotStatus";results.id="strategicPilotResults";details.id="strategicPilotDetails";button.id="strategicPilotCalculate";
 button.setAttribute("aria-describedby",status.id);
 status.setAttribute("role","status");status.className="statusline";ds.style.cssText="min-height:44px;padding:10px 0";
 details.append(ds,rows);
 const heading=el("h3","Intelligenten Planer konfigurieren");heading.hidden=true;
 const liveHeading=el("h3","Planungsmodus");liveHeading.className="strategic-live-heading";
 controls.append(heading,liveHeading,autoStatus,autoButton,field(label,mode),modeNote,settingsStatus,draftFields,button);
 const resultPane=el("div");resultPane.className="strategic-roster-result-pane";resultPane.append(status,results,details);
 subtitle.classList.add("strategic-roster-intro");
 const stepbar=el("div");stepbar.className="strategic-roster-stepbar";stepbar.hidden=true;stepbar.setAttribute("role","group");stepbar.setAttribute("aria-label","Kaderplanung Schritte");
 const stepButtons=new Map();
 const back=el("button","←");back.type="button";back.setAttribute("data-roster-back","");back.setAttribute("aria-label","Zur Mitgliederliste");back.title="Zur Mitgliederliste";stepbar.append(back);
 for(const [key,text] of [["config","1 · Konfiguration"],["participation","2 · Teilnahme"],["result","3 · Ergebnis"]]){const b=el("button",text);b.type="button";b.dataset.rosterStep=key;b.setAttribute("aria-pressed",String(key==="config"));stepbar.append(b);stepButtons.set(key,b)}
 const participationPane=el("section");participationPane.className="strategic-roster-participation-pane";participationPane.hidden=true;participationPane.append(el("h3","Teilnahme erfassen"));
 const countPreview=el("p");countPreview.className="strategic-participation-count";countPreview.hidden=true;controls.insertBefore(countPreview,button);
 const sharedLink=el("button","Mitgliedervorgaben bearbeiten");sharedLink.id="strategicSharedMembers";sharedLink.type="button";sharedLink.className="btn small";sharedLink.hidden=true;controls.insertBefore(sharedLink,button);
 const feedback=el("p");feedback.className="strategic-config-feedback";feedback.hidden=true;controls.append(feedback);
 inner.append(subtitle,stepbar,controls,participationPane,resultPane);
 root.append(summary,inner);anchor.insertAdjacentElement("afterend",root);
 let scope=null,token=null,sequence=0,busy=false,stored=null,expiryTimer=null,candidates=[],candidateSignature="",answers=new Map(),rosterStep="config";
 let settingsPending=null;
 const settingsReady=c=>!!c?.canSetMode&&(c.settingsReady??c.ready);
 function isRosterWorkspace(){return root.dataset.workspace==="roster"}
 function syncRosterStep(){
  const active=isRosterWorkspace();
  stepbar.hidden=!active;countPreview.hidden=!active;feedback.hidden=!active;
  const shared=getContext()?.sharedParticipation===true;
  back.hidden=shared;
  stepButtons.get("participation").hidden=shared;
  stepButtons.get("config").textContent=shared?"Konfiguration":"1 · Konfiguration";stepButtons.get("result").textContent=shared?"Ergebnis":"3 · Ergebnis";
  sharedLink.hidden=!(active&&shared);
  if(shared&&rosterStep==="participation")rosterStep="config";
  if(active){
   if(participation.parentElement!==participationPane)participationPane.append(participation);
   participation.open=true;details.open=true;
   inner.dataset.step=rosterStep;
   controls.hidden=rosterStep==="participation";
   participationPane.hidden=rosterStep!=="participation";
   resultPane.hidden=rosterStep==="participation";
   stepButtons.get("result").disabled=!stored;
   for(const [key,b] of stepButtons)b.setAttribute("aria-pressed",String(key===rosterStep));
   countPreview.textContent=shared?candidates.length+" dabei · "+candidates.filter(m=>m.fixed).length+" Fixspieler · aus Mitgliederliste":counts.textContent;
   feedback.textContent=status.textContent;
  }else{
   if(participation.parentElement!==draftFields){draftFields.append(participation);participation.open=false;details.open=false}
   delete inner.dataset.step;controls.hidden=false;participationPane.hidden=true;resultPane.hidden=false;
  }
 }
 function selectRosterStep(step,focus=false){
  if(!isRosterWorkspace()||step==="result"&&!stored||step==="participation"&&getContext()?.sharedParticipation===true)return;
  rosterStep=step;syncRosterStep();
  if(focus&&root.open){stepButtons.get(step)?.focus({preventScroll:true});stepbar.scrollIntoView({block:"start",behavior:"auto"})}
 }
 for(const [step,b] of stepButtons)b.addEventListener("click",()=>selectRosterStep(step,true));
 // Native disclosure acts as a separate roster workspace. No additional
 // persistence or solver state; a context switch returns to the member list.
 function syncMemberWorkspace(){
  const panel=doc.getElementById("membersOverviewPanel"),nav=doc.getElementById("membersWorkspaceNav");
  const listTab=doc.getElementById("membersOverviewTab"),rosterTab=doc.getElementById("membersRosterTab");
  const inMembers=root.closest(".view")?.id==="view-members"&&!root.hidden&&getContext()?.phase==="roster";
  const flat=!root.hidden&&root.closest("#view-plan")?.dataset.livePlanScope&&getContext()?.phase==="daily";
  if(flat){if(root.dataset.liveFlat===undefined)root.dataset.liveFlat=String(root.open);if(!root.open)root.open=true}
  else if(root.dataset.liveFlat!==undefined){root.open=root.dataset.liveFlat==="true";delete root.dataset.liveFlat}
  const rosterOpen=Boolean(inMembers&&root.open);
  if(panel)panel.hidden=rosterOpen;
  if(nav)nav.hidden=!inMembers;
  if(listTab)listTab.setAttribute("aria-pressed",String(!rosterOpen));
  if(rosterTab)rosterTab.setAttribute("aria-pressed",String(rosterOpen));
  root.dataset.workspace=inMembers&&nav?"roster":"daily";
  inner.classList.toggle("strategic-roster-workspace",Boolean(inMembers&&nav));
  heading.hidden=!(inMembers&&nav);
  syncRosterStep();
  if(inMembers)summary.setAttribute("aria-controls","membersOverviewPanel");
  else summary.removeAttribute("aria-controls");
 }
 root.addEventListener("toggle",syncMemberWorkspace);
 const setWorkspace=open=>{if(root.hidden||root.closest(".view")?.id!=="view-members"||getContext()?.phase!=="roster")return;root.open=open;syncMemberWorkspace()};
 doc.getElementById("membersOverviewTab")?.addEventListener("click",()=>setWorkspace(false));
 doc.getElementById("membersRosterTab")?.addEventListener("click",()=>setWorkspace(true));
 sharedLink.addEventListener("click",()=>{setWorkspace(false);doc.getElementById("membersOverviewTab")?.focus({preventScroll:true});doc.getElementById("membersOverviewTab")?.scrollIntoView?.({block:"start",behavior:"auto"})});
 back.addEventListener("click",()=>{
  setWorkspace(false);
  const tab=doc.getElementById("membersOverviewTab");
  tab?.focus({preventScroll:true});tab?.scrollIntoView?.({block:"start",behavior:"auto"});
 });
 function summarize(){
  let yes=0,no=0;for(const a of answers.values()){if(a==="yes")yes++;else if(a==="no")no++}
  counts.textContent=yes+" zugesagt · "+no+" abgesagt · "+(candidates.length-yes-no)+" offen";countPreview.textContent=counts.textContent;
 }
 function invalidateDraft(){
  sequence++;busy=false;clear("Entwurf geändert. Bitte neu berechnen.");sync();
 }
 function renderAnswers(){
  const q=search.value.trim().toLocaleLowerCase("de");answersHost.replaceChildren();
  for(const m of candidates.filter(m=>String(m.name).toLocaleLowerCase("de").includes(q)||String(m.tag).toLowerCase().includes(q))){
   const row=el("div");row.style.cssText="display:grid;grid-template-columns:minmax(0,1fr) minmax(100px,38%);gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)";
   const label=el("label",m.name+(m.fixed?" · Fix":"")),select=el("select");select.style.cssText=mode.style.cssText;
   select.setAttribute("aria-label","Teilnahme "+m.name+" "+m.tag);
   for(const [v,t] of [["unknown","Offen"],["yes","Zusage"],["no","Absage"]]){const o=el("option",t);o.value=v;select.append(o)}
   select.value=answers.get(m.id)||"unknown";select.disabled=busy;
   select.addEventListener("change",()=>{if(select.value==="unknown")answers.delete(m.id);else answers.set(m.id,select.value);summarize();invalidateDraft()});
   row.append(label,select);answersHost.append(row);
  }
  if(!answersHost.childElementCount)answersHost.append(el("p","Keine Spieler gefunden."));
  summarize();
 }
 function setCandidates(list){
  const next=Array.isArray(list)?list:[],sig=JSON.stringify(next);
  if(sig===candidateSignature)return;
  const previous=new Map(candidates.map(m=>[m.id,m.tag]));
  for(const id of answers.keys())if(!next.some(m=>m.id===id&&m.tag===previous.get(id)))answers.delete(id);
  candidates=next;candidateSignature=sig;renderAnswers();
 }
 search.addEventListener("input",renderAnswers);
 format.addEventListener("change",invalidateDraft);days.addEventListener("change",invalidateDraft);

 const clock=()=>Date.now();
 function clear(message=""){status.removeAttribute("title");status.classList.remove("strategic-notice","is-warning","is-positive");if(expiryTimer!==null){clearTimeout(expiryTimer);expiryTimer=null}results.replaceChildren();rows.replaceChildren();details.hidden=true;stored=null;status.textContent=message;if(isRosterWorkspace()&&rosterStep==="result")rosterStep="config";syncRosterStep()}
 function armExpiry(){
  if(!stored)return;
  expiryTimer=setTimeout(()=>{expiryTimer=null;sync()},Math.max(0,stored.expiresAt-clock()));
 }
 function sync(){
  const c=getContext(),next=c?.key??null,nextToken=c?.token??null;
  if(next!==scope){sequence++;busy=false;settingsPending=null;settingsStatus.hidden=true;settingsStatus.textContent="";scope=next;token=nextToken;root.open=false;details.open=false;mode.value="balanced";rosterStep="config";
   answers.clear();candidates=[];candidateSignature="";answersHost.replaceChildren();counts.textContent="";search.value="";participation.open=false;
   if(c){format.value=String(c.slots);days.value=String(c.days)}clear()}
  else if(nextToken!==token||!c?.ready&&(busy||stored)){sequence++;busy=false;token=nextToken;clear("Planstand geändert oder nicht verfügbar. Bitte neu berechnen.")}
  if(stored&&stored.expiresAt<=clock())clear("Die Vorschau ist nicht mehr aktuell. Bitte neu berechnen.");
  root.hidden=!c;syncMemberWorkspace();if(!c)return;
  summary.textContent=c.phase==="roster"?"CWL-Kaderempfehlungen · Beta":"Planungsmodus · "+({balanced:"Ausgewogen",performance:"Leistung",development:"Förderung"}[c.sharedMode]||"Beta")+(c.automatic?" · Auto":"");
  draftFields.hidden=c.phase!=="roster";draftFields.style.display=c.phase==="roster"?"grid":"none";setCandidates(c.phase==="roster"?c.candidates:[]);
  format.disabled=days.disabled=search.disabled=!c.ready||busy;
  for(const select of answersHost.querySelectorAll("select"))select.disabled=!c.ready||busy;
  subtitle.textContent=c.phase==="roster"?(c.sharedParticipation?"Kaderempfehlung aus euren gemeinsamen Mitgliedervorgaben. Anmeldung in Clash noch nicht bestätigt.":"Kaderentwurf für die nächste CWL · Anmeldung und Teilnahme nicht bestätigt."):"Automatik und Modus · Beta";
  if(c.sharedMode){mode.value=settingsPending?.value??c.sharedMode;modeNote.textContent=c.modeDraft?"Dein Vorschlag · noch nicht gemeinsam gespeichert.":c.canSetMode?"Gemeinsame Clan-Einstellung · gilt bis zur nächsten Änderung.":"Gemeinsamer Modus · aktuell nicht bearbeitbar."}else modeNote.textContent="";
  autoStatus.hidden=!c.sharedMode;autoStatus.dataset.active=String(c.automatic===true);autoStatus.textContent=c.modeDraft?"Änderung vorgeschlagen · noch nicht gemeinsam freigegeben":c.automatic?"Automatik aktiv · Berechnung auf dem Server. Der Status oben zeigt, welcher Plan tatsächlich gilt.":"Automatische Planung aus · Standardplan; strategische Vorschau optional.";
  autoButton.hidden=!c.sharedMode;autoButton.setAttribute("role","switch");autoButton.setAttribute("aria-checked",String(c.automatic===true));autoButton.textContent="Automatische Planung "+(c.automatic?"an":"aus");autoButton.title=c.automatic?"Aufstellung wird serverseitig berechnet. Mitgliedervorgaben bleiben erhalten.":"Nach Freigabe der Mitgliedervorgaben berechnet der Server die Aufstellung beim nächsten Abruf.";autoButton.disabled=!settingsReady(c)||busy||!!settingsPending;
  button.textContent=busy?"Wird verarbeitet …":stored?(c.phase==="daily"&&c.automatic?"Berechnungsdetails aktualisieren":"Vorschau neu berechnen"):(c.phase==="daily"&&c.automatic?"Berechnungsdetails prüfen":"Vorschau berechnen");
  button.disabled=!c.ready||busy||!!settingsPending;mode.disabled=busy||!!settingsPending||(c.sharedMode?!settingsReady(c):!c.ready);root.setAttribute("aria-busy",String(busy||!!settingsPending));
  if(c.ready&&status.textContent==="Vorschau derzeit nicht verfügbar. Bitte Planstand prüfen.")status.textContent="";
  if(c.stale){autoStatus.dataset.active="false";autoStatus.textContent=settingsReady(c)?"CWL-Daten werden erneut geprüft. Die Einstellungen sind verfügbar; die Vorschau wartet auf aktuelle Daten.":"CWL-Daten oder Zugriff werden erneut geprüft. Die Einstellungen bleiben sichtbar; Änderungen sind vorübergehend gesperrt.";}
  if(!c.ready&&!status.textContent)status.textContent="Vorschau derzeit nicht verfügbar. Bitte Planstand prüfen.";
  syncRosterStep();
 }
 function line(parent,a,b){const div=el("div");div.style.cssText="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere";div.append(el("span",a),el("strong",b));parent.append(div)}
 function notice(parent,kind,title,message){
  const block=el("div");block.className="strategic-notice is-"+kind;block.setAttribute("role","status");
  const heading=el("strong"),mark=el("span",kind==="warning"?"⚠":"✓");mark.className="strategic-notice-icon";mark.setAttribute("aria-hidden","true");
  heading.append(mark,el("span",title));block.append(heading,el("p",message));parent.append(block);return block;
 }
 function renderRoster(s){
  results.replaceChildren();rows.replaceChildren();details.hidden=true;
  const formatText="Annahme: "+s.format.slots+" gegen "+s.format.slots+" · "+s.format.days+" Kriegstage. Das tatsächliche Format steht noch nicht fest.";
  if(s.issues?.length){notice(results,"warning","Entwurf noch nicht möglich","Bitte die folgenden Vorgaben prüfen.");results.append(el("p",formatText));const list=el("ul");for(const issue of s.issues)list.append(el("li",issue));results.append(list,el("p","Dein bestehender Plan bleibt unverändert."));return}
  details.hidden=false;
  const choice=el("select"),overview=el("div");choice.setAttribute("aria-label","Kaderoption");choice.style.cssText=mode.style.cssText;
  const filter=el("select");filter.setAttribute("aria-label","Spieler filtern");filter.style.cssText=mode.style.cssText;
  for(const [v,t] of [["all","Alle Spieler"],["changes","Nur Änderungen"],["review","Prüfbedarf"]]){const o=el("option",t);o.value=v;filter.append(o)}
  for(const sc of s.scenarios){const o=el("option",sc.size+" Spieler"+(sc.excluded.length?" · prüfen":" · alle"));o.value=String(sc.size);choice.append(o)}
  choice.style.maxWidth="480px";filter.style.maxWidth="480px";
  const resultHeading=el("h3","Kadervergleich"),formatHint=el("p",formatText);
  formatHint.className="strategic-format-hint";
  overview.className="strategic-roster-metrics";
  const resultNotes=el("div");resultNotes.className="strategic-roster-notes";
  resultNotes.append(el("p",getContext()?.sharedParticipation?"Dabei, Fix und Tagesregeln stammen aus der gemeinsamen Mitgliederliste. Eine Kaderempfehlung meldet niemanden in Clash an.":"Die Empfehlungen sind keine Teilnahmeentscheidung. Setze Dabei, Fix und Tagesregeln weiterhin in der Mitgliederliste."));
  if(s.participation?.no)resultNotes.append(el("p",s.participation.no===1?"Eine Absage wurde nur für diesen Entwurf berücksichtigt.":s.participation.no+" Absagen wurden nur für diesen Entwurf berücksichtigt."));
  if(s.oldSeason)resultNotes.append(el("p","Der bisherige CWL-Plan bleibt unverändert. Tagesregeln und Einsatzziele der alten Saison gelten nicht für diesen Entwurf. Fix-Spieler und allgemeine Einstellungen bleiben berücksichtigt."));
  results.append(resultHeading,formatHint,choice,overview);
  // Keep the decision caveats; put the full explanation after the table in the
  // flat members workflow, not between the user and the results.
  if(!isRosterWorkspace())results.append(resultNotes);
  function selected(){
   const sc=s.scenarios.find(x=>String(x.size)===choice.value)||s.scenarios[0],m=sc.metrics;
   overview.replaceChildren();rows.replaceChildren();rows.append(filter);
   const metric=(label,value)=>{const box=el("div");box.className="strategic-roster-metric";box.append(el("small",label),el("strong",value));overview.append(box)};
   if(isRosterWorkspace()){
    metric("Einsätze je Spieler",m.minAppearances+"–"+m.maxAppearances);
    metric("Spieler mit 3+ Einsätzen",String(m.theoreticalMedalOpportunities));
    if(getContext()?.sharedParticipation){metric("Geplante Reserve",String(Math.max(0,sc.size-s.format.slots)));metric("Clash-Anmeldung","Offen");}else{
    metric("Bestätigte Reserve (mind.)",String(Math.max(0,m.minimumConfirmedReserve)));
    metric(m.minimumConfirmedReserve<0?"Zusagen fehlen (mind.)":"Teilnahme offen",String(m.minimumConfirmedReserve<0?-m.minimumConfirmedReserve:m.conditional||0));
    if(m.conditional&&m.minimumConfirmedReserve<0){const hint=el("small",m.conditional+" Spieler mit offener Teilnahme.");hint.className="strategic-roster-conditional";overview.append(hint)}
    }
   }else{
    line(overview,"Geplante Einsätze pro Spieler",m.minAppearances+"–"+m.maxAppearances);
    line(overview,"Spieler mit 3+ Einsätzen",String(m.theoreticalMedalOpportunities));
    line(overview,"Bestätigte Ersatzspieler je Tag (mind.)",String(Math.max(0,m.minimumConfirmedReserve)));
    if(m.minimumConfirmedReserve<0)line(overview,"Noch benötigte Zusagen (am knappsten Tag)",String(-m.minimumConfirmedReserve));
    if(m.conditional)overview.append(el("p",m.conditional+" Spieler mit offener Teilnahme."));
   }
   if(sc.excluded.length){const hint=el("p","Einzeln prüfen: "+sc.excluded.join(", ")+". Keine automatische Ausladung.");hint.className="strategic-roster-conditional";overview.append(hint)}
   const table=el("table");table.className="strategic-roster-comparison";table.setAttribute("aria-label","Geplante Einsätze vergleichen");table.style.cssText="width:100%;table-layout:fixed;border-collapse:collapse;font-size:inherit";
   const cols=el("colgroup");for(const w of ["58%","21%","21%"]){const col=el("col");col.style.width=w;cols.append(col)}table.append(cols);
   const head=el("thead"),hr=el("tr");for(const v of ["Spieler","Standard","Vorschau"]){const th=el("th",v);th.scope="col";th.style.cssText="text-align:left;overflow-wrap:normal;hyphens:auto;padding:6px 2px;font-size:.78rem";hr.append(th)}head.append(hr);table.append(head);
   const body=el("tbody");
   const shown=sc.rows.filter(x=>filter.value==="all"||filter.value==="changes"&&x.changed||filter.value==="review"&&x.review);
   for(const x of shown){const tr=el("tr"),th=el("th");tr.dataset.change=String(Boolean(x.changed));th.scope="row";th.style.cssText="text-align:left;overflow-wrap:anywhere;padding:8px 2px;font-weight:600;border-bottom:1px solid var(--line)";
    const small=el("small","RH"+x.townHall+" · "+(x.n?x.n+" gleich-RH-Angriffe":"Keine passenden Angriffe")+(x.previousRhN?" · "+x.previousRhN+" vor RH-Upgrade":"")+(x.missedKnown>0?" · "+x.missedKnown+" nachgewiesen verpasste AG":"")+(x.reason?" · "+x.reason:""));small.style.cssText="display:block;color:var(--muted);font-weight:400";th.append(small);
    if(x.suitability){const hint=el("small",x.suitability);hint.style.cssText="display:block;font-weight:600;margin-top:3px";th.append(hint)}
    if(typeof showMember==="function"){const jump=el("button",x.name);jump.type="button";jump.className="btn small strategic-roster-jump";jump.style.cssText="display:inline-flex;max-width:100%;white-space:normal;min-height:44px;margin-top:2px";jump.setAttribute("aria-label",x.name+" in Mitgliederliste anzeigen");jump.addEventListener("click",()=>{const c=getContext();if(stored===s&&c?.key===scope&&c?.token===token&&s.expiresAt>clock()){root.open=false;syncMemberWorkspace();showMember(x.id,c)}});th.prepend(jump)}else th.prepend(el("span",x.name));
    tr.append(th);
    for(const n of [x.standard,x.proposed]){const td=el("td",String(n??"–"));td.style.cssText="padding:8px 2px;border-bottom:1px solid var(--line);text-align:center;font-variant-numeric:tabular-nums";tr.append(td)}body.append(tr)}
   if(!shown.length){const tr=el("tr"),td=el("td","Keine Spieler für diese Auswahl.");td.colSpan=3;tr.append(td);body.append(tr)}
   table.append(body);rows.append(table);
   if(isRosterWorkspace())rows.append(resultNotes);
  }
  choice.addEventListener("change",selected);filter.addEventListener("change",()=>{selected();filter.focus({preventScroll:true})});selected();
 }
 function dailyChange(parent,change){
  const row=el("div");row.className="strategic-daily-change";
  const day=el("strong","Tag "+change.day),out=el("span","↓ Raus: "+(change.removed.join(", ")||"–")),incoming=el("span","↑ Rein: "+(change.added.join(", ")||"–"));
  out.className="strategic-change-out";incoming.className="strategic-change-in";row.append(day,out,incoming);parent.append(row);
 }
 function renderDecisionDetails(parent,s){
  const c=getContext(),published=c?.automatic?c.publishedDecision:null;
  const trace=published||s.rest?.decisionDetails;
  const section=el("section");section.className="strategic-decision-details";
  section.style.cssText="min-width:0;border:1px solid var(--line);border-radius:12px;padding:12px;margin:12px 0";
  section.append(el("h4","Warum diese Aufstellung?"));
  if(published)section.append(el("p","Rechenfaktoren der veröffentlichten Aufstellung · "+new Date(published.observedAt).toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"})));
  else if(c?.automatic)section.append(el("p","Für die veröffentlichte Aufstellung ist keine damalige Begründung gespeichert. Der folgende aktuelle Vergleich erklärt sie nicht rückwirkend."));
  else section.append(el("p","Rechenfaktoren der aktuellen Vorschau, noch nicht veröffentlicht."));
  const nameById=new Map((c?.decisionPlayerNames||[]).map(m=>[m.id,m.name]));
  const name=id=>nameById.get(id)||"Unbekannter Spieler";
  const repair=c?.automatic?c.publishedRepair:null;
  if(repair){
   section.append(el("h4","Aufstellung geschützt · Tag "+repair.day));
   section.append(el("p","Für diesen Vorbereitungstag werden nur notwendige Wechsel empfohlen. Die übrigen Kriegstage bleiben in der normalen Planung."));
   const event=repair.lastChange,e=event?.explanation;
   if(event&&e){
    const stamp=new Date(event.observedAt).toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"});
    section.append(el("small","Letzter Notfallwechsel · "+stamp));
    section.append(el("p",e.minimumSwaps===0?"Kein weiterer Wechsel notwendig.":e.minimumSwaps+" notwendige"+(e.minimumSwaps===1?"r Wechsel":" Wechsel")));
    if(e.minimumSwaps>0)dailyChange(section,{day:repair.day,added:event.added.map(name),removed:event.removed.map(name)});
    for(const x of e.requiredRemovals)line(section,name(x.id),x.reason==="out"?"RAUS-Vorgabe":"Nicht verfügbar");
    for(const x of e.requiredAdditions)line(section,name(x.id),x.reason==="fixed"?"FIX-Vorgabe":"MUSS-Vorgabe");
    if(e.otherNecessarySwaps>0)section.append(el("p",e.otherNecessarySwaps+" weitere notwendige Wechsel, damit alle Tagesregeln, Einsatzziele und die Mindestteilnahme eingehalten werden. Eine einzelne Ursache ist nicht eindeutig belegt."));
   }else section.append(el("p","Für den letzten Wechsel ist keine vollständige Begründung gespeichert."));
   section.append(el("small","Die Aufstellung im Spiel muss weiterhin manuell angepasst werden."));
  }
  if(!Array.isArray(trace?.days)||!trace.days.length){section.append(el("p","Keine geprüften zukünftigen Kriegstage mit Berechnungsdetails."));parent.append(section);return}
  const selector=el("select"),label=el("label","Kriegstag"),host=el("div");
  selector.id="strategicDecisionDay";label.htmlFor=selector.id;selector.className="name-input";selector.style.cssText=mode.style.cssText+";margin:6px 0";
  for(const d of trace.days){const o=el("option","Tag "+d.day+(d.opponent?.known?" · Gegner bekannt":" · vorläufig"));o.value=String(d.day);selector.append(o)}
  const first=trace.days.find(d=>d.previous?.added?.length||d.added?.length)||trace.days[0];selector.value=String(first.day);
  const number=x=>Number.isFinite(x)?x.toLocaleString("de-AT",{maximumFractionDigits:2}):"–";
  const formSources={matchup:"Passende Angriffe",prior_rh:"Allgemeine Form inkl. früherer RH-Stufe",peer_median:"Vergleichswert ähnlicher Spieler",neutral:"Neutraler Ersatzwert"};
  const rules={fixed:"FIX",must:"MUSS",out:"RAUS",exact:"Festes Einsatzziel",not_eligible:"Nicht verfügbar",auto:"Automatisch"};
  function selected(){
   const d=trace.days.find(x=>String(x.day)===selector.value);host.replaceChildren();if(!d)return;
   const o=d.opponent||{},n=Number.isInteger(o.n)&&o.n>=0?o.n:0;
   host.append(el("strong",o.known?"Gegnerdaten bei dieser Berechnung":"Gegner noch unbekannt"));
   if(o.known)host.append(el("p",n+" vergleichbare Angriffe · Ø "+number(o.average)+"★"+(n<12?" · geringe Datenbasis, keine sichere Stärkeeinschätzung.":" · Momentaufnahme, keine Siegprognose.")));
   else host.append(el("p","Kein bestätigter Gegner für diesen Tag. Die Planung ist vorläufig."));
   host.append(el("small","Gegnerfaktor: "+number(o.pressure)+" · Der Faktor gewichtet die Angriffsform, nicht eine verlässliche Vorhersage des Kriegsergebnisses."));
   const changes=(trace.ruleChanges?.changes||[]).filter(x=>x.field!=="dayRule"||x.day===d.day);
   if(changes.length||trace.ruleChanges?.mode){
    host.append(el("h4","Geänderte Vorgaben seit der vorherigen Veröffentlichung"));
    const value=v=>v===null?"Automatisch":typeof v==="boolean"?(v?"Ja":"Nein"):({auto:"AUTO",must:"MUSS",out:"RAUS",preferred:"Bevorzugt",balanced:"Ausgewogen",less:"Seltener",performance:"Leistung",development:"Förderung"})[v]||String(v);
    if(trace.ruleChanges.mode)line(host,"Planungsmodus",value(trace.ruleChanges.mode.before)+" → "+value(trace.ruleChanges.mode.after));
    for(const x of changes)line(host,name(x.id)+" · "+({fixed:"Fix",participating:"Dabei",targetDays:"Einsatzziel",rotationWeight:"Rotation",dayRule:"Tagesregel"})[x.field],value(x.before)+" → "+value(x.after));
   }
   if(d.previous&&(d.previous.added.length||d.previous.removed.length)){
    host.append(el("h4","Seit der vorherigen veröffentlichten Aufstellung"));
    dailyChange(host,{day:d.day,added:d.previous.added.map(name),removed:d.previous.removed.map(name)});
   }
   if(d.added.length||d.removed.length){
    host.append(el("h4",d.reference==="clash_preparation"?"Gegenüber der erfassten Clash-Aufstellung":"Gegenüber dem Ausgangsplan der Berechnung"));
    dailyChange(host,{day:d.day,added:d.added.map(name),removed:d.removed.map(name)});
   }
   const affected=new Set([...d.added,...d.removed,...(d.previous?.added||[]),...(d.previous?.removed||[])]);
   if(!affected.size){host.append(el("p","Keine belegte Abweichung für diesen Vergleich."));return}
   if(trace.fallback)host.append(el("p","Mindestteilnahme hat Vorrang: Standardaufstellung als Schutzlösung. Die folgenden Werte sind die geprüften Rechenfaktoren."));
   const compare=el("div");compare.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px;margin:10px 0";
   for(const p of (d.players||[]).filter(p=>affected.has(p.id))){
    const card=el("div");card.style.cssText="min-width:0;border:1px solid var(--line);border-radius:10px;padding:10px;overflow-wrap:anywhere";
    const included=d.selected.includes(p.id);
    card.append(el("strong",(included?"Rein / dabei · ":"Raus / nicht gesetzt · ")+name(p.id)),el("p","RH"+p.townHall+" · "+(rules[p.rule]||"–")+(p.targetDays!==null?" · Ziel "+p.targetDays+" Einsätze":"")));
    const old=p.previousPublished??p.before;
    line(card,p.previousPublished!==null?"Einsätze vorher → jetzt":"Einsätze Ausgangsplan → jetzt",old+" → "+p.after);
    line(card,"Davon bereits gestartet",String(p.played));
    line(card,"Angriffsform (Rechenindex)",number(p.form?.index)+(p.form?.n!==null&&p.form?.n!==undefined?" · "+p.form.n+" AG":""));
    if(p.form)card.append(el("small",(formSources[p.form.source]||"Keine belegte Form")+" · Vergleich RH"+p.form.referenceRh));
    if(p.reliability?.verifiedSlots>0)line(card,"Verpasste belegte Angriffe",p.reliability.missed+" / "+p.reliability.verifiedSlots);
    line(card,"Sterne bisher",p.medalStars===null?"Nicht vollständig belegt":p.medalStars+" / 8★");
    if(p.openAttacks)line(card,"Offene Angriffe",String(p.openAttacks));
    for(const a of p.currentCwlAttacks||[])line(card,"CWL Tag "+a.day+" · RH"+a.attackerTh+" gegen RH"+a.defenderTh,a.stars+"★"+(Number.isFinite(a.destruction)?" · "+a.destruction+" %":""));
    if(p.rule==="fixed"||p.rule==="must"||p.rule==="out"||p.rule==="not_eligible")card.append(el("small","Harte Vorgabe – keine freie Tagesauswahl."));
    else line(card,"Tageskosten (kleiner ist günstiger)",number(p.dayCost));
    compare.append(card);
   }
   host.append(compare,el("small","Die Einsätze werden gemeinsam über alle Kriegstage optimiert. Die Tageskosten sind nur ein Teil der Entscheidung; ein einzelner Angriff oder ein direkter Tausch ist damit nicht automatisch als alleinige Ursache bewiesen."));
  }
  selector.addEventListener("change",selected);section.append(label,selector,host);selected();parent.append(section);
 }
 function dailyPlayerDetails(s){
  const nav=el("div"),medalPane=el("section"),targetPane=el("section");nav.className="strategic-detail-nav";nav.setAttribute("role","group");nav.setAttribute("aria-label","Berechnungsdetails");
  const medals=el("button","8-Sterne-Ziele"),targets=el("button","Angriffsziele");
  for(const b of [medals,targets]){b.type="button";b.className="btn small";nav.append(b)}
  const show=target=>{medalPane.hidden=target;targetPane.hidden=!target;medals.setAttribute("aria-pressed",String(!target));targets.setAttribute("aria-pressed",String(target))};
  medals.addEventListener("click",()=>show(false));targets.addEventListener("click",()=>show(true));show(false);
  const grid=el("div");grid.className="strategic-medal-grid";
  medalPane.append(el("p","Belegte Sterne · bestätigte Vorbereitungseinsätze, sofern vorhanden."),grid);
  for(const m of s.display.medals){const row=el("div");row.className="strategic-medal-row";
   const name=el("span",m.name);name.className="strategic-medal-name";
   const score=el("strong",m.stars);score.className="strategic-medal-score";row.append(name,score);
   if(m.detail!=="0 bestätigte Vorbereitungseinsätze"){const note=el("small",m.detail.replace(/^0 bestätigte Vorbereitungseinsätze · /,""));row.append(note)}
   grid.append(row);
  }
  if(!s.targets.length)targetPane.append(el("p","Noch keine Zielvorschläge verfügbar."));
  for(const t of s.targets){line(targetPane,"Tag "+t.day,t.ok?t.swaps.length+" Zieltausch-Vorschläge":"Keine Zielvorschau");for(const sw of t.swaps)line(targetPane,"Angreifer "+sw.from+" → Ziel "+sw.to,sw.n+" passende Angriffe")}
  rows.append(nav,medalPane,targetPane);
 }
 function renderDaily(s){
  results.replaceChildren();rows.replaceChildren();details.hidden=false;const v=s.display;
  const overview=el("div");overview.className="strategic-daily-overview";overview.append(el("p",v.tableStatus),el("small",v.dataStatus));
  results.append(el("h3","Tagesstrategie"),overview);
  renderDecisionDetails(results,s);
  for(const w of s.liveTargets||[]){
   const section=el("section");section.className="strategic-live-targets";
   section.append(el("h4","Tag "+w.day+" · Offene Angriffe"),el("p",w.openAttacks+" offen · "+w.untripledBases+" Basen unter 3★"));
   if(!w.openAttacks)notice(section,"positive","Alle Angriffe erfasst","Für diesen Krieg ist kein Angriff mehr offen.");
   else{
    section.append(el("p","Unverbindliche Zielvorschläge. Bitte im Spiel absprechen; Basislayout und eigene Strategie können wichtiger sein."));
    for(const a of w.suggestions)line(section,a.name+" · #"+a.attackerPosition,
     a.targetPosition===null?"Kein klares Ziel": "Ziel #"+a.targetPosition+" · RH"+a.targetTh+" · bisher "+a.currentStars+"★"+(a.evidenceN?" · "+a.evidenceN+" passende AG":" · grobe RH-Einschätzung"));
   }
   results.append(section);
  }
  if(s.groupStrength?.length){const g=el("details"),summary=el("summary","Stärkeeinschätzung der CWL-Gruppe");summary.style.cssText="min-height:44px;padding:10px 0";g.append(summary,el("p","Registrierte Kader (stärkste Rathausstufen nach Kriegsgröße) und beobachtete gleich-RH-Angriffe. Keine bestätigte Tagesaufstellung oder Siegprognose."));for(const x of s.groupStrength)line(g,(x.rank??"–")+". "+x.name+(x.own?" · Eigener Clan":""),x.meanTopRh===null?"Kader unbekannt":"Ø RH "+x.meanTopRh.toFixed(1)+" · "+x.attack.n+" AG");results.append(g)}
  if(s.rest?.ok){results.append(el("h4","Vorschlag für alle verbleibenden Tage"));if(s.rest.provisionalDays.length)results.append(el("p","Tag "+s.rest.provisionalDays.join(", ")+": Paarung noch unbekannt – vorläufig geplant."));for(const w of s.rest.warnings)notice(results,"warning","Einsatzvorgabe prüfen",w.name+" · Tag "+w.day+": "+w.alternative+" hat eine höhere vergleichbare Angriffsleistung. Fix/MUSS bleibt erhalten.");for(const d of s.rest.changes)dailyChange(results,d);if(!s.rest.changes.length)results.append(el("p","Keine Änderung gegenüber dem bisherigen Gesamtplan."));
   const c=getContext();
   if(c?.canPublish&&typeof publish==="function"){
    const apply=el("button",c.role==="vice"&&c.modeDraft?"In Entwurf übernehmen":"Aufstellung übernehmen");apply.type="button";apply.className="btn";apply.style.cssText="min-height:44px;margin:10px 0";apply.id="strategicPublish";
    apply.addEventListener("click",async()=>{if(stored!==s||busy||s.expiresAt<=clock())return;
     busy=true;apply.disabled=true;button.disabled=mode.disabled=true;
     try{if(await publish(s,c)){clear("Strategische Aufstellung übernommen. Prüfe den gemeinsamen Plan.")}}
     catch{if(getContext()?.key===c.key)clear("Aufstellung konnte nicht übernommen werden. Bitte neu berechnen und Cloud-Stand prüfen.")}
     finally{busy=false;sync();if(apply.isConnected)apply.disabled=false}
    });results.append(apply,el("p","Die Aufstellung wird in den normalen Plan übernommen. Änderungen im Spiel erfolgen weiterhin manuell."));
   }
  }
  if(v.recommendation){results.append(el("strong","Moduswechsel prüfen"),el("p",v.recommendation.reason),el("small","Separater Vergleich für bestätigte Vorbereitungstage – keine Änderung des Gesamtplans."));for(const c of v.recommendation.changes)dailyChange(results,c);results.append(el("p",v.recommendation.medals))}
  if(!s.rest?.ok){
  if(!s.changes.length){if(s.editableDays.length)notice(results,"positive","Keine Wechsel empfohlen","Für die geprüften Tage ist im gewählten Modus keine Änderung vorgeschlagen.");else results.append(el("p","Kein bestätigter, bearbeitbarer Vorbereitungstag."))}
  for(const c of s.changes)dailyChange(results,c);
  }
  dailyPlayerDetails(s);
 }
 async function run(){
  sync();const c=getContext();if(!c?.ready||busy||root.hidden)return;
  const ticket=++sequence,expectedMode=mode.value;busy=true;clear("Vorschau wird berechnet …");button.disabled=true;mode.disabled=true;root.setAttribute("aria-busy","true");
  // Already published evidence needs no fresh history or solver round-trip.
  if(c.phase==="daily"&&c.automatic&&(c.publishedDecision||c.publishedRepair))renderDecisionDetails(results,{});
  try{
   const draft=c.phase==="roster"?{slots:Number(format.value),days:Number(days.value),answers:c.sharedParticipation?[]:candidates.filter(m=>answers.has(m.id)).map(m=>({id:m.id,tag:m.tag,intent:answers.get(m.id)}))}:null;
   sync();
   const report=message=>{
    const current=getContext();
    if(ticket!==sequence||current?.key!==c.key||current?.token!==c.token||!current.ready)return;
    status.textContent=message;
    syncRosterStep();
   };
   const result=await load(expectedMode,c,draft,report,true),latest=getContext();
   if(ticket!==sequence||latest?.key!==c.key||latest?.token!==c.token||!latest.ready)return;
   if(!result||result.canApply!==false||result.mode!==expectedMode||result.kind!==c.phase||!Number.isFinite(result.expiresAt)||result.expiresAt<=clock())throw Error("invalid_result");
   stored=result;status.textContent=result.historyNote+" · Beta: Empfehlungen manuell prüfen. Dein Plan bleibt unverändert.";
   const t=result.previewTiming;
   if(t&&Number.isFinite(t.totalMs)){
    status.textContent+=" · Berechnet in "+(t.totalMs/1000).toLocaleString("de-AT",{maximumFractionDigits:1})+" s";
    status.title=[["Zugriff",t.membershipMs],["Berechtigung",t.capabilityMs],["Modul",t.moduleMs],["Spielerhistorie",t.historyMs],["CWL-Daten",t.projectionMs],["Zugriff erneut",t.recheckMembershipMs],["Berechtigung erneut",t.recheckCapabilityMs],["Berechnungsmodul",t.solverMs]].filter(([,v])=>Number.isFinite(v)).map(([k,v])=>k+": "+(v/1000).toLocaleString("de-AT",{maximumFractionDigits:2})+" s").join(" · ")+" · Parallele Schritte überlappen.";
   }else status.removeAttribute("title");
   if(result.kind==="roster"){renderRoster(result);if(isRosterWorkspace())selectRosterStep("result",root.open)}else renderDaily(result);
   armExpiry();
  }catch(error){if(ticket===sequence){
    const reason={strategic_context_changed:"Plan wurde während der Prüfung aktualisiert.",strategic_access:"Zugriff oder Clan-Verknüpfung konnte nicht bestätigt werden.",strategic_live_unavailable:"Aktuelle CWL-Daten konnten nicht bestätigt werden.",pilot_live_unavailable:"CWL-Format oder registrierter Kader konnte nicht bestätigt werden.",pilot_live_scope:"CWL-Datenstand abgelaufen oder unpassend.",pilot_plan_conflict:"Planungsregeln oder aktuelle Aufstellung verhindern eine sichere Empfehlung.",strategic_history_unavailable:"Spielerhistorie derzeit nicht vollständig verfügbar.",pilot_history_unavailable:"Spielerhistorie derzeit nicht verfügbar.",strategic_preview_worker_unavailable:"Berechnungsmodul konnte nicht gestartet werden. Bitte App neu laden und erneut versuchen.",strategic_preview_timeout:"Die Berechnung hat das Zeitlimit erreicht. Bitte erneut versuchen."}[error?.message]||"Berechnungsdetails derzeit nicht verfügbar.";
    clear(reason+" Dein Plan bleibt unverändert.");
    const latest=getContext();
    if(latest?.key===c.key&&latest.token===c.token&&latest.ready&&latest.phase==="daily"&&latest.automatic&&(latest.publishedDecision||latest.publishedRepair))renderDecisionDetails(results,{});
   }}
  finally{if(ticket===sequence){busy=false;sync()}}
 }
 // The configuration write has its own lifecycle, independent of previews.
 async function changeSettings(c,value,enable){
  if(!settingsReady(c)||busy||settingsPending||typeof setMode!=="function"){sync();return}
  const request={key:c.key,value,enable};settingsPending=request;
  sequence++;clear("Einstellung geändert. Berechnungsdetails bei Bedarf neu prüfen.");
  settingsStatus.hidden=false;settingsStatus.textContent="Einstellung wird gespeichert …";sync();
  try{
   await setMode(value,c,enable);
   if(settingsPending!==request||getContext()?.key!==request.key)return;
   settingsStatus.textContent=getContext()?.modeDraft?"Im Entwurf geändert · Vorschlag noch einreichen.":"Einstellung gespeichert.";
  }catch{
   if(settingsPending===request&&getContext()?.key===request.key)
    settingsStatus.textContent="Einstellung nicht bestätigt. Bitte Cloud-Stand prüfen.";
  }finally{if(settingsPending===request){settingsPending=null;sync()}}
 }
 autoButton.addEventListener("click",()=>{const c=getContext();void changeSettings(c,c?.sharedMode,!c?.automatic)});
 button.addEventListener("click",run);mode.addEventListener("change",()=>{
  const c=getContext(),value=mode.value;
  if(!c?.sharedMode){sequence++;busy=false;clear("Gewählten Modus neu berechnen.");sync();return}
  void changeSettings(c,value,c.automatic===true);
 });sync();return {sync,relocate(nextAnchor){if(nextAnchor&&root.previousElementSibling!==nextAnchor){nextAnchor.insertAdjacentElement("afterend",root);syncMemberWorkspace()}}};
}
