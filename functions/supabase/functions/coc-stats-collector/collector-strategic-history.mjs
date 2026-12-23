// Read-only origin recovery. Never grant another tenant access or mutate
// source_clash_tag. Only exact, archived, completed own CWL matches qualify.
import {reconcileClashPerkApiHistory} from "../../../cwl-stats-source-reconciliation.mjs";
const tag=t=>typeof t==="string"?t.trim().toUpperCase():"";
const valid=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t);
const same=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
const stamp=x=>Date.parse(x);
const key=(t,rh,s,d)=>JSON.stringify([t,rh,s,Math.round(d)]);
export function selectVerifiedStrategicHistory({clanId,clanTag,wars=[],attacks=[],missedEvents=[],groups=[],lineups=[],asOf}={}){
 if(!clanId||!valid(clanTag)||!Number.isFinite(asOf)||[wars,attacks,missedEvents,groups,lineups].some(xs=>!Array.isArray(xs)||xs.some(x=>x.clan_id!==clanId)))throw Error("history_scope");
 const attackMap=new Map();
 for(const a of attacks){if(!(stamp(a.created_at)<=asOf))continue;if(!attackMap.has(a.war_key))attackMap.set(a.war_key,[]);attackMap.get(a.war_key).push(a)}
 const witnessed=w=>{
  if(w.source!=="api"||w.war_type!=="cwl"||w.finalized!==true||!String(w.war_key).startsWith("cwl:")||![15,30].includes(w.team_size))return false;
  const warTag=w.war_key.slice(4);
  if(!valid(warTag)||!valid(tag(w.opponent_tag))||!Array.isArray(w.roster_tags))return false;
  // Season identity comes from the exact archived war tag, not its UTC start month.
  const g=groups.filter(g=>/^20\d\d-(0[1-9]|1[0-2])$/.test(g.season)&&g.clan_tag===clanTag&&g.group_json?.clanTag===clanTag&&g.group_json?.season===g.season&&stamp(g.updated_at)<=asOf&&Array.isArray(g.group_json?.rounds)&&g.group_json.rounds.some(r=>Array.isArray(r.matches)&&r.matches.some(m=>m.warTag===warTag)));
  if(g.length!==1||!Array.isArray(g[0].group_json.rounds))return false;
  const matches=g[0].group_json.rounds.flatMap(r=>(Array.isArray(r.matches)?r.matches:[]).filter(m=>m.warTag===warTag).map(m=>({day:r.day,m})));
  if(matches.length!==1)return false;
  const season=g[0].season,{day,m}=matches[0],our=m.clan?.tag===clanTag?m.clan:m.opponent?.tag===clanTag?m.opponent:null,op=our===m.clan?m.opponent:m.clan;
  if(!our||op?.tag!==w.opponent_tag||m.state!=="warEnded"||m.available!==true||m.teamSize!==w.team_size)return false;
  const a=lineups.filter(a=>a.season===season&&a.day===day&&a.war_tag===warTag&&a.state==="warEnded"&&a.team_size===w.team_size&&stamp(a.updated_at)<=asOf);
  if(a.length!==1||!Array.isArray(a[0].lineup_json?.members))return false;
  const members=a[0].lineup_json.members,roster=members.map(x=>tag(x.tag)),stored=w.roster_tags.map(tag);
  if(roster.length!==w.team_size||!roster.every(valid)||!same(roster,stored))return false;
  const expected=[];
  for(const p of members){
   if(!Number.isInteger(p.townHallLevel)||!Array.isArray(p.attacks)||p.attacks.length>1)return false;
   for(const hit of p.attacks){if(!Number.isInteger(hit.stars)||hit.stars<0||hit.stars>3||!Number.isFinite(hit.destructionPercentage)||hit.destructionPercentage<0||hit.destructionPercentage>100)return false;expected.push(key(tag(p.tag),p.townHallLevel,hit.stars,hit.destructionPercentage))}
  }
  const hits=attackMap.get(w.war_key)||[];
  const actual=hits.map(h=>key(tag(h.attacker_tag),h.attacker_th,h.stars,h.destruction));
  if(expected.length===our.attacks&&same(expected,actual))return true;
  // Older archived lineups intentionally retained identity and TH but no
  // attack details. Recover only a FULL own API result with an independently
  // archived finished match, exact roster, RH, count, stars and destruction.
  // Never use this path for partially detailed lineups or incomplete attacks.
  if(expected.length!==0||our.attacks!==w.team_size||hits.length!==w.team_size||
    !Number.isInteger(our.stars)||our.stars<0||our.stars>3*w.team_size||
    !Number.isFinite(our.destructionPercentage)||our.destructionPercentage<0||our.destructionPercentage>100)return false;
  const levels=new Map(members.map(p=>[tag(p.tag),p.townHallLevel]));
  if(!same(hits.map(h=>tag(h.attacker_tag)),roster)||new Set(hits.map(h=>h.attack_order)).size!==hits.length||
    hits.some(h=>!Number.isInteger(h.attack_order)||h.attack_order<1||!valid(tag(h.defender_tag))||
      !Number.isInteger(h.attacker_th)||h.attacker_th<3||h.attacker_th>30||levels.get(tag(h.attacker_tag))!==h.attacker_th||
      !Number.isInteger(h.defender_th)||h.defender_th<3||h.defender_th>30||
      !Number.isInteger(h.stars)||h.stars<0||h.stars>3||!Number.isInteger(h.destruction)||h.destruction<0||h.destruction>100))return false;
  return hits.reduce((sum,h)=>sum+h.stars,0)===our.stars&&
    Math.abs(hits.reduce((sum,h)=>sum+h.destruction,0)/w.team_size-our.destructionPercentage)<=0.0050001;
 };
 const eligible=wars.filter(w=>w.finalized===true&&stamp(w.started_at)<=asOf&&stamp(w.updated_at)<=asOf);
 const trusted=new Set(eligible.filter(w=>w.source_clash_tag===clanTag||w.source_clash_tag==null&&witnessed(w)).map(w=>w.war_key));
 // Untagged imports can enrich a witnessed API war only through verified
 // full attack identity reconciliation, never independently enter evidence.
 const candidates=eligible.filter(w=>trusted.has(w.war_key)||w.source_clash_tag==null&&w.source==="import"&&w.war_type==="cwl");
 const keys=new Set(candidates.map(w=>w.war_key));
 const before=reconcileClashPerkApiHistory(candidates,attacks.filter(a=>keys.has(a.war_key)&&stamp(a.created_at)<=asOf),missedEvents.filter(m=>keys.has(m.war_key)&&stamp(m.created_at)<=asOf));
 const conflicts=new Set(before.conflicts.map(c=>c.importKey));
 const selected=before.wars.filter(w=>trusted.has(w.war_key)&&!conflicts.has(w.war_key));
 const accepted=new Set(selected.map(w=>w.war_key));
 return {wars:selected.map(w=>({...w,source_clash_tag:clanTag})),attacks:before.attacks.filter(a=>accepted.has(a.war_key)),missedEvents:before.missedEvents.filter(m=>accepted.has(m.war_key))};
}
