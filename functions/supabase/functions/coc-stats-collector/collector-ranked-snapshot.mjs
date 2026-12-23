// #403: pure normalization of a verified player-specific leaguegroup response.
// Undated logs are tournament snapshots, NOT individual historical battle facts.
// Never append snapshots as attacks or infer missing rows from attackWins.
const tag=x=>typeof x==="string"&&/^#[0289PYLQGRJCUV]{3,15}$/.test(x);
const season=x=>typeof x==="string"&&/^[0-9]{1,20}(?:-[0-9]{2}-[0-9]{2})?$/.test(x)?x:Number.isSafeInteger(x)&&x>=0?String(x):null;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const iso=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
function summarize(rows){
 if(!Array.isArray(rows)||rows.length>200)return {status:"unknown",entries:null,validEntries:null,starsSum:null,triples:null,destructionSum:null,averageStars:null,tripleRate:null,averageDestruction:null};
 let n=0,stars=0,triples=0,destruction=0;
 for(const r of rows){
  if(!int(r?.stars)||r.stars>3||typeof r.destructionPercentage!=="number"||!Number.isFinite(r.destructionPercentage)||r.destructionPercentage<0||r.destructionPercentage>100)continue;
  n++;stars+=r.stars;triples+=Number(r.stars===3);destruction+=r.destructionPercentage;
 }
 return {status:n===rows.length?"observed":"partial",entries:rows.length,validEntries:n,starsSum:n?stars:null,triples:n?triples:null,destructionSum:n?destruction:null,averageStars:n?stars/n:null,tripleRate:n?triples/n:null,averageDestruction:n?destruction/n:null};
}
export function normalizeRankedSnapshot({playerTag,clanTag,groupTag,seasonId,profile,response,observedAt}={}){
 const sid=season(seasonId);
 if(!tag(playerTag)||!tag(clanTag)||!tag(groupTag)||sid===null||!iso(observedAt))return {status:"invalid_context"};
 if(profile?.tag!==playerTag||profile?.clan?.tag!==clanTag||profile.currentLeagueGroupTag!==groupTag||season(profile.currentLeagueSeasonId)!==sid)return {status:"identity_or_scope_mismatch"};
 if(!response||!Array.isArray(response.members)||response.members.length>1000||response.members.filter(m=>(m?.tag===playerTag||m?.playerTag===playerTag)&&(!m.tag||m.tag===playerTag)&&(!m.playerTag||m.playerTag===playerTag)).length!==1)return {status:"membership_unverified"};
 // Response fields, when available, must agree with the verified request.
 if((response.tag!=null&&response.tag!==groupTag)||(response.seasonId!=null&&season(response.seasonId)!==sid))return {status:"group_mismatch"};
 const attack=summarize(response.attackLogs),defense=summarize(response.defenseLogs);
 return {status:"observed",playerTag,clanTag,groupTag,seasonId:sid,observedAt,
  townHallLevel:int(profile.townHallLevel)&&profile.townHallLevel>0?profile.townHallLevel:null,
  tierId:int(profile.leagueTier?.id)?profile.leagueTier.id:null,
  attack,defense,coverage:"unknown",modifierContext:"unknown",source:"player_leaguegroup_snapshot"};
}
// Scope identity excludes observedAt: repeated reads replace a snapshot, never add
// its aggregate counts. No overwrite of a newer snapshot or of another group.
// Partial/missing data is preserved explicitly rather than manufacturing zeros.
export function chooseRankedSnapshot(previous,next){
 if(next?.status!=="observed")return previous??null;
 if(!previous)return next;
 if(previous.status!=="observed"||["playerTag","clanTag","groupTag","seasonId"].some(k=>previous[k]!==next[k]))throw Error("ranked_snapshot_scope_mismatch");
 if(next.observedAt<=previous.observedAt)return previous;
 return next;
}

// A tournament snapshot retains the API order and multiplicity. Time and
// opponent are optional metadata, so neither is used as a unique battle ID.
export const rankedGroup = (groupTag, seasonId) => tag(groupTag) && season(seasonId) && season(seasonId) !== "0"
  ? {groupTag, seasonId: season(seasonId)} : null;
const number = (value, min, max) => typeof value === "number" && Number.isFinite(value)
  && value >= min && value <= max ? value : null;
const integer = (value, min, max) => Number.isSafeInteger(value) ? number(value, min, max) : null;
const signed = value => integer(value, -1000000, 1000000);
const amount = value => integer(value, 0, 1000000);
const label = value => typeof value === "string" && value.trim() ? value.trim().slice(0, 100) : null;
const timestamp = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value)
  && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
const matchedMember = (response, playerTag) => (response?.members ?? []).find(m => m?.tag === playerTag || m?.playerTag === playerTag);
const countPair = (wins, losses) => amount(wins) !== null && amount(losses) !== null ? wins + losses : null;

function battleTime(value) {
  if(typeof value !== "string") return null;
  const iso = value.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(.*)$/, "$1-$2-$3T$4:$5:$6$7");
  return timestamp(iso);
}
function matchKey(row) {
  return row.at && row.opponentTag && row.stars !== null && row.destruction !== null
    ? JSON.stringify([row.at,row.opponentTag,row.stars,row.destruction]) : null;
}
function uniqueByFight(rows) {
  const result = new Map();
  for (const row of rows) {
    const key = matchKey(row);
    if (key) result.set(key,result.has(key) ? null : row);
  }
  return result;
}
function enrichRankedRows(rows,battleLog,side) {
  if (!rows || !Array.isArray(battleLog) || battleLog.length > 200) return rows;
  const evidence = battleLog.filter(battle => battle?.attack === (side==="attack")
    && typeof battle.battleType === "string" && battle.battleType.toLowerCase() === "ranked"
    && tag(battle.opponentPlayerTag)).map(battle => ({
      at:battleTime(battle.battleTimestamp), opponentTag:battle.opponentPlayerTag,
      stars:integer(battle.stars,0,3), destruction:number(battle.destructionPercentage,0,100),
      opponentTownHall:integer(battle.opponentTownHallLevel,1,100), duration:integer(battle.battleTime,0,600)
    }));
  const uniqueRows=uniqueByFight(rows), uniqueEvidence=uniqueByFight(evidence);
  return rows.map(row=>{
    const key=matchKey(row), match=uniqueRows.get(key) && uniqueEvidence.get(key);
    return match ? {...row,opponentTownHall:row.opponentTownHall ?? match.opponentTownHall,
      duration:row.duration ?? match.duration} : row;
  });
}
function normalizedRows(raw, side) {
  if (!Array.isArray(raw) || raw.length > 512) return null;
  return raw.map(item => {
    const stars = integer(item?.stars, 0, 3);
    const destruction = number(item?.destructionPercentage, 0, 100);
    const opponentTag = tag(item?.opponentPlayerTag) ? item.opponentPlayerTag : null;
    const opponent = label(item?.opponentName);
    const trophies = signed(item?.trophies);
    const credit = side === "defense" && item?.automaticDefenseCredit === true
      && stars === null && destruction === null && opponentTag === null && opponent === null && trophies > 0;
    return {
      kind: credit ? "credit" : stars !== null || destruction !== null || opponentTag || opponent ? "battle" : "unknown",
      stars, destruction, trophies, opponent, opponentTag,
      opponentTownHall: integer(item?.opponentTownHallLevel, 1, 100),
      duration: integer(item?.battleTime, 0, 600),
      at: timestamp(item?.creationTime)
    };
  });
}

// Independently calculate a denominator for each metric. An empty observed
// log and an absent log have different meanings. A confirmed zero counter
// can prove the empty log has complete coverage.
function measure(rows, property) {
  const values = rows.map(row => row[property]).filter(Number.isFinite);
  const sum = values.reduce((total, value) => total + value, 0);
  return {sum: values.length ? sum : null, count: values.length, average: values.length ? sum / values.length : null};
}
function performance(rows, count, limit, historyStars) {
  const battles = rows?.filter(row => row.kind === "battle") ?? [];
  const credits = rows?.filter(row => row.kind === "credit") ?? [];
  const stars = measure(battles, "stars");
  const destruction = measure(battles, "destruction");
  const trophies = measure(battles, "trophies");
  const duration = measure(battles, "duration");
  const complete = rows !== null && count !== null && battles.length === count
    && battles.length + credits.length === rows.length && stars.count === count
    && destruction.count === count && trophies.count === count;
  const triples = stars.count ? battles.filter(battle => battle.stars === 3).length : null;
  return {
    count, limit, loggedBattles:battles.length, complete, hasLog: rows !== null,
    trophies: complete ? trophies.sum ?? 0 : trophies.sum,
    averageTrophies:trophies.average, trophySamples:trophies.count,
    averageStars:historyStars !== null && count > 0 ? historyStars / count : stars.average,
    starSamples:historyStars !== null && count > 0 ? count : stars.count,
    tripleSamples:stars.count, triples, tripleRate: stars.count ? triples / stars.count : null,
    averageDestruction:destruction.average, destructionSamples:destruction.count,
    averageDuration:duration.average, durationSamples:duration.count,
    creditTrophies:credits.length && credits.every(credit => credit.trophies !== null)
      ? credits.reduce((total, credit) => total + credit.trophies, 0) : null,
    creditEntries:credits.length
  };
}

const tierMode = id => id === 105000036 ? "legend1"
  : id === 105000034 || id === 105000035 ? "legend_modified"
  : id >= 105000001 && id <= 105000033 ? "ranked" : "unknown";

export function normalizeRankedHistory(profile, response) {
  if (!Array.isArray(response?.items)) return [];
  const valid = response.items.slice(0, 52).flatMap(item => {
    const seasonId = season(item?.leagueSeasonId);
    if (!seasonId || seasonId === "0") return [];
    const tierId = integer(item?.leagueTierId, 1, 9007199254740991);
    const limit = integer(item?.maxBattles, 1, 512);
    const attackCount = countPair(item?.attackWins, item?.attackLosses);
    const defenseCount = countPair(item?.defenseWins, item?.defenseLosses);
    return [{
      seasonId, groupTag:"", source:"history", phase:"finished", name:label(profile.name),
      tierId, tierName: profile?.leagueTier?.id === tierId ? label(profile.leagueTier.name) : null,
      townHallLevel:null, mode:tierMode(tierId), totalTrophies:signed(item?.leagueTrophies),
      placement:integer(item?.placement, 1, 10000000), calculatedPlacement:null,
      attack:performance(null, attackCount, limit, amount(item?.attackStars)),
      defense:performance(null, defenseCount, limit, amount(item?.defenseStars)),
      attackRows:null, defenseRows:null
    }];
  });
  const counts = new Map();
  for (const entry of valid) counts.set(entry.seasonId, (counts.get(entry.seasonId) ?? 0) + 1);
  return valid.filter(entry => counts.get(entry.seasonId) === 1);
}

export function buildRankedTournament(context, {previous = false, history = null, battleLog = null} = {}) {
  const {profile, response, playerTag, clanTag, groupTag, seasonId} = context;
  const checked = normalizeRankedSnapshot(previous ? {
    ...context, profile:{...profile,currentLeagueGroupTag:profile?.previousLeagueGroupTag,
      currentLeagueSeasonId:profile?.previousLeagueSeasonId}
  } : context);
  if (checked.status !== "observed") return null;
  const member = matchedMember(response, playerTag);
  if (previous && member.clanTag !== clanTag) return null;

  const sourceTotal = signed(member.leagueTrophies);
  const finalHistory = previous && history?.seasonId === seasonId && sourceTotal !== null
    && history.totalTrophies === sourceTotal ? history : null;
  const tierId = previous ? finalHistory?.tierId ?? null : checked.tierId;
  const mode = tierMode(tierId);
  const attackRows = enrichRankedRows(normalizedRows(response.attackLogs, "attack"),battleLog,"attack");
  const defenseRows = enrichRankedRows(normalizedRows(response.defenseLogs, "defense"),battleLog,"defense");
  const attack = performance(attackRows, countPair(member.attackWinCount, member.attackLoseCount),
    finalHistory?.attack.limit ?? null, null);
  const defense = performance(defenseRows, countPair(member.defenseWinCount, member.defenseLoseCount),
    finalHistory?.defense.limit ?? null, null);
  const ladder = response.members.map(row => signed(row?.leagueTrophies));
  const calculatedPlacement = sourceTotal !== null && ladder.every(Number.isFinite)
    && ladder.filter(total => total === sourceTotal).length === 1
    ? ladder.filter(total => total > sourceTotal).length + 1 : null;
  const explicitCredit = defense.creditTrophies;
  const unexplainedDifference = sourceTotal !== null && attack.complete && defense.complete
    && ["ranked","legend_modified"].includes(mode)
    ? sourceTotal - attack.trophies - defense.trophies - (explicitCredit ?? 0) : null;
  const missedDefenses = finalHistory && defense.limit !== null && defense.count !== null
    ? defense.limit - defense.count : null;
  const reconstructedCredit = unexplainedDifference > 0 && missedDefenses > 0
    && unexplainedDifference <= 40 * missedDefenses && finalHistory.defense.count === defense.count
    && finalHistory.attack.count === attack.count && attackRows.every(row => row.trophies >= 0)
    && defenseRows.every(row => row.trophies >= 0) ? unexplainedDifference : null;
  defense.creditTrophies = reconstructedCredit !== null ? (explicitCredit ?? 0) + reconstructedCredit : explicitCredit;
  defense.unloggedCredit = reconstructedCredit;
  defense.unloggedCreditSlots = reconstructedCredit !== null ? missedDefenses : null;
  defense.totalTrophies = defense.complete && (unexplainedDifference === 0 || reconstructedCredit !== null
    || mode === "legend1") ? defense.trophies + (defense.creditTrophies ?? 0) : null;
  return {
    seasonId, groupTag, source:"leaguegroup", phase:finalHistory ? "finished" : previous ? "previous" : "active",
    name:label(profile.name), tierId, mode, townHallLevel:previous ? null : checked.townHallLevel,
    tierName:tierId !== null && profile.leagueTier?.id === tierId ? label(profile.leagueTier.name) : finalHistory?.tierName ?? null,
    totalTrophies:sourceTotal, placement:finalHistory?.placement ?? null, calculatedPlacement,
    trophyDifference:unexplainedDifference && reconstructedCredit === null ? unexplainedDifference : null,
    attack, defense, attackRows, defenseRows
  };
}
