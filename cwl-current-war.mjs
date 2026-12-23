// Current normal Clan War on the Cloud Plan page.
// No guesses about the game's "heroic" award: Top-Angriff is a transparent
// local comparison of the actual stars and damage that Supercell exposes.
import {safeBadgeUrl,clashTime} from "./cwl-live-core.mjs?v=1.74.0";
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));
const stars=n=>Number.isInteger(n)&&n>=0&&n<=150?String(n):"–";
const percentage=value=>typeof value==="number"&&Number.isFinite(value)&&
 value>=0&&value<=100?value.toLocaleString("de-AT",{maximumFractionDigits:2})+" %":"–";
const badges=side=>{
 const url=safeBadgeUrl(side?.badgeUrl);
 return url?'<img class="cw-now-badge" src="'+esc(url)+
  '" alt="Clanwappen von '+esc(side?.name||"Clan")+
  '" loading="lazy" referrerpolicy="no-referrer">':
  '<span class="cw-now-shield" aria-hidden="true">🛡️</span>';
};
const dateText=value=>{
 const time=clashTime(value);
 return Number.isFinite(time)?new Date(time).toLocaleString("de-AT",{
  day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"Noch unbekannt";
};
// Abrufzeitpunkt: der Kriegsstand kommt immer direkt von Clash, nie aus gespeicherten Statistikdaten. Nach einem fehlgeschlagenen Abruf bleibt die alte Zeit stehen.
const fetchedText=ms=>{
 if(!Number.isFinite(ms))return "";
 const d=new Date(ms),time=d.toLocaleTimeString("de-AT",{hour:"2-digit",minute:"2-digit"});
 return "Von Clash abgerufen: "+(d.toDateString()===new Date().toDateString()?"":d.toLocaleDateString("de-AT",{day:"2-digit",month:"2-digit"})+", ")+time;
};
const states={preparation:"Vorbereitung",inWar:"Kampftag läuft",warEnded:"Krieg beendet"};
const validAttack=a=>a&&Number.isInteger(a.stars)&&a.stars>=0&&a.stars<=3&&
 typeof a.destructionPercentage==="number"&&Number.isFinite(a.destructionPercentage)&&
 a.destructionPercentage>=0&&a.destructionPercentage<=100;
// Keep both attacks grouped under their player. Clash's global order determines
// which was first; if order is absent, preserve the server's given order.
const orderedMemberAttacks=attacks=>{
 if(!Array.isArray(attacks))return [];
 const rows=[...attacks];
 return rows.every(a=>Number.isInteger(a?.order)&&a.order>0)?
  rows.sort((a,b)=>a.order-b.order):rows;
};
const durationText=seconds=>Number.isInteger(seconds)&&seconds>=0&&seconds<=600?
 Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0")+" Min.":null;
export function summarizeCurrentWar(war) {
 if(!war||!["preparation","inWar","warEnded"].includes(war.state))return null;
 const size=Number.isInteger(war.teamSize)&&war.teamSize>0&&war.teamSize<=50?
  war.teamSize:0;
 const per=Number.isInteger(war.attacksPerMember)&&
  war.attacksPerMember>=1&&war.attacksPerMember<=2?war.attacksPerMember:2;
 const sides=[war.clan||{},war.opponent||{}];
 const rosters=sides.map(side=>Array.isArray(side.members)?side.members:[]);
 const rows=rosters.map((members,i)=>{
  const targets=new Map(rosters[1-i].map(m=>[m.tag,m]));
  const attacks=members.flatMap(m=>(Array.isArray(m.attacks)?m.attacks:[])
   .filter(validAttack).map(a=>({
    ...a,attacker:m.name||m.tag,attackerTag:m.tag,attackerTH:m.townHallLevel,
    defender:targets.get(a.defenderTag)?.name||a.defenderTag||"Ziel unbekannt",
    defenderTH:targets.get(a.defenderTag)?.townHallLevel??null
   })));
  const used=members.reduce((count,m)=>count+(Array.isArray(m.attacks)?m.attacks.length:0),0);
  const completeRoster=!!size&&members.length===size&&
   new Set(members.map(m=>m.tag)).size===size;
  const threeStars=attacks.filter(a=>a.stars===3).length;
  const avgDestruction=attacks.length?
    attacks.reduce((sum,a)=>sum+a.destructionPercentage,0)/attacks.length:null;
  const rank=(a,b)=>b.stars-a.stars||
   b.destructionPercentage-a.destructionPercentage||
   ((b.defenderTH||0)-(b.attackerTH||0))-
   ((a.defenderTH||0)-(a.attackerTH||0));
  const top=[...attacks].sort(rank)[0]||null;
  return {members,attacks,used,possible:completeRoster?size*per:null,
   threeStars,avgDestruction,top,completeRoster};
 });
 const recent=rows.flatMap((side,i)=>side.attacks.map(a=>({
  ...a,side:i}))).filter(a=>Number.isInteger(a.order)&&a.order>=1)
  .sort((a,b)=>b.order-a.order).slice(0,6);
 return {size,per,clan:sides[0],opponent:sides[1],
  own:rows[0],enemy:rows[1],recent};
}
// Plain data for the Plan page: legacy DOM (`htmlCurrentWar`) and the app shell draw the same model.
const attackModel=a=>({stars:a.stars,text:esc0(a.attacker)+" → "+esc0(a.defender)+" · "+
 percentage(a.destructionPercentage)+(durationText(a.duration)?" · "+durationText(a.duration):"")});
function esc0(v){return String(v??"")}
export function currentWarModel(war,{priorNormalWar=false,clanId="",fetchedAt=null}={}){
 const summary=summarizeCurrentWar(war);
 if(!summary)return null;
 const prep=war.state==="preparation",battle=war.state==="inWar"||war.state==="warEnded";
 const own=summary.own,enemy=summary.enemy;
 const countText=side=>side.possible===null?
  side.used+" Angriffe erfasst":side.used+"/"+side.possible+" Angriffe";
 const kpiOf=(name,value,description="")=>({name,value,description});
 const teamOf=(side,targetSide,label,key)=>{
  const targets=new Map(targetSide.members.map(m=>[m.tag,m]));
  const members=[...side.members].sort((a,b)=>
   (Number.isInteger(a.mapPosition)?a.mapPosition:999)-
   (Number.isInteger(b.mapPosition)?b.mapPosition:999));
  return {key,summary:label+" · "+(side.possible===null?side.used+" Angriffe":
    side.used+"/"+side.possible+" Angriffe"),
   empty:"Aufstellung noch nicht von Clash verfügbar.",
   entries:members.map(m=>{
    const attacks=orderedMemberAttacks(m.attacks);
    return {position:Number.isInteger(m.mapPosition)?m.mapPosition:null,
     name:m.name||m.tag,townHall:String(m.townHallLevel??"–"),
     count:attacks.length+"/"+summary.per+" Angriffe",
     note:prep?"Noch in Vorbereitung":"Noch kein Angriff erfasst",
     attacks:attacks.map((a,index)=>{
      const target=targets.get(a.defenderTag);
      return {label:(index+1)+". Angriff",
       stars:validAttack(a)?a.stars:null,
       percent:validAttack(a)?percentage(a.destructionPercentage):null,
       target:target?.name||a.defenderTag||"Ziel unbekannt"};
     })};
   })};
 };
 return {
  key:clanId+"|"+(war.clan?.tag||"")+"|"+(war.opponent?.tag||"")+"|"+(war.startTime||""),
  state:war.state,
  placement:battle||(prep&&priorNormalWar===true)?"top":"bottom",
  title:war.state==="inWar"?"Clankrieg live":prep?"Nächster Clankrieg":"Letzter Clankrieg",
  status:states[war.state]+" · "+(prep?"Start ":"Ende ")+dateText(prep?war.startTime:war.endTime),
  fetched:fetchedText(fetchedAt),
  head:{
   clan:{name:summary.clan.name||"Unser Clan",badgeUrl:safeBadgeUrl(summary.clan.badgeUrl)||null},
   opponent:{name:summary.opponent.name||"Gegner",badgeUrl:safeBadgeUrl(summary.opponent.badgeUrl)||null},
   clanStars:prep?"–":stars(summary.clan.stars),opponentStars:prep?"–":stars(summary.opponent.stars),
   scoreLabel:"Kriegssterne "+stars(summary.clan.stars)+" zu "+stars(summary.opponent.stars)},
  kpis:[
   kpiOf("Unsere Angriffe",prep?"–":countText(own),prep?"Vorbereitung":""),
   kpiOf("Gegnerische Angriffe",prep?"–":countText(enemy)),
   kpiOf("Unsere Zerstörung",prep?"–":percentage(summary.clan.destructionPercentage)),
   kpiOf("Zerstörung Gegner",prep?"–":percentage(summary.opponent.destructionPercentage))],
  highlights:prep?null:{
   kpis:[kpiOf("3-Sterne-Angriffe",String(own.threeStars),
     own.attacks.length?"aus "+own.attacks.length+" dokumentierten Angriffen":""),
    kpiOf("Ø Zerstörung pro Angriff",own.avgDestruction===null?"–":percentage(own.avgDestruction))],
   topLabel:"Top-Angriff",top:own.top?attackModel(own.top):null,
   topEmpty:"Noch kein Angriff erfasst"},
  events:!prep&&summary.recent.length?{summary:"Letzte Angriffe · "+summary.recent.length,
   items:summary.recent.map(a=>({side:a.side===0?"Wir":"Gegner",order:a.order,attack:attackModel(a)}))}:null,
  teams:[teamOf(own,enemy,"Unser Team","own"),teamOf(enemy,own,"Gegner","enemy")],
  info:{summary:"Was bedeuten diese Werte?",text:"Sterne und Gesamtzerstörung bestimmen den Kriegsstand. Bei gleichen Sternen "+
   "entscheidet die Gesamtzerstörung. Die Ø Zerstörung bezieht sich auf "+
   "unsere dokumentierten Einzelangriffe, nicht auf den Kriegsstand. "+
   "„Top-Angriff“ ist unsere Rangfolge nach Sternen und Schaden, "+
   "keine offizielle Auszeichnung aus Clash. Die einzelnen Angriffe je Spieler "+
   "erscheinen, sobald Clash sie meldet. Ein noch fehlender Eintrag beweist "+
   "keinen verpassten Angriff. Während des Kampfes ändern sich die Werte."}};
}
const starText=n=>"★".repeat(n)+"☆".repeat(3-n);
function kpi(k){
 return '<div class="cw-now-kpi"><small>'+esc(k.name)+'</small><strong>'+
  esc(k.value)+'</strong>'+(k.description?'<span>'+esc(k.description)+'</span>':'')+'</div>';
}
const badgeHtml=side=>{
 const url=side.badgeUrl;
 return url?'<img class="cw-now-badge" src="'+esc(url)+
  '" alt="Clanwappen von '+esc(side.name)+
  '" loading="lazy" referrerpolicy="no-referrer">':
  '<span class="cw-now-shield" aria-hidden="true">🛡️</span>';
};
const attackLineHtml=a=>'<span class="cw-now-stars">'+starText(a.stars)+'</span> · '+esc(a.text);
export function htmlCurrentWar(m){
 const headline='<div class="cw-now-head"><div class="cw-now-clan">'+
  badgeHtml(m.head.clan)+'<strong>'+esc(m.head.clan.name)+
  '</strong></div><div class="cw-now-score" aria-label="'+esc(m.head.scoreLabel)+'">'+
  esc(m.head.clanStars)+' <span>:</span> '+esc(m.head.opponentStars)+
  '<small>★ Sterne</small></div><div class="cw-now-clan">'+
  badgeHtml(m.head.opponent)+'<strong>'+esc(m.head.opponent.name)+
  '</strong></div></div>';
 const metrics='<div class="cw-now-kpis">'+m.kpis.map(kpi).join("")+'</div>';
 const highlight=m.highlights?
  '<div class="cw-now-highlights">'+m.highlights.kpis.map(kpi).join("")+
  '<div class="cw-now-top"><small>'+esc(m.highlights.topLabel)+'</small><strong>'+
  (m.highlights.top?attackLineHtml(m.highlights.top):esc(m.highlights.topEmpty))+
  '</strong></div></div>':"";
 const team=t=>'<details class="cw-now-details" data-team="'+t.key+'"><summary>'+
  esc(t.summary)+'</summary>'+(t.entries.map(e=>{
   const results=e.attacks.map(a=>'<div class="cw-now-attack"><span class="cw-now-attack-label">'+
    esc(a.label)+'</span> · '+(a.stars===null?"Ergebnis noch offen":
     '<span class="cw-now-stars">'+starText(a.stars)+'</span> · '+esc(a.percent))+
    ' gegen '+esc(a.target)+'</div>').join("");
   return '<div class="cw-now-player"><span class="cw-now-player-name">'+
    (e.position!==null?'<small>#'+e.position+' · </small>':"")+
    '<strong>'+esc(e.name)+'</strong> <small>RH '+esc(e.townHall)+'</small></span><span>'+
    esc(e.count)+(results?'<div>'+results+'</div>':'<small>'+esc(e.note)+'</small>')+
    '</span></div>';
  }).join("")||'<p>'+esc(t.empty)+'</p>')+'</details>';
 const events=m.events?
  '<details class="cw-now-details cw-now-events" data-team="events">'+
   '<summary>'+esc(m.events.summary)+'</summary>'+
   '<ol class="cw-now-event-list">'+m.events.items.map(e=>
    '<li><small>'+esc(e.side)+' · #'+e.order+'</small> '+
     attackLineHtml(e.attack)+'</li>').join("")+'</ol></details>':"";
 const info='<details class="cw-now-info"><summary>'+esc(m.info.summary)+'</summary>'+
  '<p>'+esc(m.info.text)+'</p></details>';
 return headline+metrics+highlight+events+m.teams.map(team).join("")+info;
}
export function createCurrentWarOverview({context,refresh,onChange}){
 const host=document.getElementById("currentWarCard");
 const content=document.getElementById("currentWarContent");
 const button=document.getElementById("currentWarRefresh");
 let model=null,modelJson="";
 const publish=next=>{
  const json=next?JSON.stringify(next):"";
  if(json===modelJson)return;
  model=next;modelJson=json;
  try{onChange?.()}catch(e){console.warn("current war listener:",String(e?.message||e))}
 };
 if(!host||!content)return {update(data,options={}){
   const ctx=context(),war=data?.currentWar;
   publish(ctx.active&&ctx.clanId&&ctx.hasClanTag&&war?
    currentWarModel(war,{...options,clanId:ctx.clanId,fetchedAt:Date.now()}):null);
  },reset(){publish(null)},model:()=>model,refresh:()=>{if(context().active)refresh?.()}};
 let lastMarkup=null;
 function positionForWar(battle){
  const view=host.closest("#view-plan");
  if(!view)return;
  const recap=view.querySelector("#planCwlPostseason"),
   overview=view.querySelector("#planOverview");
  if(battle&&overview&&host.nextElementSibling!==overview)
   view.insertBefore(host,overview);
  else if(!battle&&recap&&recap.nextElementSibling!==host)
   recap.after(host);
  view.classList.toggle("plan-current-war-live",battle);
 }
 function reset(){
  host.hidden=true;content.replaceChildren();host.dataset.warKey="";lastMarkup=null;
  positionForWar(false);publish(null);
 }
 function update(payload,{priorNormalWar=false}={}){
  const ctx=context(),war=payload?.currentWar;
  if(!ctx.active||!ctx.clanId||!ctx.hasClanTag||!war||
     !["preparation","inWar","warEnded"].includes(war.state)){reset();return}
  const next=currentWarModel(war,{priorNormalWar,clanId:ctx.clanId,fetchedAt:Date.now()});
  if(!next){reset();return}
  positionForWar(next.placement==="top");
  const title=host.querySelector(".section-title h3");
  if(title)title.textContent=next.title;
  const status=host.querySelector(".section-title .statusline");
  if(status)status.textContent=next.status;
  const sameWar=host.dataset.warKey===next.key;
  const open=new Set(sameWar?[...content.querySelectorAll(".cw-now-details")]
    .filter(el=>el.open).map(el=>el.dataset.team):[]);
  const focused=sameWar&&content.contains(document.activeElement)?
   document.activeElement.closest(".cw-now-details")?.dataset.team:null;
  const markup=htmlCurrentWar(next);
  publish(next);
  // Five-minute polling / foreground checks often return the same war.
  // Keep the existing DOM (open teams, focus and scroll) when nothing changed.
  if(sameWar&&lastMarkup===markup){host.hidden=false;return}
  content.innerHTML=markup;
  lastMarkup=markup;
  content.querySelectorAll(".cw-now-details").forEach(node=>{
   if(open.has(node.dataset.team))node.open=true;
  });
  if(focused)content.querySelector('.cw-now-details[data-team="'+focused+'"] summary')
   ?.focus({preventScroll:true});
  content.querySelectorAll("img.cw-now-badge").forEach(img=>
   img.addEventListener("error",()=>{
    const fallback=document.createElement("span");
    fallback.className="cw-now-shield";fallback.setAttribute("aria-hidden","true");
    fallback.textContent="🛡️";img.replaceWith(fallback);
   },{once:true}));
  host.dataset.warKey=next.key;
  host.hidden=false;
 }
 button?.addEventListener("click",()=>{if(context().active)refresh?.()});
 return {update,reset,model:()=>model,refresh:()=>{if(context().active)refresh?.()}};
}
