// TEST-Labor #494 Etappe C: deterministische Simulation. Reine Funktionen, keine Netzwerk-/DB-Zugriffe.
// Erzeugt Clash-API-förmige Antworten (Quelle "synthetic"), die durch die ECHTE Collector-Fachlogik
// (buildWarSnapshot) laufen. Es werden nie Endwerte direkt in die UI/DB geschrieben.
import {buildWarSnapshot,tag} from "./cwl-lab-collector-core.mjs";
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
 let order=0,stars=0,att=0,dest=0;
 for(let i=0;i<size;i++)for(let a=0;a<attackSlots;a++){
  if(forgetPlayers.includes(i)&&a===attackSlots-1)continue;
  if(rnd()>attackShare)continue;
  const s=Math.floor(rnd()*4),d=s===3?100:Math.floor(rnd()*(s===0?50:99));
  own[i].attacks.push({attackerTag:own[i].tag,defenderTag:opp[Math.floor(rnd()*size)].tag,stars:s,destructionPercentage:d,order:++order});
  stars+=s;att++;dest+=d;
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
 warType:"cwl",warTag:"#8PP"+"0289PYLQGRJCUV"[day],response:makeWar({seed:p.seed+day,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0+(day-1)*24*HOUR,state,attackSlots:1,...extra}),
 expect:state==="warEnded"?{finalized:true,...(extra.expectMissed!==undefined?{missedPlayers:extra.expectMissed}:{})}:{finalized:false}});
/** Szenarien: Liste von Schritten {atMs, label, source, response|http, expect}. */
export const SCENARIOS={
 "cw-lifecycle":{title:"Normaler Krieg: Vorbereitung → laufend → Ende, 2 vergessene Angriffe",description:"Prüft: laufender Krieg wird nie final; Missed-Log erst nach Kriegsende mit stimmiger Gesamtzahl.",params:{size:10,forget:[3,7],seed:11},
  steps:p=>[
   {label:"Vorbereitung",atMs:T0,response:{state:"preparation"},expect:{snapshot:null}},
   {label:"laufend, halbe Angriffe",atMs:T0+12*HOUR,response:makeWar({seed:p.seed,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0,state:"inWar",attackShare:.5}),expect:{finalized:false,missed:0}},
   {label:"Ende kurz davor (API setzt noch)",atMs:T0+24*HOUR+30e3,response:makeWar({seed:p.seed,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded",forgetPlayers:p.forget}),expect:{snapshot:null}},
   {label:"Ende bestätigt",atMs:T0+24*HOUR+5*60e3,response:makeWar({seed:p.seed,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded",forgetPlayers:p.forget}),expect:{finalized:true,missedPlayers:p.forget.length}}]},
 "api-errors":{title:"API-Fehler 401/403/429/5xx/Timeout",description:"Fehlerklassen und Wiederholbarkeit; kein Fehler erzeugt Daten oder Nullwerte.",params:{},
  steps:()=>[401,403,429,500,503,0,404].map(s=>({label:"HTTP "+s,atMs:T0,http:s,expect:{error:classifyHttp(s)}}))},
 "partial-roster":{title:"Unvollständige Daten werden abgewiesen",description:"Unvollständiger Kader → incomplete_war_roster, nichts wird gespeichert, nie als 0 gewertet.",params:{size:10,seed:5},
  steps:p=>[{label:"Kader unvollständig",atMs:T0+30*HOUR,response:makeWar({seed:p.seed,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded",partialRoster:true}),expect:{throws:"incomplete_war_roster"}}]},
 "late-and-repeat":{title:"Verspätete Daten und Wiederholung",description:"Gleiche Antwort zweimal und später ergänzt: gleicher war_key (Dedupe), Endstand ersetzt laufenden.",params:{size:10,seed:21},
  steps:p=>[
   {label:"laufend",atMs:T0+10*HOUR,response:makeWar({seed:p.seed,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0,state:"inWar",attackShare:.4}),expect:{finalized:false}},
   {label:"laufend (Wiederholung)",atMs:T0+10*HOUR+60e3,response:makeWar({seed:p.seed,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0,state:"inWar",attackShare:.4}),expect:{finalized:false,sameKeyAsPrevious:true}},
   {label:"final verspätet",atMs:T0+40*HOUR,response:makeWar({seed:p.seed,clanTag:OWN,oppTag:OPP,size:p.size,startMs:T0,state:"warEnded"}),expect:{finalized:true,sameKeyAsPrevious:true}}]}
};
SCENARIOS["cwl-7-days"]={title:"CWL über 7 Tage mit Ausfall",description:"Sieben Kriegstage (1 Angriff je Spieler), Tag 3 mit nicht gesetztem Angriff, Tag 7 läuft noch. Jeder Tag hat einen eigenen war_key; laufender Tag wird nie final.",params:{size:15,seed:100},
 steps:p=>{const out=[];for(let d=1;d<=6;d++){const forget=d===3?[4]:[];const r=cwlStep(p,d,"warEnded",{forgetPlayers:forget});r.expect={finalized:true,missedPlayers:forget.length,distinctKey:true};out.push(r)}
  const live=cwlStep(p,7,"inWar",{attackShare:.6});live.atMs=T0+6*24*HOUR+8*HOUR;out.push(live);return out}};
SCENARIOS["roster-join-leave"]={title:"Clanbeitritt, Austritt, Wiedereintritt und Spenden",description:"Vollständige Mitgliederlisten werden akzeptiert; fehlende Spendenzähler bleiben unbekannt (null, nie 0); abgeschnittene Seite wird abgewiesen (niemand wird als abwesend gewertet).",params:{size:12,seed:7},
 steps:p=>[
  {label:"Start: 12 Mitglieder",atMs:T0,roster:makeRoster({seed:p.seed,size:p.size}),expect:{members:12}},
  {label:"Austritt von 2 Spielern",atMs:T0+24*HOUR,roster:makeRoster({seed:p.seed,size:p.size,leave:[3,4]}),expect:{members:10}},
  {label:"Wiedereintritt + 1 Neuer",atMs:T0+48*HOUR,roster:makeRoster({seed:p.seed,size:p.size,leave:[4],extra:[20]}),expect:{members:12}},
  {label:"Spendenzähler fehlt (unbekannt)",atMs:T0+72*HOUR,roster:makeRoster({seed:p.seed,size:p.size,donations:false}),expect:{members:12,unknownDonations:12}},
  {label:"Abgeschnittene Seite",atMs:T0+96*HOUR,roster:makeRoster({seed:p.seed,size:p.size,paging:true}),expect:{throws:"roster_incomplete"}}]};
/** Auswertung eines Schritts über die echte Collector-Logik. */
export function evaluateStep(step,source="synthetic"){
 if(!SOURCE_MODES.includes(source))throw Error("unknown_source_mode");
 const base={label:step.label,at:new Date(step.atMs).toISOString(),source};
 if(step.roster){try{const ev=rosterEvidence(step.roster);return{...base,members:ev.length,unknownDonations:ev.filter(m=>m.donations===null).length,tags:ev.map(m=>m.tag)}}catch(e){return{...base,throws:e.message}}}
 if(step.http!==undefined)return{...base,error:classifyHttp(step.http)};
 try{const snap=buildWarSnapshot(step.response,OWN,{warType:step.warType||"normal",warTag:step.warTag||"",now:step.atMs});
  return{...base,snapshot:snap,key:snap?.war.war_key??null,finalized:snap?.war.finalized??null,missedPlayers:snap?.missed.length??null,missedComplete:snap?.war.missed_log_complete??null}}
 catch(e){return{...base,throws:e.message}}
}
/** Simulationsuhr: Start/Pause/Weiter/Schritt/Reset. Zustand ist serialisierbar und mit Seed reproduzierbar. */
export function createSim(name,{seed,source="synthetic"}={}){
 const sc=SCENARIOS[name];if(!sc)throw Error("unknown_scenario");
 const params={...sc.params,...(seed!==undefined?{seed}:{})},steps=sc.steps(params);
 const st={name,params,index:0,paused:true,log:[],source};
 return{state:()=>JSON.parse(JSON.stringify(st)),total:steps.length,
  step(){if(st.index>=steps.length)return null;const s=steps[st.index++],r=evaluateStep(s,st.source);r.expect=s.expect;st.log.push(r);return r},
  play(){st.paused=false;const out=[];while(!st.paused&&st.index<steps.length)out.push(this.step());return out},
  pause(){st.paused=true},reset(){st.index=0;st.log=[];st.paused=true},
  restore(saved){if(saved.name!==name)throw Error("scenario_mismatch");st.index=0;st.log=[];for(let i=0;i<saved.index;i++)this.step()}};
}
