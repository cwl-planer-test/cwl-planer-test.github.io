// GENERIERT aus planner-ui/roster-source.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Guest roster loading. The shell talks ONLY to this interface:
//   load(tag) -> Promise<{clan:{tag,name}, members:[{id,name,playerTag,townHall,...}], loadedAt}>
// A rejected promise carries {code: invalid_tag|not_found|rate_limited|network, message}.
// The fixture adapter lives in the preview-only fixture module (never shipped). The production adapter must call a bounded
// server-side proxy (rate limit, cache, no service key in the browser) - see #356.

export class RosterError extends Error {
  constructor(code, message) { super(message); this.name = "RosterError"; this.code = code; }
}


/** Product default while no data source is connected: every lookup fails honestly instead of inventing data. */
export function createUnavailableRosterSource() {
  return { kind: "unavailable", async load() { throw new RosterError("network", "Die Clan-Abfrage ist in dieser Version noch nicht angeschlossen."); } };
}

/** Refresh source that never claims a refresh happened. */
export function createUnavailableRefreshSource() {
  return { kind: "unavailable", async run() { throw new Error("refresh_unavailable"); } };
}
