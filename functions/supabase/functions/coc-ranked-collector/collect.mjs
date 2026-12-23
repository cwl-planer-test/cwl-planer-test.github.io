import {buildRankedTournament, normalizeRankedHistory, rankedGroup} from "../coc-stats-collector/collector-ranked-snapshot.mjs";

const sameGroup = (group, tag, seasonId) => group?.groupTag === tag && group?.seasonId === seasonId;
const getGroup = ({groupTag, seasonId}, tag) =>
  "/leaguegroup/" + encodeURIComponent(groupTag) + "/" + encodeURIComponent(seasonId) + "?playerTag=" + encodeURIComponent(tag);

export async function collectRanked({rpc, read, now=Date.now, limit=12}) {
  const claimed = await rpc("cwl_ranked_claim",{p_limit:limit});
  if (!claimed) return {status:"idle"};
  const {lease, targets} = claimed;
  const report = {status:"collected", checked:0, successful:0, snapshots:0, failures:0, upstreamVerified:0, rateLimited:false};
  const deadline = now() + 85000;
  const query = async path => {
    if (report.rateLimited || now() >= deadline) return {status:0};
    const result = await read(path);
    if (result.status === 429) report.rateLimited = true;
    return result;
  };
  async function collect(target) {
    const {clanId, clanTag, playerTag, visit} = target;
    const playerPath = "/players/" + encodeURIComponent(playerTag);
    const observedAt = new Date(now()).toISOString();
    const response = await query(playerPath);
    const profile = response.body;
    let active = null, previous = null, historyOk = false, snapshots = [];
    let state = "unavailable";
    if (response.status === 200 && profile?.tag === playerTag && profile.clan?.tag === clanTag) {
      const current = rankedGroup(profile.currentLeagueGroupTag,profile.currentLeagueSeasonId);
      const old = rankedGroup(profile.previousLeagueGroupTag,profile.previousLeagueSeasonId);
      const previousDue = old && !sameGroup(old,current?.groupTag,current?.seasonId)
        && (target.historyDue || !sameGroup(old,target.previousGroup,target.previousSeason));
      const [groupResult, historyResult, previousResult,battleResult] = await Promise.all([
        current ? query(getGroup(current,playerTag)) : null,
        target.historyDue || previousDue ? query(playerPath+"/leaguehistory") : null,
        previousDue ? query(getGroup(old,playerTag)) : null,
        current ? query(playerPath+"/battlelog") : null
      ]);
      historyOk = historyResult?.status === 200 && Array.isArray(historyResult.body?.items);
      if (historyOk) snapshots = normalizeRankedHistory(profile,historyResult.body);
      const battleLog = battleResult?.status===200
        ? (Array.isArray(battleResult.body) ? battleResult.body : battleResult.body?.items) : null;
      if (groupResult?.status === 200) {
        const snapshot = buildRankedTournament({profile,playerTag,clanTag,observedAt,...current,response:groupResult.body},{battleLog});
        if (snapshot) {
          snapshots.push(snapshot);
          active = current;
          state = "ok";
          if (snapshot.attack.complete && snapshot.defense.complete && snapshot.totalTrophies !== null) report.upstreamVerified++;
        }
      } else if (!current && (profile.currentLeagueSeasonId === 0 || profile.currentLeagueSeasonId === "0")) {
        state = "inactive";
      }
      if (previousResult?.status === 200 && historyOk) {
        const history = snapshots.find(snapshot=>snapshot.source==="history" && snapshot.seasonId===old.seasonId);
        const snapshot = buildRankedTournament({profile,playerTag,clanTag,observedAt,...old,response:previousResult.body},
          {previous:true,history,battleLog});
        if (snapshot) snapshots.push(snapshot);
        previous = old;
      }
    }
    if (report.rateLimited && state === "unavailable") state = "rate_limited";
    const saved = await rpc("cwl_ranked_record",{
      p_lease:lease, p_clan:clanId, p_clash:clanTag, p_player:playerTag, p_visit:visit,
      p_state:state, p_active:active, p_previous:previous, p_history_ok:historyOk, p_snapshots:snapshots
    });
    report.checked++;
    if (saved && (state==="ok" || state==="inactive")) report.successful++;
    else report.failures++;
    if (saved) report.snapshots += snapshots.length;
  }
  try {
    for (let offset=0;offset<targets.length && !report.rateLimited && now()<deadline;offset+=3) {
      const batch = await Promise.allSettled(targets.slice(offset,offset+3).map(collect));
      report.failures += batch.filter(item=>item.status==="rejected").length;
    }
  } finally {
    await rpc("cwl_ranked_release",{p_lease:lease,p_rate_limited:report.rateLimited});
  }
  return report;
}
