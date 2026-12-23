// Bounded, read-only operator diagnostic. No raw provider data or identifiers
// may leave this module's report. No database writes; no tracking inference.
import {raidObservationSummary,gamesChampionSnapshot} from "./collector-grind-activity-sources.mjs";
const validTag=x=>typeof x==="string"&&/^#[0289PYLQGRJCUV]{3,15}$/.test(x);
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
const items=x=>Array.isArray(x)?x:Array.isArray(x?.items)?x.items:null;
const sample=(rows,predicate)=>Array.isArray(rows)&&rows.some(predicate);
const listShape=x=>Array.isArray(x)?"array":Array.isArray(x?.items)?"items":"unknown";
const seasonId=x=>typeof x==="string"&&/^[0-9]{1,20}(?:-[0-9]{2}-[0-9]{2})?$/.test(x)?x:
 nonnegative(x)?String(x):null;
export async function probeActivityApi(clanTag,read){
 if(!validTag(clanTag)||typeof read!=="function")throw Error("invalid_probe_context");
 const report={mode:"activity-probe",requests:0,endpoints:{}};
 async function get(name,path){
  report.requests++;
  let r;try{r=await read(path)}catch{r={status:"network_error"}}
  const status=Number.isInteger(r?.status)&&r.status>=100&&r.status<=599?r.status:
    r?.status==="invalid_json"?"invalid_json":"network_error";
  report.endpoints[name]={status};
  return status===200?r.body:null;
 }
 const mark=(name,fields)=>Object.assign(report.endpoints[name],fields);
 const clan="/clans/"+encodeURIComponent(clanTag);
 const roster=await get("roster",clan+"/members?limit=50");
 const candidates=(items(roster)||[]).filter(p=>validTag(p?.tag));
 const groupCandidate=candidates.find(p=>validTag(p.currentLeagueGroupTag));
 const rankedCandidate=candidates.find(p=>object(p.leagueTier)&&nonnegative(p.leagueTier.id));
 // Sample an alternative to the first roster entry when no rank signal exists.
 const player=(groupCandidate||rankedCandidate||candidates[1]||candidates[0])?.tag;
 mark("roster",{shape:listShape(roster),hasPlayer:!!player,selection:groupCandidate?"group_hint":rankedCandidate?"tier_hint":candidates.length>1?"alternate":"first_or_none"});
 const raids=await get("raid",clan+"/capitalraidseasons?limit=5"),raidList=items(raids);
 const ended=(raidList||[]).filter(x=>x?.state==="ended");
 const raidMembers=ended.flatMap(x=>Array.isArray(x?.members)?x.members:[]);
 mark("raid",{shape:listShape(raids),hasSeason:sample(raidList,object),
   hasEndedSeason:sample(raidList,x=>x?.state==="ended"),
   hasStartEnd:sample(raidList,x=>typeof x?.startTime==="string"&&typeof x?.endTime==="string"),
   hasEndedMemberArray:sample(ended,x=>Array.isArray(x.members)),
   hasEndedMemberEntries:sample(raidMembers,object),
   hasMemberTag:sample(raidMembers,x=>validTag(x?.tag)),
   hasAttacks:sample(raidMembers,x=>nonnegative(x?.attacks)),
   hasAttackLimit:sample(raidMembers,x=>nonnegative(x?.attackLimit)),
   hasBonusAttackLimit:sample(raidMembers,x=>nonnegative(x?.bonusAttackLimit)),
   hasMemberLimits:sample(raidMembers,x=>validTag(x?.tag)&&nonnegative(x.attacks)&&nonnegative(x.attackLimit)&&nonnegative(x.bonusAttackLimit)),
   hasCapitalGold:sample(raidMembers,x=>nonnegative(x?.capitalResourcesLooted)),
   hasTotalAttacks:sample(ended,x=>nonnegative(x?.totalAttacks)),
   reconciliation:raidObservationSummary(clanTag,raids)});
 if(!player){report.playerProbe="no_observed_player";return report}
 const path="/players/"+encodeURIComponent(player);
 const profile=await get("profile",path);
 const verified=object(profile)&&profile.tag===player;
 const group=verified&&validTag(profile.currentLeagueGroupTag)?profile.currentLeagueGroupTag:null;
 const season=verified?seasonId(profile.currentLeagueSeasonId):null;
 mark("profile",{identityMatched:verified,hasCurrentGroup:!!group,hasCurrentSeason:!!season,
  hasGamesChampion:verified&&sample(profile.achievements,x=>x?.name==="Games Champion"&&nonnegative(x.value)),
  hasAttackWins:verified&&nonnegative(profile.attackWins),
  hasVerifiedHomeGamesChampion:verified&&!!gamesChampionSnapshot(player,profile,"2000-01-01T00:00:00.000Z")});
 if(!verified){report.playerProbe="profile_not_verified";return report}
 const battles=await get("battlelog",path+"/battlelog"),battleList=items(battles);
 mark("battlelog",{shape:listShape(battles),hasEntries:sample(battleList,object),
  hasBattleTypeField:sample(battleList,x=>typeof x?.battleType==="string"),
  hasAttackBoolean:sample(battleList,x=>typeof x?.attack==="boolean"),
  hasAttackTrue:sample(battleList,x=>x?.attack===true),
  hasTimestampField:sample(battleList,x=>typeof x?.battleTimestamp==="string"),
  hasStarsField:sample(battleList,x=>nonnegative(x?.stars)&&x.stars<=3),
  hasDestructionField:sample(battleList,x=>typeof x?.destructionPercentage==="number"&&x.destructionPercentage>=0&&x.destructionPercentage<=100),
  hasRankedType:sample(battleList,x=>x?.battleType==="RANKED"),
  hasLegendType:sample(battleList,x=>x?.battleType==="LEGEND"),
  hasHomeType:sample(battleList,x=>x?.battleType==="HOME_VILLAGE"),
  hasRankedAttack:sample(battleList,x=>x?.battleType==="RANKED"&&x.attack===true),
  hasAttackFields:sample(battleList,x=>x?.attack===true&&typeof x.battleTimestamp==="string"&&
   ["HOME_VILLAGE","RANKED","LEGEND"].includes(x.battleType)&&nonnegative(x.stars)&&x.stars<=3&&
   typeof x.destructionPercentage==="number"&&x.destructionPercentage>=0&&x.destructionPercentage<=100)});
 // Only report known enum spellings and aggregate unknown values. Never
 // echo arbitrary upstream strings, dates, player tags, IDs or raw payloads.
 const knownTypes=["ranked","legend","legendleague","rankedbattle","ranked_battle","home_village","homevillage","multiplayer","pvp","war","clanwar","cwl","friendly","builderbase","builder_base","capital","capitalraid"];
 const canonical=x=>typeof x==="string"?x.toLowerCase():null;
 const types=Object.fromEntries(knownTypes.map(k=>[k,(battleList||[]).filter(x=>canonical(x?.battleType)===k).length]).filter(([,n])=>n>0));
 mark("battlelog",{knownTypeCounts:types,otherTypeCount:(battleList||[]).filter(x=>typeof x?.battleType==="string"&&!knownTypes.includes(canonical(x.battleType))).length});
 const history=await get("leaguehistory",path+"/leaguehistory"),historyList=items(history);
 mark("leaguehistory",{shape:listShape(history),hasEntries:sample(historyList,object)});
 if(group&&season){
  const ranked=await get("leaguegroup","/leaguegroup/"+encodeURIComponent(group)+"/"+encodeURIComponent(season)+"?playerTag="+encodeURIComponent(player));
  mark("leaguegroup",{shape:object(ranked)?"object":"unknown",hasMembers:Array.isArray(ranked?.members),
   hasAttackLogs:Array.isArray(ranked?.attackLogs),hasDefenseLogs:Array.isArray(ranked?.defenseLogs),
   hasPlayer:sample(ranked?.members,x=>x?.tag===player||x?.playerTag===player)});
  // Fixed capability names, not values; identify which fields are actually
  // available for a future deduplication and time-window contract.
  const describeLogs=rows=>{
   const list=Array.isArray(rows)?rows:[];
   const fields=["id","attackId","battleId","order","attackOrder","timestamp","battleTimestamp","attackTime","startTime","endTime","attackerTag","defenderTag","playerTag","opponentTag","stars","destructionPercentage","destruction","townHallLevel","attackerTownHallLevel","defenderTownHallLevel","trophies","trophyChange"];
   return {entries:list.length,fields:Object.fromEntries(fields.filter(k=>list.some(x=>object(x)&&Object.hasOwn(x,k))).map(k=>[k,true])),hasNestedAttacker:sample(list,x=>object(x?.attacker)),hasNestedDefender:sample(list,x=>object(x?.defender))};
  };
  mark("leaguegroup",{attackShape:describeLogs(ranked?.attackLogs),defenseShape:describeLogs(ranked?.defenseLogs)});
 }else report.endpoints.leaguegroup={status:"no_current_group_or_season"};
 report.playerProbe="sampled";
 return report;
}
