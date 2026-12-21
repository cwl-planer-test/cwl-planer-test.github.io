// CWL season overview: a read-only companion to the operational day planner.
// Group standings and all pairings come from the verified group feed.
// No missing scores are ever interpreted as a valid zero.
import {summarizeCwlSeason} from "./cwl-season-core.mjs?v=1.18.1";
import {safeBadgeUrl} from "./cwl-live-core.mjs?v=1.18.1";
import {summarizeCwlGroup} from "./cwl-group-core.mjs?v=1.18.1";
const $=id=>document.getElementById(id);
const esc=x=>String(x??"").replace(/[&<>"']/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[k]));
const stars=x=>x===null||x===undefined?"–":String(x);
const badge=side=>{const src=safeBadgeUrl(side?.badgeUrl);
 return src?'<img class="season-badge" src="'+esc(src)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':
 '<span class="season-badge-fallback" aria-hidden="true">◇</span>'};
const dateLabel=season=>{const [year,month]=String(season).split("-").map(Number);
 const date=new Date(Date.UTC(year,month-1,1));
 return Number.isFinite(date.valueOf())?date.toLocaleDateString("de-AT",{month:"long",year:"numeric",timeZone:"UTC"}):season};
const stateLabel=round=>round.state==="warEnded"?"Abgeschlossen":round.state==="inWar"?"Läuft":round.state==="preparation"?"Vorbereitung":"Noch offen";
const score=round=>round.state==="preparation"?"– : –":stars(round.own?.stars??round.clan?.stars)+" : "+stars(round.opponent?.stars);
// ---- Pure view models. The legacy markup (html* below) and the app shell both draw from these; no text is invented twice. ----
const safe=side=>safeBadgeUrl(side?.badgeUrl)||"";
const fmtDestruction=v=>v.toLocaleString("de-AT",{maximumFractionDigits:1});
export function groupViewModel(s,g){
 if(g)return {kind:"table",title:g.complete?"Gruppenergebnis":"Gruppenstand · vorläufig",
   summary:g.ended+" von "+g.expected+" Kriegen beendet"+(g.missing?" · "+g.missing+" Paarungen noch nicht verfügbar":"")+".",
   explainTitle:"Wie wird die Tabelle gewertet?",
   explainText:"Siege bringen zehn zusätzliche Sterne. Bei gleicher Sternzahl entscheidet die Gesamtzerstörung. Offene Kriege können die Reihenfolge noch verändern.",
   headers:["Platz","Clan","Siege","Sterne","Zerstörung Σ"],
   rows:g.clans.map(r=>({position:r.position,tag:r.tag,own:r.tag===g.clanTag,badge:safe(r),name:r.name,wins:r.wins,stars:r.stars,
     bonusStars:r.bonusStars||0,destruction:fmtDestruction(r.totalDestruction)}))};
 return {kind:"opponents",title:"Unsere Gegner",summary:"Unsere bisherigen Begegnungen.",
   explainTitle:"Warum fehlt die Tabelle?",
   explainText:"Clash hat noch nicht alle Ergebnisse der Ligagruppe geliefert. Fehlende Plätze werden nicht geschätzt.",
   empty:"Noch keine Gegner von Clash freigegeben.",
   opponents:s.opponents.map(p=>({badge:safe(p),name:p.name,label:"Gegner in Runde "+p.day}))};
}
export function roundsViewModel(s,g){
 if(g?.expected)return {kind:"group",intro:g.known+" von "+g.expected+" Begegnungen verfügbar.",
   rounds:g.rounds.map(round=>({heading:"Runde "+round.day,known:round.matches.filter(m=>m.available).length+" Paarungen bekannt",
     empty:"Noch keine Paarungen bekannt.",
     matches:round.matches.map(match=>!match.available?{available:false,text:"Ergebnis noch offen"}:
       {available:true,own:match.clan.tag===g.clanTag||match.opponent.tag===g.clanTag,
        clan:{badge:safe(match.clan),name:match.clan.name},score:score(match),state:stateLabel(match),
        opponent:{badge:safe(match.opponent),name:match.opponent.name}})}))};
 // Unknown attack counts stay unknown (never "null" and never 0).
 const count=(n,label)=>Number.isInteger(n)&&n>=0?n+" "+label:label+" unbekannt";
 return {kind:"own",rounds:s.rounds.map(r=>!r.available?{available:false,heading:"Kriegstag "+r.day,text:"Ergebnis noch nicht verfügbar"}:
   {available:true,heading:"Kriegstag "+r.day,state:r.state,stateLabel:stateLabel(r),
    own:{badge:safe(r.own),name:r.own.name},score:score(r),opponent:{badge:safe(r.opponent),name:r.opponent.name},
    teamSize:r.teamSize?r.teamSize+" gegen "+r.teamSize:"",
    attacks:r.state==="preparation"?"Aufstellungen vorläufig":count(r.own.attacks,"eigene Angriffe")+" · "+count(r.opponent.attacks,"gegnerische Angriffe")})};
}
export function playersViewModel(s){
 if(!s.players.length)return {kind:"empty",text:"Spielerleistungen erscheinen, sobald ein CWL-Krieg begonnen hat und seine Aufstellung verfügbar ist. Vorbereitungsteams werden noch nicht als Einsatz gezählt."};
 return {kind:"table",intro:"So haben unsere Spieler in dieser CWL abgeschnitten.",explainTitle:"Welche Angriffe zählen?",
   explainText:"Nur bekannte CWL-Angriffe dieser Saison. Laufende Kriege zeigen Zwischenstände; weitere Filter findest du unter „Statistik“.",
   headers:["Spieler","Kriege","Angriffe","Sterne","Ø"],
   rows:s.players.map(p=>({name:p.name,rh:"RH "+(p.townHallLevel??"–"),days:p.days,attacks:p.attacks,stars:p.stars,
     average:p.averageStars===null?"–":p.averageStars.toLocaleString("de-AT",{minimumFractionDigits:2,maximumFractionDigits:2})}))};
}
export const seasonViews=(s,g)=>({group:groupViewModel(s,g),rounds:roundsViewModel(s,g),players:playersViewModel(s)});
export const SEASON_TAB_LABELS=[["group","Gruppe"],["rounds","Runden"],["players","Clan"]];

// ---- Legacy markup drawn from the models (same HTML as before). ----
const htmlBadge=url=>url?'<img class="season-badge" src="'+esc(url)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':
 '<span class="season-badge-fallback" aria-hidden="true">◇</span>';
export function htmlGroup(m){
 if(m.kind==="table"){
   const rows=m.rows.map(r=>'<tr'+(r.own?' class="season-own-clan"':'')+'>'+
     '<td><strong>'+r.position+'.</strong></td><td><span class="season-clan">'+htmlBadge(r.badge)+
     '<strong>'+esc(r.name)+'</strong></span></td><td>'+r.wins+'</td><td><strong>'+r.stars+'</strong>'+
     (r.bonusStars?'<small>+ '+r.bonusStars+' Bonus</small>':'')+'</td>'+
     '<td>'+r.destruction+'</td></tr>').join("");
   return '<div class="season-info"><strong>'+esc(m.title)+'</strong><p>'+esc(m.summary)+'</p><details class="season-explain"><summary>'+esc(m.explainTitle)+'</summary>'+
     '<p>'+esc(m.explainText)+'</p></details></div>'+
     '<div class="season-group-scroll"><table class="season-group-table"><thead><tr>'+m.headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
 }
 const list=m.opponents.length?'<div class="season-opponents">'+m.opponents.map(p=>
   '<div class="season-opponent">'+htmlBadge(p.badge)+'<span><strong>'+esc(p.name)+'</strong><small>'+esc(p.label)+'</small></span></div>').join("")+'</div>':
   '<p class="season-empty">'+esc(m.empty)+'</p>';
 return '<div class="season-info"><strong>'+esc(m.title)+'</strong><p>'+esc(m.summary)+'</p><details class="season-explain"><summary>'+esc(m.explainTitle)+'</summary><p>'+esc(m.explainText)+'</p></details></div>'+list;
}
export function htmlRounds(m){
 if(m.kind==="group")return '<div class="season-info"><p>'+esc(m.intro)+'</p></div>'+
   '<div class="season-rounds">'+m.rounds.map(round=>
     '<div class="season-round"><div class="season-round-heading"><strong>'+esc(round.heading)+'</strong>'+
     '<span class="season-state">'+esc(round.known)+'</span></div>'+
     '<div class="season-group-matches">'+(round.matches.length?round.matches.map(match=>{
       if(!match.available)return '<div class="season-group-match season-missing">'+esc(match.text)+'</div>';
       return '<div class="season-group-match'+(match.own?' season-own-match':'')+'">'+
         '<span class="season-clan">'+htmlBadge(match.clan.badge)+'<strong>'+esc(match.clan.name)+'</strong></span>'+
         '<span class="season-group-score"><b>'+match.score+'</b><small>'+esc(match.state)+'</small></span>'+
         '<span class="season-clan right">'+htmlBadge(match.opponent.badge)+'<strong>'+esc(match.opponent.name)+'</strong></span></div>';
     }).join(""):'<div class="season-empty">'+esc(round.empty)+'</div>')+'</div></div>').join("")+'</div>';
 return '<div class="season-rounds">'+m.rounds.map(r=>{
   if(!r.available)return '<div class="season-round season-missing"><strong>'+esc(r.heading)+'</strong><span>'+esc(r.text)+'</span></div>';
   return '<div class="season-round"><div class="season-round-heading"><strong>'+esc(r.heading)+'</strong><span class="season-state '+esc(r.state)+'">'+esc(r.stateLabel)+'</span></div>'+
     '<div class="season-round-match"><span class="season-clan">'+htmlBadge(r.own.badge)+'<strong>'+esc(r.own.name)+'</strong></span>'+
     '<b class="season-score">'+r.score+'</b>'+
     '<span class="season-clan right">'+htmlBadge(r.opponent.badge)+'<strong>'+esc(r.opponent.name)+'</strong></span></div>'+
     '<div class="season-round-meta">'+(r.teamSize?'<span>'+esc(r.teamSize)+'</span>':"")+'<span>'+esc(r.attacks)+'</span></div></div>';
 }).join("")+'</div>';
}
export function htmlPlayers(m){
 if(m.kind==="empty")return '<p class="season-empty">'+esc(m.text)+'</p>';
 return '<div class="season-info"><p>'+esc(m.intro)+'</p><details class="season-explain"><summary>'+esc(m.explainTitle)+'</summary><p>'+esc(m.explainText)+'</p></details></div>'+
 '<div class="season-player-scroll"><table class="season-player-table"><thead><tr>'+m.headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+
 m.rows.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong><small>'+esc(p.rh)+'</small></td><td>'+p.days+'</td><td>'+p.attacks+'</td><td>'+p.stars+'</td><td>'+p.average+'</td></tr>').join("")+'</tbody></table></div>';
}
// Kept for callers that still hand over the raw season/group summaries.
export const viewGroup=(s,g)=>htmlGroup(groupViewModel(s,g));
export const viewRounds=(s,g)=>htmlRounds(roundsViewModel(s,g));
export const viewPlayers=s=>htmlPlayers(playersViewModel(s));
const htmlView=(views,tab)=>tab==="group"?htmlGroup(views.group):tab==="players"?htmlPlayers(views.players):htmlRounds(views.rounds);

// Inline, read-only postseason recap in the original Plan view. Reuses the
// existing CWL-season source of truth; no player/lock/archival mutation.
// Three clear tabs replace the long all-in-one post-season scroll. The
// same underlying season/group functions power the existing full season view.
const RECAP_TABS=[["rounds","Kriegstage"],["group","Tabelle"],["players","Spieler"]];
/** Recap of the last CWL as a model (null without a verified snapshot). All three tab views are included; the tab is pure view state. */
export function postseasonRecapModel(profile,snapshot,group,lifecycle){
 if(lifecycle?.mode!=="postseason"||!snapshot?.season)return null;
 const model=summarizeCwlSeason({...profile,cwlLive:snapshot});
 if(!model)return null;
 const sameGroup=group?.season===model.season&&group?.clanTag===model.clanTag?group:null;
 const ranking=sameGroup?summarizeCwlGroup(sameGroup):null;
 const complete=lifecycle.verifiedAll===true||lifecycle.verifiedSeven===true;
 const total=model.warCount||7;
 const saved=Number.isInteger(lifecycle.savedDays)?lifecycle.savedDays:0;
 const status=complete?"Alle "+total+" Kriegstage abgeschlossen":
  saved===total?total+" von "+total+" Tagen gespeichert · einzelne Ergebnisse werden noch geprüft":
   saved+" von "+total+" Tagen gespeichert · letztes Ergebnis noch offen";
 return {kicker:"LETZTE CWL",title:dateLabel(model.season),status,complete,tabs:RECAP_TABS.map(([id,label])=>({id,label})),
  views:seasonViews(model,ranking),
  hint:complete?"":"Noch nicht alle Ergebnisse von Clash bestätigt. Die gespeicherten Werte bleiben sichtbar."};
}
export function renderRecapHtml(m,selectedTab="rounds"){
 if(!m)return "";
 const selected=m.tabs.some(t=>t.id===selectedTab)?selectedTab:"rounds";
 const nav='<div class="plan-postseason-tabs" role="tablist" aria-label="CWL-Rückblick">'+
  m.tabs.map(({id,label})=>'<button type="button" role="tab" data-postseason-tab="'+id+
   '" aria-selected="'+(id===selected)+'" tabindex="'+(id===selected?0:-1)+'"'+
   ' class="plan-postseason-tab'+(id===selected?' active':'')+'">'+label+'</button>').join("")+
  '</div>';
 return '<section class="plan-postseason-results" aria-label="CWL-Saisonrückblick">'+
  '<div class="plan-postseason-heading"><span class="view-lead-kicker">'+m.kicker+'</span>'+
  '<h3>'+esc(m.title)+'</h3>'+
  '<p class="statusline">'+esc(m.status)+'</p></div>'+
  nav+'<div class="plan-postseason-panel" role="tabpanel" data-postseason-panel="'+selected+'">'+
  htmlView(m.views,selected)+'</div>'+
  (m.hint?'<p class="plan-postseason-hint">'+esc(m.hint)+'</p>':'')+
  '</section>';
}
export function renderInlineCwlPostseason(profile,snapshot,group,lifecycle,selectedTab="rounds"){
 return renderRecapHtml(postseasonRecapModel(profile,snapshot,group,lifecycle),selectedTab);
}

/** Model of the season page (caption, plan hint, group/round/player views). `options` are those of createCwlSeasonView. */
export function seasonPageModel({getProfile,getSnapshot,getGroup,isConnected}){
 const connected=!!isConnected(),profile=getProfile(),snapshot=connected?getSnapshot?.():null;
 if(!connected)return {state:"offline",connected,caption:"Saisoninformationen sind mit einem verbundenen Cloud-Clan verfügbar.",
   message:"Verbinde einen Clan unter „Mehr → Clan & Konto“, um die CWL-Saison anzuzeigen. Dein lokales CWL-Archiv bleibt davon unabhängig.",
   shortcut:false,hint:""};
 const model=summarizeCwlSeason(snapshot?.season?{...profile,cwlLive:snapshot}:profile);
 if(!model)return {state:"empty",connected,caption:"Für diesen Clan wurden noch keine CWL-Gruppendaten gespeichert.",
   message:"Noch keine CWL verfügbar. Prüfe unter „Plan“, ob Clash die laufende Saison bereits freigegeben hat.",shortcut:false,hint:""};
 const groupRaw=getGroup?.();
 const group=groupRaw?.season===model.season&&groupRaw?.clanTag===model.clanTag?summarizeCwlGroup(groupRaw):null;
 const fresh=!!snapshot?.season&&snapshot.season===model.season;
 return {state:"ready",connected,season:model.season,fresh,
  shortcut:profile?.cwlLiveIgnoredSeason!==model.season,
  hint:dateLabel(model.season)+(group?" · "+group.clans.length+" Clans · "+group.known+" von "+group.expected+" Paarungen":" · "+model.available+" von "+(model.warCount||7)+" Gegnern bekannt"),
  caption:dateLabel(model.season)+" · "+
   (group?group.clans.length+" Clans · "+group.known+" von "+group.expected+" Paarungen bekannt":
    model.ended+" Kriege beendet · "+model.available+" von "+(model.warCount||7)+" Gegnern bekannt")+
   (fresh?" · aus Clash abgerufen":" · zuletzt gespeichert"),
  tabs:SEASON_TAB_LABELS.map(([id,label])=>({id,label})),views:seasonViews(model,group)};
}
export function createCwlSeasonView({getProfile,getSnapshot,getGroup,isConnected,refresh}){
 let tab="rounds";
 const host=$("cwlSeasonContent"),caption=$("cwlSeasonCaption"),switcher=$("cwlSeasonTabs"),refreshButton=$("cwlSeasonRefresh");
 if(!host||!caption||!switcher)return {render(){}};
 const buttons=[...switcher.querySelectorAll("[data-season-tab]")];
 function setTab(next){
   if(!["group","rounds","players"].includes(next))return;
   tab=next;for(const button of buttons){
     const selected=button.dataset.seasonTab===tab;
     button.classList.toggle("active",selected);
     button.setAttribute("aria-selected",String(selected));
     button.tabIndex=selected?0:-1;
   }
   render();
 }
 buttons.forEach(button=>button.addEventListener("click",()=>setTab(button.dataset.seasonTab)));
 switcher.addEventListener("keydown",e=>{
   if(!["ArrowLeft","ArrowRight"].includes(e.key))return;
   const index=["group","rounds","players"].indexOf(tab);
   const next=["group","rounds","players"][(index+(e.key==="ArrowRight"?1:2))%3];
   setTab(next);switcher.querySelector('[data-season-tab="'+next+'"]')?.focus();e.preventDefault();
 });
 refreshButton?.addEventListener("click",()=>{if(isConnected())refresh?.()});
 function render(){
   const page=seasonPageModel({getProfile,getSnapshot,getGroup,isConnected});
   const shortcut=$("planCwlSeasonEntry"),hint=$("planCwlSeasonHint");
   if(shortcut)shortcut.hidden=!(page.state==="ready"&&page.shortcut);
   if(hint&&page.state==="ready")hint.textContent=page.hint;
   if(refreshButton)refreshButton.hidden=!page.connected;
   caption.textContent=page.caption;
   if(page.state!=="ready"){host.innerHTML='<p class="season-empty">'+esc(page.message)+'</p>';return}
   host.innerHTML=htmlView(page.views,tab);
 }
 return {render,setTab};
}
