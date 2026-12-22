import {renderDrawReveal} from './cwl-raffle-reveal.mjs?grind-public=1';
import {eventIdFromLocation,validatePublicSnapshot} from './grind-public-view.mjs';
import {grindObsidianModel,matchesGrindPlayer} from './grind-obsidian-model.mjs';
import {icon,n,add,button,fmt,identity,overview,goalCard,member,createShell,qualificationText} from './grind-obsidian-components.mjs';
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toLocaleString('de-AT',{timeZone:'Europe/Vienna',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Noch kein belegter Stand';
const day=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')?x.split('-').reverse().join('.'):x||'';
const sourceNames={donations:'Spenden',wars:'Clankriege',raid:'Raid',battle:'Ranked / Multiplayer',games:'Clanspiele'};
export function mountObsidianPublic({root,read,submitReport=null,win=window,refreshMs=60000}){
 let id=null,snapshot=null,model=null,chosen=null,active='overview',query='',filter=false,pending=false,failed=false,unavailable=false,generation=0,controller=null,timer=null,destroyed=false,dialogState=null;
 let teamOffset=0,layoutTeam=null,resizeFrame=null,nextReadAt=null,historyOpen=false,latestOpen=false;
 const routes=[['overview','Übersicht','overview'],['players','Spieler','users'],['event','Event','trophy']];
 // Navigation origin is presentation only, never an authentication signal.
 // Consume the URL marker so even a manually copied address remains public-only.
 const openedFromPlanner=new URLSearchParams(win.location.search).get('from')==='planner';
 const fromPlanner=openedFromPlanner||win.history?.state?.grindPlannerReturn===true;
 if(openedFromPlanner){try{const clean=new URL(win.location.href);clean.searchParams.delete('from');win.history.replaceState({...win.history.state,grindPlannerReturn:true},'',clean.href)}catch{}}
 const shell=createShell(root,{routes,onRoute:navigate,returnToPlanner:fromPlanner}),{main,dialog,notice}=shell;
 const storageKey=()=> 'cwl-grind-player:'+id;
 const readChoice=()=>{try{return win.localStorage.getItem(storageKey())}catch{return null}};
 function remember(ref){chosen=ref;try{if(ref)win.localStorage.setItem(storageKey(),ref);else win.localStorage.removeItem(storageKey())}catch{}}
 // Only remember presentation state. The saved draw is the sole source of truth.
 const seen=new Set();
 function known(key){
  if(seen.has(key))return true;
  try{return win.localStorage.getItem(key)==='1'}catch{return false}
 }
 function mark(key){
  seen.add(key);
  try{win.localStorage.setItem(key,'1')}catch{}
 }
 const latest=()=>model?.replacementDraws.at(-1)||model?.official;
 const roundKey=o=>'grind:reveal:'+id+':'+o.drawnAt;
 const feedbackKey=()=>'grind:feedback:'+id;
 function endDialog(){
  if(dialog.open)return;
  if(dialogState?.kind==='replay'){
   if(dialogState.auto&&!document.hidden)mark(dialogState.key);
   dialog.replaceChildren();
  }
  dialogState=null;
  main.style.visibility='';
 }
 function closeDialog(){
  if(dialog.open)dialog.close();else dialog.removeAttribute('open');
  endDialog();
 }
 dialog.addEventListener('close',()=>{if(!dialog.open){endDialog();autoReveal()}});
 function autoReveal(){
  const o=latest();
  if(destroyed||!o||model.closedAt||model.prizeStatus==='unawarded'){
   main.style.visibility='';
   return;
  }
  const key=roundKey(o);
  if(known(key)){main.style.visibility='';return}
  // Never discard an open report or run the first showing in a background tab.
  main.style.visibility='hidden';
  if(document.hidden||dialog.open||pending)return;
  replay(o,true);
 }
 function feedback(){
  const event=id,key=feedbackKey(),state={kind:'feedback'};
  dialogState=state;
  const stars=n('div','','grind-stars'),note=n('textarea'),status=n('p','','muted');
  stars.setAttribute('role','group');
  stars.setAttribute('aria-label','Bewertung von 1 bis 5 Sternen');
  note.maxLength=1000;note.rows=3;note.placeholder='Was war gut? Was können wir verbessern?';
  status.setAttribute('role','status');
  let score=0,request,last;
  for(let i=1;i<=5;i++){
   const star=button('★',()=>{
    score=i;
    [...stars.children].forEach((el,j)=>{
     el.classList.toggle('filled',j<i);
     el.setAttribute('aria-pressed',String(j===i-1));
    });
    status.textContent=i+' von 5 Sternen';
   },'quiet');
   star.setAttribute('aria-label',i===1?'1 Stern':i+' Sterne');
   star.setAttribute('aria-pressed','false');
   stars.append(star);
  }
  const send=button('Feedback senden',async()=>{
   if(!score){status.textContent='Wähle bitte zuerst deine Sterne.';stars.firstChild.focus();return}
   const description=('[Eventfeedback] '+score+'/5 Sterne '+note.value.trim()).trim();
   if(last!==description){request=win.crypto.randomUUID();last=description}
   const controls=[...stars.children,note,send];
   controls.forEach(el=>el.disabled=true);
   status.textContent='Wird gesendet …';
   try{
    const reply=await submitReport({event,request,player:null,area:'general',description});
    if(reply?.status==='accepted'&&/^[0-9a-f-]{36}$/i.test(reply.receipt)){
     mark(key);
     if(event===id)main.querySelector('.grind-feedback')?.remove();
     if(dialogState===state)dialog.replaceChildren(add(n('div','','dialog-title'),n('h2','Danke für dein Feedback!'),closeButton()));
     return;
    }
    status.textContent=reply?.status==='limited'?'Gerade sind zu viele Meldungen eingegangen. Versuch es später erneut.':'Feedback nicht bestätigt. Bitte erneut versuchen.';
   }catch{status.textContent='Feedback nicht bestätigt. Bitte erneut versuchen.'}
   controls.forEach(el=>el.disabled=false);
  },'primary');
  dialog.replaceChildren(add(n('div','','dialog-title'),n('h2','Wie hat dir das Event gefallen?'),closeButton()),
   stars,add(n('label','','report-field'),n('span','Dein Kommentar (optional)'),note),
   n('p','Privat an die Clanverwaltung. Bitte keine persönlichen Daten angeben.','muted'),status,
   add(n('div','','report-actions'),send,button('Vielleicht später',closeDialog,'quiet')));
  showDialog('Eventfeedback');
  dialog.scrollTop=0;
 }
 function showDialog(label){dialog.setAttribute('aria-label',label);if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','')}}
 const closeButton=()=>button('Schließen',closeDialog,'quiet','close');
 function choose(p){remember(p.id);closeDialog();navigate('overview')}
 function navigate(route){if(!routes.some(r=>r[0]===route))return;active=route;query='';filter=false;teamOffset=0;closeDialog();render();win.scrollTo?.({top:0,behavior:'auto'})}
 function pick(){if(!model)return;dialogState={kind:'pick'};dialog.replaceChildren();const head=add(n('div','','dialog-title'),n('h2','Spieler auswählen'),closeButton()),input=n('input'),list=n('div','','dialog-list');input.type='search';input.placeholder='Name oder Spielertag suchen …';input.setAttribute('aria-label','Spieler suchen');function update(){list.replaceChildren();for(const p of model.players.filter(p=>matchesGrindPlayer(p,input.value))){const b=button(p.name,()=>choose(p),p.id===chosen?'selected':'');if(p.playerTag){const label=b.querySelector('span');label.classList.add('picker-player-name');label.append(n('small',p.playerTag,'player-tag'));}b.append(n('small',p.tickets+' Lose','picker-tickets'));list.append(b)}if(!list.children.length)list.append(n('p','Keine Spieler gefunden.','empty'))}input.oninput=update;update();dialog.append(head,input,list);showDialog('Spieler auswählen');input.focus()}
 function sources(p){const list=n('div','','source-list');for(const [key,label] of Object.entries(sourceNames)){const s=p?.sources?.[key],value=date(s?.lastObservedAt)+(s?.quality==='partial'?' · teilweise':s?.kind==='ended_raid_evidence'&&s.lastObservedAt?' · Endstand':'');list.append(add(n('div','','source-line'),n('span',label),n('span',value)))}return list}
 function inspect(p){dialogState={kind:'player',id:p.id};dialog.replaceChildren();const goals=n('div','','inspect-goals');for(const g of p.goals)goals.append(goalCard(g));const info=add(n('div','','inspect-info'),n('strong',qualificationText(p)),n('strong',p.tickets+' Lose','gold')),details=n('details','','inspect-freshness');details.append(n('summary','Datenaktualität'),sources(p));dialog.append(add(n('div','','dialog-title'),identity(p,true),closeButton()),info,goals,details,button('Problem melden',()=>report(p),'quiet','info'),button(p.id===chosen?'Auswahl beibehalten':'Als meinen Spieler wählen',()=>choose(p),'primary','check'));showDialog(p.name+(p.playerTag?' · '+p.playerTag:'')+' · Fortschritt')}
 function freshness(){dialogState={kind:'freshness'};const p=model?.players.find(p=>p.id===chosen);dialog.replaceChildren(add(n('div','','dialog-title'),n('h2','Datenaktualität'),closeButton()),n('p','Letzter öffentlicher Datenstand: '+date(model?.refreshedAt),'muted'),n('p',nextReadAt?'Nächster Seitenabruf: ca. '+date(new Date(nextReadAt).toISOString()):'Nächster Seitenabruf: nach Abschluss des laufenden Abrufs.','muted next-read-label'),n('p','Die Seite lädt bei sichtbarem Tab ungefähr jede Minute den gespeicherten Stand. Der öffentliche Stand wird separat aktualisiert; einzelne Aktivitäten können später erscheinen. Clankriege und Raids werden erst nach Abschluss gewertet.','muted'));if(p)dialog.append(sources(p));dialog.append(button('Problem melden',()=>report(p),'quiet','info'),button('Datenstand neu laden',()=>{closeDialog();refresh()},'primary','clock'));showDialog('Datenaktualität')}
 function report(p){dialogState={kind:'report'};dialog.replaceChildren();const player=n('select'),area=n('select'),description=n('textarea'),status=n('p','','muted');player.setAttribute('aria-label','Spieler');area.setAttribute('aria-label','Betroffener Bereich');description.setAttribute('aria-label','Problembeschreibung');description.placeholder='Was stimmt nicht?';description.maxLength=1200;description.rows=4;const empty=n('option','Kein Spieler ausgewählt');empty.value='';player.append(empty);for(const q of model.players){const o=n('option',q.name+(q.duplicateName&&q.playerTag?' · '+q.playerTag:''));o.value=q.id;player.append(o)}player.value=p?.id||chosen||'';for(const [value,label] of [['general','Allgemein'],['donations','Spenden'],['wars','Clankriege'],['raid','Raid'],['ranked','Ranked / Legende'],['multiplayer','Multiplayer'],['games','Clanspiele'],['tickets','Lose / Qualifikation'],['display','Darstellung']]){const o=n('option',label);o.value=value;area.append(o)}status.setAttribute('role','status');const copy=button('Meldung kopieren',async()=>{if(!description.value.trim()){status.textContent='Bitte beschreibe das Problem.';description.focus();return}const q=model.players.find(x=>x.id===player.value);const message=['Goldpass Grind · '+model.title,'Spieler: '+(q?.name||'Nicht ausgewählt'),'Bereich: '+area.selectedOptions[0].textContent,'Datenstand: '+date(model.refreshedAt),'Event: '+win.location.origin+win.location.pathname+'#event='+id,'Problem: '+description.value.trim()].join('\n');try{await win.navigator.clipboard.writeText(message);status.textContent='Kopiert. Bitte sende die Meldung im Clan-Discord.'}catch{const output=n('textarea');output.value=message;output.readOnly=true;output.rows=6;output.setAttribute('aria-label','Fertige Meldung zum Kopieren');dialog.querySelector('.report-copy-fallback')?.remove();const fallback=add(n('label','','report-field report-copy-fallback'),n('span','Fertige Meldung'),output);dialog.insertBefore(fallback,status);output.focus();output.select();status.textContent='Kopieren nicht verfügbar. Bitte kopiere den markierten Text manuell und sende ihn auf Discord.'}},submitReport?'quiet':'primary','info');let request=null,lastInput=null;const send=button('Meldung absenden',async()=>{const body=description.value.trim();if(body.length<5){status.textContent='Bitte beschreibe das Problem (mindestens 5 Zeichen).';description.focus();return}const identity=JSON.stringify([player.value,area.value,body]);if(identity!==lastInput||!request){request=win.crypto.randomUUID();lastInput=identity}const state=dialogState,event=id;send.disabled=true;player.disabled=area.disabled=description.disabled=true;status.textContent='Meldung wird übermittelt …';try{const result=await submitReport({event,request,player:player.value,area:area.value,description:body});if(dialogState!==state||id!==event)return;if(result?.status==='accepted'&&/^[0-9a-f-]{36}$/.test(result.receipt)){status.textContent='Meldung wurde privat übermittelt. Referenz: '+result.receipt.slice(0,8);return}status.textContent=result?.status==='limited'?'Meldelimit erreicht. Bitte nutze Discord.':result?.status==='busy'?'Meldesystem beschäftigt. Bitte erneut versuchen.':'Meldung nicht bestätigt. Bitte erneut versuchen oder Discord nutzen.'}catch{if(dialogState===state&&id===event)status.textContent='Meldung nicht bestätigt. Bitte erneut versuchen oder Discord nutzen.'}finally{if(dialogState===state&&id===event&&!status.textContent.startsWith('Meldung wurde privat')){send.disabled=false;player.disabled=area.disabled=description.disabled=false}}},'primary','info');dialog.append(add(n('div','','dialog-title'),n('h2','Problem melden'),closeButton()),n('p',submitReport?'Deine Meldung geht privat an die Clanverwaltung. Bitte keine persönlichen Daten oder Zugangsdaten eingeben. Die Spielerwahl wird nicht verifiziert.':'Erstelle eine Meldung und sende sie im Clan-Discord. Es wird noch nichts automatisch übermittelt.','muted'),add(n('label','','report-field'),n('span','Spieler'),player),add(n('label','','report-field'),n('span','Betroffener Bereich'),area),add(n('label','','report-field'),n('span','Problembeschreibung'),description),add(n('div','','report-actions'),...(submitReport?[send]:[]),copy),status);showDialog('Problem melden')}
 function heading(title,sub){const h=n('div','','intro'),left=n('div'),meta=add(n('div','','meta'),n('span',model.clanName||'GOLDPASS GRIND','eyebrow gold'),n('span','·'),n('span',model.startAt?date(model.startAt)+' – '+date(model.endAt)+' · Lokalzeit AT':day(model.start)+' – '+day(model.end)));left.append(meta,n('h1',title),n('p',sub,'muted'));h.append(left,button('Datenstand · '+date(model.refreshedAt),freshness,'quiet source-button','clock'));return h}
 function team(all=false){
  const section=n('section','','team'),title=n('div','','section-title'),head=add(n('div'),n('h2',all?'Alle Spieler':'Clan-Fortschritt'),n('small',model.participantCount+' Teilnehmer · '+model.qualifiedCount+' qualifiziert · '+model.totalTickets+' Lose'));
  const search=n('input');search.type='search';search.placeholder='Name oder Spielertag';search.setAttribute('aria-label','Spieler suchen');search.value=query;
  const f=button('Qualifizierte',()=>{filter=!filter;teamOffset=0;f.setAttribute('aria-pressed',String(filter));fill()},'quiet');f.setAttribute('aria-pressed',String(filter));
  title.append(head,add(n('div','','toolbar'),add(n('label','','search'),icon('search'),search),f));
  const grid=n('div','','team-grid'+(all?' all-grid':'') ),pager=n('nav','','team-pager'),info=n('span','','team-page-info');
  pager.setAttribute('aria-label','Spielerseiten');info.setAttribute('aria-live','polite');
  let size=1,rows=[],cards=[];
  const prev=button('Zurück',()=>step(-1),'quiet'),next=button('Weiter',()=>step(1),'quiet');
  prev.prepend(icon('chevron'));next.append(icon('chevron'));prev.classList.add('previous-page');next.classList.add('next-page');
  pager.append(prev,info,next);pager.hidden=true;section.append(title,grid,pager);
  function step(direction){if(!rows.length)return;teamOffset=Math.max(0,Math.min(teamOffset+direction*size,Math.floor((rows.length-1)/size)*size));paint(direction)}
  function paint(direction=0){
   teamOffset=Math.floor(Math.min(teamOffset,Math.max(0,rows.length-1))/size)*size;
   grid.replaceChildren(...cards.slice(teamOffset,teamOffset+size));
   if(!rows.length)grid.append(n('p','Keine Spieler gefunden.','empty'));
   const total=Math.max(1,Math.ceil(rows.length/size)),current=Math.floor(teamOffset/size)+1;
   info.textContent='Seite '+current+' von '+total+' · '+(rows.length?teamOffset+1:0)+'–'+Math.min(teamOffset+size,rows.length)+' von '+rows.length;
   prev.disabled=current<=1;next.disabled=current>=total;pager.hidden=total<=1;
   if(direction&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches&&grid.animate)grid.animate([{opacity:.55,transform:'translateX('+(direction*12)+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:180,easing:'ease-out'});
  }
  function fill(){
   rows=model.players.filter(p=>(!filter||p.qualified)&&matchesGrindPlayer(p,query));
   cards=rows.map(p=>member(p,inspect));grid.replaceChildren(...cards);
   if(all||!win.matchMedia('(min-width: 1280px)').matches||!rows.length){pager.hidden=true;if(!rows.length)grid.append(n('p','Keine Spieler gefunden.','empty'));return}
   // Measure actual cards in the current grid, not a hard-coded count.
   // This synchronous layout pass is followed by slicing before the next paint.
   pager.hidden=false;info.textContent='Seite 1 von 1';
   const style=win.getComputedStyle(grid),cols=Math.max(1,style.gridTemplateColumns.trim().split(/\s+/).length);
   const gap=parseFloat(style.rowGap)||0,cardHeight=Math.max(1,...cards.map(card=>card.getBoundingClientRect().height));
   let top=0;for(let el=grid;el;el=el.offsetParent)top+=el.offsetTop;const reserve=pager.getBoundingClientRect().height+32;
   const available=win.innerHeight-top-reserve;
   size=Math.max(1,Math.floor((available+gap)/(cardHeight+gap)))*cols;
   paint();
  }
  search.oninput=()=>{query=search.value;teamOffset=0;fill()};
  layoutTeam=fill;return section;
 }
 function replay(o=latest(),auto=false){
  if(!o)return;
  const previous=o!==(model.replacementDraws.at(-1)||model.official);
  const winner=model.players.find(p=>p.id===o.winnerId);if(!winner)return;
  const names=new Map(model.players.map(p=>[p.id,p.name]));
  const rows=o.pool.map(p=>({tag:p.id,name:names.get(p.id),tickets:p.tickets}));
  if(rows.some(p=>!p.name))return;
  const key=roundKey(o);
  const state={kind:'replay',key,auto};
  dialogState=state;
  function onReveal(){
   if(dialogState!==state)return;
   if(auto&&document.hidden){interruptReveal();return}
   if(auto){mark(key);main.style.visibility=''}
   if(auto&&!previous&&model.prizeStatus!=='unawarded'&&submitReport&&!known(feedbackKey())&&key===roundKey(latest())){
    const prompt=add(n('div','','grind-invite'),n('strong','Wie hat dir das Event gefallen?'),
     button('Feedback geben',feedback,'primary'),button('Vielleicht später',closeDialog,'quiet'));
    dialog.append(prompt);
   }
  }
  dialog.replaceChildren(add(n('div','','dialog-title'),n('h2','Offizielle Ziehung · Wiedergabe'),closeButton()),
   n('p','Die Ziehung ist bereits abgeschlossen. Die Animation zeigt nur das gespeicherte Ergebnis.','muted'),
   renderDrawReveal({onReveal:()=>queueMicrotask(onReveal),winnerName:winner.name,winnerTag:winner.id,rows,ticket:o.ticket,animate:true,weighted:rows.some(p=>p.tickets!==1),publicReplay:true,forfeited:previous||model.prizeStatus==='unawarded',pendingReview:!previous&&model.prizeStatus==='pending',subtitle:(previous?'Frühere Ziehung · Gewinn verfallen · ':'Gespeichert am ')+date(o.drawnAt)}));
  showDialog('Offizielle Ziehung · Wiedergabe');
  dialog.scrollTop=0;
 }
 function phasePanel(){
  if(model.phase!=='review')return null;
  return add(n('section','','surface event-phase'),icon('clock'),add(n('div'),n('h2','Event beendet · Endauswertung'),n('p','Die Wertungszeit ist abgelaufen. Letzte Nachweise und der Lostopf werden geprüft. Bis zur offiziellen Ziehung können sich bestätigte Ergebnisse noch ändern.','muted')));
 }
 function endStatistics(){
  if(!model.finalSnapshot)return null;
  const stats=[['Teilnehmende Accounts',model.participantCount],['Qualifizierte Accounts',model.qualifiedCount],[model.official?'Lose · erste Ziehung':'Gültige Lose',model.totalTickets]];
  if(model.homeWins!==null)stats.push(['Erfasste MP-Siege',model.homeWins]);
  const grid=n('div','','event-result-grid');
  for(const [label,value] of stats)grid.append(add(n('div','','event-result-stat'),n('strong',fmt(value),'num'),n('small',label,'muted')));
  const section=add(n('section','','surface event-result-stats'),n('h2','Das Event in Zahlen'),grid);
  section.append(n('small','Gespeicherter Endstand · Accounts können derselben Person gehören. Erfasste Aktivität kann bei Datenlücken unvollständig sein.','muted'));
  return section;
 }
 function official(){
  if(model.closedAt)return add(n("section","","surface official-result"),n("span","OFFIZIELLES ERGEBNIS","eyebrow gold"),n("h2","Ohne Gewinner abgeschlossen"),n("p","Keine gültigen Lose vorhanden. Es wurde kein Gewinner gezogen."),n("small","Gespeichert am "+date(model.closedAt)));
  if(!model.official)return null;
  const rounds=[model.official,...model.replacementDraws],o=rounds.at(-1),p=model.players.find(x=>x.id===o.winnerId),total=o.pool.reduce((sum,e)=>sum+e.tickets,0);
  const section=add(n('section','','surface official-result'),n('span','OFFIZIELLES ERGEBNIS','eyebrow gold'),n('h2',model.prizeStatus==='unawarded'?'Ohne Gewinnvergabe abgeschlossen':p?.name||'Gezogener Spieler'),n('p',(model.prizeStatus==='unawarded'?'Letzte Ziehung: '+p.name+' · ':'')+'Gewinnlos '+(o.ticket+1)+' von '+total),n('small','Gespeichert am '+date(o.drawnAt)),...(model.prizeStatus?[n('p',model.prizeHandedAt?'Goldpass übergeben · '+date(model.prizeHandedAt):model.prizeStatus==='confirmed'?'Gewinnfreigabe bestätigt':model.prizeStatus==='unawarded'?'Keine weiteren gültigen Lose vorhanden.':'Gewinnübergabe noch offen','muted')]:[]),button('Ziehung ansehen',()=>replay(o),'primary','trophy'));
  if(model.prizeStatus==='confirmed'&&!model.prizeHandedAt)section.append(n('p','Discord bestätigt · tatsächliche Goldpass-Übergabe noch nicht bestätigt.','muted'));
  if(submitReport&&model.prizeStatus!=='unawarded'&&!known(feedbackKey()))
   section.append(button('Feedback geben',feedback,'quiet grind-feedback'));
  if(rounds.length>1){
   const h=n('details');h.append(n('summary','Bisherige Ziehungen'));
   for(const [i,d] of rounds.slice(0,-1).entries()){const player=model.players.find(x=>x.id===d.winnerId);h.append(n('p',(i?'Nachziehung '+i:'Erste Ziehung')+' · '+player.name+' · Gewinn verfallen','muted'),button('Wiedergabe '+(i+1),()=>replay(d),'quiet','trophy'))}
   section.append(h);
  }
  return section;
 }
 function ruleChangeLabel(c){return (model.rules.find(g=>g.metric===c.metric)?.label||c.metric)+(c.kind==='bonus'?' · Bonus':'')}
 function ruleChangeRow(c){return add(n('div','','rule-change-row'),n('span',ruleChangeLabel(c)),add(n('span','','rule-change-values'),n('s',fmt(c.before)),n('span','→'),n('strong',fmt(c.after))))}
 function ruleChangePanel(latestOnly){
  const entries=model.ruleChanges||[];if(!entries.length)return null;
  const box=n('details','','surface rule-history'+(latestOnly?' rule-history-latest':''));
  box.open=latestOnly?latestOpen:historyOpen;
  box.addEventListener('toggle',()=>{if(latestOnly)latestOpen=box.open;else historyOpen=box.open});
  const summary=n('summary'),label=latestOnly?(entries[0].changes.length===1?'Eventziel angepasst':'Eventziele angepasst'):'Regeländerungen';
  const sub=latestOnly?date(entries[0].at)+' · '+entries[0].changes.map(c=>ruleChangeLabel(c)+': '+fmt(c.before)+' → '+fmt(c.after)).join(' · '):entries.length+' '+(entries.length===1?'Änderung':'Änderungen')+' · zuletzt '+date(entries[0].at);
  summary.append(icon('info'),add(n('span','','rule-history-summary'),n('strong',label),n('small',sub)),icon('chevron'));box.append(summary);
  const body=n('div','','rule-history-body');
  for(const h of (latestOnly?entries.slice(0,1):entries)){
   const entry=add(n('section','','rule-change-entry'),n('small',date(h.at),'muted'));
   for(const c of h.changes)entry.append(ruleChangeRow(c));
   entry.append(n('p',h.reason,'muted'));body.append(entry);
  }
  if(latestOnly)body.append(button('Alle Regeländerungen',()=>{historyOpen=true;navigate('event')},'quiet','chevron'));
  box.append(body);return box;
 }
 function overviewPage(page){page.append(heading(model.title,model.finalSnapshot?'Gespeichertes Endergebnis':model.ruleSummary+' · bis zu '+model.maximumTickets+' Lose pro Spieler'));const result=official()||phasePanel();if(result)page.append(result);const stats=endStatistics();if(stats)page.append(stats);const adjustment=ruleChangePanel(true);if(adjustment)page.append(adjustment);const layout=n('div','','main-layout'),left=n('div','','left'),p=model.players.find(p=>p.id===chosen);if(p){const g=n('div','','goals');for(const x of p.goals)g.append(goalCard(x));if(model.finalSnapshot)left.append(n('h2','Dein Endergebnis','end-personal-title'));left.append(overview(p,model,{pick,event:()=>navigate('event')}),add(n('div','','section-title'),add(n('div'),n('h2',model.finalSnapshot?'Abgeschlossene Aktivitätsziele':'Aktivitätsziele'),n('small',qualificationText(p)+' · '+p.statusText))),g)}else left.append(add(n('section','','surface empty-personal'),n('h2','Mein Fortschritt'),n('p','Wähle deinen Spieler aus. Die Auswahl bleibt auf diesem Gerät gespeichert.','muted'),button('Spieler auswählen',pick,'primary','users')));layout.append(left,team());page.append(layout)}
 function playersPage(page){page.append(heading('Teilnehmer',model.finalSnapshot?'Gespeicherte Ergebnisse aller Spieler':'Fortschritt und Losstand aller Spieler'),team(true))}
 function eventPage(page){page.append(heading('Event & Regeln','Teilnahmebedingungen und offizielle Verlosung'),add(n('div','','surface event-prize'),n('span','GEWINN','eyebrow gold'),n('h2','Goldpass'),n('p','Ein Goldpass · jedes gültige Los hat bei der Ziehung dieselbe Chance.','muted')));const result=official()||phasePanel();if(result)page.append(result);const rules=n('div','','rule-grid'),pairs=[['Qualifikation',model.ruleSummary+(model.goalMode?'. Jedes Ziel zählt einzeln.':'. Alle Ziele innerhalb einer Kategorie müssen erfüllt sein.')],['Grundlose',(model.bonus?.baseTickets??1)===1?'1 Los nach bestätigter Qualifikation.':model.bonus.baseTickets+' Lose nach bestätigter Qualifikation.'],['Bonuslose',model.bonus?'Bis zu '+model.bonus.cap+' zusätzliche Lose nach den festgelegten Eventregeln.':'Keine Bonuslose vorgesehen.'],['Offizielle Ziehung',model.official?'Jede Ziehung bleibt gespeichert. Bei einer Nachziehung werden die Lose des bisherigen Gewinners entfernt.':'Das Ergebnis erscheint nach der offiziellen Ziehung.']];pairs.push(model.finalSnapshot?['Endstand','Die gespeicherten Ergebnisse bleiben nach der offiziellen Ziehung unverändert. Nachziehungen verwenden ausschließlich den ursprünglichen Lostopf abzüglich ausgeschiedener Gewinner.']:['Live-Fortschritt','Laufende CWs und volle Raid-Wochenenden zählen bereits im Balken. Ändert sich dein Angriffslimit, passt sich der Stand an. Für Lose zählt der bestätigte Endstand.']);if(model.rules.some(r=>r.metric==='clanGamesPoints'))pairs.push(['Clanspiele','Punkte erscheinen, sobald der Profilzähler steigt und der neue Stand erfasst ist. Das kann sich verzögern.']);if(model.raidByEnd)pairs.push(['Raid-Wochenenden','Endet ein Raid im Event, zählen alle Angriffe dieses Wochenendes, auch vor Eventstart. Erst der bestätigte Endstand mit allen persönlich verfügbaren Angriffen zählt als volles Wochenende.']);if(!model.official||model.prizeStatus)pairs.push(['Gewinnübergabe','Der gezogene Spieler muss Mitglied unseres Clan-Discords sein, um den Gewinn zu erhalten.']);if(model.manual.length)pairs.push(['Zusätzliche Pflichtbedingungen',model.manual.map(r=>r.label).join(' · ')]);if(model.onePerPerson)pairs.push(['Mehrere Accounts','Je zugeordneter Person zählt ein qualifizierter Account. Leistungen werden nicht zusammengezählt.']);if(model.extraChoiceBonus)pairs.push([model.goalMode?'Zusätzliche Ziele':'Zusätzliche Kategorien',model.goalMode?'Jedes zusätzliche erfüllte Wahlziel kann ein Bonuslos bringen; insgesamt gilt das Bonuslimit.':'Weitere Wahlkategorien können Bonuslose bringen.']);if(model.bonus?.performance?.length)pairs.push(['Leistungsbonus',model.bonus.performance.map(r=>(model.rules.find(g=>g.metric===r.metric)?.label||r.metric)+': '+fmt(r.minimum)).join(' · ')+(model.goalMode?'. Pro Ziel höchstens ein Bonuslos; das Gesamtlimit gilt weiterhin.':'')]);const goals=n('section','','surface rule event-goals');for(const [label,required] of [['Pflichtziele',true],['Wahlziele · mindestens '+model.minimumOptional,false]]){const items=model.rules.filter(r=>r.required===required&&r.category!==null);if(!items.length)continue;const list=n('ul');for(const g of items){const change=model.ruleChanges.flatMap(h=>h.changes).find(c=>c.kind==='goal'&&c.metric===g.metric);const li=n('li',g.label+' · ');if(change)li.append(n('s',fmt(change.before),'muted'),n('span',' → '),n('strong',g.targetText,'rule-adjusted-value'));else li.append(document.createTextNode(g.targetText));list.append(li)}goals.append(n('h3',model.goalMode?label:label.replace('ziele','kategorien')),list)}if(goals.children.length)rules.append(goals);const history=ruleChangePanel(false);if(history)rules.append(history);for(const [a,b] of pairs)rules.append(add(n('section','','surface rule'),n('h3',a),n('p',b,'muted')));page.append(rules)}
 const pages={overview:overviewPage,players:playersPage,event:eventPage};
 function updateNotice(){root.setAttribute('aria-busy',String(pending));notice.replaceChildren();notice.hidden=!failed&&!(snapshot&&!snapshot.official&&!snapshot.closedAt&&Date.now()-Date.parse(snapshot.refreshedAt)>15*60000);if(!notice.hidden)notice.append(n('span','Fortschrittsstand möglicherweise veraltet. '+(failed?'Aktualisierung fehlgeschlagen.':'Datenquellen können später aktualisiert werden.')),button('Erneut versuchen',refresh,'quiet'))}
 function render(){layoutTeam=null;document.documentElement.classList.add('interactive');shell.nav(active);shell.eventName.textContent=model?.clanName||model?.title||'';shell.badge.textContent=({closed:'ABGESCHLOSSEN',drawn:'GEZOGEN',review:'AUSWERTUNG',planned:'GEPLANT',active:'AKTIV'})[model?.phase]||'EVENT';updateNotice();if(!model){const text=pending?'Event wird geladen …':!id?'Öffne den vollständigen Eventlink aus deinem Clan.':unavailable?'Dieser Eventlink ist nicht verfügbar oder wurde deaktiviert.':'Event konnte nicht geladen werden.';const p=add(n('section','','surface empty-personal'),n('h1','Goldpass Grind'),n('p',text,'muted'));if(id&&!pending&&!unavailable)p.append(button('Erneut versuchen',refresh,'primary'));main.replaceChildren(p);return}const focused=document.activeElement?.type==='search'&&main.contains(document.activeElement);const page=n('div','','page');pages[active](page);page.append(add(n('footer','','footer'),n('span','Goldpass Grind · Eventstand '+date(model.refreshedAt)),button('Problem melden',()=>report(model.players.find(p=>p.id===chosen)),'quiet','info')));main.replaceChildren(page);layoutTeam?.();if(layoutTeam){page.addEventListener('animationend',e=>{if(e.target===page&&page.isConnected)layoutTeam?.()},{once:true});document.fonts?.ready.then(()=>{if(page.isConnected&&!destroyed)layoutTeam?.()});}if(focused)main.querySelector('input[type=search]')?.focus({preventScroll:true})}
 function schedule(){win.clearTimeout(timer);nextReadAt=null;if(!destroyed&&id&&!document.hidden&&!unavailable){nextReadAt=Date.now()+refreshMs;timer=win.setTimeout(refresh,refreshMs)}const label=dialog.querySelector('.next-read-label');if(label&&dialogState?.kind==='freshness')label.textContent=nextReadAt?'Nächster Seitenabruf: ca. '+date(new Date(nextReadAt).toISOString()):'Nächster Seitenabruf: sobald die Seite wieder aktiv ist.'}
 async function refresh(){if(!id||pending||destroyed)return;const current=generation;pending=true;failed=false;controller=new AbortController();if(!snapshot)render();else updateNotice();try{const x=await read(id,controller.signal);if(current!==generation||destroyed)return;if(x===null){snapshot=null;model=null;unavailable=true;closeDialog();render();return}const next=validatePublicSnapshot(x),nextModel=grindObsidianModel(next),changed=!snapshot||JSON.stringify(next)!==JSON.stringify(snapshot)||model?.phase!==nextModel.phase;snapshot=next;model=nextModel;unavailable=false;if(chosen&&!model.players.some(p=>p.id===chosen))remember(null);if(dialogState?.kind==='replay'&&dialogState.auto&&
    (!latest()||dialogState.key!==roundKey(latest())||model.prizeStatus==='unawarded'))closeDialog();
  if(changed){render();if(dialogState?.kind==='player'){const p=model.players.find(p=>p.id===dialogState.id);if(p)inspect(p);else closeDialog()}else if(dialogState?.kind==='freshness')freshness()}}catch{if(current===generation&&!destroyed){failed=true;if(snapshot){const nextModel=grindObsidianModel(snapshot);if(nextModel.phase!==model?.phase){model=nextModel;render()}}}}finally{if(current===generation&&!destroyed){pending=false;if(!snapshot)render();else updateNotice();autoReveal();schedule()}}}
 function route(){generation++;controller?.abort();win.clearTimeout(timer);id=eventIdFromLocation(win.location);nextReadAt=null;snapshot=null;model=null;pending=false;failed=false;unavailable=false;active='overview';query='';filter=false;teamOffset=0;historyOpen=false;latestOpen=false;chosen=id?readChoice():null;closeDialog();render();if(id)refresh()}
 function interruptReveal(){
  if(dialogState?.kind!=='replay'||!dialogState.auto||known(dialogState.key))return;
  // Detach the reel to invalidate its timers. This is not a user dismissal.
  dialogState.auto=false;
  closeDialog();
  main.style.visibility='hidden';
 }
 function visibility(){
  if(document.hidden){
   win.clearTimeout(timer);
   nextReadAt=null;
   interruptReveal();
  }else if(id&&!unavailable)refresh();
 }
 function resize(){if(resizeFrame!==null)win.cancelAnimationFrame(resizeFrame);resizeFrame=win.requestAnimationFrame(()=>{resizeFrame=null;layoutTeam?.()})}
 win.addEventListener('resize',resize);win.addEventListener('hashchange',route);document.addEventListener('visibilitychange',visibility);route();
 return {refresh,destroy(){destroyed=true;generation++;layoutTeam=null;if(resizeFrame!==null)win.cancelAnimationFrame(resizeFrame);win.removeEventListener('resize',resize);controller?.abort();win.clearTimeout(timer);closeDialog();win.removeEventListener('hashchange',route);document.removeEventListener('visibilitychange',visibility)}};
}
