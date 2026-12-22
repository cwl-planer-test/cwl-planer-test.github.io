// TEST-Labor #494 Etappe C: deterministische Simulation. Reine Funktionen, keine Netzwerk-/DB-Zugriffe.
// Erzeugt Clash-API-förmige Antworten (Quelle "synthetic"), die durch die ECHTE Collector-Fachlogik
// (buildWarSnapshot) laufen. Es werden nie Endwerte direkt in die UI/DB geschrieben.
import {buildWarSnapshot,tag} from "./cwl-lab-collector-core.mjs";
import {normalizeRankedSnapshot,chooseRankedSnapshot} from "./cwl-lab-collector-ranked-snapshot.mjs";
import {normalizeBattleLog} from "./cwl-lab-collector-grind-battle-normalizer.mjs";
import {raidObservationBatch} from "./cwl-lab-collector-grind-activity-sources.mjs";
import {rosterEvidence} from "./cwl-lab-collector-roster.mjs";

export const SOURCE_MODES=Object.freeze(["live","recorded","synthetic"]);
const TAGCHARS="0289PYLQGRJCUV";
export function prng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
export const pt=(n,p="2")=>"#"+p+"P"+TAGCHARS[Math.floor(n/14)%14]+TAGCHARS[n%14]+"0";
const iso=ms=>new Date(ms).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,".000Z");

/** Eine Kriegsantwort im Clash-Format. attackShare: Anteil der Angriffe, die schon gesetzt sind. */
export function makeWar({seed,clanTag,oppTag,size=10,startMs,state,attackSlots=2,attackShare=1,forgetPlayers=[],partialRoster=false}){
 const rnd=prng(seed),own=[],opp=[];
 for(let i=0;i<size;i++){own.push({tag:pt(i,"2"),name:"Sim "+(i+1),townhallLevel:12+(i%6),mapPosition:i+1,attacks:[]});
  opp.push({tag:pt(i,"8"),name:"Gegner "+(i+1),townhallLevel:12+((i+2)%6),mapPosition:i+1,attacks:[]})}
 // Alle möglichen Angriffe in fester Reihenfolge ziehen (Zufall unabhängig von Filtern). Angriffe sind unveränderlich:
 // ein früherer Zwischenstand ist immer ein Präfix des späteren; "vergessene" Angriffe existieren in keinem Stand.
 const all=[];
 for(let i=0;i<size;i++)for(let a=0;a<attackSlots;a++){
  const s=Math.floor(rnd()*4),dr=rnd(),dd=rnd(),d=s===3?100:Math.floor(dd*(s===0?50:99));
  if(forgetPlayers.includes(i)&&a===attackSlots-1)continue;
  all.push({i,s,d,def:Math.floor(dr*size)});
 }
 const shown=all.slice(0,Math.round(all.length*attackShare));
 let order=0,stars=0,att=0,dest=0;
 for(const x of shown){
  own[x.i].attacks.push({attackerTag:own[x.i].tag,defenderTag:opp[x.def].tag,stars:x.s,destructionPercentage:x.d,order:++order});
  stars+=x.s;att++;dest+=x.d;
 }
 const end=startMs+(attackSlots===2?24:24)*3600e3;
 return {state,teamSize:size,attacksPerMember:attackSlots,startTime:iso(startMs),endTime:iso(end),
  clan:{tag:clanTag,name:"Sim Clan",clanLevel:10,stars,attacks:att,destructionPercentage:att?dest/Math.max(1,size*attackSlots)*(1):0,
   members:partialRoster?own.slice(0,size-1):own},
  opponent:{tag:oppTag,name:"Sim Gegner",clanLevel:9,stars:0,attacks:0,destructionPercentage:0,members:opp}};
}
/** Clash-förmige /members-Antwort. */
export function makeRoster({seed,size=12,donations=true,leave=[],extra=[],paging=false}){
 const rnd=prng(seed),items=[];
 for(let i=0;i<size;i++)if(!leave.includes(i))items.push({tag:pt(i,"2"),name:"Sim "+(i+1),role:i===0?"leader":"member",...(donations?{donations:Math.floor(rnd()*500)}:{})});
 for(const n of extra)items.push({tag:pt(n,"2"),name:"Neu "+n,role:"member",donations:0});
 return {items,paging:paging?{cursors:{after:"abc"}}:{cursors:{}}};
}
/** Fehlerklassen laut Collector-Vertrag: nur 429/5xx/Timeout sind wiederholbar. */
export function classifyHttp(status){
 if(status===401||status===403)return{kind:"auth",retry:false};
 if(status===429)return{kind:"rate_limit",retry:true};
 if(status>=500)return{kind:"server",retry:true};
 if(status===404)return{kind:"not_found",retry:false};
 if(status===0)return{kind:"timeout",retry:true};
 return{kind:"other",retry:false};
}
const HOUR=3600e3,T0=Date.UTC(2026,11,1,12,0,0);
const OWN="#2PPP",OPP="#8PPP";
const cwlStep=(p,day,state,extra={})=>({label:"CWL Tag "+day+(state==="inWar"?" (läuft)":""),atMs:T0+day*24*HOUR+(state==="warEnded"?10*60e3:0)-24*HOUR+24*HOUR,
 warType:"cwl",warTag:"#8PP"+"0289PYLQGRJCUV"[day],response:makeWar({seed:p.seed+day,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0+(day-1)*24*HOUR,state,attackSlots:1,...extra}),
 expect:state==="warEnded"?{finalized:true,...(extra.expectMissed!==undefined?{missedPlayers:extra.expectMissed}:{})}:{finalized:false}});
/** Szenarien: Liste von Schritten {atMs, label, source, response|http, expect}. */
export const SCENARIOS={
 "cw-lifecycle":{title:"Normaler Krieg: Vorbereitung → laufend → Ende, 2 vergessene Angriffe",description:"Prüft: laufender Krieg wird nie final; Missed-Log erst nach Kriegsende mit stimmiger Gesamtzahl.",params:{size:10,forget:[3,7],seed:11},
  steps:p=>[
   {label:"Vorbereitung",atMs:T0,response:{state:"preparation"},expect:{snapshot:null}},
   {label:"laufend, halbe Angriffe",atMs:T0+12*HOUR,response:makeWar({seed:p.seed,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0,state:"inWar",attackShare:.5,forgetPlayers:p.forget}),expect:{finalized:false,missed:0}},
   {label:"Ende kurz davor (API setzt noch)",atMs:T0+24*HOUR+30e3,response:makeWar({seed:p.seed,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded",forgetPlayers:p.forget}),expect:{snapshot:null}},
   {label:"Ende bestätigt",atMs:T0+24*HOUR+5*60e3,response:makeWar({seed:p.seed,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded",forgetPlayers:p.forget}),expect:{finalized:true,missedPlayers:p.forget.length}}]},
 "api-errors":{title:"API-Fehler 401/403/429/5xx/Timeout",description:"Fehlerklassen und Wiederholbarkeit; kein Fehler erzeugt Daten oder Nullwerte.",params:{},
  steps:()=>[401,403,429,500,503,0,404].map(s=>({label:"HTTP "+s,atMs:T0,http:s,expect:{error:classifyHttp(s)}}))},
 "partial-roster":{title:"Unvollständige Daten werden abgewiesen",description:"Unvollständiger Kader → incomplete_war_roster, nichts wird gespeichert, nie als 0 gewertet.",params:{size:10,seed:5},
  steps:p=>[{label:"Kader unvollständig",atMs:T0+30*HOUR,response:makeWar({seed:p.seed,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded",partialRoster:true}),expect:{throws:"incomplete_war_roster"}}]},
 "late-and-repeat":{title:"Verspätete Daten und Wiederholung",description:"Gleiche Antwort zweimal und später ergänzt: gleicher war_key (Dedupe), Endstand ersetzt laufenden.",params:{size:10,seed:21},
  steps:p=>[
   {label:"laufend",atMs:T0+10*HOUR,response:makeWar({seed:p.seed,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0,state:"inWar",attackShare:.4}),expect:{finalized:false}},
   {label:"laufend (Wiederholung)",atMs:T0+10*HOUR+60e3,response:makeWar({seed:p.seed,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0,state:"inWar",attackShare:.4}),expect:{finalized:false,sameKeyAsPrevious:true}},
   {label:"final verspätet",atMs:T0+40*HOUR,response:makeWar({seed:p.seed,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded"}),expect:{finalized:true,sameKeyAsPrevious:true}}]}
};
SCENARIOS["cwl-7-days"]={title:"CWL über 7 Tage mit Ausfall",description:"Sieben Kriegstage (1 Angriff je Spieler), Tag 3 mit nicht gesetztem Angriff, Tag 7 läuft noch. Jeder Tag hat einen eigenen war_key; laufender Tag wird nie final.",params:{size:15,seed:100},
 steps:p=>{const out=[];for(let d=1;d<=6;d++){const forget=d===3?[4]:[];const r=cwlStep(p,d,"warEnded",{forgetPlayers:forget});r.expect={finalized:true,missedPlayers:forget.length,distinctKey:true};out.push(r)}
  const live=cwlStep(p,7,"inWar",{attackShare:.6});live.atMs=T0+6*24*HOUR+8*HOUR;out.push(live);return out}};
/** Gruppen- und Aufstellungsarchiv zu einem CWL-Tag in der Form, die der Statusdienst speichert (nur eigene Aufstellung, keine gegnerischen Angriffe).
 *  Acht Clans, sieben Runden nach dem Kreisverfahren; künftige Runden sind nicht verfügbar. Zahlen der Gegner sind aus Seed und Tag ableitbar. */
export const CWL_OPP_TAGS=Object.freeze(["#8PP0","#8PP2","#8PP8","#8PP9","#8PPP","#8PPY","#8PPL"]);
export function cwlArchiveFor({p,day,state,warOf}){
 const own=p.own,tags=[own,...CWL_OPP_TAGS],season="2026-12",rnd=prng(p.seed*977+day),size=p.size;
 const clans=tags.map((tag,i)=>({tag,name:i===0?"SIM Clan":"Gegner-Clan "+i,badgeUrl:null}));
 const side=(tag,stars,d,attacks)=>({tag,name:clans.find(c=>c.tag===tag).name,stars,destructionPercentage:Math.round(d*100)/100,attacks,badgeUrl:null});
 const rounds=[];
 for(let r=1;r<=7;r++){
  if(r>day){rounds.push({day:r,matches:[{available:false},{available:false},{available:false},{available:false}]});continue}
  const rot=[1,2,3,4,5,6,7].map((_,i)=>1+((i+r-1)%7));
  const pairs=[[0,rot[0]],[rot[1],rot[6]],[rot[2],rot[5]],[rot[3],rot[4]]];
  const ended=r<day||state==="warEnded";
  rounds.push({day:r,matches:pairs.map(([a,b],i)=>{
   const warTag="#8PP"+"0289PYLQGRJCUV"[r]+(i?"0289PYLQGRJCUV"[i]:"");
   if(a===0){const w=r===day?warOf(r,state):warOf(r,"warEnded"),c=w.clan;
    const oppAttacks=ended?size:Math.round(size*.5),oppStars=Math.floor(oppAttacks*(1.3+rnd()*1.2));
    return {available:true,state:ended?"warEnded":"inWar",teamSize:size,warTag:w.tag,
     clan:side(own,c.stars,c.destructionPercentage,c.attacks),opponent:side(tags[b],oppStars,oppStars/(size*3)*100*(0.85+rnd()*.1),oppAttacks)}}
   const sa=Math.floor(size*(1.4+rnd()*1.1)),sb=Math.floor(size*(1.4+rnd()*1.1));
   return {available:true,state:"warEnded",teamSize:size,warTag,clan:side(tags[a],sa,sa/(size*3)*95,size),opponent:side(tags[b],sb,sb/(size*3)*95,size)}})});
 }
 const cur=warOf(day,state),members=cur.clan.members.map(m=>({tag:m.tag,name:m.name,townhallLevel:m.townhallLevel,mapPosition:m.mapPosition,
  attacks:m.attacks.map(a=>({stars:a.stars,destructionPercentage:a.destructionPercentage}))}));
 return{season,day,state,group:{season,clanTag:own,clans,rounds},lineup:{warTag:cur.tag,teamSize:size,state,lineup:{members}}};
}
/** Clanprofil (Planer-Daten) des Simulationsclans passend zum CWL-Stand: 20 Mitglieder (15 im Krieg, 5 Reserve), beendete Tage gesperrt
 *  mit den echten Aufstellungen des jeweiligen Kriegs. So zeigen Plan, Rotation und Zusammenfassung einen realistischen Mitten-in-der-CWL-Stand.
 *  Quelle der Aufstellungen sind dieselben Kriegsantworten, die der Collector verarbeitet – nichts wird frei erfunden. */
export const CWL_PROFILE_BENCH=5;
export function cwlProfileFor({p,day,state,warOf}){
 const STR=["high","medium","low","verylow","unknown"],n=p.size+CWL_PROFILE_BENCH,war=warOf(1,"warEnded").clan.members;
 const members=Array.from({length:n},(_,i)=>({id:"sim"+(i+1),name:i<p.size?"Sim "+(i+1):"Reserve "+(i+1),playerTag:pt(i,"2"),participating:true,fixed:false,priority:0,
  rotationWeight:i%7===5?"less":i%7===6?"preferred":"balanced",note:"",threeStar:STR[i%STR.length],townHall:i<p.size?war[i].townhallLevel:12+(i%4),
  statuses:Array(7).fill("auto"),firstDay:null,outFromDay:null,targetDays:null}));
 const snap=m=>({id:m.id,name:m.name,playerTag:m.playerTag,townHall:m.townHall,threeStar:m.threeStar,fixed:false});
 const locks=Array.from({length:7},(_,i)=>{const d=i+1,done=d<day||(d===day&&state==="warEnded");
  if(!done)return{locked:false,lineup:[],snapshots:{}};
  const w=warOf(d,"warEnded"),ids=w.clan.members.map(m=>members.find(x=>x.playerTag===m.tag).id);
  return{locked:true,lineup:ids,snapshots:Object.fromEntries(ids.map(id=>[id,snap(members.find(x=>x.id===id))])),source:"coc-api",warTag:w.tag,season:"2026-12",endTime:w.endTime}});
 // wie nach dem ersten Clash-Abgleich: die gespeicherten Sperren gehören zu dieser Saison, die App führt sie weiter
 return{name:"SIM Clan",config:{slots:p.size,days:7,memberSort:"manual"},members,archivedMembers:[],cwlLive:{season:"2026-12",clanTag:p.own,warCount:7,rounds:[]},
  dayGoals:Array.from({length:7},()=>({townHall:{},strength:{high:0,medium:0,low:0,verylow:0}})),locks,archives:[]};
}
SCENARIOS["cwl-complete"]={title:"Komplette CWL mit Gruppe, Aufstellungen und Goldpass-Grundlage",description:"Sieben Tage (15 Spieler, 1 Angriff je Spieler, Tag 3 mit nicht gesetztem Angriff, Tag 7 zuerst laufend, dann beendet). Schreibt zusätzlich Gruppen- und Aufstellungsarchiv des Simulationsclans: danach zeigt die App die CWL-Gruppe, und die Goldpass-Testziehung ist erst nach dem Ende von Tag 7 möglich.",params:{size:15,seed:31},
 steps:p=>{const out=[];const tagFor=d=>"#8PP"+"0289PYLQGRJCUV"[d];
  const extraOf=(d,state)=>d===3?{forgetPlayers:[4]}:d===7&&state==="inWar"?{attackShare:.6}:{};
  const warOf=(d,state)=>({tag:tagFor(d),...makeWar({seed:p.seed+d,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0+(d-1)*24*HOUR,state,attackSlots:1,...extraOf(d,state)})});
  const mk=(d,state,extra,at)=>{const r=cwlStep(p,d,state,extra);r.atMs=at;r.cwlArchive=cwlArchiveFor({p,day:d,state,warOf});r.cwlProfile=cwlProfileFor({p,day:d,state,warOf});return r};
  for(let d=1;d<=6;d++){const forget=d===3?[4]:[];const r=mk(d,"warEnded",{forgetPlayers:forget},T0+d*24*HOUR+10*60e3);r.label="CWL Tag "+d+" beendet";r.expect={finalized:true,missedPlayers:forget.length,distinctKey:true,archive:true};out.push(r)}
  const live=mk(7,"inWar",{attackShare:.6},T0+6*24*HOUR+8*HOUR);live.expect={finalized:false,archive:true};out.push(live);
  const end=mk(7,"warEnded",{},T0+7*24*HOUR+10*60e3);end.label="CWL Tag 7 beendet";end.expect={finalized:true,missedPlayers:0,distinctKey:true,archive:true};out.push(end);
  return out}};
SCENARIOS["cwl-mid"]={title:"CWL mitten drin: Tag 4 läuft, Plan zeigt die Restplanung",description:"Drei beendete Kriegstage (15 von 20 Spielern im Krieg, 5 Reserve), Tag 4 läuft mit 60 % Angriffen. Schreibt Kriegsdaten, Gruppe/Aufstellung und das Clanprofil: in der Planer-Ansicht des Simulationsclans sind Tag 1–3 gesperrt, die Reserve rückt für die offenen Tage nach.",params:{size:15,seed:31},
 steps:p=>SCENARIOS["cwl-complete"].steps(p).slice(0,3).concat((()=>{const warOf=(d,state)=>({tag:"#8PP"+"0289PYLQGRJCUV"[d],...makeWar({seed:p.seed+d,clanTag:p.own,oppTag:OPP,size:p.size,startMs:T0+(d-1)*24*HOUR,state,attackSlots:1,...(state==="inWar"?{attackShare:.6}:{})})});
  const r=cwlStep(p,4,"inWar",{attackShare:.6});r.atMs=T0+3*24*HOUR+8*HOUR;r.cwlArchive=cwlArchiveFor({p,day:4,state:"inWar",warOf});r.cwlProfile=cwlProfileFor({p,day:4,state:"inWar",warOf});r.expect={finalized:false,archive:true};return[r]})())};
SCENARIOS["roster-join-leave"]={title:"Clanbeitritt, Austritt, Wiedereintritt und Spenden",description:"Vollständige Mitgliederlisten werden akzeptiert; fehlende Spendenzähler bleiben unbekannt (null, nie 0); abgeschnittene Seite wird abgewiesen (niemand wird als abwesend gewertet).",params:{size:12,seed:7},
 steps:p=>[
  {label:"Start: 12 Mitglieder",atMs:T0,roster:makeRoster({seed:p.seed,size:p.size}),expect:{members:12}},
  {label:"Austritt von 2 Spielern",atMs:T0+24*HOUR,roster:makeRoster({seed:p.seed,size:p.size,leave:[3,4]}),expect:{members:10}},
  {label:"Wiedereintritt + 1 Neuer",atMs:T0+48*HOUR,roster:makeRoster({seed:p.seed,size:p.size,leave:[4],extra:[20]}),expect:{members:12}},
  {label:"Spendenzähler fehlt (unbekannt)",atMs:T0+72*HOUR,roster:makeRoster({seed:p.seed,size:p.size,donations:false}),expect:{members:12,unknownDonations:12}},
  {label:"Abgeschnittene Seite",atMs:T0+96*HOUR,roster:makeRoster({seed:p.seed,size:p.size,paging:true}),expect:{throws:"roster_incomplete"}}]};
/** Raid-Wochenende im Clash-Format (capitalraidseasons item). */
export function makeRaidSeason({seed,size=8,startMs,state="ended",perMember=6,limit=5,bonus=1,totalOverride=null}){
 const rnd=prng(seed),members=[];let total=0;
 for(let i=0;i<size;i++){const a=Math.min(perMember,limit+bonus);members.push({tag:pt(i,"2"),name:"Sim "+(i+1),attacks:a,attackLimit:limit,bonusAttackLimit:bonus,capitalResourcesLooted:Math.floor(rnd()*9000)});total+=a}
 return {state,startTime:iso(startMs),endTime:iso(startMs+3*24*HOUR),totalAttacks:totalOverride??total,members};
}
const RAID0=Date.UTC(2026,11,4,7,0,0);
SCENARIOS["raid-weekend"]={title:"Raid-Wochenende 5/5 → 6/6, Ende, Wiederholung",description:"Laufendes Wochenende liefert keine Belege; Ende mit 6/6 wird einmal erfasst; Wiederholung ist identisch (Dedupe); abweichende Variante wird als Konflikt gemeldet (beide Varianten bleiben für die serverseitige Konfliktgruppe sichtbar), nicht abgeglichene Summe wird verworfen, nie als 0.",params:{seed:31},
 steps:p=>[
  {label:"laufend 5/5",atMs:RAID0+30*HOUR,raid:{items:[makeRaidSeason({seed:p.seed,startMs:RAID0,state:"ongoing",perMember:5})]},expect:{observations:0,issues:["ongoing_season"]}},
  {label:"beendet 6/6",atMs:RAID0+80*HOUR,raid:{items:[makeRaidSeason({seed:p.seed,startMs:RAID0})]},expect:{observations:1,issues:[]}},
  {label:"Wiederholung (identisch)",atMs:RAID0+81*HOUR,raid:{items:[makeRaidSeason({seed:p.seed,startMs:RAID0}),makeRaidSeason({seed:p.seed,startMs:RAID0})]},expect:{observations:1,issues:[]}},
  {label:"widersprüchliche Variante",atMs:RAID0+82*HOUR,raid:{items:[makeRaidSeason({seed:p.seed,startMs:RAID0}),makeRaidSeason({seed:p.seed+1,startMs:RAID0})]},expect:{observations:2,issues:["conflicting_season"]}},
  {label:"Summe nicht abgeglichen",atMs:RAID0+83*HOUR,raid:{items:[makeRaidSeason({seed:p.seed,startMs:RAID0,totalOverride:3})]},expect:{observations:0,issues:["attack_total_unreconciled"]}}]};
const RK="#2PPP",PLY=pt(1,"2");
const rkCtx=(seasonId,observedAt)=>({playerTag:PLY,clanTag:RK,groupTag:"#8PPG".replace("G","0"),seasonId,observedAt});
const rkProfile=(seasonId,over={})=>({tag:PLY,clan:{tag:RK},currentLeagueGroupTag:"#8PP0",currentLeagueSeasonId:seasonId,townHallLevel:16,leagueTier:{id:105000020},...over});
const rkLogs=(n,partial=false)=>Array.from({length:n},(_,i)=>({stars:i%4,destructionPercentage:partial&&i===0?150:40+i*10}));
SCENARIOS["ranked-weeks"]={title:"Ranked: Wochenwechsel und Identitätsprüfung",description:"Beobachtungen je Woche getrennt; ältere Daten überschreiben neuere nicht; falsche Gruppe/Identität wird abgewiesen; ungültige Einzelwerte machen den Stand „partial“, nie 0.",params:{},
 steps:()=>[
  {label:"Woche 1 beobachtet",atMs:T0,ranked:{ctx:rkCtx("1",new Date(T0).toISOString()),profile:rkProfile("1"),response:{members:[{tag:PLY}],attackLogs:rkLogs(4)}},expect:{status:"observed",choose:"next"}},
  {label:"Woche 2 (neuer Scope)",atMs:T0+7*24*HOUR,ranked:{ctx:rkCtx("2",new Date(T0+7*24*HOUR).toISOString()),profile:rkProfile("2"),response:{members:[{tag:PLY}],attackLogs:rkLogs(5)}},expect:{status:"observed"}},
  {label:"Veraltete Wiederholung Woche 2",atMs:T0+7*24*HOUR+HOUR,ranked:{ctx:rkCtx("2",new Date(T0+6*24*HOUR).toISOString()),profile:rkProfile("2"),response:{members:[{tag:PLY}],attackLogs:rkLogs(2)},previousOf:"Woche 2 (neuer Scope)"},expect:{status:"observed",choose:"previous"}},
  {label:"Falsche Gruppe",atMs:T0+8*24*HOUR,ranked:{ctx:rkCtx("2",new Date(T0+8*24*HOUR).toISOString()),profile:rkProfile("2",{currentLeagueGroupTag:"#8PPY"}),response:{members:[{tag:PLY}],attackLogs:rkLogs(2)}},expect:{status:"identity_or_scope_mismatch"}},
  {label:"Ungültiger Einzelwert",atMs:T0+9*24*HOUR,ranked:{ctx:rkCtx("3",new Date(T0+9*24*HOUR).toISOString()),profile:rkProfile("3"),response:{members:[{tag:PLY}],attackLogs:rkLogs(3,true)}},expect:{status:"observed",attackStatus:"partial"}}]};
const GR0=Date.UTC(2026,11,10,10,0,0);
const bl=(i,{stars=2,mode="ranked",extra={}}={})=>({attack:true,battleType:mode,battleTimestamp:iso(GR0+i*3600e3),opponentPlayerTag:pt(40+i,"8"),stars,destructionPercentage:50+i,...extra});
SCENARIOS["grind-battlelog"]={title:"Grind: Start, Live-Fortschritt, Ende, verspätete Daten",description:"Kampflog-Belege: leerer Start ist unbekannt (nie 0), Live-Einträge werden gezählt, Wiederholung dedupliziert, verspätet nachgelieferte Einträge ergänzen, widersprüchliche Doppeleinträge werden ausgeschlossen, ungültige Modi/Werte verworfen.",params:{},
 steps:()=>{const P=pt(1,"2");return[
  {label:"Start (leerer Log)",atMs:GR0,battle:{tag:P,items:[]},expect:{records:0,coverage:"unknown"}},
  {label:"Live: 3 Angriffe",atMs:GR0+4*HOUR,battle:{tag:P,items:[bl(0),bl(1),bl(2)]},expect:{records:3}},
  {label:"Wiederholung (identisch)",atMs:GR0+5*HOUR,battle:{tag:P,items:[bl(0),bl(1),bl(2),bl(0)]},expect:{records:3}},
  {label:"Ende + verspäteter Eintrag",atMs:GR0+30*HOUR,battle:{tag:P,items:[bl(0),bl(1),bl(2),bl(3)]},expect:{records:4}},
  {label:"Widerspruch gleicher Zeitpunkt",atMs:GR0+31*HOUR,battle:{tag:P,items:[bl(0),bl(0,{stars:3}),bl(1)]},expect:{records:1,ambiguous:1}},
  {label:"Ungültige Einträge",atMs:GR0+32*HOUR,battle:{tag:P,items:[bl(0,{mode:"friendly"}),bl(1,{stars:7}),{attack:false},bl(2)]},expect:{records:1,rejected:2}}]}};
/** Auswertung eines Schritts über die echte Collector-Logik. */
/** Zustand der Auswertung gehört einer Simulationsinstanz (nie modulglobal): `ctx.rankedPrev` = zuletzt gewählter Ranked-Referenzstand. */
export const newEvalCtx=()=>({rankedPrev:null});
export function evaluateStep(step,source="synthetic",ctx=newEvalCtx()){
 if(!SOURCE_MODES.includes(source))throw Error("unknown_source_mode");
 const base={label:step.label,at:new Date(step.atMs).toISOString(),source};
 if(step.battle){const n=normalizeBattleLog(step.battle.tag,step.battle.items);return{...base,records:n.records.length,ambiguous:n.ambiguous,rejected:n.rejected,coverage:n.coverage}}
 if(step.raid){const b=raidObservationBatch(step.own,step.raid);return{...base,observations:b.observations.length,issues:[...new Set(b.issues)],coverage:b.coverage,seasons:b.observations}}
 if(step.ranked){const n=normalizeRankedSnapshot({...step.ranked.ctx,profile:step.ranked.profile,response:step.ranked.response});const out={...base,status:n.status,attackStatus:n.attack?.status??null};
  if(step.ranked.previousOf&&ctx.rankedPrev){const keep=chooseRankedSnapshot(ctx.rankedPrev,n)===ctx.rankedPrev;out.choose=keep?"previous":"next";
   if(!keep&&n.status==="observed")ctx.rankedPrev=n}                                   // eine verworfene ältere Beobachtung ersetzt den gewählten Referenzstand nie
  else if(n.status==="observed"){out.choose="next";ctx.rankedPrev=n}
  return out}
 if(step.roster){try{const ev=rosterEvidence(step.roster);return{...base,members:ev.length,unknownDonations:ev.filter(m=>m.donations===null).length,tags:ev.map(m=>m.tag),evidence:ev}}catch(e){return{...base,throws:e.message}}}
 if(step.http!==undefined)return{...base,error:classifyHttp(step.http)};
 try{const snap=buildWarSnapshot(step.response,step.own||OWN,{warType:step.warType||"normal",warTag:step.warTag||"",now:step.atMs});
  return{...base,snapshot:snap,key:snap?.war.war_key??null,finalized:snap?.war.finalized??null,missedPlayers:snap?.missed.length??null,missedComplete:snap?.war.missed_log_complete??null,...(step.cwlArchive?{archive:step.cwlArchive}:{}),...(step.cwlProfile?{profile:step.cwlProfile}:{})}}
 catch(e){return{...base,throws:e.message}}
}
/** Simulationsuhr: Start/Pause/Weiter/Schritt/Reset. Zustand ist serialisierbar und mit Seed reproduzierbar. */
export function createSim(name,{seed,own,source="synthetic"}={}){
 const sc=SCENARIOS[name];if(!sc)throw Error("unknown_scenario");
 const params={...sc.params,own:own||OWN,...(seed!==undefined?{seed}:{})},steps=sc.steps(params).map(x=>({own:params.own,...x}));
 const st={name,params,index:0,paused:true,log:[],source},ctx=newEvalCtx();
 return{state:()=>JSON.parse(JSON.stringify(st)),total:steps.length,
  step(){if(st.index>=steps.length)return null;const s=steps[st.index++],r=evaluateStep(s,st.source,ctx);r.expect=s.expect;st.log.push(r);return r},
  play(){st.paused=false;const out=[];while(!st.paused&&st.index<steps.length)out.push(this.step());return out},
  pause(){st.paused=true},reset(){st.index=0;st.log=[];st.paused=true;ctx.rankedPrev=null},
  restore(saved){if(saved.name!==name)throw Error("scenario_mismatch");st.index=0;st.log=[];ctx.rankedPrev=null;for(let i=0;i<saved.index;i++)this.step()}};
}
