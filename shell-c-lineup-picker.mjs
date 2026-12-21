// GENERIERT aus planner-ui/components/lineup-picker.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// Candidate list of the lineup dialog. Same scope as the existing app's renderModalList (cloud-app.html): ALL current members
// (also those not registered for CWL) plus archived members who left, de-duplicated, searchable, selected first, with a status.
// Purely historical snapshot players that are already part of the chosen lineup stay visible so an edit never drops them silently.
// The planning/solver selection is NOT affected by this list.
import { lineupPlayer } from "./shell-plan-adapter.mjs?v=1.74.0";

export const STRENGTH_SHORT = Object.freeze({ unknown: "3★ ?", high: "3★ hoch", medium: "3★ solide", low: "3★ selten", verylow: "3★ kaum" });

const key = s => String(s ?? "").trim().toLocaleLowerCase("de");

/** Shown name: duplicates among current members are told apart by their tag (like the existing displayMemberName). */
export function displayName(state, m) {
  const counts = new Map();
  for (const x of state.members) { const k = key(x.name); if (k) counts.set(k, (counts.get(k) || 0) + 1); }
  return counts.get(key(m.name)) > 1 && m.playerTag ? `${m.name} (${m.playerTag})` : m.name;
}

export function statusLine(state, m) {
  const current = state.members.some(x => x.id === m.id);
  return `${m.fixed ? "Fixspieler · " : ""}${current ? (m.participating ? "CWL dabei" : "aktuell nicht dabei") : "nicht mehr im aktuellen Kader"}${m.townHall ? ` · RH${m.townHall}` : ""} · ${STRENGTH_SHORT[m.threeStar] || "3★ ?"}`;
}

/** @returns {Array<object>} candidates sorted: chosen first, then by name (de). `chosen` is a Set of ids. */
export function lineupCandidates(state, chosen, day, query = "") {
  const q = key(query), byId = new Map();
  for (const m of [...state.members, ...(state.archivedMembers || [])]) if (!byId.has(m.id)) byId.set(m.id, m);
  for (const id of chosen) if (!byId.has(id)) { const snap = lineupPlayer(state, id, day); if (snap) byId.set(id, { ...snap, participating: false }); }
  return [...byId.values()]
    .filter(m => String(m.name ?? "").trim() && (!q || key(m.name).includes(q) || key(m.playerTag).includes(q)))
    .sort((a, b) => Number(chosen.has(b.id)) - Number(chosen.has(a.id)) || String(a.name).localeCompare(String(b.name), "de"));
}
