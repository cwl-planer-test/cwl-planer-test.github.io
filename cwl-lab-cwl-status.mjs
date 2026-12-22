// Kopie aus supabase/functions/coc-cwl-status (nur TEST, für die Simulation).
let fetch=async()=>{throw Error("simulation_without_upstream")};
import {strategicAccess,projectStrategicGroup,readStrategicWithRecheck} from "./cwl-lab-strategic-projection.mjs";
// Authenticated, read-only CWL status proxy. Supercell key never reaches the browser.

const CORS = {
  "Access-Control-Allow-Origin":"https://smolmig.github.io",
  "Access-Control-Allow-Headers":"authorization,x-client-info,apikey,content-type",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  "Cache-Control":"no-store", "Vary":"Origin"
};
const CACHE = new Map();
const WAR_CACHE = new Map();
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const fail=(error,status=502)=>Response.json({ok:false,error},{status,headers:CORS});
const tag=v=>{const t=String(v||"").trim().toUpperCase();return t.startsWith("#")?t:t?"#"+t:""};
const valid=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t);
// Return only official values. No guessed "most heroic" awards, replays,
// unwitnessed attacks, or raw API blobs. Extra bounded fields enable a real
// normal-war timeline and sorting of both rosters on the Plan dashboard.
const safeMember=m=>({
  tag:tag(m?.tag),name:String(m?.name||"").slice(0,80),
  townHallLevel:Number.isInteger(m?.townhallLevel)?m.townhallLevel:
    Number.isInteger(m?.townHallLevel)?m.townHallLevel:null,
  mapPosition:Number.isInteger(m?.mapPosition)&&m.mapPosition>=1&&
    m.mapPosition<=50?m.mapPosition:null,
  opponentAttacks:Number.isInteger(m?.opponentAttacks)&&
    m.opponentAttacks>=0&&m.opponentAttacks<=100?m.opponentAttacks:null,
  attacks:(Array.isArray(m?.attacks)?m.attacks:[]).slice(0,4).map(a=>({
    attackerTag:tag(a?.attackerTag),defenderTag:tag(a?.defenderTag),
    stars:Number.isInteger(a?.stars)&&a.stars>=0&&a.stars<=3?a.stars:null,
    destructionPercentage:safeDestruction(a?.destructionPercentage),
    order:Number.isInteger(a?.order)&&a.order>=1&&a.order<=100?
      a.order:null,
    duration:Number.isInteger(a?.duration)&&a.duration>=0&&a.duration<=600?
      a.duration:null
  }))
});
// Official CWL war fields: war stars are *not* the sum of all attacks.
const safeStars=value=>Number.isInteger(value)&&value>=0&&value<=150?value:null;
const safeDestruction=value=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100
  ?Math.round(value*100)/100:null;
// Restrict external artwork to the official Clash asset host.
const safeBadge=raw=>{
  for(const size of ["medium","small","large"]){
    const value=raw?.[size];
    if(typeof value!=="string")continue;
    try{
      const url=new URL(value);
      if(url.protocol==="https:"&&url.hostname==="api-assets.clashofclans.com"&&
         url.pathname.startsWith("/badges/")&&url.username===""&&url.password==="")
        return url.href;
    }catch{/* Malformed URLs are ignored. */}
  }
  return null;
};
const safeSide=(s,fromGroup)=>({
  tag:tag(s?.tag),name:String(s?.name||"").slice(0,80),
  stars:safeStars(s?.stars),
  destructionPercentage:safeDestruction(s?.destructionPercentage),
  badgeUrl:safeBadge(s?.badgeUrls)||safeBadge(fromGroup?.badgeUrls),
  members:(Array.isArray(s?.members)?s.members:[]).slice(0,50).map(safeMember)
});
async function getGame(path,key) {
  // Retry transient gateway/rate-limit errors once, without retrying authorization errors.
  for(let attempt=0;attempt<2;attempt++){
    let response;
    try{
      response=await fetch("https://cocproxy.royaleapi.dev/v1"+path,{
        headers:{Authorization:"Bearer "+key,Accept:"application/json"},
        signal:AbortSignal.timeout(12000)
      });
    }catch(error){
      if(attempt===0){await pause(350);continue}
      throw error;
    }
    if(response.status===404)return null;
    if(!response.ok){
      if(attempt===0 && (response.status===429||response.status>=500)){
        await pause(response.status===429?900:350);
        continue;
      }
      throw Error("supercell_status_"+response.status);
    }
    return response.json();
  }
  throw Error("upstream_unreachable");
}
async function getWar(tagValue,key,strategic=false){
  const cached=WAR_CACHE.get(tagValue);
  // Completed wars are immutable for this short read. Never reuse a
  // mutable preparation/inWar cache entry for actionable suggestions.
  if(cached&&Date.now()<cached.expires&&(!strategic||cached.war?.state==="warEnded"))return cached.war;
  const war=await getGame("/clanwarleagues/wars/"+encodeURIComponent(tagValue),key);
  const ttl=war?.state==="warEnded"?12*3600000:war?.state==="preparation"?120000:war?60000:30000;
  if(!strategic){
    WAR_CACHE.set(tagValue,{war,expires:Date.now()+ttl});
    if(WAR_CACHE.size>100)for(const [t,v] of WAR_CACHE)if(v.expires<Date.now())WAR_CACHE.delete(t);
  }
  return war;
}
async function currentNormalWar(clanTag,key) {
  try{
    const war=await getGame("/clans/"+encodeURIComponent(clanTag)+"/currentwar",key);
    if(!war || !["preparation","inWar","warEnded"].includes(war.state) ||
       !Number.isInteger(war.teamSize) || war.teamSize<1 || war.teamSize>50)return null;
    const our=tag(war.clan?.tag)===clanTag?war.clan:
      tag(war.opponent?.tag)===clanTag?war.opponent:null;
    const enemy=our===war.clan?war.opponent:war.clan;
    if(!our || !enemy)return null;
    return {state:war.state,teamSize:war.teamSize,
      attacksPerMember:Number.isInteger(war.attacksPerMember)?war.attacksPerMember:2,
      preparationStartTime:String(war.preparationStartTime||""),
      startTime:String(war.startTime||""),endTime:String(war.endTime||""),
      clan:safeSide(our),opponent:safeSide(enemy)};
  }catch{return null} // Optional statistics endpoint: never prevent CWL planning.
}
async function loadStatus(clanTag,key,strategic=false,ruleContext=null) {
  const readStartedAt=Date.now();
  const group=await getGame("/clans/"+encodeURIComponent(clanTag)+"/currentwar/leaguegroup",key);
  if(!group || group.state==="notInWar")return {
    ok:true,active:false,groupState:"notInWar",clanTag,rounds:[],
    currentWar:await currentNormalWar(clanTag,key)
  };
  // Supercell currently returns a full date (e.g. 2026-11-02) for the
  // CWL season. The frontend and saved snapshots use the YYYY-MM month.
  const rawSeason=String(group.season||"").trim();
  const seasonMatch=/^(\d{4}-(?:0[1-9]|1[0-2]))(?:-(?:0[1-9]|[12]\d|3[01]))?$/.exec(rawSeason);
  const season=seasonMatch?.[1]||"";
  const groupState=String(group.state||"");
  const validSeason=!!seasonMatch;
  const validState=["preparation","inWar","ended"].includes(groupState);
  if(!validSeason||!Array.isArray(group.rounds)){
    // The official API can expose a league-group shell before the draw is
    // complete. A recognized group without rounds is not a network failure.
    console.warn("coc-cwl-status: incomplete league group",{
      state:groupState.slice(0,30),season:rawSeason.slice(0,20),
      roundsType:Array.isArray(group.rounds)?"array":typeof group.rounds,
      fields:Object.keys(group).slice(0,12)
    });
    if(validState&&validSeason&&group.rounds==null)
      group.rounds=[]; // Matchups have not yet been assigned.
    else if(validState&&!validSeason)
      return {ok:true,active:false,pending:true,clanTag,rounds:[]};
    else throw Error("unexpected_group_response");
  }
  // CWL wars contain both clans; the requested clan is not always in the "clan" field.
  const groupClans=new Map((Array.isArray(group.clans)?group.clans:[])
    .filter(clan=>valid(tag(clan?.tag)))
    .map(clan=>[tag(clan.tag),clan]));
  const groupWarCount=groupClans.size===6?5:groupClans.size===8?7:null;
  // Unusual official six-clan leagues have five real wars. A missing or
  // malformed round list must never manufacture a 6th or 7th opponent.
  const rawRounds=group.rounds.slice(0,7);
  const warCount=groupWarCount&&
    (rawRounds.length===0||rawRounds.length===groupWarCount)?groupWarCount:null;
  const tags=[...new Set(rawRounds.flatMap(r=>Array.isArray(r?.warTags)?r.warTags:[])
    .map(tag).filter(t=>valid(t)))].slice(0,32);
  const results=new Map();
  let success=0,failures=0;
  const failedByCode={};
  // Preserve the accessible league group even if individual war detail requests fail.
  // No missing round may ever be treated as a finished war by the planner.
  for(let i=0;i<tags.length;i+=4) {
    const batch=await Promise.all(tags.slice(i,i+4).map(async t=>{
      try{return {tag:t,war:await getWar(t,key,strategic)}}
      catch(error){return {tag:t,war:null,error:String(error?.message||"upstream_unreachable")}}
    }));
    for(const b of batch){
      results.set(b.tag,b.war);
      if(b.war)success++;
      if(b.error){failures++;failedByCode[b.error]=(failedByCode[b.error]||0)+1}
    }
  }
  if(failures)console.warn("coc-cwl-status: war details incomplete",{
    requested:tags.length,available:success,failed:failures,codes:failedByCode
  });
  // Every group's war was already fetched above for our own-war discovery.
  // Return only compact team summaries for other pairings: never player rosters,
  // raw API objects, or extra requests from the client.
  if(strategic)return {ok:true,active:true,season,clanTag,
    strategic:projectStrategicGroup({group,results,clanTag,season,observedAt:Date.now(),readStartedAt,ruleContext})};
  const groupSummary={
    season,clanTag,
    clans:[...groupClans.entries()].slice(0,8).map(([t,clan])=>({
      tag:t,name:String(clan?.name||"Unbekannt").slice(0,80),
      badgeUrl:safeBadge(clan?.badgeUrls)
    })),
    rounds:rawRounds.map((round,index)=>({
      day:index+1,
      matches:(Array.isArray(round?.warTags)?round.warTags:[]).slice(0,4).map(value=>{
        const warTag=tag(value),war=valid(warTag)?results.get(warTag):null;
        const state=String(war?.state||"");
        const aTag=tag(war?.clan?.tag),bTag=tag(war?.opponent?.tag);
        if(!war||!["preparation","inWar","warEnded"].includes(state)||
           !groupClans.has(aTag)||!groupClans.has(bTag)||aTag===bTag)
          return {available:false};
        const showScore=state!=="preparation";
        const side=side=>{
          const info=groupClans.get(tag(side?.tag));
          const members=Array.isArray(side?.members)?side.members:[];
          return {tag:tag(side.tag),name:String(side?.name||info?.name||"Unbekannt").slice(0,80),
            badgeUrl:safeBadge(side?.badgeUrls)||safeBadge(info?.badgeUrls),
            stars:showScore?safeStars(side?.stars):null,
            destructionPercentage:showScore?safeDestruction(side?.destructionPercentage):null,
            attacks:showScore?members.reduce((n,m)=>n+(Array.isArray(m?.attacks)?m.attacks.length:0),0):null};
        };
        return {available:true,warTag,state,
          teamSize:Number.isInteger(war.teamSize)?war.teamSize:null,
          clan:side(war.clan),opponent:side(war.opponent)};
      })
    }))
  };
  const rounds=rawRounds.map((r,index)=>{
    const t=(Array.isArray(r?.warTags)?r.warTags:[]).map(tag).filter(valid);
    let match=null,warTag="";
    for(const item of t) {
      const war=results.get(item);
      if(war && (tag(war.clan?.tag)===clanTag || tag(war.opponent?.tag)===clanTag)) {
        match=war;warTag=item;break;
      }
    }
    if(!match)return {day:index+1,available:false};
    const our=tag(match.clan?.tag)===clanTag?match.clan:match.opponent;
    const enemy=tag(match.clan?.tag)===clanTag?match.opponent:match.clan;
    return {day:index+1,available:true,warTag,
      state:String(match.state||""),teamSize:match.teamSize,
      startTime:String(match.startTime||""),endTime:String(match.endTime||""),
      clan:safeSide(our,groupClans.get(tag(our?.tag))),
      opponent:safeSide(enemy,groupClans.get(tag(enemy?.tag)))};
  });
  while(rounds.length<7)rounds.push({day:rounds.length+1,available:false});
  return {ok:true,active:true,season,clanTag,rounds,group:groupSummary,
    ...(warCount?{warCount}: {}),
    groupState, // league lifecycle is distinct from each war's warEnded state
    currentWar:groupState==="ended"?await currentNormalWar(clanTag,key):null,
    detailsStatus:failures?(success?"partial":"unavailable"):tags.length?"complete":"not_released"};
}
export function setUpstream(f){fetch=f;WAR_CACHE.clear();CACHE.clear()}
export{loadStatus};
