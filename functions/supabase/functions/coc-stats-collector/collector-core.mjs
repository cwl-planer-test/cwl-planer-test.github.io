// Pure Clash war -> private cwl_stat_* rows. Does not touch planner state.
// A live war is staged with finalized=false; only ended wars can enter stats.
export const tag=value=>{
  const clean=String(value||"").trim().toUpperCase();
  return clean.startsWith("#")?clean:clean?"#"+clean:"";
};
export const validTag=value=>/^#[0289PYLQGRJCUV]{3,15}$/.test(tag(value));
export function clashDate(value){
  const match=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(?:\.\d+)?Z$/.exec(String(value||""));
  if(!match)return null;
  const iso=match[1]+"-"+match[2]+"-"+match[3]+"T"+match[4]+":"+match[5]+":"+match[6]+"Z";
  const date=new Date(iso);
  return Number.isFinite(date.getTime())&&date.toISOString()===iso.replace("Z",".000Z")?
    date.toISOString():null;
}
const validStars=value=>Number.isInteger(value)&&value>=0&&value<=3;
const validPercentage=value=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=100;
const string=(value,limit)=>String(value||"").slice(0,limit);

/**
 * Returns null for not-started/inaccessible wars; throws for inconsistent
 * snapshots, which may be retried later. No partial data are persisted.
 */
export function buildWarSnapshot(raw,clanTag,{warType="normal",warTag="",league=null,now=Date.now()}={}){
  if(!raw||!["normal","cwl"].includes(warType))return null;
  if(!["inWar","warEnded"].includes(raw.state))return null;
  const ownTag=tag(clanTag);
  if(!validTag(ownTag))throw Error("invalid_linked_clan_tag");
  const clan=tag(raw.clan?.tag)===ownTag?raw.clan:
    tag(raw.opponent?.tag)===ownTag?raw.opponent:null;
  const opponent=clan===raw.clan?raw.opponent:raw.clan;
  const size=raw.teamSize;
  const started=clashDate(raw.startTime),ended=clashDate(raw.endTime);
  if(!clan||!opponent||!validTag(opponent.tag)||
     !Number.isInteger(size)||size<1||size>50||
     !started||!ended||Date.parse(started)>=Date.parse(ended))
    throw Error("incomplete_war_identity");
  const final=raw.state==="warEnded";
  // Avoid finalizing while the API still settles the last result.
  if(final&&Date.parse(ended)>now-60000)return null;
  const roster=clan.members,enemies=opponent.members;
  if(!Array.isArray(roster)||roster.length!==size||
     !Array.isArray(enemies)||enemies.length!==size)
    throw Error("incomplete_war_roster");
  const ownTags=roster.map(m=>tag(m?.tag)),enemyTags=enemies.map(m=>tag(m?.tag));
  if(ownTags.some(t=>!validTag(t))||new Set(ownTags).size!==size||
     enemyTags.some(t=>!validTag(t))||new Set(enemyTags).size!==size)
    throw Error("invalid_war_roster");
  const leagueTag=tag(warTag);
  if(warType==="cwl"&&!validTag(leagueTag))throw Error("invalid_league_war_tag");
  const key=warType==="cwl"?"cwl:"+leagueTag:
    "normal:"+String(raw.startTime)+":"+tag(opponent.tag);
  if(key.length>100)throw Error("war_key_too_long");
  const opponentLookup=new Map(enemies.map(m=>[tag(m.tag),m]));
  const rows=[];
  for(let i=0;i<roster.length;i++){
    const member=roster[i],memberTag=ownTags[i];
    if(member.townhallLevel!==undefined&&member.townhallLevel!==null&&
       (!Number.isInteger(member.townhallLevel)||member.townhallLevel<3||member.townhallLevel>30))
      throw Error("invalid_attacker_townhall");
    const rawAttacks=member.attacks||[];
    if(!Array.isArray(rawAttacks)||rawAttacks.length>(warType==="cwl"?1:2))
      throw Error("invalid_attacks_count");
    for(let j=0;j<rawAttacks.length;j++){
      const attack=rawAttacks[j],enemyTag=tag(attack.defenderTag);
      const target=opponentLookup.get(enemyTag);
      if(!target||!validStars(attack.stars)||!validPercentage(attack.destructionPercentage)||
         (attack.attackerTag&&tag(attack.attackerTag)!==memberTag))
        throw Error("incomplete_attack_evidence");
      // Match the browser's existing (member, 1-based attack index) key.
      // Clash's global battle "order" is not the same identity.
      const order=j+1;
      const defenderTH=target.townhallLevel??null;
      if(defenderTH!==null&&(!Number.isInteger(defenderTH)||defenderTH<3||defenderTH>30))
        throw Error("invalid_defender_townhall");
      rows.push({
        war_key:key,attacker_tag:memberTag,attack_order:order,
        attacker_name:string(member.name,80),attacker_th:member.townhallLevel??null,
        defender_tag:enemyTag,defender_name:string(target.name,80),defender_th:defenderTH,
        stars:attack.stars,destruction:Math.round(attack.destructionPercentage)
      });
    }
  }
  // Official finished WAR snapshot + complete, consistent per-war member
  // list + own-clan total is the ONLY proof of missed slots.
  // Regular war grants 2 slots/member; CWL 1 (Supercell rules).
  // A missing/contradictory counter or unexpected API limit is UNKNOWN,
  // never a negative player verdict. No retroactive inference from war logs.
  const slots=warType==="normal"?2:1;
  const publishedSlots=raw.attacksPerMember;
  const validPublishedSlots=publishedSlots===undefined||
    (Number.isInteger(publishedSlots)&&publishedSlots===slots);
  const missedLogComplete=final&&validPublishedSlots&&
    Number.isInteger(clan.attacks)&&clan.attacks>=0&&
    clan.attacks<=slots*size&&clan.attacks===rows.length;
  const missed=missedLogComplete?roster.flatMap((member,i)=>{
    const unspent=slots-(member.attacks||[]).length;
    return unspent>0?[{
      war_key:key,player_tag:ownTags[i],player_name:string(member.name,80),
      missed_count:unspent
    }]:[];
  }):[];
  return {war:{
      war_key:key,war_type:warType,started_at:started,
      team_size:size,opponent_tag:tag(opponent.tag),opponent_name:string(opponent.name,80),
      source:"api",source_clash_tag:ownTag,roster_tags:ownTags,finalized:final,
      missed_log_complete:missedLogComplete,report:warReport(raw,clan,opponent,ended,now,final,league,missedLogComplete)
    },attacks:rows,missed,state:raw.state};
}

/** Skip a CWL round only if its own real war tag was finalized in ALL
 * independently permissioned app-clan profiles sharing this Clash tag. */
export function hasCapturedCwlRound(warTags,completedKeys){
  return Array.isArray(warTags)&&warTags.some(value=>
    completedKeys.has("cwl:"+tag(value)));
}

// Own attacks already exist in cwl_stat_attacks. Link only their global
// sequence by (player tag, local attack index), never store a second copy.
function warReport(raw,own,enemy,end,now,final,league,balanced){
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
 const team=t=>({
  tag:tag(t.tag),name:string(t.name,80),level:count(t.clanLevel),
  badge:/^https:\/\/api-assets\.clashofclans\.com\//.test(t.badgeUrls?.small)?string(t.badgeUrls.small,300):null,
  stars:count(t.stars),destruction:validPercentage(t.destructionPercentage)?t.destructionPercentage:null,
  used:count(t.attacks),
  lineup:t.members.map(m=>({tag:tag(m.tag),name:string(m.name,80),position:count(m.mapPosition),th:count(m.townhallLevel)}))
 });
 const ours=team(own),theirs=team(enemy);
 const defenders=new Set(ours.lineup.map(m=>m.tag)),defenses=[],orders={};
 for(const m of own.members)orders[tag(m.tag)]=(m.attacks||[]).map(a=>count(a.order));
 let valid=true;
 for(const m of enemy.members){
  if(!Array.isArray(m.attacks??[])){valid=false;continue}
  for(const a of m.attacks??[]){
   if(!a||!defenders.has(tag(a.defenderTag))||!validStars(a.stars)||!validPercentage(a.destructionPercentage)||
     (a.attackerTag&&tag(a.attackerTag)!==tag(m.tag))){valid=false;continue}
   defenses.push({attacker:tag(m.tag),defender:tag(a.defenderTag),order:count(a.order),stars:a.stars,destruction:a.destructionPercentage});
  }
 }
 const scoreComplete=[ours,theirs].every(t=>t.stars!=null&&t.stars<=raw.teamSize*3&&t.destruction!=null);
 const diff=ours.stars-theirs.stars||ours.destruction-theirs.destruction;
 return {version:1,end,observed:new Date(now).toISOString(),state:raw.state,
  slots:count(raw.attacksPerMember),own:ours,enemy:theirs,orders,defenses,
  result:final&&scoreComplete?(diff>0?"win":diff<0?"loss":"draw"):null,
  ownBalanced:balanced,enemyLogComplete:final&&valid&&defenses.length===theirs.used,
  league:league??null};
}
