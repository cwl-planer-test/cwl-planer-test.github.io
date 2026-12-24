// GENERIERT aus planner-ui/workspace.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Clan-scoped state as ONE unit. Switching or leaving a clan replaces all of it, so role, roster, statistics,
// data freshness, season size and stored lineups can never mix between clans (review 18.12.). The real app gets this from
// its data source (see source.mjs); the database (RLS) stays the authority for rights. No fixtures are imported here.

export const freshStats = (dataState, data) => ({ dataState, tab: "ueberblick", sort: "hitRate", duelA: null, duelB: null, data });
const noStats = () => ({ wars: [], attacks: [] });
/** Data defaults every workspace carries explicitly, so nothing of a previous workspace (e.g. the local profile flag) leaks into the next one. */
export const dataDefaults = () => ({ days: 7, planSource: null, plan: null, localProfile: false, loading: false, archives: [], summary: null, review: null, saveStatus: null, storageIssue: null, memberView: null, planTools: null, scope: null });
export const viewDefaults = () => ({ kader: { query: "", filter: "all", selecting: false, selected: [], ordering: false }, einsaetze: { query: "", legacy: "all", group: "all", progress: "all", medal: "all", sort: "default", open: null }, selectedDay: null, reviewOpen: false, planCollapsed: false, tileOpen: null, liveView: {}, liveSwap: {}, seasonTab: "rounds", recapTab: "rounds", recapOpen: false, archiveTab: {}, archiveOpen: {}, warOpen: {}, accountForm: { join: { code: "", name: "" }, create: { name: "", tag: "" }, invite: { kind: "reusable", label: "", duration: "7d", role: "viewer" }, alias: null, open: {}, auth: { email: "", password: "", name: "", forgotEmail: "", newPw: "", newPw2: "" } }, newerAvailable: false, lastRefresh: { db: null, api: null } });

export function seasonState(season) {
  return season?.confirmed && Number.isInteger(season.size) ? { sizeConfirmed: true, size: season.size } : { sizeConfirmed: false, size: null };
}

/** No clan connected: no roster, no statistics, no freshness claim. */
export function emptyWorkspace(statsState = "empty") {
  return { clan: null, members: [], archivedMembers: [], cwl: seasonState(null), lockedLineups: {}, lockedSnapshots: {}, planLocked: false, stats: freshStats(statsState, noStats()), sync: [], ...viewDefaults(), ...dataDefaults() };
}

/** A guest looked up a clan by tag: public roster only, no private statistics, freshness only for what was loaded. */
export function guestWorkspace(result) {
  return {
    clan: result.clan, role: "guest", members: result.members, archivedMembers: [], cwl: seasonState(result.season), lockedLineups: {}, lockedSnapshots: {}, planLocked: false,
    stats: freshStats("empty", noStats()),
    sync: [{ id: "roster", label: "Mitgliederliste", lastSuccessAt: result.loadedAt, expectedIntervalMs: null, source: result.sourceLabel || "Clash-Daten", simulated: Boolean(result.simulated) }],
    ...viewDefaults(), ...dataDefaults(),
  };
}

/** Adopted old offline draft: members only, size unknown, nothing stored, never an official state. */
export function legacyDraftWorkspace(draft) {
  return { clan: { tag: "—", name: draft.clanName }, role: "guest", members: draft.members, archivedMembers: [], cwl: seasonState(null), lockedLineups: {}, lockedSnapshots: {}, planLocked: false, stats: freshStats("empty", noStats()), sync: [], ...viewDefaults(), ...dataDefaults() };
}

/** Guest draft restored from this browser (guest-store.mjs). Same shape as a fresh guest lookup, never cloud data. */
export function restoredGuestWorkspace(draft) {
  return {
    clan: { ...draft.clan }, role: "guest", members: draft.members.map(m => ({ ...m })), archivedMembers: [], cwl: seasonState(draft.cwl.sizeConfirmed ? { size: draft.cwl.size, confirmed: true } : null),
    lockedLineups: {}, lockedSnapshots: {}, planLocked: false, stats: freshStats("empty", noStats()),
    sync: draft.loadedAt ? [{ id: "roster", label: "Mitgliederliste", lastSuccessAt: draft.loadedAt, expectedIntervalMs: null, source: "Clash-Daten (zuletzt in diesem Browser geladen)" }] : [],
    ...viewDefaults(), ...dataDefaults(),
  };
}
