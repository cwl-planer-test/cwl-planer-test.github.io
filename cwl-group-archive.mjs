// Durable, read-only CWL group histories. Separate from the planner's own
// archived lineups. All queries use the logged-in Supabase session and RLS.
import {summarizeArchivedDeployments} from "./cwl-archived-deployments-core.mjs?v=1.29.0";
import {summarizeCwlGroup} from "./cwl-group-core.mjs?v=1.74.0";
import {unifyCwlArchiveSeasons} from "./cwl-unified-archive-core.mjs?v=1.18.1";
import {summarizeCwlSeason} from "./cwl-season-core.mjs?v=1.18.1";
import {roundsViewModel,playersViewModel,htmlRounds,htmlPlayers} from "./cwl-season-view.mjs?v=1.74.0";

import {safeBadgeUrl} from "./cwl-live-core.mjs?v=1.74.0";
const $=id=>document.getElementById(id);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=n=>Number(n).toLocaleString("de-AT",{maximumFractionDigits:1});
const month=season=>{
  const [y,m]=String(season).split("-").map(Number);
  return y&&m>=1&&m<=12?new Date(Date.UTC(y,m-1,1)).toLocaleDateString("de-AT",
    {month:"long",year:"numeric",timeZone:"UTC"}):String(season);
};
const safe=x=>safeBadgeUrl(x?.badgeUrl)||"";
const htmlBadge=url=>url?'<img class="season-badge" src="'+esc(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':
  '<span class="season-badge-fallback" aria-hidden="true">◇</span>';
const score=(m,s)=>s==="preparation"?"–":m?.stars===null||m?.stars===undefined?"–":String(m.stars);
// ---- Pure models; the old page draws them as HTML (html* below), the app shell draws them natively. ----
function groupTableModel(data){
  return {headers:["Platz","Clan","Siege","Sterne","Zerstörung Σ"],rows:data.clans.map(c=>({position:c.position,own:c.tag===data.clanTag,
    badge:safe(c),name:c.name,wins:c.wins,stars:c.stars,destruction:fmt(c.totalDestruction)}))};
}
function htmlGroupTable(m){
  return '<div class="season-group-scroll"><table class="season-group-table">'+
    '<thead><tr>'+m.headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+
    m.rows.map(c=>'<tr'+(c.own?' class="season-own-clan"':'')+'>'+
    '<td>'+c.position+'.</td><td><span class="season-clan">'+htmlBadge(c.badge)+'<strong>'+esc(c.name)+'</strong></span></td>'+
    '<td>'+c.wins+'</td><td><strong>'+c.stars+'</strong></td><td>'+c.destruction+'</td></tr>').join("")+
    '</tbody></table></div>';
}
// A lineage-safe lookup. Never match a roster just by a displayed month name.
const key=(season,day)=>String(season)+"|"+Number(day);
const validTag=x=>/^#[0289PYLQGRJCUV]{3,15}$/.test(String(x||""));
function extractLineup(profile,season,day,warTag,clanTag){
  const snapshots=[];
  if(profile?.cwlLive?.season===season)snapshots.push(profile.cwlLive);
  for(const archived of (Array.isArray(profile?.archives)?profile.archives:[]))
    if(archived?.cwlLive?.season===season)snapshots.push(archived.cwlLive);
  const candidates=snapshots.map(s=>{
    if(s.clanTag!==clanTag)return null;
    const r=(s.rounds||[]).find(x=>x?.day===day&&x.available&&x.warTag===warTag&&
      ["inWar","warEnded"].includes(x.state));
    if(!r||r.clan?.tag!==clanTag||!Array.isArray(r.clan?.members)||
       r.clan.members.length!==r.teamSize)return null;
    return {source:"clash",state:r.state,members:r.clan.members};
  }).filter(Boolean).sort((a,b)=>Number(b.state==="warEnded")-Number(a.state==="warEnded")||
    b.members.reduce((n,m)=>n+(m.attacks?.length||0),0)-
    a.members.reduce((n,m)=>n+(m.attacks?.length||0),0));
  if(candidates.length)return candidates[0];
  // A manually locked lineup from an older plan is still useful, but is
  // labelled as planning data, never misrepresented as an API-confirmed team.
  for(const archived of (Array.isArray(profile?.archives)?profile.archives:[])){
    if(archived?.cwlLive?.season!==season||archived.cwlLive.clanTag!==clanTag)continue;
    const dayLineup=(archived.lineups||[]).find(l=>l?.day===day);
    if(!dayLineup||!Array.isArray(dayLineup.lineup))continue;
    const players=new Map((archived.players||[]).map(p=>[p.id,p]));
    const members=dayLineup.lineup.map(id=>{
      const m=dayLineup.snapshots?.[id]||players.get(id);
      return m?{name:m.name||"Unbekannt",tag:m.playerTag||"",townHallLevel:m.townHall??null,
        attacks:null}:null;
    }).filter(Boolean);
    if(members.length)return {source:"plan",state:"archived",members};
  }
  return null;
}
function ownLineupForDay(group,day,rows,profile){
  const round=group.rounds.find(r=>r.day===day);
  const own=round?.matches.find(m=>m.available&&["inWar","warEnded"].includes(m.state)&&
    (m.clan.tag===group.clanTag||m.opponent.tag===group.clanTag));
  if(!own)return null;
  const server=rows.find(x=>x.season===group.season&&x.day===day&&
    x.war_tag===own.warTag&&["inWar","warEnded"].includes(x.state)&&
    Array.isArray(x.lineup_json?.members)&&x.lineup_json.members.length===x.team_size);
  if(server)return {source:"clash",state:server.state,members:server.lineup_json.members};
  return extractLineup(profile,group.season,day,own.warTag,group.clanTag);
}
function lineupModel(lineup,season,day){
  if(!lineup?.members?.length)return null;
  const trusted=lineup.source==="clash";
  const status=trusted?(lineup.state==="warEnded"?"Clash · Krieg abgeschlossen":"Clash · Aufstellung fix"):
    "Aus dem Planarchiv · nicht mit Clash abgeglichen";
  return {key:"roster:"+season+":"+day,heading:"Unser Team · "+lineup.members.length+" Spieler",status,
    rows:lineup.members.map(m=>{
      const hasAttacks=Array.isArray(m.attacks);
      const hits=hasAttacks?m.attacks.filter(a=>Number.isInteger(a?.stars)&&a.stars>=0&&a.stars<=3):[];
      const th=Number.isInteger(m.townHallLevel)?"RH "+m.townHallLevel:"";
      const stat=hasAttacks?hits.length+" Angr. · "+hits.reduce((sum,a)=>sum+a.stars,0)+"★":"";
      return {name:m.name||m.tag||"Spieler",meta:[th,stat].filter(Boolean).join(" · ")};
    })};
}
function htmlLineup(m){
  if(!m)return "";
  return '<details class="season-archive-lineup" data-archive-key="'+esc(m.key)+'"><summary><span>'+esc(m.heading)+'</span><small>'+esc(m.status)+'</small></summary>'+
    '<div class="season-archive-roster">'+m.rows.map(r=>'<div class="season-archive-player"><strong>'+esc(r.name)+'</strong>'+
      (r.meta?'<small>'+esc(r.meta)+'</small>':"")+'</div>').join("")+'</div></details>';
}
function groupRoundsModel(data,ownRows,profile){
  return data.rounds.map(round=>{
    const lineup=lineupModel(ownLineupForDay(data,round.day,ownRows,profile),data.season,round.day);
    const ownPlayed=round.matches.some(m=>m.available&&["inWar","warEnded"].includes(m.state)&&
      (m.clan.tag===data.clanTag||m.opponent.tag===data.clanTag));
    return {key:"round:"+data.season+":"+round.day,heading:"Runde "+round.day+" · "+round.matches.filter(m=>m.available).length+" Begegnungen bekannt",
      empty:"Keine Begegnungen gespeichert.",
      matches:round.matches.map(m=>!m.available?{available:false,text:"Begegnung nicht gespeichert"}:
        {available:true,own:m.clan.tag===data.clanTag||m.opponent.tag===data.clanTag,
         clan:{badge:safe(m.clan),name:m.clan.name},score:score(m.clan,m.state)+" : "+score(m.opponent,m.state),
         state:({warEnded:"Beendet",inWar:"Läuft",preparation:"Vorbereitung"}[m.state]||"Unbekannt"),
         opponent:{badge:safe(m.opponent),name:m.opponent.name}}),
      lineup,note:!lineup&&ownPlayed?"Unsere Aufstellung ist für diese Runde noch nicht archiviert.":""};
  });
}
function htmlGroupRounds(rounds){
  return '<div class="season-group-archive-rounds">'+rounds.map(round=>
    '<details class="season-archive-round" data-archive-key="'+esc(round.key)+'"><summary>'+esc(round.heading)+'</summary>'+
    '<div class="season-group-matches">'+(round.matches.length?round.matches.map(m=>{
      if(!m.available)return '<div class="season-group-match season-missing">'+esc(m.text)+'</div>';
      return '<div class="season-group-match'+(m.own?' season-own-match':'')+'">'+
        '<span class="season-clan">'+htmlBadge(m.clan.badge)+'<strong>'+esc(m.clan.name)+'</strong></span>'+
        '<span class="season-group-score"><b>'+m.score+'</b><small>'+esc(m.state)+'</small></span>'+
        '<span class="season-clan right">'+htmlBadge(m.opponent.badge)+'<strong>'+esc(m.opponent.name)+'</strong></span></div>';
    }).join(""):'<p class="season-empty">'+esc(round.empty)+'</p>')+'</div>'+
    (round.lineup?htmlLineup(round.lineup):round.note?'<p class="statusline">'+esc(round.note)+'</p>':"")+
    '</details>').join("")+'</div>';
}
// Group standings and the saved planner are separate sources. In particular,
// one confirmed own final war must never imply 28 finished group encounters.
function archiveStatus(data,ownRows){
  const inWar=data.rounds.reduce((n,r)=>n+r.matches.filter(m=>m.available&&m.state==="inWar").length,0);
  const outstanding=Math.max(0,data.expected-data.ended);
  const ownGroupBehind=data.rounds.some(r=>r.matches.some(m=>
    m.available&&m.state!=="warEnded"&&
    (m.clan.tag===data.clanTag||m.opponent.tag===data.clanTag)&&
    ownRows.some(saved=>saved.season===data.season&&saved.day===r.day&&
      saved.war_tag===m.warTag&&saved.state==="warEnded")));
  if(data.complete)return {label:"Abgeschlossen",note:"Alle Gruppenspiele sind mit Endstand gespeichert."};
  if(ownGroupBehind)return {label:"Gruppenstand veraltet",
    note:"Euer eigener letzter Krieg ist bereits als beendet gespeichert. Die Gruppenübersicht zeigt für ihn noch einen älteren Stand. "+
      "Die übrigen Gruppenspiele werden erst nach bestätigtem Endstand als abgeschlossen gezählt."};
  if(data.missing>0)return {label:"Ergebnisse fehlen",
    note:"Für "+data.missing+" Begegnung"+(data.missing===1?"":"en")+" fehlen gespeicherte Clash-Ergebnisse. "+
      "Die Tabelle ist deshalb noch vorläufig."};
  if(inWar>0)return {label:outstanding+" Ergebnisse offen",
    note:"Im zuletzt gespeicherten Clash-Gruppenstand sind noch "+inWar+
      " Begegnung"+(inWar===1?"":"en")+" als laufend eingetragen. "+
      "Der eigene Plan kann trotzdem bereits abgeschlossen sein."};
  return {label:"Stand vorläufig",
    note:"Der gespeicherte Gruppenstand reicht noch nicht für eine endgültige Tabelle."};
}

function ownWarsFromGroup(group){
  if(!group)return null;
  const rounds=group.rounds.map(round=>{
    const match=round.matches.find(m=>m.available&&
      (m.clan.tag===group.clanTag||m.opponent.tag===group.clanTag));
    if(!match)return {day:round.day,available:false,state:"unknown"};
    const ourSide=match.clan.tag===group.clanTag?match.clan:match.opponent;
    const opponent=ourSide===match.clan?match.opponent:match.clan;
    return {day:round.day,available:true,state:match.state,warTag:match.warTag,
      teamSize:match.teamSize,own:{...ourSide},opponent:{...opponent}};
  });
  return {season:group.season,clanTag:group.clanTag,warCount:group.warCount,
    rounds,available:rounds.filter(r=>r.available).length,
    ended:rounds.filter(r=>r.state==="warEnded").length,players:[],opponents:[]};
}
function ownVerifiedRows(group,rows){
  if(!group)return [];
  const officialTags=new Set(group.rounds.flatMap(r=>r.matches
    .filter(m=>m.available&&(m.clan.tag===group.clanTag||
      m.opponent.tag===group.clanTag)).map(m=>m.warTag)));
  return rows.filter(r=>r.season===group.season&&officialTags.has(r.war_tag)&&
    ["warEnded","inWar"].includes(r.state)&&Array.isArray(r.lineup_json?.members)&&
    r.lineup_json.members.length===r.team_size);
}
function playersFromRows(rows){
  const byTag=new Map();
  for(const r of rows){
    for(const p of r.lineup_json.members){
      if(!validTag(p?.tag))continue;
      let record=byTag.get(p.tag);
      if(!record){record={tag:p.tag,name:String(p.name||p.tag),
        townHallLevel:p.townHallLevel??null,days:0,attacks:0,stars:0};
        byTag.set(p.tag,record)}
      record.days++;
      for(const a of (Array.isArray(p.attacks)?p.attacks:[])){
        if(!Number.isInteger(a?.stars)||a.stars<0||a.stars>3)continue;
        record.attacks++;record.stars+=a.stars;
      }
    }
  }
  return [...byTag.values()].map(r=>({...r,averageStars:r.attacks?r.stars/r.attacks:null}))
    .sort((a,b)=>b.stars-a.stars||b.attacks-a.attacks||
      a.name.localeCompare(b.name,"de"));
}
function selectSeasonModel(item,ownRows){
  const archive=item.plans.find(p=>{
    const snapshot=p.cwlLive;
    if(!snapshot?.season||!Array.isArray(snapshot.rounds))return false;
    // Even an old unlinked plan may display its *own* saved war history.
    // It must not be merged with an unrelated Clash group by month alone.
    return item.season? snapshot.season===item.season&&
      snapshot.clanTag===item.clanTag : /^20\d{2}-(0[1-9]|1[0-2])$/.test(snapshot.season);
  });
  const source=archive?.cwlLive;
  const saved=source?summarizeCwlSeason({name:archive?.label||"",cwlLive:source}):null;
  const verified=item.group?ownWarsFromGroup(item.group):null;
  if(!saved)return verified;
  if(!verified)return saved;
  // A finished official group score takes precedence over an older,
  // still-in-war planner snapshot of the exact same war.
  const rounds=saved.rounds.map(r=>{
    const fromGroup=verified.rounds.find(m=>m.day===r.day&&m.available&&
      m.warTag===r.warTag&&m.state==="warEnded");
    return fromGroup?{...r,...fromGroup}:r;
  });
  return {...saved,rounds,ended:rounds.filter(r=>r.state==="warEnded").length};
}
function evidenceModel(plan,group,ownRows){
 const history=summarizeArchivedDeployments({plan,group,ownRows});
 const {players,warCount,plannedDays,actualDays,endedDays,completeHistory}=history;
 const quality=endedDays+"/"+warCount+" Kriegstage mit vollständigem Clash-Endstand · "+
   actualDays+" Tagesaufstellungen aus Clash gesichert"+
   (plan?" · "+plannedDays+" Tage im damaligen Plan":"");
 const role=p=>p.role||"–";
 const target=p=>!p.knownGoal?"–":p.goal===null?"Automatisch":p.goal+" Tage";
 const stars=p=>p.completed?p.stars+"★":"–";
 const bonus=p=>p.goal8==="reached"?(completeHistory?"8★ erreicht":"mind. 8★ belegt"):
   p.goal8==="below"?"unter 8★":"nicht sicher belegt";
 const shownDay=(p,i)=>{
   const cell=p.days[i];
   if(cell?.actual&&cell.ended)return String(cell.stars)+"★";
   if(cell?.actual)return "✓";
   if(cell?.planned)return "P";
   return history.verifiedDays.includes(i+1)?"–":"?";
 };
 return {title:"Einsatzhäufigkeit · Plan und Clash",
  summary:quality+". Geplant ist nicht gleich tatsächlich in Clash aufgestellt; ein bestätigter Kader ist noch kein ausgeführter Angriff.",
  notes:plan?.deploymentSnapshot?.version===1?
   "Fix-/Rotationsstatus und Einsatzziel: gespeicherter Stand bei Archivierung, nicht rückwirkend aus heutigen Mitgliedern berechnet.":
   "Alte Einsatzziele und Fix-/Rotationsangaben sind hier nicht überliefert (–).",
  empty:"Keine historischen Einsatz- oder Aufstellungsdaten für diese Saison gespeichert.",
  tableLabel:"Historische CWL-Einsatzhäufigkeit",
  headers:["Spieler","Damals","Ziel","Plan","In Clash","Angriffe","Sterne","8★"],
  rows:players.map(p=>({name:p.name,tag:p.tag||"",role:role(p),target:target(p),planned:p.planned+"×",actual:p.actual+"×",
    attacks:p.completed?String(p.attacks):"–",stars:stars(p),bonus:bonus(p)})),
  dayView:players.length?{key:"days:"+(plan?.id||group?.season||"only"),
    summary:"Tagesmatrix anzeigen · P = geplant, ✓ = Clash-Aufstellung, n★ = bestätigter Tages-Endstand",
    note:"? = kein vollständiger Clash-Beleg; – = nicht in der bekannten Clash-Aufstellung. Ein P ohne Clash-Beleg beweist keinen tatsächlichen Einsatz.",
    tableLabel:"Historische CWL-Tagesmatrix",
    headers:["Spieler",...Array.from({length:warCount},(_,i)=>"Tag "+(i+1))],
    rows:players.map(p=>({name:p.name,tag:p.tag||"",cells:Array.from({length:warCount},(_,i)=>shownDay(p,i))}))}:null};
}
function htmlEvidence(m){
 const label=p=>'<strong>'+esc(p.name)+'</strong>'+(p.tag?'<small>'+esc(p.tag)+'</small>':"");
 const table=m.rows.length?
   '<div class="archive-evidence-scroll"><table class="archive-evidence-table" aria-label="'+esc(m.tableLabel)+'">'+
   '<thead><tr>'+m.headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead>'+
   '<tbody>'+m.rows.map(p=>'<tr><td>'+label(p)+'</td><td>'+esc(p.role)+'</td><td>'+esc(p.target)+'</td>'+
   '<td>'+p.planned+'</td><td>'+p.actual+'</td><td>'+p.attacks+'</td><td>'+p.stars+'</td><td>'+esc(p.bonus)+'</td></tr>').join("")+'</tbody></table></div>':
   '<p class="season-empty">'+esc(m.empty)+'</p>';
 const d=m.dayView;
 const dayView=d?
   '<details class="archive-evidence-day" data-archive-key="'+esc(d.key)+'">'+
   '<summary>'+esc(d.summary)+'</summary>'+
   '<p class="archive-evidence-note">'+esc(d.note)+'</p>'+
   '<div class="archive-evidence-scroll"><table class="archive-evidence-table" aria-label="'+esc(d.tableLabel)+'">'+
   '<thead><tr>'+d.headers.map(x=>'<th>'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+
   d.rows.map(p=>'<tr><td>'+label(p)+'</td>'+p.cells.map(c=>'<td>'+esc(c)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div></details>':"";
 return '<div class="archive-evidence"><h4>'+esc(m.title)+'</h4><p class="archive-evidence-note">'+esc(m.summary)+'</p>'+
   '<p class="archive-evidence-note">'+esc(m.notes)+'</p>'+table+dayView+'</div>';
}
function savedPlanModel(plan,index,showDelete,group,ownRows){
 const lineups=(Array.isArray(plan.lineups)?plan.lineups:[])
  .filter(x=>Number.isInteger(x?.day)&&Array.isArray(x.lineup))
  .sort((a,b)=>a.day-b.day);
 const names=new Map((Array.isArray(plan.players)?plan.players:[])
  .map(p=>[String(p.id),String(p.name||"Unbekannt")]));
 return {id:String(plan.id),key:"plan:"+plan.id,open:index===0,
  summary:(plan.label||"Gespeicherter Plan")+" · "+lineups.length+" gesicherte Planaufstellungen",
  description:lineups.length+"/"+Number(plan.days||7)+" Tage als Plan gesichert · "+Number(plan.slots||15)+"vs"+Number(plan.slots||15)+
    (plan.complete?" · Plan vollständig":" · Plan unvollständig"),
  evidence:evidenceModel(plan,group,ownRows),
  rosters:lineups.length?{key:"rosters:"+plan.id,summary:"Damals gesicherte Plan-Aufstellungen ansehen",
    days:lineups.map(lineup=>({key:"saved:"+plan.id+":"+lineup.day,heading:"Tag "+lineup.day+" · "+lineup.lineup.length+" im gespeicherten Plan",
      players:lineup.lineup.map(id=>lineup.snapshots?.[id]?.name||names.get(String(id))||"Unbekannt")}))}:null,
  deleteLabel:showDelete?"Diesen gespeicherten Plan löschen":""};
}
function htmlSavedPlan(m){
 return '<details class="archive-saved-plan" data-archive-key="'+esc(m.key)+'"'+(m.open?' open':'')+'><summary>'+esc(m.summary)+'</summary>'+
   '<p class="statusline">'+esc(m.description)+'</p>'+htmlEvidence(m.evidence)+
   (m.rosters?'<details class="archive-evidence-day" data-archive-key="'+esc(m.rosters.key)+'">'+
     '<summary>'+esc(m.rosters.summary)+'</summary>'+
     '<div class="season-group-archive-rounds">'+m.rosters.days.map(d=>'<details class="season-archive-lineup" data-archive-key="'+esc(d.key)+'">'+
       '<summary>'+esc(d.heading)+'</summary><div class="season-archive-roster">'+
       d.players.map(n=>'<div class="season-archive-player"><strong>'+esc(n)+'</strong></div>').join("")+'</div></details>').join("")+'</div></details>':"")+
   (m.deleteLabel?'<div class="archive-plan-danger"><button type="button" class="btn small danger" data-unified-delete-id="'+
     esc(m.id)+'">'+esc(m.deleteLabel)+'</button></div>':"")+
   '</details>';
}
function paneModel(item,tab,ownRows,profile,canDelete){
  const group=item.group,model=selectSeasonModel(item,ownRows);
  if(tab==="rounds")return model?{kind:"rounds",view:roundsViewModel(model,null)}:
    {kind:"empty",text:"Für diese CWL wurden keine Kriegsergebnisse gespeichert. Aufstellungen findest du unter „Einsätze“."};
  if(tab==="group")return group?{kind:"group",table:groupTableModel(group),
    matches:{key:"matches:"+item.id,summary:"Alle Begegnungen ansehen",rounds:groupRoundsModel(group,ownRows,profile)},
    provisional:!group.complete?"Die Tabelle ist vorläufig: "+group.ended+" von "+group.expected+" Gruppenspielen sind mit Endstand gespeichert.":""}:
    {kind:"empty",text:"Für diese CWL wurde keine Gruppentabelle gespeichert. Deine eigenen Aufstellungen bleiben erhalten."};
  if(tab==="players"){
    const verified=playersFromRows(ownVerifiedRows(group,ownRows));
    const saved=model?.players||[];
    // A partial server roster must not hide more complete, independently
    // archived player results from the same verified CWL season.
    const attackCount=list=>list.reduce((n,p)=>n+(Number(p.attacks)||0),0);
    const rows=attackCount(verified)>attackCount(saved)?verified:
      saved.length?saved:verified;
    return rows.length?{kind:"players",view:playersViewModel({...model,players:rows})}:
      {kind:"empty",text:"Keine einzelnen Spielerangriffe aus dieser CWL gespeichert. Die Einsatzhäufigkeit findest du unter „Einsätze“."};
  }
  return item.plans.length?{kind:"plans",plans:item.plans.map((p,i)=>savedPlanModel(p,i,canDelete,group,ownRows))}:
    {kind:"evidence",evidence:evidenceModel(null,group,ownRows)};
}
function htmlPane(pane){
  if(pane.kind==="empty")return '<p class="season-empty">'+esc(pane.text)+'</p>';
  if(pane.kind==="rounds")return htmlRounds(pane.view);
  if(pane.kind==="players")return htmlPlayers(pane.view);
  if(pane.kind==="group")return htmlGroupTable(pane.table)+
    '<details class="archive-all-matches" data-archive-key="'+esc(pane.matches.key)+'"><summary>'+esc(pane.matches.summary)+'</summary>'+
    htmlGroupRounds(pane.matches.rounds)+'</details>'+
    (pane.provisional?'<p class="statusline">'+esc(pane.provisional)+'</p>':"");
  if(pane.kind==="plans")return '<div class="archive-deployment-content">'+pane.plans.map(htmlSavedPlan).join("")+'</div>';
  return htmlEvidence(pane.evidence);
}
const archiveTabs=[["rounds","Kriegstage"],["group","Tabelle"],
  ["players","Spieler"],["deployments","Einsätze"]];
export function createCwlGroupArchiveView({
  sb,getClanId,isConnected,getClanTag=()=>null,getProfile=()=>null,
  isViewer=()=>false,onDeletePlan=null,refreshFromClash=null
}){
  let rows=[],ownRows=[],loadedId=null,requestSerial=0,busy=false,loadError=false;
  const selected=new Map();
  const host=$("cwlGroupArchiveContent"),refresh=$("cwlGroupArchiveRefresh");
  const viewActive=()=>$("view-archive")?.classList.contains("active")===true||/^#\/archiv/.test(globalThis.location?.hash||""); // the app shell shows the archive under #/archiv
  if(!host)return {open(){},openLatestDeployments(){},invalidate(){},model:()=>null,subscribe:()=>()=>{},deletePlan:async()=>({ok:false,reason:"unavailable"}),refresh:async()=>({ok:false,reason:"unavailable"})};
  const current=()=>isConnected()?getClanId():null;
  function replaceContent(html){
    const previous=new Map([...host.querySelectorAll('details[data-archive-key]')]
      .map(node=>[node.dataset.archiveKey,node.open]));
    const active=host.contains(document.activeElement)?document.activeElement:null;
    const focusKey=active?.closest?.('details[data-archive-key]')?.dataset.archiveKey;
    const onSummary=active?.tagName==="SUMMARY";
    host.innerHTML=html;
    for(const node of host.querySelectorAll('details[data-archive-key]'))
      if(previous.has(node.dataset.archiveKey))node.open=previous.get(node.dataset.archiveKey);
    if(focusKey&&onSummary){
      const node=[...host.querySelectorAll('details[data-archive-key]')]
        .find(n=>n.dataset.archiveKey===focusKey);
      node?.querySelector(":scope > summary")?.focus({preventScroll:true});
    }
  }
  // Everything the page shows, as plain data (the old page draws it as HTML, the app shell natively).
  function model(){
    const profile=getProfile?.()||{};
    const entries=unifyCwlArchiveSeasons(rows,profile.archives,getClanTag?.());
    const base={connected:!!current(),busy,loadError,refreshVisible:!!current(),
      loadingText:"Gespeicherte CWLs werden geladen …",
      emptyText:"Noch keine CWL archiviert. Nach einer CWL findest du hier die Ergebnisse und gespeicherten Aufstellungen.",
      errorText:"Die Gruppendaten konnten derzeit nicht geladen werden. Deine gespeicherten Pläne bleiben verfügbar.",
      tabs:archiveTabs.map(([id,label])=>({id,label})),entries:[]};
    if(!entries.length)return {...base,state:busy?"loading":"empty"};
    const canDelete=!isViewer?.()&&typeof onDeletePlan==="function";
    return {...base,state:"list",entries:entries.map(item=>{
      const group=item.group,plan=item.plans[0];
      const status=group?archiveStatus(group,ownRows):{
        label:"Plan gespeichert",note:"Für diesen Plan liegt keine verbundene Gruppentabelle vor."};
      const played=plan?Math.max(Number(plan.playedCount)||0,Array.isArray(plan.lineups)?plan.lineups.length:0):null;
      const total=plan?Number(plan.days)||7:group?.warCount||7;
      const meta=[
        group?group.clans.length+' Clans · '+group.ended+'/'+group.expected+' Gruppenspiele':null,
        played!==null?played+'/'+total+' eigene Tage':null,
        Number.isInteger(plan?.slots)?plan.slots+'vs'+plan.slots:null
      ].filter(Boolean).join(' · ');
      const checked=group?new Date(item.groupRow?.updated_at):null;
      const savedAt=checked&&!Number.isNaN(checked.getTime())?
        checked.toLocaleString("de-AT",{dateStyle:"short",timeStyle:"short"}):null;
      return {id:item.id,label:item.label,meta:meta||"Gespeicherter CWL-Plan",statusLabel:status.label,
        intro:group?status.note+(savedAt?' · Gruppenstand: '+savedAt:""):
          "Aus deinem Planarchiv. Keine Gruppendaten mit derselben bestätigten Clan-Kennung vorhanden.",
        panes:Object.fromEntries(archiveTabs.map(([id])=>[id,paneModel(item,id,ownRows,profile,canDelete)]))};
    })};
  }
  function paint(){
    if(refresh)refresh.hidden=!current();
    if(refresh){if(busy)refresh.setAttribute("data-cwl-loading","true");else refresh.removeAttribute("data-cwl-loading")}
    const m=model();
    if(m.state==="loading"){
      replaceContent('<p class="season-empty" role="status" data-cwl-loading="true">'+esc(m.loadingText)+'</p>');
      return;
    }
    if(m.state==="empty"){
      replaceContent('<p class="season-empty">'+esc(m.emptyText)+'</p>');
      return;
    }
    replaceContent((m.loadError?'<p class="statusline">'+esc(m.errorText)+'</p>':"")+
      '<div class="season-group-archive-list">'+m.entries.map(item=>{
      const tab=selected.get(item.id)||"rounds";
      const tabs='<div class="plan-postseason-tabs archive-season-tabs" role="tablist" aria-label="Saisonrückblick">'+
        m.tabs.map(({id,label})=>'<button type="button" role="tab" data-unified-archive-tab="'+id+
          '" class="plan-postseason-tab'+(id===tab?' active':'')+'" aria-selected="'+
          (id===tab)+'" tabindex="'+(id===tab?0:-1)+'">'+label+'</button>').join("")+'</div>';
      return '<details class="season-archive-item" data-archive-key="'+esc(item.id)+'">'+
        '<summary><span><strong>'+esc(item.label)+'</strong><small>'+esc(item.meta)+
        '</small></span><span class="season-archive-chip">'+esc(item.statusLabel)+'</span></summary>'+
        '<div class="season-archive-body"><p class="statusline">'+esc(item.intro)+'</p>'+tabs+
        '<div class="plan-postseason-panel archive-season-panel" role="tabpanel" data-unified-panel="'+tab+'">'+
        htmlPane(item.panes[tab])+'</div></div></details>';
    }).join("")+'</div>');
  }
  function render(){try{paint()}finally{emitChange()}}
  // Listeners (the app shell) read the model again after each paint of the old page; the shell never has a second instance.
  const listeners=new Set();
  const emitChange=()=>{for(const fn of [...listeners])try{fn()}catch(e){console.warn("Archiv-Abo:",String(e?.message||e))}};
  async function deletePlan(id){
    if(isViewer?.()||typeof onDeletePlan!=="function")return {ok:false,reason:"unavailable"};
    const changed=await onDeletePlan(String(id));
    if(changed){render();return {ok:true}}
    return {ok:false,reason:"cancelled"};
  }
  host.addEventListener("click",async event=>{
    const tabButton=event.target.closest("[data-unified-archive-tab]");
    if(tabButton&&host.contains(tabButton)){
      const box=tabButton.closest("details[data-archive-key]");
      if(!box)return;
      const tab=tabButton.dataset.unifiedArchiveTab;
      if(!archiveTabs.some(([id])=>id===tab))return;
      selected.set(box.dataset.archiveKey,tab);
      const key=box.dataset.archiveKey;
      render();
      const currentBox=[...host.querySelectorAll('details.season-archive-item')]
        .find(node=>node.dataset.archiveKey===key);
      currentBox?.querySelector('[data-unified-archive-tab="'+tab+'"]')
        ?.focus({preventScroll:true});
      return;
    }
    const remove=event.target.closest("[data-unified-delete-id]");
    if(remove&&host.contains(remove)&&!isViewer?.()&&typeof onDeletePlan==="function"){
      event.preventDefault();
      await deletePlan(remove.dataset.unifiedDeleteId);
    }
  });
  async function open(force=false){
    const id=current(),token=++requestSerial;
    if(!id){
      loadedId=null;rows=[];ownRows=[];busy=false;loadError=false;
      render();return;
    }
    if(!force&&loadedId===id&&!busy){render();return}
    const sameClan=loadedId===id;
    if(!sameClan){rows=[];ownRows=[];selected.clear()}
    busy=true;loadError=false;
    if(!sameClan||!rows.length)render();
    else refresh?.setAttribute("data-cwl-loading","true");
    try{
      const {data,error}=await sb.from("cwl_group_archives")
        .select("season,group_json,updated_at")
        .eq("clan_id",id).order("season",{ascending:false}).limit(18);
      if(token!==requestSerial||id!==current())return;
      if(error)throw error;
      let rosters={data:[],error:null};
      try{rosters=await sb.from("cwl_own_lineup_archives")
        .select("season,day,war_tag,state,team_size,lineup_json,updated_at")
        .eq("clan_id",id).order("season",{ascending:false}).limit(140)}
      catch{rosters={data:[],error:true}}
      if(token!==requestSerial||id!==current())return;
      loadedId=id;rows=Array.isArray(data)?data:[];
      ownRows=!rosters.error&&Array.isArray(rosters.data)?rosters.data:ownRows;
      busy=false;loadError=false;render();
    }catch(error){
      if(token!==requestSerial||id!==current())return;
      busy=false;loadError=true;
      if(loadedId===id&&rows.length){
        if(refresh)refresh.title="Clash-Abgleich gerade nicht möglich; gespeicherte Daten bleiben sichtbar.";
        render();return;
      }
      loadedId=id;rows=[];ownRows=[];render();
    }
  }
  // Only a deliberate shortcut selects and opens the newest archived CWL.
  // Normal archive navigation retains its existing tab and accordion behavior.
  async function openLatestDeployments(){
    const id=current(),expectedSerial=requestSerial+1;
    await open();
    if(expectedSerial!==requestSerial||id!==current()||
       !viewActive())return;
    // The shared archive join already orders official seasons first, newest
    // first, and keeps unverified plans separate. Never use a month label
    // as proof of an official season or reach across a clan boundary.
    const entries=unifyCwlArchiveSeasons(rows,getProfile?.()?.archives,getClanTag?.());
    const newest=entries[0];
    if(!newest)return;
    selected.set(newest.id,"deployments");
    render();
    const box=[...host.querySelectorAll("details.season-archive-item")]
      .find(node=>node.dataset.archiveKey===newest.id);
    if(!box)return;
    box.open=true;
    box.querySelector('[data-unified-archive-tab="deployments"]')?.focus({preventScroll:true});
    box.scrollIntoView?.({block:"nearest"});
  }
  refresh?.addEventListener("click",async()=>{
    if(refresh.disabled)return;
    refresh.disabled=true;refresh.setAttribute("data-cwl-loading","true");
    try{
      if(typeof refreshFromClash==="function")await refreshFromClash();
      await open(true);
    }finally{refresh.disabled=false;if(!busy)refresh.removeAttribute("data-cwl-loading")}
  });
  async function refreshArchive(){
    if(!current())return {ok:false,reason:"unavailable"};
    try{if(typeof refreshFromClash==="function")await refreshFromClash();await open(true);return {ok:true}}
    catch{return {ok:false,reason:"failed"}}
  }
  return {open,openLatestDeployments,model,subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn)},deletePlan,refresh:refreshArchive,invalidate(){
    requestSerial++;
    const id=current(),changed=loadedId!==null&&loadedId!==id;
    if(changed){loadedId=null;rows=[];ownRows=[];busy=false;selected.clear()}
    if(viewActive())void open(true);
  },render};
}
