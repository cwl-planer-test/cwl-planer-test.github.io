// GENERIERT aus planner-ui/source.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Data source contract of the app shell. The shell reads and changes clan data ONLY through this object.
// Implementations: the preview-only fixture module (preview/tests, never shipped), the empty product default below, and the
// adapters of the existing app (added view by view, see docs/APP_SHELL_PARITY_MATRIX.md section 9).
//
//   kind                       "fixture" | "empty" | "cloud"
//   clans                      [{tag,name,role,members,lastSeen}] clans the signed-in user can switch between
//   access                     [{name,role,you?}] people with access to the active clan (Clan & Konto)
//   actions                    [{id,title,detail,level}] open management cases (Clan-Tools)
//   roster                     { load(tag) } public roster lookup (guest), see roster-source.mjs
//   refresher                  { run(mode) -> {at, ids, simulated?} } manual data refresh, see data-status.mjs
//   initialWorkspace(opts)     clan-scoped workspace for the first render (all clan data as ONE unit)
//   switchWorkspace(tag, ctx)  workspace of another clan (replaced as one unit, never merged)
//   readWorkspace()            optional: current data fields only (no view state), for in-place refresh
//   commands                   optional: { confirmDay(day, ids), unlockDay(day), updateMember(id, patch) } -> {ok, reason?}; the live app
//                              applies them with its own rules and save path, the shell then follows via subscribe. Absent: the shell edits its own store (fixtures).
//   unwired                    optional: parts the source does not connect yet ("stats"|"access"|"actions"); views say so instead of showing empty/0
//   stats                      optional: { model(), subscribe(cb), load(force) } read model of the statistics of the existing app (clan war history, same rows as its panels)
//   rosterSync                 optional: { embed(elements) -> {check(), apply(), emergency(), autoChanged(ev), destroy()} } Clash comparison of the Kader page on the shell's nodes (ids of the existing page)
//   members                    optional: { add(name), addMany(text), importFile(file), template(), bulk(field,value,ids), removeSelected(ids), removeAll(), removeOne(id), setSort(v), setMetric(v) } roster tools of the Kader page; same functions as the buttons of the existing page
//   settings                   optional: { config(), setConfig(field,value), profiles(), localProfile(action,arg), importBackup(file), backup(elements) } settings pages (CWL base data, local profiles, backup); same functions as the existing settings
//   subscribe(cb)              optional: cb() after the data behind readWorkspace() changed; returns an unsubscribe function
import { emptyWorkspace } from "./shell-workspace.mjs?v=1.74.0";
import { createUnavailableRosterSource, createUnavailableRefreshSource } from "./shell-roster-source.mjs?v=1.74.0";

export function createEmptySource() {
  return {
    kind: "empty", clans: [], access: [], actions: [],
    roster: createUnavailableRosterSource(), refresher: createUnavailableRefreshSource(),
    initialWorkspace() { return emptyWorkspace(); },
    switchWorkspace() { return emptyWorkspace(); },
  };
}

const REQUIRED = ["kind", "clans", "access", "actions", "roster", "refresher", "initialWorkspace", "switchWorkspace"];
/** Fails fast (with the missing member) instead of rendering half-connected data. */
export function assertSource(src) {
  if (!src || typeof src !== "object") throw new TypeError("Datenquelle fehlt");
  for (const k of REQUIRED) if (!(k in src)) throw new TypeError("Datenquelle unvollständig: " + k);
  if (typeof src.roster.load !== "function" || typeof src.refresher.run !== "function") throw new TypeError("Datenquelle unvollständig: roster/refresher");
  return src;
}
