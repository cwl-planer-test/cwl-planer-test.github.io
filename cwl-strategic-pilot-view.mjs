// One entry in existing Plan. No storage, network, profile mutation or apply.
import {createStrategicController} from "./cwl-strategic-pilot-controller.mjs?v=1.74.0";
import {ANSWER_OPTIONS,FILTER_OPTIONS,decisionModel,dailyModel,rosterModel,rosterScenario} from "./cwl-strategic-pilot-model.mjs?v=1.74.0";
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
 // State, timers and the write/load paths live in the controller (shared with the shell); this file only draws its snapshot.
 const ctl=createStrategicController({getContext,load,setMode,publish,showMember,isOpen:()=>root.open});
 let seenEpoch=-1,seenFocus=0,shown=undefined,shownInterim=false,shownCtx=null,answersKey=null;
 const setText=(node,text)=>{if(node.textContent!==text)node.textContent=text};
 function isRosterWorkspace(){return root.dataset.workspace==="roster"}
 function applySteps(s){
  const st=s.steps;
  stepbar.hidden=!st.active;countPreview.hidden=!st.active;feedback.hidden=!st.active;
  back.hidden=st.backHidden;
  stepButtons.get("participation").hidden=st.participationHidden;
  stepButtons.get("config").textContent=st.configLabel;stepButtons.get("result").textContent=st.resultLabel;
  sharedLink.hidden=st.sharedLinkHidden;
  if(st.active){
   if(participation.parentElement!==participationPane)participationPane.append(participation);
   participation.open=true;details.open=true;
   inner.dataset.step=st.current;
   controls.hidden=st.controlsHidden;
   participationPane.hidden=st.participationPaneHidden;
   resultPane.hidden=st.resultPaneHidden;
   stepButtons.get("result").disabled=st.resultDisabled;
   for(const [key,b] of stepButtons)b.setAttribute("aria-pressed",String(key===st.current));
   setText(countPreview,st.countPreview);setText(feedback,st.feedback);
  }else{
   if(participation.parentElement!==draftFields){draftFields.append(participation);participation.open=false;details.open=false}
   delete inner.dataset.step;controls.hidden=false;participationPane.hidden=true;resultPane.hidden=false;
   setText(countPreview,s.draft.countsText);
  }
  if(s.focus.seq!==seenFocus){
   seenFocus=s.focus.seq;
   if(s.focus.step&&root.open){stepButtons.get(s.focus.step)?.focus({preventScroll:true});stepbar.scrollIntoView({block:"start",behavior:"auto"})}
  }
 }
 // Native disclosure acts as a separate roster workspace (members page). No additional persistence or solver state.
 function detectWorkspace(c){
  const panel=doc.getElementById("membersOverviewPanel"),nav=doc.getElementById("membersWorkspaceNav");
  const listTab=doc.getElementById("membersOverviewTab"),rosterTab=doc.getElementById("membersRosterTab");
  const inMembers=root.closest(".view")?.id==="view-members"&&!root.hidden&&c?.phase==="roster";
  const flat=!root.hidden&&root.closest("#view-plan")?.dataset.livePlanScope&&c?.phase==="daily";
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
  ctl.setWorkspace(root.dataset.workspace,{silent:true});
  if(inMembers)summary.setAttribute("aria-controls","membersOverviewPanel");
  else summary.removeAttribute("aria-controls");
 }
 function refresh(c=getContext()){
  root.hidden=!c;detectWorkspace(c);
  apply(ctl.snapshot(c));
 }
 ctl.subscribe(c=>refresh(c));
 root.addEventListener("toggle",()=>refresh());
 const setWorkspace=open=>{if(root.hidden||root.closest(".view")?.id!=="view-members"||getContext()?.phase!=="roster")return;root.open=open;refresh()};
 doc.getElementById("membersOverviewTab")?.addEventListener("click",()=>setWorkspace(false));
 doc.getElementById("membersRosterTab")?.addEventListener("click",()=>setWorkspace(true));
 sharedLink.addEventListener("click",()=>{setWorkspace(false);doc.getElementById("membersOverviewTab")?.focus({preventScroll:true});doc.getElementById("membersOverviewTab")?.scrollIntoView?.({block:"start",behavior:"auto"})});
 back.addEventListener("click",()=>{
  setWorkspace(false);
  const tab=doc.getElementById("membersOverviewTab");
  tab?.focus({preventScroll:true});tab?.scrollIntoView?.({block:"start",behavior:"auto"});
 });
 for(const [stepKey,b] of stepButtons)b.addEventListener("click",()=>ctl.selectStep(stepKey,true));
 function renderAnswers(s){
  const list=s.draft.candidates,key=JSON.stringify(list.map(m=>[m.id,m.label,m.tag]));
  if(key!==answersKey){
   answersKey=key;answersHost.replaceChildren();
   for(const m of list){
    const row=el("div");row.style.cssText="display:grid;grid-template-columns:minmax(0,1fr) minmax(100px,38%);gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)";
    const label=el("label",m.label),select=el("select");select.style.cssText=mode.style.cssText;select._id=m.id;
    select.setAttribute("aria-label","Teilnahme "+m.name+" "+m.tag);
    for(const [v,t] of ANSWER_OPTIONS){const o=el("option",t);o.value=v;select.append(o)}
    select.addEventListener("change",()=>ctl.setAnswer(m.id,select.value));
    row.append(label,select);answersHost.append(row);
   }
   if(!answersHost.childElementCount)answersHost.append(el("p",s.draft.empty));
  }
  for(const select of answersHost.querySelectorAll("select")){
   const m=list.find(x=>x.id===select._id);
   if(m&&select.value!==m.answer)select.value=m.answer;
   select.disabled=s.draft.disabled;
  }
 }
 function apply(s){
  if(s.epoch!==seenEpoch){seenEpoch=s.epoch;root.open=false;details.open=false;participation.open=false;answersKey=null;answersHost.replaceChildren();search.value=""}
  if(s.hidden){applySteps(s);for(const node of [status,feedback,counts,countPreview])setText(node,"");status.removeAttribute("title");return}
  setText(summary,s.summary);
  draftFields.hidden=!s.draft.visible;draftFields.style.display=s.draft.visible?"grid":"none";
  renderAnswers(s);setText(counts,s.draft.countsText);
  if(format.value!==s.draft.format)format.value=s.draft.format;
  if(days.value!==s.draft.days)days.value=s.draft.days;
  if(search.value!==s.draft.search)search.value=s.draft.search;
  format.disabled=days.disabled=search.disabled=s.draft.disabled;
  setText(subtitle,s.subtitle);
  if(mode.value!==s.mode.value)mode.value=s.mode.value;
  setText(modeNote,s.mode.note);
  autoStatus.hidden=s.auto.hidden;autoStatus.dataset.active=String(s.auto.active);setText(autoStatus,s.auto.status);
  autoButton.hidden=s.auto.hidden;autoButton.setAttribute("role","switch");autoButton.setAttribute("aria-checked",String(s.auto.checked));setText(autoButton,s.auto.label);autoButton.title=s.auto.title;autoButton.disabled=s.auto.disabled;
  setText(button,s.button.text);button.disabled=s.button.disabled;mode.disabled=s.mode.disabled;root.setAttribute("aria-busy",String(s.ariaBusy));
  settingsStatus.hidden=s.settingsStatus.hidden;setText(settingsStatus,s.settingsStatus.text);
  setText(status,s.status.text);if(s.status.title)status.title=s.status.title;else status.removeAttribute("title");
  applyResult(s);
  const pb=results.querySelector("#strategicPublish");if(pb)pb.disabled=s.busy;
  applySteps(s);
 }
 function line(parent,a,b){const div=el("div");div.style.cssText="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere";div.append(el("span",a),el("strong",b));parent.append(div)}
 function notice(parent,kind,title,message){
  const block=el("div");block.className="strategic-notice is-"+kind;block.setAttribute("role","status");
  const heading=el("strong"),mark=el("span",kind==="warning"?"⚠":"✓");mark.className="strategic-notice-icon";mark.setAttribute("aria-hidden","true");
  heading.append(mark,el("span",title));block.append(heading,el("p",message));parent.append(block);return block;
 }
 function dailyChange(parent,change){
  const row=el("div");row.className="strategic-daily-change";
  const day=el("strong","Tag "+change.day),out=el("span","↓ Raus: "+(change.removed.join(", ")||"–")),incoming=el("span","↑ Rein: "+(change.added.join(", ")||"–"));
  out.className="strategic-change-out";incoming.className="strategic-change-in";row.append(day,out,incoming);parent.append(row);
 }
 function renderBlocks(parent,blocks){
  for(const b of blocks){
   if(b.t==="h3"||b.t==="h4"||b.t==="p"||b.t==="small"||b.t==="strong")parent.append(el(b.t,b.text));
   else if(b.t==="line")line(parent,b.a,b.b);
   else if(b.t==="change")dailyChange(parent,b);
   else if(b.t==="notice")notice(parent,b.kind,b.title,b.text);
   else if(b.t==="overview"){const o=el("div");o.className="strategic-daily-overview";o.append(el("p",b.status),el("small",b.data));parent.append(o)}
   else if(b.t==="decision")renderDecision(parent,b.model);
   else if(b.t==="section"){const sec=el("section");sec.className=b.cls;renderBlocks(sec,b.blocks);parent.append(sec)}
   else if(b.t==="details"){const g=el("details"),sm=el("summary",b.summary);sm.style.cssText="min-height:44px;padding:10px 0";g.append(sm);renderBlocks(g,b.blocks);parent.append(g)}
   else if(b.t==="cards"){
    const compare=el("div");compare.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px;margin:10px 0";
    for(const blocks of b.cards){const card=el("div");card.style.cssText="min-width:0;border:1px solid var(--line);border-radius:10px;padding:10px;overflow-wrap:anywhere";renderBlocks(card,blocks);compare.append(card)}
    parent.append(compare);
   }else if(b.t==="publish"&&ctl.canPublish){
    const apply=el("button",b.label);apply.type="button";apply.className="btn";apply.style.cssText="min-height:44px;margin:10px 0";apply.id="strategicPublish";
    apply.addEventListener("click",()=>{void ctl.publishResult()});
    parent.append(apply,el("p",b.note));
   }
  }
 }
 function renderDecision(parent,m){
  const section=el("section");section.className="strategic-decision-details";
  section.style.cssText="min-width:0;border:1px solid var(--line);border-radius:12px;padding:12px;margin:12px 0";
  section.append(el("h4",m.title),el("p",m.intro));
  renderBlocks(section,m.repair);
  if(m.empty){section.append(el("p",m.empty));parent.append(section);return}
  const selector=el("select"),label=el("label",m.dayLabel),host=el("div");
  selector.id="strategicDecisionDay";label.htmlFor=selector.id;selector.className="name-input";selector.style.cssText=mode.style.cssText+";margin:6px 0";
  for(const d of m.days){const o=el("option",d.label);o.value=d.value;selector.append(o)}
  selector.value=m.defaultDay;
  const selected=()=>{host.replaceChildren();renderBlocks(host,m.blocksFor(selector.value))};
  selector.addEventListener("change",selected);section.append(label,selector,host);selected();parent.append(section);
 }
 function renderRoster(s){
  results.replaceChildren();rows.replaceChildren();details.hidden=true;
  const shared=Boolean(getContext()?.sharedParticipation),m=rosterModel(s,{shared});
  if(m.kind==="issues"){notice(results,"warning",m.title,m.message);results.append(el("p",m.formatText));const list=el("ul");for(const issue of m.issues)list.append(el("li",issue));results.append(list,el("p",m.after));return}
  details.hidden=false;
  const choice=el("select"),overview=el("div");choice.setAttribute("aria-label","Kaderoption");choice.style.cssText=mode.style.cssText;
  const filter=el("select");filter.setAttribute("aria-label","Spieler filtern");filter.style.cssText=mode.style.cssText;
  for(const [v,t] of FILTER_OPTIONS){const o=el("option",t);o.value=v;filter.append(o)}
  for(const sc of m.scenarios){const o=el("option",sc.label);o.value=sc.value;choice.append(o)}
  choice.style.maxWidth="480px";filter.style.maxWidth="480px";
  const resultHeading=el("h3",m.heading),formatHint=el("p",m.formatText);
  formatHint.className="strategic-format-hint";
  overview.className="strategic-roster-metrics";
  const resultNotes=el("div");resultNotes.className="strategic-roster-notes";
  for(const n of m.notes)resultNotes.append(el("p",n));
  results.append(resultHeading,formatHint,choice,overview);
  // Keep the decision caveats; put the full explanation after the table in the flat members workflow, not between the user and the results.
  if(!isRosterWorkspace())results.append(resultNotes);
  function selected(){
   const v=rosterScenario(s,{size:choice.value,filter:filter.value,shared:Boolean(getContext()?.sharedParticipation),workspace:isRosterWorkspace()});
   overview.replaceChildren();rows.replaceChildren();rows.append(filter);
   for(const b of v.overview){
    if(b.t==="metric"){const box=el("div");box.className="strategic-roster-metric";box.append(el("small",b.label),el("strong",b.value));overview.append(box)}
    else if(b.t==="hint"){const hint=el("small",b.text);hint.className="strategic-roster-conditional";overview.append(hint)}
    else if(b.t==="conditional"){const hint=el("p",b.text);hint.className="strategic-roster-conditional";overview.append(hint)}
    else if(b.t==="line")line(overview,b.a,b.b);
    else overview.append(el("p",b.text));
   }
   const table=el("table");table.className="strategic-roster-comparison";table.setAttribute("aria-label",v.tableLabel);table.style.cssText="width:100%;table-layout:fixed;border-collapse:collapse;font-size:inherit";
   const cols=el("colgroup");for(const w of ["58%","21%","21%"]){const col=el("col");col.style.width=w;cols.append(col)}table.append(cols);
   const head=el("thead"),hr=el("tr");for(const t of v.columns){const th=el("th",t);th.scope="col";th.style.cssText="text-align:left;overflow-wrap:normal;hyphens:auto;padding:6px 2px;font-size:.78rem";hr.append(th)}head.append(hr);table.append(head);
   const body=el("tbody");
   for(const x of v.rows){const tr=el("tr"),th=el("th");tr.dataset.change=String(x.changed);th.scope="row";th.style.cssText="text-align:left;overflow-wrap:anywhere;padding:8px 2px;font-weight:600;border-bottom:1px solid var(--line)";
    const small=el("small",x.sub);small.style.cssText="display:block;color:var(--muted);font-weight:400";th.append(small);
    if(x.suitability){const hint=el("small",x.suitability);hint.style.cssText="display:block;font-weight:600;margin-top:3px";th.append(hint)}
    if(ctl.canJump){const jump=el("button",x.name);jump.type="button";jump.className="btn small strategic-roster-jump";jump.style.cssText="display:inline-flex;max-width:100%;white-space:normal;min-height:44px;margin-top:2px";jump.setAttribute("aria-label",x.name+" in Mitgliederliste anzeigen");jump.addEventListener("click",()=>{ctl.jump(x.id,()=>{root.open=false;refresh()})});th.prepend(jump)}else th.prepend(el("span",x.name));
    tr.append(th);
    for(const n of [x.standard,x.proposed]){const td=el("td",n);td.style.cssText="padding:8px 2px;border-bottom:1px solid var(--line);text-align:center;font-variant-numeric:tabular-nums";tr.append(td)}body.append(tr)}
   if(!v.rows.length){const tr=el("tr"),td=el("td",v.empty);td.colSpan=3;tr.append(td);body.append(tr)}
   table.append(body);rows.append(table);
   if(isRosterWorkspace())rows.append(resultNotes);
  }
  choice.addEventListener("change",selected);filter.addEventListener("change",()=>{selected();filter.focus({preventScroll:true})});selected();
 }
 function dailyPlayerDetails(p){
  const nav=el("div"),medalPane=el("section"),targetPane=el("section");nav.className="strategic-detail-nav";nav.setAttribute("role","group");nav.setAttribute("aria-label","Berechnungsdetails");
  const medals=el("button","8-Sterne-Ziele"),targets=el("button","Angriffsziele");
  for(const b of [medals,targets]){b.type="button";b.className="btn small";nav.append(b)}
  const show=target=>{medalPane.hidden=target;targetPane.hidden=!target;medals.setAttribute("aria-pressed",String(!target));targets.setAttribute("aria-pressed",String(target))};
  medals.addEventListener("click",()=>show(false));targets.addEventListener("click",()=>show(true));show(false);
  const grid=el("div");grid.className="strategic-medal-grid";
  medalPane.append(el("p",p.medalIntro),grid);
  for(const m of p.medals){const row=el("div");row.className="strategic-medal-row";
   const name=el("span",m.name);name.className="strategic-medal-name";
   const score=el("strong",m.stars);score.className="strategic-medal-score";row.append(name,score);
   if(m.note!==null){const note=el("small",m.note);row.append(note)}
   grid.append(row);
  }
  if(p.targetsEmpty)targetPane.append(el("p",p.targetsEmpty));
  renderBlocks(targetPane,p.targets);
  rows.append(nav,medalPane,targetPane);
 }
 function applyResult(s){
  const same=s.result===shown&&s.interim===shownInterim&&(!s.interim||s.resultCtx===shownCtx);
  if(same)return;
  shown=s.result;shownInterim=s.interim;shownCtx=s.resultCtx;
  results.replaceChildren();rows.replaceChildren();
  if(!s.result){details.hidden=true;if(s.interim)renderDecision(results,decisionModel({},s.resultCtx));return}
  if(s.result.kind==="roster"){renderRoster(s.result);return}
  details.hidden=false;
  const d=dailyModel(s.result,s.resultCtx);renderBlocks(results,d.blocks);dailyPlayerDetails(d.player);
 }
 format.addEventListener("change",()=>ctl.setFormat(format.value));days.addEventListener("change",()=>ctl.setDays(days.value));
 search.addEventListener("input",()=>ctl.setSearch(search.value));
 autoButton.addEventListener("click",()=>{void ctl.toggleAuto()});
 button.addEventListener("click",()=>{void ctl.run()});
 mode.addEventListener("change",()=>{void ctl.setModeValue(mode.value)});
 ctl.sync();
 return {sync:()=>ctl.sync(),relocate(nextAnchor){if(nextAnchor&&root.previousElementSibling!==nextAnchor){nextAnchor.insertAdjacentElement("afterend",root);refresh()}}};
}
