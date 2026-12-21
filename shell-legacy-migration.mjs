// GENERIERT aus planner-ui/legacy-migration.mjs durch scripts/shell/build-flat.cjs. Nicht von Hand ändern.
// One-time, read-only bridge for existing Offline-Planer users (#356).
// Reads a backup file the user chose on purpose; converts to a TEMPORARY guest session in memory.
// It never writes storage, never uploads, never deletes the old data and never overwrites a cloud clan.
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
export const SUPPORTED_DATA_VERSION = 9;

import { getRules } from "./shell-plan-adapter.mjs?v=1.74.0";
const fail = (code, message) => ({ ok: false, code, message });

export function inspectLegacyBackup(text) {
  if (typeof text !== "string" || !text.trim()) return fail("empty", "Die Datei ist leer.");
  if (text.length > MAX_BACKUP_BYTES) return fail("too_large", "Die Datei ist zu groß für ein Planer-Backup.");
  let obj;
  try { obj = JSON.parse(text); } catch { return fail("not_json", "Das ist keine gültige Backup-Datei (kein JSON)."); }
  // Two historical shapes: full backup {kind:"cwl-app-backup", app:{profiles}} and single-profile export {kind:"cwl-profile-backup"...}.
  const app = obj?.kind === "cwl-app-backup" && obj.app ? obj.app : null;
  const profiles = app ? app.profiles : (Array.isArray(obj?.profiles) ? obj.profiles : (obj?.profile ? [obj.profile] : null));
  const version = Number(obj?.dataVersion ?? obj?.version ?? app?.dataVersion ?? 0);
  if (!Array.isArray(profiles) || !profiles.length) return fail("no_profiles", "In der Datei wurden keine Clanprofile gefunden.");
  if (version > SUPPORTED_DATA_VERSION) return fail("newer", "Das Backup stammt von einer neueren App-Version.");
  const summaries = profiles.map((p, i) => ({
    index: i, id: String(p?.id ?? "profile-" + i), name: String(p?.name ?? "Unbenannter Clan").slice(0, 80),
    memberCount: Array.isArray(p?.members) ? p.members.length : 0,
    participating: Array.isArray(p?.members) ? p.members.filter(m => m?.participating !== false).length : 0,
    archiveCount: Array.isArray(p?.archives) ? p.archives.length : 0,
  }));
  return { ok: true, version, profiles: summaries, raw: profiles };
}

/** Convert ONE legacy profile into the guest draft shape used by the shell (in memory only). */
export function toGuestDraft(profile) {
  const members = (Array.isArray(profile?.members) ? profile.members : []).filter(m => m && m.id).map(m => ({
    id: String(m.id), name: String(m.name ?? "Spieler").slice(0, 40), playerTag: m.playerTag ? String(m.playerTag) : "",
    townHall: Number.isInteger(m.townHall) ? m.townHall : null,
    participating: m.participating !== false, fixed: Boolean(m.fixed),
    priority: Number.isFinite(m.priority) ? m.priority : 0,
    threeStar: getRules().STRENGTH_KEYS.includes(m.threeStar) ? m.threeStar : "unknown", // all five strengths of the existing app (incl. "verylow")
    statuses: Array.isArray(m.statuses) && m.statuses.length === 7 ? m.statuses.map(String) : Array(7).fill("auto"),
  }));
  return { clanName: String(profile?.name ?? "Importierter Clan").slice(0, 80), members, source: "legacy-backup", persisted: false };
}

/** Key of the existing Offline-/Cloud-Gast planner (cloud-app.html STORAGE_KEY). READ-ONLY here: never written, moved or deleted. */
export const LEGACY_LOCAL_KEY = "cwl_planer_mobile_v9";

/** Is there old planner data in this browser? (existence check only, no parsing) */
export function hasLegacyLocal(storage) {
  try { const v = storage.getItem(LEGACY_LOCAL_KEY); return typeof v === "string" && v.length > 2; } catch { return false; }
}

/** Inspect the old planner's local data exactly like a chosen backup file. The stored JSON is the same `app` object a backup contains. */
export function inspectLegacyLocal(storage) {
  let text;
  try { text = storage.getItem(LEGACY_LOCAL_KEY); } catch { return fail("unavailable", "Dieser Browser erlaubt keinen Zugriff auf gespeicherte Daten."); }
  if (typeof text !== "string" || !text.trim()) return fail("none", "In diesem Browser wurden keine Daten des Offline-Planers gefunden.");
  return inspectLegacyBackup(text);
}
